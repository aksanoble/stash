use std::{
    collections::hash_map::RandomState,
    env, fs,
    hash::{BuildHasher, Hasher},
    path::Path,
};

fn secret() -> String {
    println!("cargo:rerun-if-env-changed=GOOGLE_CLIENT_SECRET");
    println!("cargo:rerun-if-changed=../.env.local");
    if let Ok(s) = env::var("GOOGLE_CLIENT_SECRET") {
        return s;
    }
    fs::read_to_string("../.env.local")
        .unwrap_or_default()
        .lines()
        .find_map(|l| l.strip_prefix("GOOGLE_CLIENT_SECRET="))
        .map(|s| s.trim().to_string())
        .unwrap_or_default()
}

fn main() {
    let plain = secret().into_bytes();
    let state = RandomState::new();
    let key: Vec<u8> = (0..plain.len())
        .map(|i| {
            let mut h = state.build_hasher();
            h.write_usize(i);
            h.finish() as u8
        })
        .collect();
    let data: Vec<u8> = plain.iter().zip(&key).map(|(p, k)| p ^ k).collect();
    let out = Path::new(&env::var("OUT_DIR").unwrap()).join("client_secret.rs");
    fs::write(
        out,
        format!(
            "const SECRET_KEY: [u8; {0}] = {1:?};\nconst SECRET_DATA: [u8; {0}] = {2:?};\n",
            key.len(),
            key,
            data
        ),
    )
    .unwrap();
    tauri_build::build()
}
