import { lstat, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { dirname, resolve, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(join(project, 'game-runtime.json'), 'utf8'));
const directory = process.argv[2] ? resolve(process.argv[2]) : resolve(project, manifest.root);
if (process.argv.length > 3) throw new Error('Usage: refresh-runtime.mjs [runtime-directory]');
const info = await lstat(directory);
if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Runtime must be a real directory');
const releasePath = join(directory, 'release.json');
if (!(await lstat(releasePath)).isFile()) throw new Error('Release must be a regular file');
const previous = await readFile(releasePath, 'utf8');
const release = JSON.parse(previous);
if (!release.files || typeof release.files !== 'object' || Array.isArray(release.files) || !Object.keys(release.files).length) {
  throw new Error('Release must list its runtime files');
}
const files = {};
for (const name of Object.keys(release.files).sort()) {
  const parts = name.split('/');
  if (parts.some(part => !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part)) || name === 'release.json') {
    throw new Error(`Invalid runtime filename: ${name}`);
  }
  let path = directory;
  for (const [index, part] of parts.entries()) {
    path = join(path, part);
    const entry = await lstat(path);
    if (entry.isSymbolicLink() || (index === parts.length - 1 ? !entry.isFile() : !entry.isDirectory())) {
      throw new Error(`Runtime must contain regular files and directories without links: ${name}`);
    }
  }
  files[name] = createHash('sha256').update(await readFile(path)).digest('hex');
}
const changed = Object.keys(files).some(name => files[name] !== release.files[name]);
if (changed) {
  release.files = files;
  delete release.sourceRevision;
  delete release.sourceDigest;
  const temporary = `${releasePath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify(release, null, 2)}\n`, { flag: 'wx' });
    if (await readFile(releasePath, 'utf8') !== previous) throw new Error('Release changed during refresh');
    await rename(temporary, releasePath);
  } finally {
    await rm(temporary, { force: true });
  }
}
const location = relative(project, directory);
console.log(`[runtime] ${changed ? 'refreshed' : 'unchanged'}: ${isAbsolute(location) ? directory : location}`);
