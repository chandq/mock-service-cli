'use strict';

const { parse, stringify, isLosslessNumber } = require('lossless-json');

class JsonToolError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'JsonToolError';
    this.index = Number.isInteger(options.index) ? options.index : 0;
    this.line = options.line || 1;
    this.column = options.column || 1;
  }
}

function locate(text, index) {
  const safeIndex = Math.max(0, Math.min(index, text.length));
  const before = text.slice(0, safeIndex);
  const line = before.split('\n').length;
  const lastBreak = before.lastIndexOf('\n');
  return { line, column: safeIndex - lastBreak };
}

function normalizeError(error, text) {
  if (error instanceof JsonToolError) return error;
  const message = String((error && error.message) || error);
  const position = message.match(/at position (\d+)/i);
  const index = position ? Number(position[1]) : 0;
  const { line, column } = locate(text, index);
  const clean = message.replace(/\s*at position \d+\s*$/i, '');
  return new JsonToolError(clean || 'JSON 解析失败', { index, line, column });
}

function parseLossless(text) {
  try {
    return parse(text);
  } catch (error) {
    // Match the reference viewer: recover from malformed \u escapes while
    // keeping every other structural error visible.
    try {
      return parse(preprocessJsonForParsing(text));
    } catch {
      throw normalizeError(error, text);
    }
  }
}

function preprocessJsonForParsing(jsonStr) {
  let result = '';
  let index = 0;
  while (index < jsonStr.length) {
    const char = jsonStr[index];
    if (char === '\\' && index + 1 < jsonStr.length) {
      const next = jsonStr[index + 1];
      if (next === 'u' && index + 5 < jsonStr.length) {
        const hex = jsonStr.slice(index + 2, index + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          result += '\\\\u';
          index += 2;
          continue;
        }
      }
      result += char + next;
      index += 2;
      continue;
    }
    result += char;
    index++;
  }
  return result;
}

function extractAllStringLiterals(jsonStr) {
  const literals = [];
  let inString = false;
  let escapeNext = false;
  let current = '';
  let quote = '';
  let start = 0;
  for (let index = 0; index < jsonStr.length; index++) {
    const char = jsonStr[index];
    if (!inString) {
      if (char === '"' || char === "'") {
        inString = true;
        quote = char;
        current = char;
        start = index;
      }
      continue;
    }
    current += char;
    if (escapeNext) {
      escapeNext = false;
    } else if (char === '\\') {
      escapeNext = true;
    } else if (char === quote) {
      literals.push({ literal: current, start, end: index });
      inString = false;
      current = '';
      quote = '';
    }
  }
  return literals;
}

function safeParseLiteral(literal) {
  try {
    return JSON.parse(literal);
  } catch {
    return null;
  }
}

function createLiteralContext(text) {
  return { literals: extractAllStringLiterals(text), index: 0 };
}

function stringifyWithOriginalEscapes(value, context) {
  if (!context || !context.literals.length) return JSON.stringify(value);
  const literals = context.literals;
  const start = context.index;
  for (let offset = 0; offset < literals.length; offset++) {
    const index = (start + offset) % literals.length;
    const info = literals[index];
    const parsed = safeParseLiteral(info.literal);
    if (parsed === null) {
      context.index = index + 1;
      return info.literal;
    }
    if (parsed === value) {
      context.index = index + 1;
      return info.literal;
    }
  }
  context.index = 0;
  return JSON.stringify(value);
}

function transformJsonWithOriginalLiterals(jsonStr, format) {
  const literals = [];
  const prefix = '__STR_LIT_';
  let processed = '';
  let inString = false;
  let escapeNext = false;
  let current = '';
  let quote = '';

  for (let index = 0; index < jsonStr.length; index++) {
    const char = jsonStr[index];
    if (!inString) {
      if (char === '"' || char === "'") {
        inString = true;
        quote = char;
        current = char;
      } else {
        processed += char;
      }
      continue;
    }
    current += char;
    if (escapeNext) {
      escapeNext = false;
    } else if (char === '\\') {
      escapeNext = true;
    } else if (char === quote) {
      literals.push(current);
      processed += `"${prefix}${literals.length - 1}__"`;
      inString = false;
      current = '';
      quote = '';
    }
  }

  const parsed = parseLossless(processed);
  const transformed = format ? stringify(parsed, null, 2) : stringify(parsed);
  if (!transformed) return jsonStr;
  const placeholder = new RegExp(`"${prefix}(\\d+)__"`, 'g');
  return transformed.replace(placeholder, (match, index) => literals[Number(index)]);
}

function formatJson(text) {
  return transformJsonWithOriginalLiterals(text, true);
}

function minifyJson(text) {
  return transformJsonWithOriginalLiterals(text, false);
}

function escapeJson(text) {
  return JSON.stringify(text);
}

function unescapeJson(text) {
  const value = JSON.parse(text);
  if (typeof value !== 'string') throw new JsonToolError('当前内容不是已转义的字符串');
  return value;
}

function valueTypeOf(value) {
  if (Array.isArray(value)) return 'array';
  if (value !== null && typeof value === 'object' && !isLosslessNumber(value)) return 'object';
  if (isLosslessNumber(value)) return 'number';
  if (value === null) return 'null';
  return typeof value === 'boolean' ? 'boolean' : 'string';
}

function rawValueOf(value, context) {
  if (isLosslessNumber(value)) return String(value);
  if (typeof value === 'string') return stringifyWithOriginalEscapes(value, context);
  return String(value);
}

