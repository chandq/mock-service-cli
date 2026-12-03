'use strict';

const express = require('express');
const { createServer } = require('http');
const { existsSync } = require('fs');
const path = require('path');
const { getServerHost, getServerUrls, hostAllowlistMiddleware, openPathInFileManager } = require('../utils');

function findPublicDir() {
  if (existsSync(path.join(__dirname, 'index.html'))) return __dirname;
  const built = path.join(__dirname, 'json-tool');
  if (existsSync(path.join(built, 'index.html'))) return built;
  return path.resolve(__dirname, '../dist/json-tool');
}

function findBundledAsset(publicDir, name) {
  const candidates = [path.join(publicDir, name)];
  // Source checkout: bundles are generated under <repo>/dist/json-tool.
  if (__dirname.endsWith(path.join('lib', 'jsonTool'))) {
    candidates.push(path.resolve(__dirname, '../../../dist/json-tool', name));
  }
  return candidates.find(candidate => existsSync(candidate)) || candidates[0];
}

function setSecurityHeaders(res) {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
  });
}

function createJsonToolServer(options = {}) {
  const app = express();
  const publicDir = options.publicDir || findPublicDir();
  const appPath = options.appPath || findBundledAsset(publicDir, 'app.js');
  const workerPath = options.workerPath || findBundledAsset(publicDir, 'worker.js');
  app.disable('x-powered-by');
  app.use(hostAllowlistMiddleware());
  app.use((req, res, next) => {
    setSecurityHeaders(res);
    next();
  });

  app.get('/', (req, res, next) => {
    res.sendFile(path.join(publicDir, 'index.html'), error => {
      if (error) next(error);
    });
  });
  app.get('/app.css', (req, res, next) => {
    res.sendFile(path.join(publicDir, 'app.css'), error => {
      if (error) next(error);
    });
  });
  app.get('/app.js', (req, res) => {
    if (!existsSync(appPath)) {
      res.status(503).type('text/plain').send('JSON tool assets are not built. Run npm run build.');
      return;
    }
    res.sendFile(appPath);
  });
  app.get('/worker.js', (req, res) => {
    if (!existsSync(workerPath)) {
      res.status(503).type('text/plain').send('JSON tool worker is not built. Run npm run build.');
      return;
    }
    res.sendFile(workerPath);
  });
  app.get('/favicon.ico', (req, res) => res.status(204).end());
  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.status || 500).type('text/plain').send('Unable to serve JSON tool');
  });

  const server = createServer(app);
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  return {
    app,
    server,
    listen(port = 0) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(Number(port), options.host || getServerHost(), () => {
          server.removeListener('error', reject);
          resolve(server.address());
        });
      });
    },
    close() {
      return new Promise(resolve => {
        if (!server.listening) return resolve();
        server.close(resolve);
        server.closeAllConnections?.();
      });
    }
  };
}

async function start() {
  const instance = createJsonToolServer();
  try {
    const address = await instance.listen(Number(process.env.PORT ?? 8090));
    if (!process.env.SILENT) {
      console.info('JSON Studio available on:');
      getServerUrls(address.port).forEach(url => console.info(`    ${url}`));
    }
    if (process.env.OPEN_API_OVERVIEW) {
      const result = await openPathInFileManager(`http://127.0.0.1:${address.port}`);
      if (!result.ok && !process.env.SILENT) console.warn(`无法自动打开浏览器，请访问 http://127.0.0.1:${address.port}`);
    }
  } catch (error) {
    await instance.close();
    throw error;
  }

  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    instance.close().then(
      () => process.exit(0),
      () => process.exit(1)
    );
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  return instance;
}

module.exports = { createJsonToolServer, start };
