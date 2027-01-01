import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { zipSync, strToU8 } from 'fflate'
import { fighters, rules } from '../public/roster.js'
import { finishers } from '../public/finishers.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFile(join(root, file))
const json = (value) => JSON.stringify(value, null, 2) + '\n'

function endpoint(raw, allowPath = false) {
  const url = new URL(raw)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (!allowPath && url.pathname !== '/')
  )
    throw Error('Supply an HTTPS URL without credentials, query or fragment. Only loopback allows HTTP.')
  return allowPath ? url.href : url.origin
}

async function bundle(entry, options = {}) {
  const { outputFiles } = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'browser',
    target: 'es2018',
    format: 'iife',
    charset: 'utf8',
    legalComments: 'none',
    ...options,
  })
  return outputFiles[0].contents
}

async function emit(base, name, files) {
  const bytes = {}
  for (const [path, data] of Object.entries(files)) {
    const file = join(base, name, path)
    const value = await data
    bytes[path] = typeof value === 'string' ? strToU8(value) : new Uint8Array(value)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, bytes[path])
  }
  // Zip only this build's explicit file list. Never include project secrets, databases or IDE caches.
  const zip = zipSync(bytes, { level: 7 })
  await writeFile(join(base, name + '.zip'), zip)
  return { package: name, files: Object.keys(bytes).length, bytes: zip.length }
}

async function buildPreview(base, sheets, portraits) {
  // A portable, self-contained review page, kept outside all game packages.
  const images = {}
  const uri = (type, data) => 'data:image/' + type + ';base64,' + data.toString('base64')
  for (const [key, file] of Object.entries(sheets)) images[key] = uri('png', await file)
  const page = (await read('public/finishers.html')).toString()
  const logo = uri('svg+xml', await read('public/logo.svg'))
  const strip = uri('png', await portraits)
  const code = await bundle('public/preview.js', {
    minify: true,
    define: { ARENA_IMAGES: JSON.stringify(images) },
  })
  const offline = page
    .replaceAll('./logo.svg', logo)
    .replaceAll('./portraits.png', strip)
    .replace(
      /<script type="module" src="\.\/preview\.js"><\/script>/,
      () => '<script>' + Buffer.from(code).toString('utf8') + '</script>',
    )
  if (offline.includes('src="./preview.js"') || !offline.includes('data:image/png;base64,'))
    throw Error('Preview bundling failed')
  await mkdir(base, { recursive: true })
  await writeFile(join(base, 'finishers.html'), offline)
}

export async function buildPlatforms(base, env = {}) {
  const server = env.ARENA_SERVER_URL ? endpoint(env.ARENA_SERVER_URL) : ''
  const miniServer = server || 'http://127.0.0.1:3288'
  const share = env.ARENA_SHARE_URL ? endpoint(env.ARENA_SHARE_URL, true) : ''
  const appid = env.DOUYIN_APP_ID || ''
  if (appid && !/^tt[a-z0-9]{5,64}$/i.test(appid)) throw Error('Invalid DOUYIN_APP_ID')
  const sheets = Object.fromEntries(
    Object.values(fighters).map((f) => {
      const file = 'fighters/' + f.id + '.png'
      return [file, read('public/' + file)]
    }),
  )
  for (const { id } of Object.values(fighters)) {
    const file = 'finish/' + id + '.png'
    sheets[file] = read('public/' + file)
  }
  const portraits = read('public/portraits.png')
  await buildPreview(base, sheets, portraits)
  const canvas = {
    ...sheets,
    'portraits.png': portraits,
    'stage.png': read('platforms/canvas/stage.png'),
    'icons.png': read('platforms/canvas/icons.png'),
  }
  const clientConfig = { server, share, standalone: true }
  const h5 = {
    ...sheets,
    'portraits.png': portraits,
    'stage.webp': read('public/stage.webp'),
    'logo.svg': read('public/logo.svg'),
    'arena-ui.woff2': read('public/arena-ui.woff2'),
    'licenses/noto.txt': read('licenses/noto.txt'),
    'style.css': read('public/style.css'),
    'index.html': (await read('public/index.html')).toString().replace('type="module"', 'defer'),
    'app.js': bundle('public/app.js', {
      minify: true,
      plugins: [
        {
          name: 'arena-config',
          setup(b) {
            b.onLoad({ filter: /[\\/]public[\\/]config\.js$/ }, () => ({
              contents: 'export const config = ' + JSON.stringify(clientConfig),
              loader: 'js',
            }))
          },
        },
      ],
    }),
  }
  const douyin = {
    ...canvas,
    'licenses/noto.txt': read('licenses/noto.txt'),
    'game.js': bundle('platforms/douyin/main.js', {
      minify: true,
      define: { ARENA_CONFIG: JSON.stringify({ server: miniServer, share: share || miniServer + '/' }) },
    }),
    'game.json': json({
      deviceOrientation: 'portrait',
      networkTimeout: { request: 10000, connectSocket: 10000 },
    }),
    'project.config.json': json({
      projectname: 'province-quiz-arena',
      appid,
      compileType: 'game',
      setting: { es6: true, minified: false },
    }),
  }
  const craft = {
    ...Object.fromEntries(Object.entries(canvas).map(([path, data]) => ['assets/' + path, data])),
    'licenses/noto.txt': read('licenses/noto.txt'),
    'README.md': read('platforms/craft/README.md'),
    'roster.json': json({ rules, fighters: Object.values(fighters), finishers }),
    'canvas-client.txt': bundle('platforms/craft/client.js', { globalName: 'ArenaClient' }),
    'judge/room-authority.txt': bundle('platforms/craft/authority.js', { globalName: 'ArenaJudge' }),
    'judge/questions.json': read('data/questions.json'),
  }
  for (const name of ['area.txt', 'idioms-license', 'jieba-license', 'opencc.txt', 'poems-license'])
    craft['licenses/' + name + (name.endsWith('.txt') ? '' : '.txt')] = read('licenses/' + name)
  return Promise.all([emit(base, 'h5', h5), emit(base, 'douyin', douyin), emit(base, 'craft', craft)])
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.env.ARENA_SERVER_URL)
    console.info(
      'Local build: H5 uses its own origin, Douyin uses http://127.0.0.1:3288. Rebuild with ARENA_SERVER_URL before deployment.',
    )
  if (!process.env.DOUYIN_APP_ID)
    console.info('Douyin project has no AppID. Configure it in the IDE or via DOUYIN_APP_ID.')
  console.table(await buildPlatforms(join(root, 'dist'), process.env))
}
