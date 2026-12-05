'use strict';

const { isLosslessNumber } = require('lossless-json');

const SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema';
const DEFAULT_LIMITS = {
  arraySample: 10000,
  objectProperties: 2000,
  unionVariants: 16,
  depth: 64
};

function canonical(value) {
  return JSON.stringify(value);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && !isLosslessNumber(value);
}

function primitiveType(value) {
  if (value === null) return 'null';
  if (isLosslessNumber(value)) return /[.eE]/.test(String(value)) ? 'number' : 'integer';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'boolean') return 'boolean';
  return null;
}

function inferValue(value, ctx, depth) {
  if (depth > ctx.limits.depth) {
    ctx.warn(`JSON 嵌套层级超过 ${ctx.limits.depth}，深层结构使用未知类型`);
    return {};
  }
  if (value === null) return { type: 'null' };
  const primitive = primitiveType(value);
  if (primitive) return { type: primitive };
  if (Array.isArray(value)) {
    if (value.length === 0) return { type: 'array', items: {} };
    const sampleSize = Math.min(value.length, ctx.limits.arraySample);
    if (value.length > sampleSize) {
      ctx.warn(`数组包含 ${value.length} 个元素，Schema 仅采样前 ${sampleSize} 个`);
    }
    let items = null;
    for (let index = 0; index < sampleSize; index++) {
      const next = inferValue(value[index], ctx, depth + 1);
      items = items === null ? next : mergeSchemas(items, next, ctx, depth + 1);
    }
    return { type: 'array', items: items || {} };
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    const limit = ctx.limits.objectProperties;
    const selected = entries.slice(0, limit);
    if (entries.length > limit) {
      ctx.warn(`对象包含 ${entries.length} 个属性，Schema 仅保留前 ${limit} 个并允许额外属性`);
    }
    const properties = {};
    selected.forEach(([key, child]) => {
      properties[key] = inferValue(child, ctx, depth + 1);
    });
    const schema = { type: 'object', properties };
    if (selected.length) schema.required = selected.map(([key]) => key);
    if (entries.length > limit) schema.additionalProperties = true;
    return schema;
  }
  return {};
}

function variantsOf(schema) {
  if (!schema || typeof schema !== 'object') return [{}];
  if (Array.isArray(schema.anyOf)) return schema.anyOf.flatMap(variantsOf);
  if (Array.isArray(schema.oneOf)) return schema.oneOf.flatMap(variantsOf);
  return [schema];
}

function unionSchemas(variants, ctx) {
  const unique = [];
  const seen = new Set();
  variants.forEach(variant => {
    const key = canonical(variant);
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(variant);
  });
  if (unique.length === 1) return unique[0];
  if (unique.length > ctx.limits.unionVariants) {
    ctx.warn(`联合类型超过 ${ctx.limits.unionVariants} 个变体，使用未知类型`);
    return {};
  }
  return { anyOf: unique };
}

function mergeObjects(a, b, ctx, depth) {
  const properties = { ...(a.properties || {}) };
  Object.entries(b.properties || {}).forEach(([key, schema]) => {
    properties[key] = properties[key] ? mergeSchemas(properties[key], schema, ctx, depth + 1) : schema;
  });
  const requiredA = new Set(a.required || []);
  const requiredB = new Set(b.required || []);
  const required = [...requiredA].filter(key => requiredB.has(key) && Object.prototype.hasOwnProperty.call(properties, key));
  const limit = ctx.limits.objectProperties;
  if (Object.keys(properties).length > limit) {
    ctx.warn(`合并后的对象属性超过 ${limit} 个，仅保留前 ${limit} 个并允许额外属性`);
    const truncated = {};
    Object.keys(properties)
      .slice(0, limit)
      .forEach(key => {
        truncated[key] = properties[key];
      });
    return {
      type: 'object',
      properties: truncated,
      required: required.filter(key => Object.prototype.hasOwnProperty.call(truncated, key)),
      additionalProperties: true
    };
  }
  const schema = { type: 'object', properties };
  if (required.length) schema.required = required;
  if (a.additionalProperties || b.additionalProperties) schema.additionalProperties = true;
  return schema;
}

function mergeSchemas(a, b, ctx, depth) {
  if (canonical(a) === canonical(b)) return a;
  const variantsA = variantsOf(a);
  const variantsB = variantsOf(b);
  if (variantsA.length > 1 || variantsB.length > 1) {
    return unionSchemas([...variantsA, ...variantsB], ctx);
  }
  const typeA = a.type;
  const typeB = b.type;
  if (typeA === 'object' && typeB === 'object') return mergeObjects(a, b, ctx, depth);
  if (typeA === 'array' && typeB === 'array') {
    return { type: 'array', items: mergeSchemas(a.items || {}, b.items || {}, ctx, depth + 1) };
  }
  if (typeA === typeB) {
    if (typeA === 'object') return mergeObjects(a, b, ctx, depth);
    return { type: typeA };
  }
  return unionSchemas([a, b], ctx);
}

