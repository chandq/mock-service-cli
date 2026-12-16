const test = require('tap').test;
const { build, flatten } = require('../src/lib/archive-preview');

test('archive preview sorts archive entries into a directory tree', async t => {
  const rows = flatten(
    build([
      { path: 'src/a', isDirectory: true },
      { path: 'src/b', isDirectory: true },
      { path: 'src/z.txt', size: 3 },
      { path: 'src/a/w.txt', size: 1 },
      { path: 'src/a/x.txt', size: 2 },
      { path: 'src/b/c', isDirectory: true },
      { path: 'src/b/c/y.txt', size: 4 },
      { path: 'secret.bin', size: 5, encrypted: true }
    ])
  );

  t.same(
    rows.map(row => [row.depth, row.name, row.isDirectory]),
    [
      [0, 'src', true],
      [1, 'a', true],
      [2, 'w.txt', false],
      [2, 'x.txt', false],
      [1, 'b', true],
      [2, 'c', true],
      [3, 'y.txt', false],
      [1, 'z.txt', false],
      [0, 'secret.bin', false]
    ],
    'orders directories before files and keeps children directly after their parent'
  );
  t.ok(rows.find(row => row.name === 'src').synthetic, 'marks a missing parent directory as synthetic');
  t.ok(rows.find(row => row.name === 'secret.bin').encrypted, 'keeps encrypted entry metadata');
});

test('archive preview synthesizes missing parent directories', async t => {
  const rows = flatten(build([{ path: 'only/file/here.txt', size: 10 }]));
  t.same(
    rows.map(row => [row.depth, row.name, row.isDirectory, row.synthetic]),
    [
      [0, 'only', true, true],
      [1, 'file', true, true],
      [2, 'here.txt', false, false]
    ],
    'shows intermediate directories that are absent from the archive index'
  );
});

test('archive preview handles empty input and backslashes', async t => {
  t.same(build([]), [], 'empty archive has an empty tree');
  const rows = flatten(build([{ path: 'a\\b.txt', size: 1 }]));
  t.same(
    rows.map(row => row.path),
    ['a', 'a/b.txt'],
    'normalizes Windows-style separators before building the tree'
  );
});
