const { readFileSync } = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const repository =
  (typeof manifest.repository === 'string' ? manifest.repository : manifest.repository && manifest.repository.url) || '';
const repositoryUrl = repository
  .replace(/^git\+/, '')
  .replace(/\.git$/, '')
  .replace(/^git:\/\//, 'https://');

module.exports = `/*! ${manifest.name} v${manifest.version} | ${manifest.license} License | ${repositoryUrl} */`;
