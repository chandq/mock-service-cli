const test = require('tap').test;
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const net = require('net');

const node = process.execPath;
const root = path.resolve(__dirname, '..');
const { createArchiveFile } = require('../src/lib/archiveTask');

function isCoverageMode() {
  return Boolean(process.env.NYC_CONFIG || process.env.NYC_PROCESS_ID || process.env.NYC_PROCESSINFO_EXTERNAL_ID);
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForExplorer(baseUrl, child, output, options) {
  const startTime = Date.now();
  let lastError;

  while (Date.now() - startTime < 5000) {
    try {
      const response = await fetch(`${baseUrl}/__api/list?path=%2F`, options);
      if (response.ok) {
        return response.json();
      }
      lastError = new Error(`Unexpected status ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    if (child.exitCode !== null && output.value) {
      lastError = new Error(output.value);
    }

    await new Promise(resolve => setTimeout(resolve, 100));
  }

  throw lastError || new Error('File explorer did not start');
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(data.error || `Unexpected status ${response.status}`);
  }

  return data;
}

function stopCliProcess(child) {
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, 'SIGTERM');
    } else {
      child.kill('SIGTERM');
    }
  } catch (error) {
    // The CLI parent may exit after spawning the server; the process group cleanup is best effort.
  }
}

function stopParent(child) {
  return new Promise(resolve => {
    let settled = false;
    let forceKillTimer;
    const finish = forced => {
      if (settled) return;
      settled = true;
      clearTimeout(forceKillTimer);
      resolve({ forced });
    };
    child.once('exit', () => finish(false));
    child.kill('SIGINT');
    forceKillTimer = setTimeout(() => {
      const forced = child.exitCode === null;
      if (forced) child.kill('SIGKILL');
      finish(forced);
    }, 1000);
  });
}

async function waitForPortRelease(port) {
  let lastError;
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      await new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => server.close(resolve));
      });
      return;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  }
  throw lastError || new Error(`Port ${port} was not released`);
}

function getCliEnv() {
  const env = { ...process.env };

  delete env.NODE_OPTIONS;
  Object.keys(env).forEach(key => {
    if (key === 'TAP' || key.startsWith('TAP_') || key.startsWith('NYC_')) {
      delete env[key];
    }
  });

  return env;
}

function startExplorer(entryFile, tempDir, port, editMode, authPassword) {
  const output = { value: '' };
  const args = [entryFile, '-e', tempDir, '-p', String(port), '-s'];
  if (editMode) args.push('--edit');
  if (authPassword) args.push(`--auth=${authPassword}`);
  const child = spawn(node, args, {
    cwd: root,
    detached: process.platform !== 'win32',
    env: getCliEnv(),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', chunk => {
    output.value += chunk.toString();
  });
  child.stderr.on('data', chunk => {
    output.value += chunk.toString();
  });
  return { child, output };
}

async function assertExplorerParentShutdown(t, entryFile) {
  if (process.platform === 'win32') {
    t.skip('child.kill(SIGINT) does not generate a Windows console Ctrl+C event');
    return;
  }
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-explorer-shutdown-'));
  const port = await getFreePort();
  const { child, output } = startExplorer(entryFile, tempDir, port, false);

  try {
    await waitForExplorer(`http://127.0.0.1:${port}`, child, output);
    const result = await stopParent(child);
    t.notOk(result.forced, `${entryFile} exits gracefully after Ctrl+C`);
    await waitForPortRelease(port);
    t.pass(`${entryFile} releases the explorer port after Ctrl+C`);
  } finally {
    if (child.exitCode === null) stopCliProcess(child);
    rmSync(tempDir, { recursive: true, force: true });
  }
}

async function uploadFiles(baseUrl, files, password) {
  const formData = new FormData();
  formData.append('parentPath', '/');
  files.forEach(({ name, content }) => formData.append('files', new Blob([content]), name));
  const response = await fetch(`${baseUrl}/__api/upload`, {
    method: 'POST',
    headers: password ? { 'X-File-Explorer-Password': password } : undefined,
    body: formData
  });
  return { response, data: await response.json() };
}

async function assertFileExplorerCli(t, entryFile) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-entry-'));
  const marker = 'source-debug.txt';
  const binaryMarker = 'source-binary.bin';
  writeFileSync(path.join(tempDir, marker), 'ok');
  writeFileSync(path.join(tempDir, binaryMarker), Buffer.from([0, 255, 1, 0, 128, 64, 10]));
  await createArchiveFile({
    sourcePaths: [path.join(tempDir, marker)],
    destinationPath: tempDir,
    name: 'B6%20',
    format: 'zip',
    job: { progress: { processedEntries: 0, totalEntries: 0 }, cancelled: false, child: null, archive: null }
  });

  const port = await getFreePort();
  const { child, output } = startExplorer(entryFile, tempDir, port, true);

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    let data = await waitForExplorer(baseUrl, child, output);
    t.ok(
      data.files.some(file => file.name === marker),
      `${entryFile} can start file explorer`
    );

    const percentPreview = await requestJson(
      `${baseUrl}/__api/archive/preview?path=${encodeURIComponent('/B6%20.zip')}`
    );
    t.equal(percentPreview.totalEntries, 1, `${entryFile} previews archives whose names contain literal percent escapes`);

    const html = await fetch(baseUrl).then(response => response.text());
    t.match(html, /<body class="editing">/, `${entryFile} renders the edit toolbar in the first paint`);
    t.match(html, /<script src="\/archive-preview\.js"><\/script>/, `${entryFile} loads the archive tree renderer`);
    const previewScript = await fetch(`${baseUrl}/archive-preview.js`);
    t.equal(previewScript.status, 200, `${entryFile} serves the archive tree renderer`);
    t.match(await previewScript.text(), /ArchivePreview/, `${entryFile} serves the archive tree renderer bundle`);
    t.match(
      html,
      /favicon-file-explorer\.svg\?instance=/,
      `${entryFile} declares a cache-busted file explorer tab icon`
    );
    const faviconResponse = await fetch(`${baseUrl}/favicon-file-explorer.svg`);
    t.equal(faviconResponse.status, 200, `${entryFile} serves the file explorer tab icon`);
    t.equal(faviconResponse.headers.get('cache-control'), 'no-store', `${entryFile} prevents stale favicon caching`);
    t.notOk(html.includes('id="editModeToggle"'), `${entryFile} does not expose an edit mode toggle`);
    t.ok(html.includes('edit-only'), `${entryFile} marks edit-only controls`);
    t.ok(html.includes('virtual-content'), `${entryFile} includes virtualized file rendering`);
    t.ok(html.includes('id="icon-folder"'), `${entryFile} defines a reusable folder icon`);
    t.ok(html.includes("use.setAttribute('href', iconInfo.symbol)"), `${entryFile} reuses the file icon with <use>`);
    t.ok(html.includes('more-actions-btn'), `${entryFile} uses a compact action menu in list view`);
    t.ok(html.includes('positionVirtualItem'), `${entryFile} positions reusable virtual items by their file index`);
    t.notOk(html.includes('will-change: transform'), `${entryFile} avoids an oversized composited virtual layer`);
    t.ok(html.includes('renderedItems: new Map()'), `${entryFile} only updates files entering the virtual window`);
    t.ok(html.includes('freeItems: []'), `${entryFile} reuses items released at virtual window boundaries`);
    t.ok(html.includes('download=1'), `${entryFile} uses the raw download endpoint`);
    t.ok(html.includes("window.addEventListener('pageshow'"), `${entryFile} restores explorer state from bfcache`);
    t.ok(html.includes('event.persisted'), `${entryFile} only restores after a persisted page lifecycle event`);
    t.ok(html.includes('createUploadBatches'), `${entryFile} batches folder uploads in the browser`);
    t.ok(html.includes('MAX_UPLOAD_BATCH_FILE_COUNT = 500'), `${entryFile} batches folder uploads by file count`);
    t.ok(html.includes('MAX_UPLOAD_FILE_SIZE = 10 * 1024 * 1024 * 1024'), `${entryFile} allows large LAN upload files`);

    const downloadResponse = await fetch(`${baseUrl}/__api/file?path=%2F${binaryMarker}&download=1`);
    t.equal(downloadResponse.status, 200, `${entryFile} serves explicit downloads`);
    t.match(
      downloadResponse.headers.get('content-disposition'),
      /attachment/,
      `${entryFile} marks explicit downloads as attachments`
    );
    t.same(
      Buffer.from(await downloadResponse.arrayBuffer()),
      readFileSync(path.join(tempDir, binaryMarker)),
      `${entryFile} streams binary downloads without text conversion`
    );

    const config = await requestJson(`${baseUrl}/__api/config`);
    t.equal(config.editMode, true, `${entryFile} enables edits with --edit`);
    t.match(config.rootId, /^[a-f0-9]{64}$/, `${entryFile} scopes saved navigation to its explorer root`);

    if (process.platform !== 'win32') {
      const externalDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-external-'));
      try {
        symlinkSync(externalDir, path.join(tempDir, 'outside-link'));
        const blockedResponse = await fetch(`${baseUrl}/__api/list?path=%2Foutside-link`);
        t.equal(blockedResponse.status, 403, `${entryFile} blocks symlinks outside the explorer root`);
      } finally {
        rmSync(externalDir, { recursive: true, force: true });
      }
    }

    await requestJson(`${baseUrl}/__api/path`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentPath: '/', name: 'new-folder', type: 'directory' })
    });
    t.ok(existsSync(path.join(tempDir, 'new-folder')), `${entryFile} can create directory`);

    await requestJson(`${baseUrl}/__api/path`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentPath: '/', name: 'new-file.txt', type: 'file' })
    });
    t.ok(existsSync(path.join(tempDir, 'new-file.txt')), `${entryFile} can create file`);

    await requestJson(`${baseUrl}/__api/path`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '/new-file.txt', name: 'renamed-file.txt' })
    });
    t.ok(existsSync(path.join(tempDir, 'renamed-file.txt')), `${entryFile} can rename file`);

    await requestJson(`${baseUrl}/__api/paths`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths: ['/new-folder', '/renamed-file.txt'] })
    });
    t.notOk(existsSync(path.join(tempDir, 'new-folder')), `${entryFile} can batch delete directory`);
    t.notOk(existsSync(path.join(tempDir, 'renamed-file.txt')), `${entryFile} can batch delete file`);

    data = await requestJson(`${baseUrl}/__api/list?path=%2F`);
    t.notOk(
      data.files.some(file => file.name === 'new-folder'),
      `${entryFile} refresh data excludes deleted paths`
    );
  } finally {
    stopCliProcess(child);
    rmSync(tempDir, { recursive: true, force: true });
  }
}

