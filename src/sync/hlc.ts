let lastMs = 0
let counter = 0

const encode = (ms: number, c: number, device: string) =>
  `${String(ms).padStart(15, '0')}:${String(c).padStart(5, '0')}:${device}`

export function tick(device: string): string {
  const now = Date.now()
  if (now > lastMs) {
    lastMs = now
    counter = 0
  } else {
    counter++
  }
  return encode(lastMs, counter, device)
}

export function receive(hlc: string) {
  const [ms, c] = hlc.split(':').map(Number)
  if (ms > lastMs) {
    lastMs = ms
    counter = c
  } else if (ms === lastMs && c > counter) {
    counter = c
  }
}
