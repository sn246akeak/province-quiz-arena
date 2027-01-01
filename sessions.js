import { randomBytes } from 'node:crypto'

const guestId = () => randomBytes(24).toString('hex')
const cookie = (req) => req.headers.cookie?.match(/(?:^|;\s*)arena=([0-9a-f]{48})(?:;|$)/)?.[1]
const bearer = (req) => req.headers.authorization?.match(/^Bearer ([0-9a-f]{48})$/)?.[1]
const sameSite = (req) => {
  const origin = req.headers.origin
  return origin === 'https://' + req.headers.host || origin === 'http://' + req.headers.host
}

function origins(raw) {
  return new Set(
    (raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((value) => {
        const url = new URL(value)
        if (
          !/^https?:$/.test(url.protocol) ||
          url.origin !== value.replace(/\/$/, '') ||
          url.hostname.includes('*')
        )
          throw Error('Expected an explicit http(s) origin. Received ' + value)
        return url.origin
      }),
  )
}

export function setGuestCookie(req, res) {
  if (cookie(req)) return
  const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https'
  res.setHeader(
    'Set-Cookie',
    'arena=' + guestId() + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' + (secure ? '; Secure' : ''),
  )
}

// Embedded H5 and native clients keep a separate anonymous identity. Cookie identities
// never cross origins. A short-lived single-use ticket is sent as a WS subprotocol,
// so neither identity nor ticket is written into URLs, invites or access logs.
export function clientSessions(hasProfile) {
  const allowed = origins(process.env.ARENA_CLIENT_ORIGINS)
  const frames = origins(process.env.ARENA_FRAME_ORIGINS)
  const tickets = new Map()
  const permitted = (req) => !req.headers.origin || sameSite(req) || allowed.has(req.headers.origin)
  const lifetime = 30_000
  setInterval(() => {
    for (const [key, ticket] of tickets) {
      if (ticket.until > Date.now()) break
      tickets.delete(key)
    }
  }, lifetime).unref()
  return {
    frameAncestors: ["'self'", ...frames].join(' '),
    issue(req, res) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Vary', 'Origin')
      if (!permitted(req)) return res.writeHead(403).end()
      if (req.headers.origin) res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
      if (req.method === 'OPTIONS') {
        res
          .writeHead(204, {
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Max-Age': '600',
          })
          .end()
        return
      }
      if (req.method !== 'POST') return res.writeHead(405).end()
      if (tickets.size >= 10000) return res.writeHead(503).end()
      const old = bearer(req)
      const id = old && hasProfile(old) ? old : guestId()
      const key = guestId()
      tickets.set(key, { id, until: Date.now() + lifetime, origin: req.headers.origin })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ id, ticket: key }))
    },
    identify(req) {
      const path = req.url.split('?')[0]
      if (path === '/') return sameSite(req) ? cookie(req) : undefined
      if (path !== '/client' || !permitted(req)) return
      const key = req.headers['sec-websocket-protocol']?.match(/^arena\.v1,\s*ticket\.([0-9a-f]{48})$/)?.[1]
      const entry = tickets.get(key)
      if (!entry || entry.until <= Date.now() || entry.origin !== req.headers.origin) return
      tickets.delete(key)
      return entry.id
    },
  }
}