async function assertReadOnlyFileExplorerCli(t, entryFile) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-readonly-'));
  const port = await getFreePort();
  const { child, output } = startExplorer(entryFile, tempDir, port, false);
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await waitForExplorer(baseUrl, child, output);
    const config = await requestJson(`${baseUrl}/__api/config`);
    t.equal(config.editMode, false, `${entryFile} is read-only by default`);

    const page = await fetch(baseUrl).then(response => response.text());
    t.notMatch(page, /<body class="editing">/, `${entryFile} keeps the read-only toolbar first paint`);

    const response = await fetch(`${baseUrl}/__api/path`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentPath: '/', name: 'blocked.txt', type: 'file' })
    });
    t.equal(response.status, 403, `${entryFile} rejects writes without --edit`);
    t.notOk(existsSync(path.join(tempDir, 'blocked.txt')), `${entryFile} does not write in read-only mode`);
  } finally {
    stopCliProcess(child);
    rmSync(tempDir, { recursive: true, force: true });
  }
}

async function assertAuthenticatedExplorerCli(t, entryFile) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-auth-'));
  const port = await getFreePort();
  const password = 'test-password';
  const { child, output } = startExplorer(entryFile, tempDir, port, true, password);
  const baseUrl = `http://127.0.0.1:${port}`;
  const authHeaders = { 'X-File-Explorer-Password': password };

  try {
    await waitForExplorer(baseUrl, child, output, { headers: authHeaders });
    const loginResponse = await fetch(`${baseUrl}/__login`);
    t.equal(loginResponse.status, 200, `${entryFile} serves the login page`);
    const loginHtml = await loginResponse.text();
    t.match(loginHtml, /访问密码/, `${entryFile} login page asks for a password`);
    t.notMatch(loginHtml, /class="editing"/, `${entryFile} login page never renders the edit toolbar`);
    t.match(loginHtml, /favicon-file-explorer-login\.svg\?instance=/, `${entryFile} cache-busts the login tab icon`);

    const unauthenticatedResponse = await fetch(`${baseUrl}/__api/list?path=%2F`);
    t.equal(unauthenticatedResponse.status, 401, `${entryFile} protects explorer APIs`);
    const invalidResponse = await fetch(`${baseUrl}/__api/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' })
    });
    t.equal(invalidResponse.status, 401, `${entryFile} rejects an invalid password`);

    const config = await requestJson(`${baseUrl}/__api/config`, { headers: authHeaders });
    t.equal(config.authEnabled, true, `${entryFile} reports that authentication is enabled`);

    const firstUpload = await uploadFiles(
      baseUrl,
      [
        { name: 'first.txt', content: 'first' },
        { name: 'folder/second.txt', content: 'second' }
      ],
      password
    );
    t.equal(firstUpload.response.status, 200, `${entryFile} accepts authenticated multipart uploads`);
    t.equal(firstUpload.data.uploaded.length, 2, `${entryFile} reports uploaded files`);
    t.equal(
      readFileSync(path.join(tempDir, 'folder', 'second.txt'), 'utf8'),
      'second',
      `${entryFile} preserves upload folders`
    );

    const unicodeUpload = await uploadFiles(
      baseUrl,
      [
        { name: '中文文件.txt', content: 'unicode' },
        { name: '中文目录/中文子文件.txt', content: 'nested-unicode' }
      ],
      password
    );
    t.equal(unicodeUpload.response.status, 200, `${entryFile} accepts Chinese upload filenames`);
    t.same(
      unicodeUpload.data.uploaded.map(item => item.name),
      ['中文文件.txt', '中文目录/中文子文件.txt'],
      `${entryFile} reports decoded Chinese upload names`
    );
    t.equal(
      readFileSync(path.join(tempDir, '中文目录', '中文子文件.txt'), 'utf8'),
      'nested-unicode',
      `${entryFile} writes Chinese upload paths`
    );

    const gbkBoundary = '----mock-service-cli-gbk-filename';
    const gbkFilename = Buffer.from([190, 201, 176, 230, 206, 196, 188, 254, 46, 116, 120, 116]);
    const gbkBody = Buffer.concat([
      Buffer.from(`--${gbkBoundary}\r\nContent-Disposition: form-data; name="parentPath"\r\n\r\n/\r\n`),
      Buffer.from(`--${gbkBoundary}\r\nContent-Disposition: form-data; name="files"; filename="`),
      gbkFilename,
      Buffer.from(`"\r\nContent-Type: text/plain\r\n\r\nlegacy-gbk\r\n`),
      Buffer.from(`--${gbkBoundary}--\r\n`)
    ]);
    const gbkUpload = await fetch(`${baseUrl}/__api/upload`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': `multipart/form-data; boundary=${gbkBoundary}` },
      body: gbkBody
    });
    const gbkData = await gbkUpload.json();
    t.equal(gbkUpload.status, 200, `${entryFile} accepts legacy GBK upload filenames`);
    t.equal(gbkData.uploaded[0].name, '旧版文件.txt', `${entryFile} decodes GBK upload filenames`);
    t.equal(readFileSync(path.join(tempDir, '旧版文件.txt'), 'utf8'), 'legacy-gbk', `${entryFile} writes the decoded GBK name`);

    const partialUpload = await uploadFiles(
      baseUrl,
      [
        { name: 'first.txt', content: 'replacement' },
        { name: 'different.txt', content: 'different' }
      ],
      password
    );
    t.equal(partialUpload.response.status, 207, `${entryFile} reports upload conflicts without rejecting other files`);
    t.equal(partialUpload.data.uploaded.length, 1, `${entryFile} uploads non-conflicting files`);
    t.equal(partialUpload.data.failed.length, 1, `${entryFile} reports conflicting files`);
    t.equal(
      readFileSync(path.join(tempDir, 'first.txt'), 'utf8'),
      'first',
      `${entryFile} never overwrites existing files`
    );

    const hundredFiles = Array.from({ length: 100 }, (_, index) => ({
      name: `bulk/file-${index}.txt`,
      content: String(index)
    }));
    const bulkUpload = await uploadFiles(baseUrl, hundredFiles, password);
    t.equal(bulkUpload.response.status, 200, `${entryFile} accepts a multi-file upload batch`);
    t.equal(bulkUpload.data.uploaded.length, 100, `${entryFile} processes every file in a multi-file upload batch`);

    const overLimitUpload = await uploadFiles(
      baseUrl,
      Array.from({ length: 1001 }, (_, index) => ({ name: `over-limit/file-${index}.txt`, content: String(index) })),
      password
    );
    t.equal(overLimitUpload.response.status, 413, `${entryFile} rejects requests exceeding the 1,000-file server limit`);
  } finally {
    stopCliProcess(child);
    rmSync(tempDir, { recursive: true, force: true });
  }
}

