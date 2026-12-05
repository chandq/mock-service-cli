const { test, expect } = require('@playwright/test');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');

const root = path.resolve(__dirname, '../..');
let cli;
let cliOutput = '';
let base;

async function setJson(page, value, wait = 450) {
  await page.evaluate(next => window.__jsonTool.setValue(next), value);
  await page.waitForTimeout(wait);
}

async function getJson(page) {
  return page.evaluate(() => window.__jsonTool.getValue());
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function stopCli() {
  if (!cli || cli.exitCode !== null) return;
  await new Promise(resolve => {
    const timer = setTimeout(() => {
      try {
        if (process.platform === 'win32') cli.kill('SIGKILL');
        else process.kill(-cli.pid, 'SIGKILL');
      } catch {
        // Process group may already be gone.
      }
      resolve();
    }, 2000);
    cli.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      if (process.platform === 'win32') cli.kill('SIGTERM');
      else process.kill(-cli.pid, 'SIGTERM');
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

test.beforeAll(async () => {
  const port = await getFreePort();
  base = `http://127.0.0.1:${port}`;
  const env = { ...process.env };
  delete env.NODE_OPTIONS;
  cli = spawn(process.execPath, [path.join(root, 'src/bin/mock-service-cli'), '-j', '-p', String(port), '-s'], {
    cwd: root,
    detached: process.platform !== 'win32',
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  cli.stdout.on('data', chunk => {
    cliOutput += chunk.toString();
  });
  cli.stderr.on('data', chunk => {
    cliOutput += chunk.toString();
  });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (cli.exitCode !== null) throw new Error(`JSON tool exited early:\n${cliOutput}`);
    try {
      const response = await fetch(base);
      if (response.ok) return;
    } catch {
      // Still starting.
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`JSON tool did not start:\n${cliOutput}`);
});

test.afterAll(async () => {
  await stopCli();
});

test('parses, formats, searches, and collapses JSON without console errors', async ({ page }) => {
  const errors = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await expect(page).toHaveTitle(/JSON Studio/);
  await expect(page.locator('.json-row').first()).toBeVisible();
  expect(await page.locator('.app-header').evaluate(node => node.getBoundingClientRect().height)).toBeLessThan(50);
  expect(await page.locator('.editor-panel').evaluate(node => node.getBoundingClientRect().top)).toBeLessThan(75);

  await expect(page.locator('.cm-editor')).toBeVisible();
  await expect(page.locator('.cm-lineNumbers')).toBeVisible();

  await setJson(page, '{"a":1,"b":[true,null,"x"]}');
  await expect(page.locator('#stat-nodes')).toHaveText('8');

  await setJson(page, '{"a":}');
  await expect(page.locator('#parse-error')).toBeVisible();

  await setJson(page, '{"a":1,"b":[true,null,"x"]}');
  await page.locator('#format').click();
  await page.waitForTimeout(150);
  expect(await getJson(page)).toMatch(/\n {2}"a": 1/);

  await page.locator('#search-input').fill('true');
  await page.waitForTimeout(350);
  await expect(page.locator('#search-count')).toHaveText('1/1 结果');
  await expect(page.locator('mark')).toHaveCount(1);

  await page.locator('#collapse-all').click();
  await expect(page.locator('.json-row')).toHaveCount(1);
  await page.locator('#expand-all').click();
  expect(await page.locator('.json-row').count()).toBeGreaterThan(1);

  await page.locator('#show-line-numbers').uncheck();
  await expect(page.locator('body')).toHaveClass(/no-line-numbers/);
  await expect(page.locator('.line-no')).toHaveCount(0);
  await expect(page.locator('.cm-lineNumbers')).toHaveCount(0);
  const panelWidth = await page.locator('.editor-panel').evaluate(node => node.getBoundingClientRect().width);
  const inputWidth = await page.locator('.cm-editor').evaluate(node => node.getBoundingClientRect().width);
  expect(inputWidth).toBeGreaterThan(panelWidth * 0.8);
  await page.locator('#show-line-numbers').check();

  await page.locator('#show-node-actions').check();
  await expect(page.locator('.node-path').first()).toBeVisible();
  await expect(page.locator('.copy-value').first()).toBeVisible();
  await page.locator('#show-line-numbers').uncheck();
  const hiddenLineContentWidth = await page.locator('.row-content').first().evaluate(node => node.getBoundingClientRect().width);
  const hiddenLineButtonWidth = await page.locator('.node-path').first().evaluate(node => node.getBoundingClientRect().width);
  expect(hiddenLineContentWidth).toBeGreaterThan(200);
  expect(hiddenLineButtonWidth).toBeGreaterThan(20);
  const valueWhiteSpace = await page.locator('.value-string').first().evaluate(node => getComputedStyle(node).whiteSpace);
  expect(['nowrap', 'pre']).toContain(valueWhiteSpace);
  await page.locator('#show-line-numbers').check();

  const before = Number(await page.locator('#splitter').getAttribute('aria-valuenow'));
  await page.locator('#splitter').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#splitter')).toHaveAttribute('aria-valuenow', String(before - 2));

  expect(errors).toEqual([]);
});

test('stacks cleanly on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await expect(page.locator('.json-row').first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('virtualizes documents, preserves scroll position, and locates search matches', async ({ page }) => {
  await page.goto(base);
  const payload = JSON.stringify(
    Array.from({ length: 5000 }, (_, index) => ({ index, value: `item-${index}`, ok: index % 2 === 0 })),
    null,
    2
  );
  await setJson(page, payload, 900);
  await expect(page.locator('html')).toHaveAttribute('data-json-worker', 'true');
  await expect(page.locator('#line-count')).toHaveText('25002 行');
  const rendered = await page.locator('.json-row').count();
  expect(rendered).toBeGreaterThan(0);
  expect(rendered).toBeLessThan(150);
  const gutter = await page.locator('.cm-lineNumbers .cm-gutterElement').count();
  expect(gutter).toBeGreaterThan(0);
  expect(gutter).toBeLessThan(200);

  await page.locator('#tree-scroll').evaluate(node => {
    node.scrollTop = 800;
    node.dispatchEvent(new Event('scroll'));
  });
  await page.waitForTimeout(100);
  const beforeEdit = await page.locator('#tree-scroll').evaluate(node => node.scrollTop);
  expect(beforeEdit).toBeGreaterThan(0);
  const currentValue = await getJson(page);
  await setJson(page, `${currentValue}\n`, 700);
  const afterEdit = await page.locator('#tree-scroll').evaluate(node => node.scrollTop);
  expect(afterEdit).toBe(beforeEdit);

  await page.locator('#search-input').fill('item-4999');
  await page.waitForTimeout(600);
  await expect(page.locator('#search-count')).toHaveText('1/1 结果');
  await expect(page.locator('.current-match')).toHaveCount(1);
  expect(await page.locator('#tree-scroll').evaluate(node => node.scrollTop)).toBeGreaterThan(0);

  await page.locator('#collapse-all').click();
  await expect(page.locator('.json-row')).toHaveCount(1);
  await expect(page.locator('#tree-scroll')).toBeVisible();
  await expect(page.locator('#stat-nodes')).toHaveText('1');
});

test('optionally wraps long values and restores single-line mode', async ({ page }) => {
  await page.goto(base);
  const payload = JSON.stringify(
    { content: '永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。'.repeat(6), nested: { a: 1 } },
    null,
    2
  );
  await setJson(page, payload);
  await page.locator('#show-line-numbers').uncheck();
  await page.locator('#wrap-values').check();
  await page.waitForTimeout(200);
  const wrapped = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.json-row')].find(node => node.querySelector('.key-text')?.textContent === 'content');
    const value = row.querySelector('.value-string');
    const tree = document.querySelector('#tree-scroll');
    return {
      rowHeight: row.getBoundingClientRect().height,
      whiteSpace: getComputedStyle(value).whiteSpace,
      horizontalOverflow: tree.scrollWidth - tree.clientWidth
    };
  });
  expect(wrapped.rowHeight).toBeGreaterThan(22);
  expect(wrapped.whiteSpace).toBe('pre-wrap');
  expect(wrapped.horizontalOverflow).toBeLessThanOrEqual(1);

  await page.locator('#wrap-values').uncheck();
  await page.waitForTimeout(200);
  const unwrapped = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.json-row')].find(node => node.querySelector('.key-text')?.textContent === 'content');
    return {
      rowHeight: row.getBoundingClientRect().height,
      whiteSpace: getComputedStyle(row.querySelector('.value-string')).whiteSpace
    };
  });
  expect(unwrapped.rowHeight).toBe(22);
  expect(['nowrap', 'pre']).toContain(unwrapped.whiteSpace);
});

test('shows the current search position and updates it when navigating', async ({ page }) => {
  await page.goto(base);
  await setJson(page, '{"title":"needle","items":["needle","other","needle"],"nested":{"needle":true}}');
  await page.locator('#search-input').fill('needle');
  await page.waitForTimeout(350);
  await expect(page.locator('#search-count')).toHaveText(/^1\/[2-9]\d* 结果$/);
  const total = Number((await page.locator('#search-count').textContent()).split('/')[1].split(' ')[0]);

  await page.locator('#search-next').click();
  await expect(page.locator('#search-count')).toHaveText(`2/${total} 结果`);
  await page.locator('#search-prev').click();
  await expect(page.locator('#search-count')).toHaveText(`1/${total} 结果`);

  await page.locator('#search-input').fill('does-not-exist');
  await page.waitForTimeout(350);
  await expect(page.locator('#search-count')).toHaveText('0 个结果');
});

test('provides CodeMirror editor line numbers and built-in search', async ({ page }) => {
  await page.goto(base);
  await expect(page.locator('.cm-editor')).toBeVisible();
  await expect(page.locator('.cm-lineNumbers')).toBeVisible();
  await page.evaluate(() => window.__jsonTool.focus());
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+f' : 'Control+f');
  await expect(page.locator('.cm-search')).toBeVisible();
  await expect(page.locator('.cm-search input[name="search"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.cm-search')).toHaveCount(0);
});

test('keeps the parsed result when unescape has nothing to do', async ({ page }) => {
  await page.goto(base);
  await setJson(page, '{"a":1,"b":[true,null]}');
  const before = await page.locator('.json-row').count();
  await expect(page.locator('#parse-error')).toBeHidden();

  await page.locator('#unescape').click();
  await expect(page.locator('#parse-error')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('已保留当前内容');
  expect(await page.locator('.json-row').count()).toBe(before);

  await page.locator('#unescape').click();
  await expect(page.locator('#parse-error')).toBeHidden();
  expect(await page.locator('.json-row').count()).toBe(before);

  await setJson(page, JSON.stringify('{"a":1}'));
  await page.locator('#unescape').click();
  await expect(page.locator('#parse-error')).toBeHidden();
  expect(await getJson(page)).toBe('{"a":1}');
  expect(await page.locator('.json-row').count()).toBeGreaterThan(1);
});

test('generates JSON Schema and TypeScript with copy and download', async ({ page }) => {
  await page.goto(base);
  await setJson(page, '{"id":1,"user":{"name":"Ada"},"tags":["a"],"active":true}');
  await page.locator('#tab-schema').click();
  await expect(page.locator('#output-state')).toHaveText('已生成');
  await expect(page.locator('#output-editor .cm-content')).toContainText('https://json-schema.org/draft/2020-12/schema');
  await expect(page.locator('#output-editor .cm-content')).toContainText('"Root"');
  await expect(page.locator('#output-editor .cm-content')).toContainText('"user"');
  await expect(page.locator('#output-editor .cm-content')).not.toHaveAttribute('contenteditable', 'true');

  await page.locator('#tab-typescript').click();
  await expect(page.locator('#output-state')).toHaveText('已生成');
  await expect(page.locator('#output-editor .cm-content')).toContainText('export type Root');
  await expect(page.locator('#output-editor .cm-content')).toContainText('export type RootUser');
  await expect(page.locator('#output-editor .cm-content')).toContainText('name: string');

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-output').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('types.ts');

  await page.locator('#copy-output').click();
  await expect(page.locator('#toast')).toContainText('已复制 TypeScript');
});

test('shows output errors for invalid JSON and generates large results in the worker', async ({ page }) => {
  await page.goto(base);
  await setJson(page, '{"broken":}');
  await page.locator('#tab-schema').click();
  await expect(page.locator('#output-error')).toBeVisible();
  await expect(page.locator('#output-state')).toHaveText('错误');

  const payload = JSON.stringify(
    Array.from({ length: 5000 }, (_, index) => ({ index, value: `item-${index}`, ok: index % 2 === 0 })),
    null,
    2
  );
  await setJson(page, payload, 900);
  await expect(page.locator('html')).toHaveAttribute('data-json-worker', 'true');
  await page.locator('#tab-schema').click();
  await expect(page.locator('html')).toHaveAttribute('data-json-generate-worker', 'true', { timeout: 10000 });
  await expect(page.locator('#output-state')).toHaveText('已生成', { timeout: 10000 });
  await expect(page.locator('#output-editor .cm-content')).toContainText('"index"');
  await expect(page.locator('#output-editor .cm-content')).toContainText('"value"');
});
