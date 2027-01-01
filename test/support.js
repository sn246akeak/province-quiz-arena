import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

export async function startArena(extra = {}) {
  const service = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: '0',
      HOST: '127.0.0.1',
      NODE_ENV: 'test',
      ARENA_DB: ':memory:',
      ARENA_PROXY_HOPS: '0',
      ARENA_LOCAL_PLAY: '1',
      ARENA_CLIENT_ORIGINS: '',
      ARENA_FRAME_ORIGINS: '',
      ROUND_MS: '12000',
      REVEAL_MS: '900',
      ...extra,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const end = once(service, 'exit')
  try {
    const line = await Promise.race([
      once(service.stdout, 'data').then(([chunk]) => chunk.toString()),
      end.then(() => {
        throw Error('Arena exited during startup')
      }),
    ])
    const port = Number(line.match(/Arena ready on (\d+)/)?.[1])
    if (!port) throw Error('Unexpected startup message: ' + line)
    return {
      port,
      origin: 'http://127.0.0.1:' + port,
      async stop() {
        service.kill()
        await end
      },
    }
  } catch (error) {
    service.kill()
    throw error
  }
}

export function launchBrowser() {
  const localChrome = join(process.env.ProgramFiles || '', 'Google', 'Chrome', 'Application', 'chrome.exe')
  const fallback =
    process.platform === 'win32' && !existsSync(chromium.executablePath()) && existsSync(localChrome)
  return chromium.launch({
    executablePath: process.env.ARENA_CHROMIUM || (fallback ? localChrome : undefined),
  })
}