async function assertJsonToolCli(t, entryFile) {
  const port = await getFreePort();
  const output = { value: '' };
  const child = spawn(node, [entryFile, '-j', '-p', String(port), '-s'], {
    cwd: root,
    detached: process.platform !== 'win32',
    env: getCliEnv(),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', chunk => {
    output.value += chunk.toString();
  });
  child.stderr.on('data', chunk => {
    output.value += chunk.toString();
  });

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    let response;
    let lastError;
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        response = await fetch(baseUrl);
        if (response.ok) break;
      } catch (error) {
        lastError = error;
      }
      if (child.exitCode !== null) throw new Error(output.value || 'JSON tool exited early');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (!response || !response.ok) throw lastError || new Error('JSON tool did not start');

    const html = await response.text();
    t.match(html, /JSON Studio/, `${entryFile} starts the JSON tool`);
    t.match(html, /\/app\.js/, `${entryFile} loads the JSON tool bundle`);
    const script = await fetch(`${baseUrl}/app.js`);
    t.equal(script.status, 200, `${entryFile} serves the JSON tool bundle`);
    t.match(script.headers.get('content-security-policy') || '', /script-src 'self'/, `${entryFile} serves a CSP`);

    const mixed = spawnSync(node, [entryFile, '-j', '-e', root], { env: getCliEnv(), encoding: 'utf8' });
    t.notEqual(mixed.status, 0, `${entryFile} rejects --json-tool with --explorer`);
    t.match(mixed.stderr, /cannot be combined/, `${entryFile} explains the JSON tool mode conflict`);

    const help = spawnSync(node, [entryFile, '--help'], { env: getCliEnv(), encoding: 'utf8' });
    t.match(help.stdout, /--json-tool/, `${entryFile} documents --json-tool in help`);
  } finally {
    stopCliProcess(child);
    if (child.exitCode === null) {
      await new Promise(resolve => {
        const timer = setTimeout(resolve, 1500);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }
}

async function assertArchiveCli(t, entryFile) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'mock-service-cli-archive-cli-'));
  const outputDir = path.join(tempDir, 'out');
  const extractDir = path.join(tempDir, 'extracted');
  mkdirSync(outputDir);
  mkdirSync(extractDir);
  writeFileSync(path.join(tempDir, '中文文件.txt'), 'archive-cli');
  const run = args =>
    spawnSync(node, [entryFile, ...args], { cwd: tempDir, env: getCliEnv(), encoding: 'utf8' });

  try {
    const create = run(['-c', '中文文件.txt', '--out', outputDir]);
    t.equal(create.status, 0, `${entryFile} creates archives from the command line`);
    t.ok(existsSync(path.join(outputDir, '中文文件.zip')), `${entryFile} derives the archive name from the source`);
    t.match(create.stdout, /Created .*中文文件\.zip/, `${entryFile} reports the created archive`);

    const extract = run(['-x', path.join(outputDir, '中文文件.zip'), '--out', extractDir]);
    t.equal(extract.status, 0, `${entryFile} extracts archives from the command line`);
    t.equal(
      readFileSync(path.join(extractDir, '中文文件.txt'), 'utf8'),
      'archive-cli',
      `${entryFile} restores the archived file`
    );

    writeFileSync(path.join(tempDir, 'B6%20.txt'), 'percent-cli');
    const percentExtractDir = path.join(tempDir, 'percent-extracted');
    mkdirSync(percentExtractDir);
    const percentCreate = run(['-c', 'B6%20.txt', '--out', outputDir, '--name', 'B6%20']);
    t.equal(percentCreate.status, 0, `${entryFile} creates archives with literal percent names`);
    const percentExtract = run(['-x', path.join(outputDir, 'B6%20.zip'), '--out', percentExtractDir]);
    t.equal(percentExtract.status, 0, `${entryFile} extracts archives with literal percent names`);
    t.equal(
      readFileSync(path.join(percentExtractDir, 'B6%20.txt'), 'utf8'),
      'percent-cli',
      `${entryFile} preserves literal percent characters from the command line`
    );

    const silent = run(['-s', '-c', '中文文件.txt', '--out', outputDir, '--name', 'silent', '--format', 'tar.gz']);
    t.equal(silent.status, 0, `${entryFile} creates tar.gz archives from the command line`);
    t.equal(silent.stdout, '', `${entryFile} suppresses success output with --silent`);
    t.ok(existsSync(path.join(outputDir, 'silent.tar.gz')), `${entryFile} applies --format and --name`);

    const conflict = run(['-c', '中文文件.txt', '--out', outputDir, '--name', 'silent', '--format', 'tar.gz']);
    t.equal(conflict.status, 1, `${entryFile} fails when the archive already exists`);
    t.match(conflict.stderr, /already exists/, `${entryFile} reports archive conflicts`);

    const invalidFormat = run(['-c', '中文文件.txt', '--out', outputDir, '--format', '7z']);
    t.equal(invalidFormat.status, 2, `${entryFile} rejects unsupported creation formats`);
    t.match(invalidFormat.stderr, /Unsupported format/, `${entryFile} lists supported formats`);

    const mixedMode = run(['-e', tempDir, '-x', path.join(outputDir, '中文文件.zip')]);
    t.equal(mixedMode.status, 2, `${entryFile} rejects mixing server and archive modes`);

    const missingValue = run(['-x']);
    t.equal(missingValue.status, 2, `${entryFile} requires an archive path for --extract`);
  } finally {
    rmSync(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

if (!isCoverageMode()) {
  test('source cli can start file explorer server directly', async t => {
    await assertExplorerParentShutdown(t, path.join(root, 'src/bin/mock-service-cli'));
    await assertReadOnlyFileExplorerCli(t, path.join(root, 'src/bin/mock-service-cli'));
    await assertFileExplorerCli(t, path.join(root, 'src/bin/mock-service-cli'));
    await assertAuthenticatedExplorerCli(t, path.join(root, 'src/bin/mock-service-cli'));
    await assertArchiveCli(t, path.join(root, 'src/bin/mock-service-cli'));
    await assertJsonToolCli(t, path.join(root, 'src/bin/mock-service-cli'));
  });

  test('built cli can start file explorer server through dist wrapper', async t => {
    const entryFile = path.join(root, 'bin/mock-service-cli');
    const runtimeFile = path.join(root, 'dist/runtime.js');

    if (!existsSync(runtimeFile)) {
      t.skip('dist/runtime.js does not exist; run npm run build first');
      return;
    }

    await assertReadOnlyFileExplorerCli(t, entryFile);
    await assertFileExplorerCli(t, entryFile);
    await assertAuthenticatedExplorerCli(t, entryFile);
    await assertArchiveCli(t, entryFile);
    await assertJsonToolCli(t, entryFile);
  });
}
