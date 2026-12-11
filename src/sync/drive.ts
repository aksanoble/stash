const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart'

export class AuthError extends Error {}

export interface DriveFile {
  id: string
  name: string
}

async function request<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (res.status === 401) throw new AuthError('Google session expired')
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`)
  return res.json() as Promise<T>
}

export async function listFiles(token: string): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let pageToken: string | undefined
  do {
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name)',
      pageSize: '1000',
      orderBy: 'createdTime',
    })
    if (pageToken) params.set('pageToken', pageToken)
    const page = await request<{ files: DriveFile[]; nextPageToken?: string }>(token, `${API}/files?${params}`)
    files.push(...page.files)
    pageToken = page.nextPageToken
  } while (pageToken)
  return files
}

export interface Profile {
  name: string
  email: string
  photo?: string
}

export async function profile(token: string): Promise<Profile> {
  const { user } = await request<{ user: { displayName: string; emailAddress: string; photoLink?: string } }>(
    token,
    `${API}/about?fields=user(displayName,emailAddress,photoLink)`,
  )
  return { name: user.displayName, email: user.emailAddress, photo: user.photoLink }
}

export async function startPageToken(token: string): Promise<string> {
  const res = await request<{ startPageToken: string }>(token, `${API}/changes/startPageToken`)
  return res.startPageToken
}

export async function listChanges(token: string, pageToken: string): Promise<{ files: DriveFile[]; next: string }> {
  const files: DriveFile[] = []
  let current = pageToken
  for (;;) {
    const params = new URLSearchParams({
      pageToken: current,
      spaces: 'appDataFolder',
      fields: 'nextPageToken,newStartPageToken,changes(removed,file(id,name))',
      pageSize: '1000',
    })
    const page = await request<{
      changes: { removed?: boolean; file?: DriveFile }[]
      nextPageToken?: string
      newStartPageToken?: string
    }>(token, `${API}/changes?${params}`)
    for (const c of page.changes) if (!c.removed && c.file) files.push(c.file)
    if (page.newStartPageToken) return { files, next: page.newStartPageToken }
    current = page.nextPageToken!
  }
}

export function download<T>(token: string, id: string): Promise<T> {
  return request<T>(token, `${API}/files/${id}?alt=media`)
}

export async function upload(token: string, name: string, content: unknown): Promise<DriveFile> {
  const boundary = `drivetodo${crypto.randomUUID()}`
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name, parents: ['appDataFolder'] }),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    JSON.stringify(content),
    `--${boundary}--`,
  ].join('\r\n')
  return request<DriveFile>(token, UPLOAD, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  })
}
