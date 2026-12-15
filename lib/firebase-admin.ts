import { createPrivateKey } from 'node:crypto'
import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

// Hosts store env values literally and phones mangle long pastes, so rebuild the PEM from its
// base64 body: this survives JSON quotes, "\n" escapes, line breaks turned into spaces, a pasted
// service-account JSON file, and missing BEGIN/END lines.
export function normalizePrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  let key = raw.trim()
  if (key.startsWith('{')) {
    try { key = String(JSON.parse(key).private_key ?? '') } catch {}
  }
  key = key.replace(/\\r|\\n/g, '\n').replace(/^["']+|["']+$/g, '')
  const pem = key.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/)
  const label = pem?.[1] ?? 'PRIVATE KEY'
  const body = (pem ? pem[2] : key.replace(/-----[A-Z ]+-----/g, '')).replace(/[^A-Za-z0-9+/=]/g, '')
  if (!body) return undefined
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join('\n')}\n-----END ${label}-----\n`
}

// Safe-to-share facts about the stored key (no key material) for the health check.
export function describePrivateKey(raw: string | undefined) {
  if (!raw) return { present: false }
  const normalized = normalizePrivateKey(raw) ?? ''
  const bodyChars = normalized.replace(/-----[A-Z ]+-----/g, '').replace(/\s/g, '').length
  return {
    present: true,
    storedLength: raw.length,
    hasBeginLine: /-----BEGIN [A-Z ]+-----/.test(raw),
    hasEndLine: /-----END [A-Z ]+-----/.test(raw),
    keyBodyChars: bodyChars,
    // A 2048-bit service-account key has about 1,620 base64 characters.
    looksTruncated: bodyChars < 1500,
  }
}

// Lazy singleton: initializes inside a request handler, not at import time, so `next build`
// works without env vars.
export function getDb(): Firestore {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim()
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim()
    const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY)
    if (!projectId || !clientEmail || !privateKey) {
      // On Firebase App Hosting the server already runs as the project's own account: no key needed.
      if (process.env.FIREBASE_CONFIG || process.env.K_SERVICE) { initializeApp(); return getFirestore() }
      throw new Error('FIREBASE_SETUP_MISSING')
    }
    try {
      createPrivateKey(privateKey)
    } catch {
      throw new Error(describePrivateKey(process.env.FIREBASE_PRIVATE_KEY).looksTruncated ? 'FIREBASE_KEY_TRUNCATED' : 'FIREBASE_KEY_UNREADABLE')
    }
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) })
  }
  return getFirestore()
}

// Turns Firebase failures into something the person setting up hosting can act on.
// Messages never include env values.
export function describeDbError(err: unknown): string {
  const e = err as { message?: string; code?: number | string }
  const msg = e?.message ?? String(err)
  if (msg === 'FIREBASE_SETUP_MISSING') return 'Server is missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY.'
  if (msg === 'FIREBASE_KEY_TRUNCATED') return "Server's FIREBASE_PRIVATE_KEY is cut off — only part of the key was pasted. Copy the whole private_key value (it ends with END PRIVATE KEY) into the server settings again, ideally from a computer."
  if (msg === 'FIREBASE_KEY_UNREADABLE' || /private key|PEM|DECODER|asn1/i.test(msg)) return "Server's FIREBASE_PRIVATE_KEY can't be read. Paste the private_key value from the service-account JSON again."
  if (e?.code === 5 || /NOT_FOUND/.test(msg)) return 'Firestore database not found. Create a Firestore database (Native mode) in the Firebase console for this project.'
  if (e?.code === 7 || /PERMISSION_DENIED/.test(msg)) return 'The service account is not allowed to use Firestore. Check FIREBASE_PROJECT_ID matches the service account’s project.'
  if (e?.code === 16 || /UNAUTHENTICATED|invalid_grant|invalid_client|Invalid JWT/i.test(msg)) return 'Firebase rejected the server credentials. Check FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are from the same, still-active service-account key.'
  return `Database error: ${msg.slice(0, 200)}`
}
