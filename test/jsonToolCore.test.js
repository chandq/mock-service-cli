const test = require('tap').test;
const core = require('../src/lib/jsonTool/core');

test('JSON tool parses lossless numbers and preserves original escapes', async t => {
  const source = '{"big":12345678901234567890,"escaped":"a\\u0041","raw":"\\u00s3e"}';
  const result = core.parseJson(source);
  t.equal(result.stats.objectCount, 1, 'counts the root object');
  t.equal(result.stats.valueCount, 3, 'counts scalar values');
  const big = result.lines.find(line => line.key === 'big');
  t.equal(big.rawValue, '12345678901234567890', 'keeps big integer text');
  const escaped = result.lines.find(line => line.key === 'escaped');
  t.equal(escaped.rawValue, '"a\\u0041"', 'keeps original Unicode escape');
  const formatted = core.formatJson(source);
  t.match(formatted, /12345678901234567890/, 'formats without losing precision');
  t.match(formatted, /"a\\u0041"/, 'formats without rewriting string escapes');
  t.match(core.minifyJson(formatted), /"big":12345678901234567890/, 'compresses without losing precision');
});

test('JSON tool supports root primitives, empty input, and errors with locations', async t => {
  t.same(core.parseJson('').lines, [], 'empty input has no lines');
  t.equal(core.parseJson('"hello"').lines[0].valueType, 'string', 'root string is a value');
  t.equal(core.parseJson('123').lines[0].rawValue, '123', 'root number keeps raw text');
  t.equal(core.parseJson('null').lines[0].valueType, 'null', 'root null is a value');
  t.equal(core.parseJson('true').lines[0].rawValue, 'true', 'root boolean is a value');
  try {
    core.parseJson('{"a":1,}');
    t.fail('invalid JSON should throw');
  } catch (error) {
    t.equal(error.name, 'JsonToolError', 'throws a JSON tool error');
    t.ok(error.line >= 1, 'reports a line');
    t.ok(error.column >= 1, 'reports a column');
  }
});

test('JSON tool builds collapsible rows and stats', async t => {
  const source = '{"a":{"b":[1,2]},"c":true}';
  const expanded = core.parseJson(source);
  t.ok(expanded.lines.some(line => line.type === 'open' && line.path === 'root.a'), 'contains nested open rows');
  t.ok(expanded.lines.some(line => line.path === 'root.a.b.0'), 'uses dotted array paths');
  t.equal(expanded.stats.maxDepth, 4, 'tracks max depth');
  const collapsed = core.parseJson(source, new Set(['root', 'root.a', 'root.a.b']));
  t.equal(collapsed.lines.length, 1, 'collapses the root');
  t.equal(collapsed.lines[0].type, 'collapsed', 'renders a collapsed marker');
  t.equal(collapsed.stats.expandedCount, 0, 'counts no expanded containers');
  const allPaths = core.collectContainerPaths(core.parseLossless(source));
  t.same([...allPaths].sort(), ['root', 'root.a', 'root.a.b'], 'collects every container path');
});

test('JSON tool escapes, unescapes, searches, and highlights', async t => {
  const source = '{"Name":"Ada","list":[true,null]}';
  t.equal(core.unescapeJson(core.escapeJson(source)), source, 'round-trips escape/unescape');
  t.throws(() => core.unescapeJson('{"a":1}'), /不是已转义的字符串/, 'rejects non-string unescape input');
  const result = core.parseJson(source);
  const matches = core.findMatches(result.lines, 'name');
  t.equal(matches.length, 1, 'searches case-insensitively');
  t.same(core.splitMatchRanges('aXaX', 'x'), [
    { start: 1, end: 2 },
    { start: 3, end: 4 }
  ], 'finds non-overlapping ranges');
  t.same(core.splitMatchRanges('abc', '.'), [], 'does not treat the term as a regular expression');
  t.deepEqual(core.findMatches(result.lines, ''), [], 'empty search has no matches');
});

test('JSON tool restores many string literals without leaking placeholders', async t => {
  const source = JSON.stringify(Array.from({ length: 1000 }, (_, index) => ({ index, value: `item-${index}` })), null, 2);
  const formatted = core.formatJson(source);
  t.notMatch(formatted, /__STR_LIT_/, 'no internal placeholders remain');
  t.match(formatted, /item-999/, 'keeps the last string value');
  t.equal(core.minifyJson(formatted), core.minifyJson(source), 'formatted and compressed output agree');
});

test('JSON tool formats and compresses idempotently', async t => {
  const source = '{"a":[1,2],"b":{"c":"x"}}';
  const formatted = core.formatJson(source);
  t.equal(core.formatJson(formatted), formatted, 'formatting is idempotent');
  const minified = core.minifyJson(source);
  t.equal(core.minifyJson(minified), minified, 'compressing is idempotent');
  t.equal(core.minifyJson(formatted), minified, 'formatted and minified values agree');
});
