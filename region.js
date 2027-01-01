import { BlockList, isIP } from 'node:net'
import { IP2Region } from 'ip2region/node'
import { provinces } from './public/roster.js'

const privateNets = new BlockList()
for (const [address, size] of [
  ['127.0.0.0', 8],
  ['10.0.0.0', 8],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
  ['169.254.0.0', 16],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
]) {
  privateNets.addSubnet(address, size, isIP(address) === 4 ? 'ipv4' : 'ipv6')
}

const clean = (ip) => ip?.trim().replace(/^::ffff:(?=\d+\.)/i, '') || ''
let db
export function identifyRegion(req, hops = Number(process.env.ARENA_PROXY_HOPS || 0)) {
  // Only deployments behind a fixed, trusted proxy chain may use forwarded IPs.
  const via = Number.isSafeInteger(hops) && hops > 0
  const ip = clean(via ? req.headers['x-forwarded-for']?.split(',').at(-hops) : req.socket.remoteAddress)
  const version = isIP(ip)
  const unknown = { source: 'unknown', province: null }
  if (!version) return unknown
  if (privateNets.check(ip, version === 4 ? 'ipv4' : 'ipv6')) {
    // Public proxies often reach the origin via 127.0.0.1. Do not treat that as a verified region.
    if (
      via ||
      req.headers['x-forwarded-for'] ||
      req.headers['x-real-ip'] ||
      req.headers.forwarded ||
      process.env.ARENA_LOCAL_PLAY === '0'
    )
      return unknown
    return { source: 'local', province: null }
  }
  db ??= new IP2Region()
  const match = db.lookup(ip)
  const name = match?.subdivisions?.[0]?.name
  const province = match?.country?.code === 'CN' && provinces.find((p) => name?.startsWith(p))
  return province ? { source: 'ip', province } : unknown
}
