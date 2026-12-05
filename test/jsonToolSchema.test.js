const test = require('tap').test;
const { inferSchema, buildTypeScript, SCHEMA_DIALECT } = require('../src/lib/jsonTool/schema');

test('infers nested object schemas with required keys', async t => {
  const { schema, warnings } = inferSchema({
    id: 1,
    name: 'Ada',
    tags: ['json', 'schema'],
    profile: { active: true, score: 1.5 },
    empty: {}
  });
  t.equal(schema.$schema, SCHEMA_DIALECT, 'uses the draft dialect');
  t.equal(schema.title, 'Root', 'sets a root title');
  t.equal(schema.type, 'object', 'root is an object');
  t.same(schema.required, ['id', 'name', 'tags', 'profile', 'empty'], 'marks observed keys required');
  t.equal(schema.properties.id.type, 'integer', 'detects integers');
  t.equal(schema.properties.profile.properties.score.type, 'number', 'detects floats');
  t.equal(schema.properties.tags.items.type, 'string', 'types arrays');
  t.same(warnings, [], 'has no warnings for small objects');
  t.ok(JSON.parse(JSON.stringify(schema)), 'schema is JSON serializable');
});

test('merges object array items and keeps required intersection', async t => {
  const { schema } = inferSchema({ items: [{ id: 1, name: 'a' }, { id: 2, active: true }] });
  const item = schema.properties.items.items;
  t.equal(item.type, 'object', 'array item is an object');
  t.same(item.required, ['id'], 'keeps only shared required keys');
  t.equal(item.properties.name.type, 'string', 'keeps optional properties');
  t.equal(item.properties.active.type, 'boolean', 'keeps later properties');
});

test('handles primitives, nulls, empty collections, and mixed arrays', async t => {
  t.equal(inferSchema(null).schema.type, 'null', 'supports root null');
  t.equal(inferSchema('text').schema.type, 'string', 'supports root string');
  t.equal(inferSchema(true).schema.type, 'boolean', 'supports root boolean');
  t.same(inferSchema([]).schema, {
    $schema: SCHEMA_DIALECT,
    title: 'Root',
    type: 'array',
    items: {}
  }, 'empty arrays have unconstrained items');
  t.same(inferSchema({}).schema.properties, {}, 'empty objects have no properties');
  const mixed = inferSchema([1, 'two', null]).schema;
  t.equal(mixed.items.anyOf.length, 3, 'keeps mixed array types in a union');
});

test('honors inference limits and returns warnings', async t => {
  const input = Array.from({ length: 5 }, (_, index) => ({ id: index }));
  const result = inferSchema(input, { limits: { arraySample: 2 } });
  t.equal(result.schema.items.properties.id.type, 'integer', 'still infers sampled items');
  t.match(result.warnings.join(' '), /仅采样前 2 个/, 'warns when arrays are sampled');
});

test('generates readable TypeScript for nested objects and arrays', async t => {
  const schema = inferSchema({
    id: 1,
    user: { name: 'Ada', active: true },
    items: [{ name: 'a' }, { name: 'b', count: 2 }]
  }).schema;
  const { output, warnings } = buildTypeScript(schema);
  t.equal(warnings.length, 0, 'has no warnings');
  t.match(output, /export type Root = \{/, 'emits the root type');
  t.match(output, /user: RootUser;/, 'emits a named nested type');
  t.match(output, /export type RootUser = \{/, 'declares the nested type');
  t.match(output, /active: boolean;/, 'emits primitive fields');
  t.match(output, /items: RootItemsItem\[\];/, 'emits array item types');
  t.match(output, /count\?: number;/, 'marks optional properties');
});

test('generates TypeScript unions, key quoting, and root arrays', async t => {
  const schema = inferSchema([{ 'foo-bar': 1 }, null]).schema;
  const { output } = buildTypeScript(schema);
  t.match(output, /export type Root = \(RootItemVariant1 \| null\)\[\];/, 'handles array unions');
  t.match(output, /"foo-bar": number;/, 'quotes invalid property names');

  const primitive = buildTypeScript(inferSchema(1).schema).output;
  t.match(primitive, /export type Root = number;/, 'handles root primitives');
  const noExport = buildTypeScript(inferSchema({ ok: true }).schema, { exportTypes: false }).output;
  t.notMatch(noExport, /export /, 'can omit export declarations');
});

test('supports empty values and additional properties', async t => {
  const empty = buildTypeScript(inferSchema({}).schema).output;
  t.match(empty, /export type Root = Record<string, unknown>;/, 'uses Record for open empty objects');
  const limited = inferSchema({ a: 1, b: 2 }, { limits: { objectProperties: 1 } });
  t.ok(limited.schema.additionalProperties, 'allows extra properties when truncated');
  t.ok(limited.warnings.length > 0, 'warns when properties are truncated');
});
