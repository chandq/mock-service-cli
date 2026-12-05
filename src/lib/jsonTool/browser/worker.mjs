/* global self */
import core from '../core.js';
import { inferSchema, buildTypeScript } from '../schema.js';

let lastText = '';
let lastRoot = null;

self.onmessage = event => {
  const data = event.data || {};
  const { id, type } = data;
  if (type === 'parse') {
    try {
      const result = core.parseJson(data.text, new Set(data.collapsed || []));
      const containerPaths = [...core.collectContainerPaths(result.root)];
      lastText = data.text;
      lastRoot = result.root;
      self.postMessage({
        id,
        type,
        ok: true,
        lines: result.lines,
        stats: result.stats,
        containerPaths
      });
    } catch (error) {
      self.postMessage({
        id,
        type,
        ok: false,
        error: { message: error.message, line: error.line, column: error.column }
      });
    }
    return;
  }
  if (type === 'generate') {
    try {
      const root = data.text === lastText && lastRoot !== null ? lastRoot : core.parseLossless(data.text);
      const result = inferSchema(root, data.options || {});
      if (data.kind === 'typescript') {
        const generated = buildTypeScript(result.schema, data.options || {});
        self.postMessage({
          id,
          type,
          ok: true,
          output: generated.output,
          warnings: [...result.warnings, ...generated.warnings]
        });
      } else {
        self.postMessage({
          id,
          type,
          ok: true,
          output: `${JSON.stringify(result.schema, null, 2)}\n`,
          warnings: result.warnings
        });
      }
    } catch (error) {
      self.postMessage({
        id,
        type,
        ok: false,
        error: { message: error.message, line: error.line, column: error.column }
      });
    }
  }
};
