// Record the exact local game renderer at fixed times. FFmpeg is needed only for this optional export.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from '../test/support.js'
import { finishDuration } from '../public/finishers.js'

const browser = await launchBrowser()
const fps = 48
const width = 720,
  height = 1280
const target = 'dist/finishers-demo.mp4'
const ffmpeg = spawn(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'png',
    '-i',
    'pipe:0',
    '-an',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    target,
  ],
  { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
)
let failure
ffmpeg.stdin.on('error', (e) => (failure = e))
const done = once(ffmpeg, 'close').catch((e) => {
  failure = e
  return [1]
})
try {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  await p.goto(pathToFileURL('dist/finishers.html').href + '#sh')
  await p.addStyleTag({ content: 'body{display:block} header,footer,aside{display:none} main{height:100%}' })
  await p.waitForFunction(() => document.querySelector('canvas').height === 1280)
  for (const [key, label] of [
    ['sh', '上海'],
    ['ha', '河南'],
    ['ln', '辽宁'],
    ['bj', '北京'],
  ]) {
    await p.evaluate((value) => {
      location.hash = value
    }, key)
    await p.waitForFunction(
      (label) => document.querySelector('canvas').getAttribute('aria-label')?.startsWith(label),
      label,
    )
    for (let frame = 0; frame < (finishDuration * fps) / 1000; frame++) {
      if (failure) throw failure
      const encoded = await p.evaluate(
        (ms) => {
          const seek = document.querySelector('#seek')
          seek.value = ms
          seek.dispatchEvent(new Event('input'))
          return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
        },
        Math.round((1000 * frame) / fps),
      )
      if (!ffmpeg.stdin.write(Buffer.from(encoded, 'base64'))) await once(ffmpeg.stdin, 'drain')
    }
    console.log('Recorded ' + label)
  }
} finally {
  ffmpeg.stdin.end()
  await browser.close()
}
const [exit] = await done
if (failure) throw failure
if (exit !== 0) throw Error('Video export failed')
console.log('Wrote ' + target)
