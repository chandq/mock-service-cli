/* global self */
import core from '../core.js';

self.onmessage = event => {
  const data = event.data || {};
  const { id, type } = data;
  if (type === 'parse') {
    try {
      const result = core.parseJson(data.text, new Set(data.collapsed || []));
      const containerPaths = [...core.collectContainerPaths(result.root)];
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
  }};