function inferSchema(value, options = {}) {
  const warnings = new Set();
  const ctx = {
    limits: { ...DEFAULT_LIMITS, ...(options.limits || {}) },
    warn(message) {
      warnings.add(message);
    }
  };
  const inferred = inferValue(value, ctx, 0);
  const schema = {
    $schema: SCHEMA_DIALECT,
    title: options.title || 'Root',
    ...inferred
  };
  return { schema, warnings: [...warnings] };
}

function isValidIdentifier(key) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
}

function quoteProperty(key) {
  return isValidIdentifier(key) ? key : JSON.stringify(key);
}

function sanitizeName(value) {
  const parts = String(value)
    .split(/[^A-Za-z0-9_$]+/)
    .filter(Boolean);
  let name = parts.map(part => `${part[0].toUpperCase()}${part.slice(1)}`).join('');
  if (!name || /^[0-9]/.test(name)) name = `Type${name}`;
  if (/^(any|boolean|number|string|symbol|void|never|unknown|object|undefined|null)$/.test(name)) name = `Json${name}`;
  return name;
}

function buildTypeScript(schema, options = {}) {
  const warnings = new Set();
  const ctx = {
    exportTypes: options.exportTypes !== false,
    names: new Set(),
    declarations: [],
    warnings,
    depth: 0,
    maxDepth: options.maxDepth || DEFAULT_LIMITS.depth,
    warn(message) {
      warnings.add(message);
    }
  };
  const rootName = sanitizeName(options.rootName || 'Root');

  function uniqueName(base, context) {
    let name = base || 'Type';
    let counter = 2;
    while (context.names.has(name)) {
      name = `${base}${counter}`;
      counter++;
    }
    context.names.add(name);
    return name;
  }

  function literal(value) {
    return JSON.stringify(value);
  }

  function render(schema, nameHint, depth) {
    if (depth > ctx.maxDepth) {
      ctx.warn(`TypeScript 类型嵌套超过 ${ctx.maxDepth} 层，使用 unknown`);
      return 'unknown';
    }
    if (!schema || typeof schema !== 'object') return 'unknown';
    if (Array.isArray(schema.enum)) {
      return schema.enum.length ? schema.enum.map(literal).join(' | ') : 'never';
    }
    if (Object.prototype.hasOwnProperty.call(schema, 'const')) return literal(schema.const);
    if (Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf)) {
      const variants = schema.anyOf || schema.oneOf;
      const types = variants.map((variant, index) =>
        render(variant, `${nameHint}Variant${index + 1}`, depth + 1)
      );
      return [...new Set(types)].join(' | ') || 'unknown';
    }
    const type = schema.type;
    if (Array.isArray(type)) {
      const types = type.map(item => render({ ...schema, type: item }, nameHint, depth + 1));
      return [...new Set(types)].join(' | ');
    }
    if (type === 'object' || schema.properties) return renderObject(schema, nameHint, depth + 1);
    if (type === 'array') {
      const itemType = render(schema.items || {}, `${nameHint}Item`, depth + 1);
      return itemType.includes(' | ') ? `(${itemType})[]` : `${itemType}[]`;
    }
    if (type === 'integer' || type === 'number') return 'number';
    if (type === 'string') return 'string';
    if (type === 'boolean') return 'boolean';
    if (type === 'null') return 'null';
    return 'unknown';
  }

  function renderObject(schema, nameHint, depth) {
    const name = uniqueName(nameHint, ctx);
    const properties = schema.properties || {};
    const required = new Set(schema.required || []);
    const entries = Object.entries(properties);
    if (!entries.length && !schema.additionalProperties) return 'Record<string, unknown>';
    const lines = entries.map(([key, value]) => {
      const property = quoteProperty(key);
      const optional = required.has(key) ? '' : '?';
      const childName = `${name}${sanitizeName(key)}`;
      return `  ${property}${optional}: ${render(value, childName, depth + 1)};`;
    });
    if (schema.additionalProperties) lines.push('  [key: string]: unknown;');
    const declaration = `${ctx.exportTypes ? 'export ' : ''}type ${name} = {\n${lines.join('\n')}\n};`;
    ctx.declarations.push(declaration);
    return name;
  }

  const rootType = render(schema, rootName, 0);
  if (rootType !== rootName) {
    ctx.declarations.push(`${ctx.exportTypes ? 'export ' : ''}type ${rootName} = ${rootType};`);
  }
  return {
    output: `${ctx.declarations.join('\n\n')}\n`,
    warnings: [...ctx.warnings]
  };
}

module.exports = {
  DEFAULT_LIMITS,
  SCHEMA_DIALECT,
  buildTypeScript,
  inferSchema,
  schemaToTypeScript: buildTypeScript
};
