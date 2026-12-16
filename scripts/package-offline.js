'use strict';

const { cpSync, createReadStream, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { createGzip } = require('zlib');
const tar = require('tar-stream');

const root = path.resolve(__dirname, '..');
const rootManifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const outputDir = path.join(root, 'release/ultra-offline');
const tarball = path.join(root, 'release', `mock-service-cli-ultra-offline-${rootManifest.version}.tgz`);
const runtimeDependencies = ['archiver', 'chokidar', 'iconv-lite', 'nodemon', '7zip-bin', 'node-unrar-js'];
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function fail(message) {
  throw new Error(`Offline ultra package failed: ${message}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) fail(result.error.message);
  if (result.status !== 0) fail(`${command} ${args.join(' ')} exited with ${result.status}`);
}

function installedVersion(name) {
  const manifest = JSON.parse(readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8'));
  return `^${manifest.version}`;
}

function createManifest() {
  const dependencies = Object.fromEntries(runtimeDependencies.map(name => [name, installedVersion(name)]));
  return {
    name: 'mock-service-cli-ultra-offline',
    version: rootManifest.version,
    description: `${rootManifest.description} (offline ultra package)`,
    main: rootManifest.main,
    bin: rootManifest.bin,
    files: ['bin', 'dist', 'docs/static-server.config.example.json', 'docs/api-client.md', 'README.md', 'LICENSE'],
    engines: rootManifest.engines,
    author: rootManifest.author,
    keywords: rootManifest.keywords,
    repository: rootManifest.repository,
    license: rootManifest.license,
    homepage: rootManifest.homepage,
    bugs: rootManifest.bugs,
    dependencies
  };
}

function copy(relativePath) {
  const source = path.join(root, relativePath);
  if (!existsSync(source)) return;
  cpSync(source, path.join(outputDir, relativePath), { recursive: true });
}

function shouldSkip(relativePath) {
  const normalized = relativePath.split(path.sep).join('/');
  return (
    normalized.endsWith('/.package-lock.json') ||
    normalized === '.package-lock.json' ||
    normalized.endsWith('/node_modules/.bin') ||
    normalized.includes('/node_modules/.bin/')
  );
}

function addDirectory(pack, directory, prefix = '') {
  return new Promise((resolve, reject) => {
    let pending = 0;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const entries = readdirSync(directory).sort();
    if (!entries.length && prefix) {
      pack.entry({ name: `package/${prefix.replace(/\\/g, '/')}/`, type: 'directory', mode: 0o755 }, error => {
        if (error) reject(error);
        else finish();
      });
      return;
    }
    entries.forEach(name => {
      const relativePath = path.join(prefix, name);
      if (shouldSkip(relativePath)) return;
      const absolutePath = path.join(directory, name);
      const stat = lstatSync(absolutePath);
      const entryName = `package/${relativePath.split(path.sep).join('/')}`;
      if (stat.isDirectory()) {
        pending++;
        pack.entry({ name: `${entryName}/`, type: 'directory', mode: stat.mode & 0o777 }, error => {
          if (error) return reject(error);
          addDirectory(pack, absolutePath, relativePath)
            .catch(reject)
            .finally(() => {
              pending--;
              if (!pending) finish();
            });
        });
      } else if (stat.isSymbolicLink()) {
        const link = require('fs').readlinkSync(absolutePath);
        pack.entry({ name: entryName, type: 'symlink', linkname: link, mode: 0o777 }, error => {
          if (error) reject(error);
        });
      } else if (stat.isFile()) {
        pending++;
        const entry = pack.entry({ name: entryName, type: 'file', mode: stat.mode & 0o777, size: stat.size });
        const stream = createReadStream(absolutePath);
        stream.on('error', reject);
        stream.on('end', () => {
          pending--;
          if (!pending) finish();
        });
        stream.pipe(entry);
      }
    });
    if (!pending) finish();
  });
}

async function createTarball() {
  if (existsSync(tarball)) rmSync(tarball, { force: true });
  mkdirSync(path.dirname(tarball), { recursive: true });
  await new Promise((resolve, reject) => {
    const pack = tar.pack();
    const gzip = createGzip({ level: 9 });
    const output = require('fs').createWriteStream(tarball);
    output.on('error', reject);
    output.on('finish', resolve);
    gzip.on('error', reject);
    gzip.pipe(output);
    pack.pipe(gzip);
    addDirectory(pack, outputDir)
      .then(() => pack.finalize())
      .catch(reject);
  });
}

async function main() {
  run(process.execPath, [path.join(root, 'scripts/build.js'), '--edition=ultra']);
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  ['bin', 'dist', 'README.md', 'LICENSE', 'docs/static-server.config.example.json', 'docs/api-client.md'].forEach(copy);

  const installManifest = createManifest();
  writeFileSync(path.join(outputDir, 'package.json'), `${JSON.stringify(installManifest, null, 2)}\n`);
  run(npm, ['install', '--omit=dev', '--omit=optional', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: outputDir
  });

  rmSync(path.join(outputDir, 'package-lock.json'), { force: true });
  const finalManifest = { ...installManifest, dependencies: {} };
  writeFileSync(path.join(outputDir, 'package.json'), `${JSON.stringify(finalManifest, null, 2)}\n`);

  await createTarball();
  const size = statSync(tarball).size;
  console.log(`Prepared ${path.relative(root, tarball)} (${(size / 1048576).toFixed(2)} MB)`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
