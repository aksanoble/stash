use std::{collections::HashMap, time::Duration};

use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpListener,
};

const AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const REVOKE_URL: &str = "https://oauth2.googleapis.com/revoke";
const SCOPE: &str = "https://www.googleapis.com/auth/drive.appdata";
const KEYRING_SERVICE: &str = "io.kanthi.stash";
const KEYRING_USER: &str = "google-refresh-token";

#[derive(Serialize)]
pub struct AccessToken {
    access_token: String,
    expires_in: u64,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    expires_in: u64,
    refresh_token: Option<String>,
}

include!(concat!(env!("OUT_DIR"), "/client_secret.rs"));

fn client_secret() -> String {
    SECRET_DATA
        .iter()
        .zip(SECRET_KEY)
        .map(|(d, k)| (d ^ k) as char)
        .collect()
}

fn err(e: impl ToString) -> String {
    e.to_string()
}

fn random_string() -> String {
    let mut bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

fn keyring() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER).map_err(err)
}

async fn token_request(params: &[(&str, &str)]) -> Result<TokenResponse, String> {
    let res = reqwest::Client::new()
        .post(TOKEN_URL)
        .form(params)
        .send()
        .await
        .map_err(err)?;
    if !res.status().is_success() {
        return Err(format!(
            "token request failed: {}",
            res.text().await.unwrap_or_default()
        ));
    }
    res.json().await.map_err(err)
}

async fn wait_for_code(listener: &TcpListener, state: &str) -> Result<String, String> {
    loop {
        let (mut stream, _) = listener.accept().await.map_err(err)?;
        let mut buf = vec![0u8; 8192];
        let n = stream.read(&mut buf).await.map_err(err)?;
        let request = String::from_utf8_lossy(&buf[..n]);
        let path = request.split_whitespace().nth(1).unwrap_or("/");
        let query: HashMap<String, String> = url::Url::parse(&format!("http://localhost{path}"))
            .map_err(err)?
            .query_pairs()
            .into_owned()
            .collect();

        let result = if query.get("state").map(String::as_str) != Some(state) {
            None
        } else if let Some(e) = query.get("error") {
            Some(Err(format!("Google sign-in failed: {e}")))
        } else {
            query.get("code").map(|c| Ok(c.clone()))
        };
        let Some(result) = result else {
            let _ = stream
                .write_all(
                    b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                )
                .await;
            continue;
        };

        let (title, body, badge, icon) = if result.is_ok() {
            (
                "You're signed in",
                "Stash is syncing your tasks. You can close this tab.",
                "#058527",
                "<path d=\"M5 12l5 5l10 -10\"/>",
            )
        } else {
            (
                "Sign-in didn't finish",
                "Go back to Stash and try again.",
                "#dc4c3e",
                "<path d=\"M18 6l-12 12M6 6l12 12\"/>",
            )
        };
        let html = include_str!("signin.html")
            .replace("{{title}}", title)
            .replace("{{body}}", body)
            .replace("{{badge}}", badge)
            .replace("{{icon}}", icon);
        let response = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}",
            html.len()
        );
        let _ = stream.write_all(response.as_bytes()).await;
        return result;
    }
}

#[tauri::command]
pub async fn google_sign_in(app: AppHandle, client_id: String) -> Result<AccessToken, String> {
    let listener = TcpListener::bind("127.0.0.1:0").await.map_err(err)?;
    let redirect = format!(
        "http://127.0.0.1:{}",
        listener.local_addr().map_err(err)?.port()
    );
    let verifier = random_string();
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random_string();
    let url = url::Url::parse_with_params(
        AUTH_URL,
        &[
            ("client_id", client_id.as_str()),
            ("redirect_uri", &redirect),
            ("response_type", "code"),
            ("scope", SCOPE),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
            ("state", &state),
            ("access_type", "offline"),
            ("prompt", "consent"),
        ],
    )
    .map_err(err)?;
    app.opener()
        .open_url(url.as_str(), None::<&str>)
        .map_err(err)?;

    let code = tokio::time::timeout(Duration::from_secs(300), wait_for_code(&listener, &state))
        .await
        .map_err(|_| "Sign-in timed out".to_string())??;
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }

    let token = token_request(&[
        ("code", &code),
        ("client_id", &client_id),
        ("client_secret", &client_secret()),
        ("redirect_uri", &redirect),
        ("grant_type", "authorization_code"),
        ("code_verifier", &verifier),
    ])
    .await?;
    let refresh = token
        .refresh_token
        .ok_or("Google returned no refresh token")?;
    keyring()?.set_password(&refresh).map_err(err)?;
    Ok(AccessToken {
        access_token: token.access_token,
        expires_in: token.expires_in,
    })
}

#[tauri::command]
pub async fn google_access_token(client_id: String) -> Result<Option<AccessToken>, String> {
    let entry = keyring()?;
    let refresh = match entry.get_password() {
        Ok(r) => r,
        Err(keyring::Error::NoEntry) => return Ok(None),
        Err(e) => return Err(e.to_string()),
    };
    match token_request(&[
        ("refresh_token", &refresh),
        ("client_id", &client_id),
        ("client_secret", &client_secret()),
        ("grant_type", "refresh_token"),
    ])
    .await
    {
        Ok(token) => Ok(Some(AccessToken {
            access_token: token.access_token,
            expires_in: token.expires_in,
        })),
        Err(e) if e.contains("invalid_grant") => {
            let _ = entry.delete_credential();
            Ok(None)
        }
        Err(e) => Err(e),
    }
}

#[tauri::command]
pub async fn google_sign_out() -> Result<(), String> {
    let entry = keyring()?;
    if let Ok(refresh) = entry.get_password() {
        let _ = reqwest::Client::new()
            .post(REVOKE_URL)
            .form(&[("token", refresh.as_str())])
            .send()
            .await;
    }
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
