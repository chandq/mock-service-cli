const { chmodSync, copyFileSync, mkdirSync, rmSync, writeFileSync } = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const banner = require('./banner');

const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const srcLibDir = path.join(root, 'src/lib');
const editions = new Set(['light', 'ultra']);

const wrappers = {
  apiClientServer: 'apiClientServer',
  cli: 'cli',
  mockServer: 'mockServer',
  staticServer: 'staticServer',
  fileExplorerServer: 'fileExplorerServer',
  jsonToolServer: 'jsonToolServer',
  manageMockFiles: 'manageMockFiles',
  utils: 'utils',
  asyncTaskQueue: 'asyncTaskQueue',
  packageInfo: 'packageInfo'
};

const commonOptions = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  external: ['fsevents', 'nodemon', '7zip-bin', 'archiver', 'chokidar', 'node-unrar-js'],
  logLevel: 'info',
  minifyWhitespace: true,
  minifySyntax: true,
  legalComments: 'none',
  banner: { js: banner }
};

function getEdition() {
  const directValue = process.argv.find(argument => argument.startsWith('--edition='));
  const splitIndex = process.argv.indexOf('--edition');
  let edition = 'light';
  if (directValue) {
    edition = directValue.slice('--edition='.length);
  } else if (splitIndex >= 0) {
    edition = process.argv[splitIndex + 1];
  }
  if (!editions.has(edition)) {
    throw new Error(`Unknown build edition: ${edition}. Use light or ultra.`);
  }
  return edition;
}

function writeRuntimeWrapper(fileName, moduleName) {
  writeFileSync(
    path.join(distDir, `${fileName}.js`),
    `${banner}\nmodule.exports = require('./runtime').load('${moduleName}');\n`
  );
}

async function build() {
  const edition = getEdition();
  const archiveProviderPath = path.join(srcLibDir, 'archiveProviders', `${edition}.js`);
  rmSync(distDir, { recursive: true, force: true });
  mkdirSync(distDir, { recursive: true });

  const result = await esbuild.build(
    Object.assign({}, commonOptions, {
      entryPoints: [path.join(root, 'src/runtime.js')],
      outfile: path.join(distDir, 'runtime.js'),
      metafile: true,
      plugins: [
        {
          name: 'archive-edition-provider',
          setup(buildOptions) {
            // Every archive entry point must resolve to the edition provider,
            // otherwise the light bundle would pull in ultra-only dependencies.
            buildOptions.onResolve({ filter: /^\.\/archiveProvider$/ }, () => ({ path: archiveProviderPath }));
          }
        }
      ]
    })
  );

  Object.keys(wrappers).forEach(fileName => {
    writeRuntimeWrapper(fileName, wrappers[fileName]);
  });

  await esbuild.build({
    entryPoints: [path.join(srcLibDir, 'apiClient/assertionWorker.js')],
    outfile: path.join(distDir, 'assertionWorker.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    banner: { js: banner }
  });

  const clientAssets = path.join(distDir, 'api-client');
  mkdirSync(clientAssets, { recursive: true });
  for (const filename of ['index.html', 'login.html', 'login.js', 'client.js', 'client.css', 'worker.js']) {
    copyFileSync(path.join(srcLibDir, 'apiClient/browser', filename), path.join(clientAssets, filename));
  }
  await esbuild.build({
    entryPoints: [path.join(srcLibDir, 'apiClient/browser/editor.js')],
    outfile: path.join(clientAssets, 'editor.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    minify: true,
    banner: { js: banner }
  });

  const jsonToolAssets = path.join(distDir, 'json-tool');
  mkdirSync(jsonToolAssets, { recursive: true });
  copyFileSync(path.join(srcLibDir, 'jsonTool/index.html'), path.join(jsonToolAssets, 'index.html'));
  copyFileSync(path.join(srcLibDir, 'jsonTool/app.css'), path.join(jsonToolAssets, 'app.css'));
  await esbuild.build({
    entryPoints: [path.join(srcLibDir, 'jsonTool/browser/app.mjs')],
    outfile: path.join(jsonToolAssets, 'app.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    minify: true,
    legalComments: 'none',
    banner: { js: banner }
  });
  await esbuild.build({
    entryPoints: [path.join(srcLibDir, 'jsonTool/browser/worker.mjs')],
    outfile: path.join(jsonToolAssets, 'worker.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    minify: true,
    legalComments: 'none',
    banner: { js: banner }
  });

  copyFileSync(path.join(srcLibDir, 'api-overview.html'), path.join(distDir, 'api-overview.html'));
  copyFileSync(path.join(srcLibDir, 'archive-preview.js'), path.join(distDir, 'archive-preview.js'));
  copyFileSync(path.join(srcLibDir, 'file-explorer.html'), path.join(distDir, 'file-explorer.html'));
  copyFileSync(path.join(srcLibDir, 'file-explorer-login.html'), path.join(distDir, 'file-explorer-login.html'));
  copyFileSync(path.join(srcLibDir, 'favicon-api-overview.svg'), path.join(distDir, 'favicon-api-overview.svg'));
  copyFileSync(path.join(srcLibDir, 'favicon-file-explorer.svg'), path.join(distDir, 'favicon-file-explorer.svg'));
  copyFileSync(
    path.join(srcLibDir, 'favicon-file-explorer-login.svg'),
    path.join(distDir, 'favicon-file-explorer-login.svg')
  );
  copyFileSync(path.join(srcLibDir, 'favicon-static-server.svg'), path.join(distDir, 'favicon-static-server.svg'));
  writeFileSync(path.join(distDir, 'meta.json'), JSON.stringify(result.metafile, null, 2));
  writeFileSync(path.join(distDir, 'edition.json'), JSON.stringify({ edition }));
  chmodSync(path.join(root, 'bin/mock-service-cli'), 0o755);
  console.log(`Built ${edition} edition`);
}

build().catch(error => {
  console.error(error);
  process.exit(1);
});
