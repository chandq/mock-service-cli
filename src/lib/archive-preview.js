(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ArchivePreview = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function normalizePath(value) {
    return String(value || '')
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '');
  }

  function compareNodes(left, right) {
    if (left.isDirectory !== right.isDirectory) return left.isDirectory ? -1 : 1;
    return left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' });
  }

  function sortTree(nodes) {
    nodes.sort(compareNodes);
    nodes.forEach(node => sortTree(node.children));
  }

  function build(entries) {
    const roots = [];
    const nodes = new Map();
    (entries || []).forEach(entry => {
      const rawPath = normalizePath(entry.path);
      const segments = rawPath.split('/').filter(Boolean);
      if (!segments.length) return;

      let parent = roots;
      let currentPath = '';
      segments.forEach((segment, index) => {
        currentPath = currentPath ? `${currentPath}/${segment}` : segment;
        const last = index === segments.length - 1;
        let node = nodes.get(currentPath);
        if (!node) {
          node = {
            name: segment,
            path: currentPath,
            isDirectory: last ? Boolean(entry.isDirectory) : true,
            isSymbolicLink: false,
            encrypted: false,
            size: 0,
            synthetic: true,
            modified: null,
            children: []
          };
          nodes.set(currentPath, node);
          parent.push(node);
        }
        if (!last) node.isDirectory = true;
        if (last) {
          node.isDirectory = Boolean(entry.isDirectory) || node.children.length > 0;
          node.isSymbolicLink = Boolean(entry.isSymbolicLink);
          node.encrypted = Boolean(entry.encrypted);
          node.size = Number(entry.size) || 0;
          node.synthetic = false;
          node.modified = entry.modified || null;
        }
        parent = node.children;
      });
    });
    sortTree(roots);
    return roots;
  }

  function flatten(tree) {
    const rows = [];
    const walk = (nodes, depth) => {
      nodes.forEach(node => {
        rows.push({
          name: node.name,
          path: node.path,
          depth,
          isDirectory: node.isDirectory,
          isSymbolicLink: node.isSymbolicLink,
          encrypted: node.encrypted,
          size: node.size,
          synthetic: node.synthetic
        });
        walk(node.children, depth + 1);
      });
    };
    walk(tree, 0);
    return rows;
  }

  return { build, flatten };
});
