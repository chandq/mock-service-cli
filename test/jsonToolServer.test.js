const test = require('tap').test;
const { createJsonToolServer } = require('../src/lib/jsonTool/server');

test('JSON tool server serves the page and static assets with security headers', async t => {
  const instance = createJsonToolServer({ host: '127.0.0.1' });
  let base;
  try {
    const address = await instance.listen(0);
    base = `http://127.0.0.1:${address.port}`;
    const page = await fetch(`${base}/`);
    const html = await page.text();
    t.equal(page.status, 200, 'serves the page');
    t.match(html, /JSON Studio/, 'renders the product title');
    t.match(html, /\/app\.css/, 'links the stylesheet');
    t.match(html, /\/app\.js/, 'loads the browser bundle');
    t.equal(page.headers.get('cache-control'), 'no-store', 'does not cache the page');
    t.equal(page.headers.get('x-content-type-options'), 'nosniff', 'sets nosniff');
    t.match(page.headers.get('content-security-policy'), /script-src 'self'/, 'sets a self-only script policy');
    t.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/, 'blocks framing');
    t.match(page.headers.get('content-security-policy'), /worker-src 'self'/, 'allows only same-origin workers');

    const script = await fetch(`${base}/app.js`);
    t.equal(script.status, 200, 'serves the browser bundle');
    t.match(script.headers.get('content-type'), /javascript/, 'uses a JavaScript content type');
    t.ok((await script.text()).length > 1000, 'serves a non-empty bundle');

    const css = await fetch(`${base}/app.css`);
    t.equal(css.status, 200, 'serves the stylesheet');
    t.match(css.headers.get('content-type'), /text\/css/, 'uses a CSS content type');

    const worker = await fetch(`${base}/worker.js`);
    t.equal(worker.status, 200, 'serves the parse worker');
    t.match(worker.headers.get('content-type'), /javascript/, 'uses a JavaScript worker content type');
    t.ok((await worker.text()).length > 1000, 'serves a non-empty worker bundle');

    t.equal((await fetch(`${base}/missing`)).status, 404, 'returns 404 for unknown paths');
    t.equal((await fetch(`${base}/favicon.ico`)).status, 204, 'handles favicon requests');
  } finally {
    await instance.close();
  }
});
