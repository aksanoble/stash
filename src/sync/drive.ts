const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'

export class AuthError extends Error {}
export class NotFoundError extends Error {}

export interface DriveFile {
  id: string
  name: string
}

async function send(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (res.status === 401) throw new AuthError('Google session expired')
  if (res.status === 404) throw new NotFoundError(`Drive 404: ${url}`)
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`)
  return res
}

async function request<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  return (await send(token, url, init)).json() as Promise<T>
}

const gzip = (value: unknown) => new Response(new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream('gzip'))).blob()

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

export async function downloadGzip<T>(token: string, id: string): Promise<T> {
  const res = await send(token, `${API}/files/${id}?alt=media`)
  return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).json() as Promise<T>
}

function create(token: string, name: string, type: string, content: BlobPart): Promise<DriveFile> {
  const boundary = `drivetodo${crypto.randomUUID()}`
  const part = (headers: string) => `--${boundary}\r\n${headers}\r\n\r\n`
  const body = new Blob([
    part('Content-Type: application/json; charset=UTF-8'),
    JSON.stringify({ name, parents: ['appDataFolder'] }),
    `\r\n${part(`Content-Type: ${type}`)}`,
    content,
    `\r\n--${boundary}--`,
  ])
  return request<DriveFile>(token, `${UPLOAD}?uploadType=multipart`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  })
}

export function upload(token: string, name: string, content: unknown): Promise<DriveFile> {
  return create(token, name, 'application/json', JSON.stringify(content))
}

export async function createGzip(token: string, name: string, content: unknown): Promise<DriveFile> {
  return create(token, name, 'application/gzip', await gzip(content))
}

export async function updateGzip(token: string, id: string, content: unknown) {
  await send(token, `${UPLOAD}/${id}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/gzip' },
    body: await gzip(content),
  })
}

export async function remove(token: string, id: string) {
  try {
    await send(token, `${API}/files/${id}`, { method: 'DELETE' })
  } catch (e) {
    if (!(e instanceof NotFoundError)) throw e
  }
}