function buildLines(root, collapsedPaths = new Set(), literalContext = null) {
  const lines = [];
  const stats = { totalNodes: 0, objectCount: 0, arrayCount: 0, valueCount: 0, expandedCount: 0, maxDepth: 0 };
  let sequence = 0;
  const nextId = () => {
    sequence += 1;
    return `json-line-${sequence}`;
  };
  const rootIsContainer = root !== null && typeof root === 'object' && !isLosslessNumber(root);

  const walk = (value, key, level, parentPath, isLast, isArrayItem) => {
    const currentPath = parentPath ? `${parentPath}.${key}` : String(key);
    const type = valueTypeOf(value);
    const hasChildren = type === 'object' || type === 'array';
    const showKey = key !== 'root' && !isArrayItem;
    const rawValue = hasChildren ? '' : rawValueOf(value, literalContext);
    if (level > 512) throw new JsonToolError('JSON 嵌套层级超过 512', { index: 0, line: 1, column: 1 });
    stats.maxDepth = Math.max(stats.maxDepth, level + 1);
    if (type === 'object') stats.objectCount++;
    else if (type === 'array') stats.arrayCount++;
    else stats.valueCount++;

    if (!hasChildren) {
      lines.push({
        id: nextId(),
        key,
        level,
        path: currentPath,
        type: 'value',
        valueType: type,
        rawValue,
        hasChildren: false,
        collapsed: false,
        trailingComma: !isLast,
        isArrayItem,
        showKey
      });
      return;
    }

    if (collapsedPaths.has(currentPath)) {
      lines.push({
        id: nextId(),
        key,
        level,
        path: currentPath,
        type: 'collapsed',
        valueType: type,
        rawValue: '',
        hasChildren: true,
        collapsed: true,
        trailingComma: !isLast,
        bracketOpen: type === 'array' ? '[' : '{',
        bracketClose: type === 'array' ? ']' : '}',
        isArrayItem,
        showKey
      });
      return;
    }

    stats.expandedCount++;
    lines.push({
      id: nextId(),
      key,
      level,
      path: currentPath,
      type: 'open',
      valueType: type,
      rawValue: '',
      hasChildren: true,
      collapsed: false,
      trailingComma: false,
      bracketOpen: type === 'array' ? '[' : '{',
      bracketClose: type === 'array' ? ']' : '}',
      isArrayItem,
      showKey
    });

    const entries = type === 'array' ? value.map((item, index) => [index, item]) : Object.entries(value);
    entries.forEach(([childKey, childValue], index) => {
      walk(childValue, childKey, level + 1, currentPath, index === entries.length - 1, type === 'array');
    });

    lines.push({
      id: nextId(),
      key,
      level,
      path: currentPath,
      type: 'close',
      valueType: type,
      rawValue: '',
      hasChildren: false,
      collapsed: false,
      trailingComma: !isLast,
      bracketOpen: '',
      bracketClose: type === 'array' ? ']' : '}',
      isArrayItem,
      showKey: false
    });
  };

  if (rootIsContainer) {
    walk(root, 'root', 0, '', true, false);
  } else {
    const type = valueTypeOf(root);
    stats.valueCount = 1;
    stats.maxDepth = 1;
    lines.push({
      id: nextId(),
      key: 'root',
      level: 0,
      path: 'root',
      type: 'value',
      valueType: type,
      rawValue: rawValueOf(root, literalContext),
      hasChildren: false,
      collapsed: false,
      trailingComma: false,
      isArrayItem: false,
      showKey: false
    });
  }
  stats.totalNodes = lines.length;
  return { lines, stats };
}

function parseJson(text, collapsedPaths = new Set()) {
  if (!text || !text.trim()) {
    return {
      root: null,
      lines: [],
      stats: { totalNodes: 0, objectCount: 0, arrayCount: 0, valueCount: 0, expandedCount: 0, maxDepth: 0 },
      empty: true
    };
  }
  const root = parseLossless(text);
  const context = createLiteralContext(text);
  const { lines, stats } = buildLines(root, collapsedPaths, context);
  return { root, lines, stats, empty: false };
}

function collectContainerPaths(root) {
  const paths = new Set();
  const walk = (value, path) => {
    if (value === null || typeof value !== 'object' || isLosslessNumber(value)) return;
    paths.add(path);
    if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}.${index}`));
    else Object.entries(value).forEach(([key, item]) => walk(item, `${path}.${key}`));
  };
  walk(root, 'root');
  return paths;
}

function findMatches(lines, term) {
  const needle = String(term || '').trim().toLowerCase();
  if (!needle) return [];
  const matches = [];
  lines.forEach((line, index) => {
    const key = String(line.key ?? '');
    const value = String(line.rawValue ?? '');
    const path = String(line.path ?? '');
    if (key.toLowerCase().includes(needle) || value.toLowerCase().includes(needle) || path.toLowerCase().includes(needle)) {
      matches.push(index);
    }
  });
  return matches;
}

function splitMatchRanges(text, term) {
  const source = String(text ?? '');
  const needle = String(term || '');
  if (!needle) return [];
  const haystack = source.toLowerCase();
  const target = needle.toLowerCase();
  const ranges = [];
  let from = 0;
  while (from <= haystack.length) {
    const index = haystack.indexOf(target, from);
    if (index === -1) break;
    ranges.push({ start: index, end: index + target.length });
    from = index + Math.max(1, target.length);
  }
  return ranges;
}

module.exports = {
  JsonToolError,
  buildLines,
  collectContainerPaths,
  escapeJson,
  findMatches,
  formatJson,
  locate,
  minifyJson,
  parseJson,
  parseLossless,
  preprocessJsonForParsing,
  splitMatchRanges,
  unescapeJson
};
