import { randomBytes } from 'node:crypto'

// Logs in to GHIN the way a freshly installed GHIN app does: register a new Firebase installation
// (a new device id) to get a session token, then send the golfer login with it. The GHIN client
// library reuses one built-in device id for every login, which GHIN started rejecting
// ("Invalid token"); a fresh id per login avoids that.
const INSTALLATIONS_URL = 'https://firebaseinstallations.googleapis.com/v1/projects/ghin-mobile-app/installations'
const GHIN_WEB_API_KEY = 'AIzaSyBxgTOAWxiud0HuaE5tN-5NTlzFnrtyz-I'
const GHIN_WEB_APP_ID = '1:884417644529:web:47fb315bc6c70242f72650'
const LOGIN_URL = 'https://api2.ghin.com/api/v1/golfer_login.json'
const HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Safari/537.36',
}

// A Firebase installation id: 22 base64url characters whose first four bits are 0111.
function newInstallationId(): string {
  const bytes = randomBytes(17)
  bytes[0] = 0b01110000 | (bytes[0] & 0x0f)
  return bytes.toString('base64url').slice(0, 22)
}

export type GhinLogin = { ok: true; token: string } | { ok: false; step: 'session' | 'login'; status: number | null; said: string }

export async function ghinLogin(email: string, password: string): Promise<GhinLogin> {
  let sessionToken: string
  try {
    const res = await fetch(INSTALLATIONS_URL, {
      method: 'POST',
      headers: { ...HEADERS, 'x-goog-api-key': GHIN_WEB_API_KEY },
      body: JSON.stringify({ fid: newInstallationId(), appId: GHIN_WEB_APP_ID, authVersion: 'FIS_v2', sdkVersion: 'w:0.5.7' }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok || !body?.authToken?.token) return { ok: false, step: 'session', status: res.status, said: JSON.stringify(body).slice(0, 300) }
    sessionToken = body.authToken.token
  } catch (e) {
    return { ok: false, step: 'session', status: null, said: String(e).slice(0, 300) }
  }
  try {
    const res = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ token: sessionToken, user: { email_or_ghin: email, password } }),
    })
    const body = await res.json().catch(() => ({}))
    const token = body?.golfer_user?.golfer_user_token ?? body?.token
    if (!res.ok || !token) return { ok: false, step: 'login', status: res.status, said: JSON.stringify(body).slice(0, 300) }
    return { ok: true, token }
  } catch (e) {
    return { ok: false, step: 'login', status: null, said: String(e).slice(0, 300) }
  }
}

// Seconds until a JWT expires (negative if expired or unreadable).
export function tokenSecondsLeft(token: string | undefined): number {
  if (!token) return -1
  try {
    const exp = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp
    return typeof exp === 'number' ? exp - Date.now() / 1000 : -1
  } catch {
    return -1
  }
}
