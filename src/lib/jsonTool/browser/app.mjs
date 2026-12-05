/* global Blob, ResizeObserver, Worker, clearTimeout, document, navigator, requestAnimationFrame, setTimeout, window */
import core from '../core.js';
import { debounce, throttle } from 'sculp-js/func';
import { downloadBlob } from 'sculp-js/download';
import { formatDate } from 'sculp-js/date';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, redo } from '@codemirror/commands';
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { json } from '@codemirror/lang-json';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { search, searchKeymap } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import { inferSchema, buildTypeScript } from '../schema.js';

const jsonHighlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, class: 'cm-json-key' },
  { tag: tags.string, class: 'cm-json-string' },
  { tag: tags.number, class: 'cm-json-number' },
  { tag: [tags.bool, tags.null, tags.keyword], class: 'cm-json-keyword' },
  { tag: [tags.punctuation, tags.bracket, tags.squareBracket, tags.brace], class: 'cm-json-punct' }
]);

const jsonEditorTheme = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--text)',
    backgroundColor: 'transparent'
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'var(--mono)',
    fontSize: '13px',
    lineHeight: '22px',
    overflow: 'auto'
  },
  '.cm-content': {
    padding: '12px 0',
    minHeight: '100%',
    caretColor: 'var(--accent)'
  },
  '.cm-line': { padding: '0 14px' },
  '.cm-gutters': {
    backgroundColor: 'var(--surface-2)',
    color: 'var(--muted)',
    border: 'none',
    borderInlineEnd: '1px solid var(--border)'
  },
  '.cm-lineNumbers .cm-gutterElement': {
    minWidth: '44px',
    padding: '0 9px 0 10px'
  },
  '.cm-activeLine': { backgroundColor: 'var(--surface-2)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--surface-3)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'var(--accent-soft)'
  },
  '.cm-panels': {
    backgroundColor: 'var(--surface-2)',
    color: 'var(--text)'
  },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-searchMatch': {
    backgroundColor: 'var(--mark-soft)',
    outline: '1px solid var(--warning)'
  },
  '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'var(--mark)' },
  '.cm-selectionMatch': { backgroundColor: 'var(--accent-soft)' },
  '.cm-tooltip': {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border)'
  }
});

let editorView = null;
let suppressEditorChange = false;
const lineNumberCompartment = new Compartment();
const wrapCompartment = new Compartment();
let outputView = null;
let outputRequestId = 0;
let outputRequestText = '';
let outputTimer = null;
const outputLanguageCompartment = new Compartment();

const ROW_HEIGHT = 22;
const OVERSCAN = 12;
const WRAP_LINE_LIMIT = 5000;
const WORKER_PARSE_THRESHOLD = 200000;
const STORAGE_PREFIX = 'mock-service-cli.json-tool.v1.';
const SAMPLE = JSON.stringify(
  {
    app: 'JSON Studio',
    version: '1.0.0',
    features: ['高性能解析', '树形展示', '语法高亮', '错误检测', '行号显示', '搜索高亮'],
    author: {
      name: '前端开发者',
      email: 'dev@example.com',
      active: true
    },
    stats: {
      maxDepth: 5,
      maxItems: 1000,
      supportedTypes: ['object', 'array', 'string', 'number', 'boolean', 'null']
    },
    dependencies: {
      'lossless-json': '^4.3.4',
      'sculp-js': '^1.23.1'
    },
    contributors: [
      { name: '开发者 A', role: '核心开发' },
      { name: '开发者 B', role: 'UI 设计' }
    ],
    license: 'MIT',
    repository: {
      type: 'git',
      url: 'https://github.com/chandq/mock-service-cli'
    },
    numbers: {
      large: 9007199254740991,
      exponent: 1.25e+30
    }
  },
  null,
  2
);

const $ = selector => document.querySelector(selector);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function storageGet(key, fallback) {
  try {
    const value = window.localStorage.getItem(STORAGE_PREFIX + key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, String(value));
  } catch {
    // Private browsing or a full storage quota should not break the tool.
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function appendHighlighted(parent, text, term) {
  const source = String(text ?? '');
  const ranges = core.splitMatchRanges(source, term);
  if (!ranges.length) {
    parent.appendChild(document.createTextNode(source));
    return;
  }
  let cursor = 0;
  ranges.forEach(range => {
    if (range.start > cursor) parent.appendChild(document.createTextNode(source.slice(cursor, range.start)));
    const mark = document.createElement('mark');
    mark.textContent = source.slice(range.start, range.end);
    parent.appendChild(mark);
    cursor = range.end;
  });
  if (cursor < source.length) parent.appendChild(document.createTextNode(source.slice(cursor)));
}

const state = {
  text: '',
  root: null,
  containerPaths: [],
  lines: [],
  stats: { totalNodes: 0, objectCount: 0, arrayCount: 0, valueCount: 0, expandedCount: 0, maxDepth: 0 },
  collapsed: new Set(),
  search: '',
  matches: [],
  matchSet: new Set(),
  currentMatch: -1,
  activeIndex: 0,
  showLineNumbers: storageGet('showLineNumbers', 'true') !== 'false',
  showNodeActions: storageGet('showNodeActions', 'false') === 'true',
  wrap: storageGet('wrap', 'false') === 'true',
  theme: storageGet('theme', 'system'),
  split: Number(storageGet('split', '50')),
  parsing: false,
  parseError: null,
  view: 'tree',
  outputKind: 'schema',
  outputText: '',
  outputWarnings: [],
  outputCache: new Map(),
  toastTimer: null
};

const dom = {
  editorHost: $('#json-editor'),
  lineCount: $('#line-count'),
  treePane: $('#tree-pane'),
  treeActions: $('#tree-actions'),
  outputPane: $('#output-pane'),
  outputEditorHost: $('#output-editor'),
  outputKind: $('#output-kind'),
  outputMeta: $('#output-meta'),
  outputWarning: $('#output-warning'),
  outputError: $('#output-error'),
  outputEmpty: $('#output-empty'),
  outputState: $('#output-state'),
  outputLines: $('#output-lines'),
  outputChars: $('#output-chars'),
  viewTabs: [$('#tab-tree'), $('#tab-schema'), $('#tab-typescript')],
  treeScroll: $('#tree-scroll'),
  treeRows: $('#tree-rows'),
  treeTop: $('#tree-top'),
  treeBottom: $('#tree-bottom'),
  emptyState: $('#empty-state'),
  parseError: $('#parse-error'),
  parseState: $('#parse-state'),
  searchInput: $('#search-input'),
  searchCount: $('#search-count'),
  searchPrev: $('#search-prev'),
  searchNext: $('#search-next'),
  splitter: $('#splitter'),
  downloadMenu: $('#download-menu'),
  toast: $('#toast'),
  stats: {
    nodes: $('#stat-nodes'),
    objects: $('#stat-objects'),
    arrays: $('#stat-arrays'),
    values: $('#stat-values'),
    expanded: $('#stat-expanded')
  }
};

function lineCountOf(text) {
  return text.split('\n').length;
}

function renderLineCount() {
  const count = lineCountOf(state.text);
  dom.lineCount.textContent = `${count} 行`;
}

function ensureOutputView() {
  if (outputView) return outputView;
  outputView = new EditorView({
    parent: dom.outputEditorHost,
    state: EditorState.create({
      doc: '',
      extensions: [
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.lineWrapping,
        lineNumbers(),
        outputLanguageCompartment.of(json()),
        jsonEditorTheme,
        EditorView.contentAttributes.of({ 'aria-label': '生成结果' })
      ]
    })
  });
  return outputView;
}

function outputKindLabel(kind) {
  return kind === 'typescript' ? 'TypeScript' : 'JSON Schema';
}

function setOutputState(label, type) {
  dom.outputState.textContent = label;
  dom.outputState.classList.toggle('success', type === 'success');
  dom.outputState.classList.toggle('error', type === 'error');
}

function updateOutputMeta(text) {
  const lines = text ? text.split('\n').length : 0;
  dom.outputLines.textContent = String(lines);
  dom.outputChars.textContent = String(text.length);
  dom.outputMeta.textContent = text ? `${lines} 行 · ${text.length} 字符` : '';
}

function showOutputEmpty(label = '等待 JSON 数据') {
  state.outputText = '';
  dom.outputError.hidden = true;
  dom.outputWarning.hidden = true;
  dom.outputEditorHost.hidden = true;
  dom.outputEmpty.hidden = false;
  dom.outputEmpty.querySelector('h2').textContent = label;
  dom.outputEmpty.querySelector('p').textContent = '切换到 JSON Schema 或 TypeScript 后，会根据当前 JSON 自动生成可复制的代码。';
  setOutputState(label === '等待 JSON 数据' ? '就绪' : '等待 JSON', '');
  updateOutputMeta('');
}

function showOutputError(error) {
  state.outputText = '';
  const detail =
    error && Number.isInteger(error.line) && Number.isInteger(error.column)
      ? `${error.message}（第 ${error.line} 行，第 ${error.column} 列）`
      : String((error && error.message) || error);
  dom.outputError.textContent = detail;
  dom.outputError.hidden = false;
  dom.outputWarning.hidden = true;
  dom.outputEmpty.hidden = true;
  dom.outputEditorHost.hidden = true;
  dom.outputEmpty.querySelector('h2').textContent = '等待生成结果';
  setOutputState('错误', 'error');
  updateOutputMeta('');
}

function applyOutput(output, warnings, kind) {
  state.outputText = output;
  state.outputWarnings = warnings || [];
  if (!output) {
    showOutputEmpty();
    return;
  }
  const view = ensureOutputView();
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: output },
    effects: outputLanguageCompartment.reconfigure(kind === 'schema' ? json() : [])
  });
  view.scrollDOM.scrollTop = 0;
  dom.outputEditorHost.hidden = false;
  dom.outputEmpty.hidden = true;
  dom.outputError.hidden = true;
  if (state.outputWarnings.length) {
    dom.outputWarning.textContent = state.outputWarnings.join('；');
    dom.outputWarning.hidden = false;
  } else {
    dom.outputWarning.hidden = true;
    dom.outputWarning.textContent = '';
  }
  dom.outputKind.textContent = outputKindLabel(kind);
  dom.outputPane.setAttribute('aria-labelledby', kind === 'typescript' ? 'tab-typescript' : 'tab-schema');
  updateOutputMeta(output);
  setOutputState('已生成', 'success');
}

function outputOptions() {
  return { rootName: 'Root', exportTypes: true };
}

function invalidateOutput() {
  outputRequestId++;
  clearTimeout(outputTimer);
  outputTimer = null;
  state.outputCache.clear();
  if (state.view !== 'tree') setOutputState('待更新', '');
}

function scheduleOutput(kind) {
  clearTimeout(outputTimer);
  outputTimer = setTimeout(() => {
    outputTimer = null;
    generateOutput(kind);
  }, 300);
}

function generateOutput(kind = state.view) {
  clearTimeout(outputTimer);
  outputTimer = null;
  if (kind !== 'schema' && kind !== 'typescript') return;
  state.outputKind = kind;
  dom.outputKind.textContent = outputKindLabel(kind);
  dom.outputPane.setAttribute('aria-labelledby', kind === 'typescript' ? 'tab-typescript' : 'tab-schema');
  if (!state.text.trim()) {
    showOutputEmpty('等待 JSON 数据');
    return;
  }
  if (state.parseError) {
    showOutputError(state.parseError);
    return;
  }
  if (!state.lines.length) {
    showOutputEmpty('等待 JSON 数据');
    return;
  }
  const key = `${kind}\u0000${state.text}`;
  const cached = state.outputCache.get(key);
  if (cached) {
    applyOutput(cached.output, cached.warnings, kind);
    return;
  }
  setOutputState('生成中', '');
  if (jsonWorker && !workerDisabled && state.text.length >= WORKER_PARSE_THRESHOLD) {
    const id = ++outputRequestId;
    outputRequestText = state.text;
    jsonWorker.postMessage({ id, type: 'generate', text: state.text, kind, options: outputOptions() });
    return;
  }
  try {
    const inferred = inferSchema(core.parseLossless(state.text), outputOptions());
    let output;
    let warnings = inferred.warnings;
    if (kind === 'typescript') {
      const generated = buildTypeScript(inferred.schema, outputOptions());
      output = generated.output;
      warnings = [...warnings, ...generated.warnings];
    } else {
      output = `${JSON.stringify(inferred.schema, null, 2)}\n`;
    }
    state.outputCache.set(key, { output, warnings });
    if (state.outputCache.size > 4) state.outputCache.delete(state.outputCache.keys().next().value);
    applyOutput(output, warnings, kind);
  } catch (error) {
    showOutputError(error);
  }
}

function setView(view) {
  if (!['tree', 'schema', 'typescript'].includes(view)) return;
  state.view = view;
  dom.treePane.hidden = view !== 'tree';
  dom.outputPane.hidden = view === 'tree';
  dom.treeActions.hidden = view !== 'tree';
  dom.viewTabs.forEach((tab, index) => {
    const active = (view === 'tree' && index === 0) || (view === 'schema' && index === 1) || (view === 'typescript' && index === 2);
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  if (view === 'tree') {
    paintRows();
  } else {
    clearTimeout(outputTimer);
    outputTimer = null;
    generateOutput(view);
  }
}

function createJsonEditor() {
  editorView = new EditorView({
    parent: dom.editorHost,
    state: EditorState.create({
      doc: state.text,
      extensions: [
        lineNumberCompartment.of(state.showLineNumbers ? lineNumbers() : []),
        wrapCompartment.of(state.wrap ? EditorView.lineWrapping : []),
        json(),
        syntaxHighlighting(jsonHighlightStyle),
        bracketMatching(),
        highlightActiveLine(),
        history(),
        indentOnInput(),
        closeBrackets(),
        search(),
        keymap.of([
          { key: 'Mod-Shift-z', run: redo },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab
        ]),
        EditorState.tabSize.of(2),
        EditorView.contentAttributes.of({
          'aria-label': 'JSON 输入',
          spellcheck: 'false',
          autocapitalize: 'off'
        }),
        EditorView.updateListener.of(update => {
          if (!update.docChanged || suppressEditorChange) return;
          state.text = update.state.doc.toString();
          renderLineCount();
          invalidateOutput();
          scheduleParse();
        }),
        jsonEditorTheme
      ]
    })
  });

  window.__jsonTool = {
    getValue: () => editorView.state.doc.toString(),
    setValue: value => setEditorValue(value),
    focus: () => editorView.focus()
  };
}

function setEditorValue(value, options = {}) {
  if (!editorView) {
    state.text = value;
    renderLineCount();
    return;
  }
  suppressEditorChange = true;
  editorView.dispatch({
    changes: { from: 0, to: editorView.state.doc.length, insert: value }
  });
  suppressEditorChange = false;
  state.text = value;
  renderLineCount();
  invalidateOutput();
  if (options.immediate !== false) parseCurrent();
  else scheduleParse();
  if (options.focus) editorView.focus();
}

function setParseState(label, type) {
  dom.parseState.textContent = label;
  dom.parseState.classList.toggle('success', type === 'success');
  dom.parseState.classList.toggle('error', type === 'error');
}

function setToast(message, type = 'info') {
  clearTimeout(state.toastTimer);
  dom.toast.textContent = message;
  dom.toast.classList.toggle('error', type === 'error');
  dom.toast.classList.add('show');
  state.toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2300);
}

function showError(error) {
  const detail =
    error && Number.isInteger(error.line) && Number.isInteger(error.column)
      ? `${error.message}（第 ${error.line} 行，第 ${error.column} 列）`
      : String((error && error.message) || error);
  dom.parseError.textContent = detail;
  dom.parseError.hidden = false;
  dom.emptyState.hidden = true;
  dom.treeScroll.hidden = true;
  setParseState('错误', 'error');
}

function hideError() {
  dom.parseError.hidden = true;
  dom.parseError.textContent = '';
}

function isEmptyState() {
  return !state.text.trim();
}

function updateEmptyAndTree() {
  const empty = isEmptyState();
  const hasLines = state.lines.length > 0;
  dom.emptyState.hidden = !empty;
  dom.treeScroll.hidden = empty || !hasLines;
}

function currentMatchLine() {
  return state.currentMatch >= 0 ? state.matches[state.currentMatch] : -1;
}

function updateRowStates() {
  const currentLine = currentMatchLine();
  dom.treeRows.querySelectorAll('.json-row').forEach(row => {
    const index = Number(row.dataset.index);
    row.classList.toggle('search-match', state.matchSet.has(index));
    row.classList.toggle('current-match', index === currentLine);
    row.classList.toggle('active', index === state.activeIndex);
  });
  const active = dom.treeRows.querySelector(`[data-index="${state.activeIndex}"]`);
  if (active) dom.treeScroll.setAttribute('aria-activedescendant', active.id);
  else dom.treeScroll.removeAttribute('aria-activedescendant');
}

function renderStats() {
  dom.stats.nodes.textContent = String(state.stats.totalNodes);
  dom.stats.objects.textContent = String(state.stats.objectCount);
  dom.stats.arrays.textContent = String(state.stats.arrayCount);
  dom.stats.values.textContent = String(state.stats.valueCount);
  dom.stats.expanded.textContent = String(state.stats.expandedCount);
}

function resetState() {
  state.root = null;
  state.containerPaths = [];
  state.lines = [];
  state.stats = { totalNodes: 0, objectCount: 0, arrayCount: 0, valueCount: 0, expandedCount: 0, maxDepth: 0 };
  state.matches = [];
  state.matchSet = new Set();
  state.currentMatch = -1;
  state.activeIndex = 0;
  state.parseError = null;
  state.search = '';
  dom.searchInput.value = '';
  dom.searchCount.textContent = '';
  hideError();
  updateEmptyAndTree();
  renderStats();
  setParseState('就绪', 'success');
  if (state.view !== 'tree') showOutputEmpty();
}

let jsonWorker = null;
let workerDisabled = false;
let parseRequestId = 0;
let parseRequestText = '';

function setupWorker() {
  if (typeof Worker !== 'function') return;
  try {
    jsonWorker = new Worker('/worker.js');
    jsonWorker.addEventListener('message', handleWorkerMessage);
    jsonWorker.addEventListener('error', () => {
      workerDisabled = true;
      try {
        jsonWorker?.terminate();
      } catch {
        // The worker may already be gone.
      }
      jsonWorker = null;
      setToast('后台解析不可用，已切换为同步模式', 'error');
      parseCurrent();
      if (state.view !== 'tree') generateOutput(state.view);
    });
  } catch {
    jsonWorker = null;
  }
}

function handleWorkerMessage(event) {
  const data = event.data || {};
  if (data.type === 'generate') {
    if (data.id !== outputRequestId || state.text !== outputRequestText) return;
    if (!data.ok) {
      showOutputError(data.error);
      return;
    }
    document.documentElement.dataset.jsonGenerateWorker = 'true';
    applyOutput(data.output, data.warnings || [], state.outputKind);
    return;
  }
  if (data.type !== 'parse' || data.id !== parseRequestId) return;
  if (state.text !== parseRequestText) return;
  if (!data.ok) {
    applyParseError(data.error);
    return;
  }
  document.documentElement.dataset.jsonWorker = 'true';
  applyParsedResult({ root: null, lines: data.lines, stats: data.stats }, data.containerPaths || []);
}

function applyParseError(error) {
  state.parseError = error;
  state.root = null;
  state.containerPaths = [];
  state.lines = [];
  state.stats = { totalNodes: 0, objectCount: 0, arrayCount: 0, valueCount: 0, expandedCount: 0, maxDepth: 0 };
  renderStats();
  dom.treeRows.replaceChildren();
  showError(error);
  if (state.view !== 'tree') showOutputError(error);
}

function applyParsedResult(result, containerPaths) {
  state.parseError = null;
  state.root = result.root;
  state.containerPaths = containerPaths;
  state.lines = result.lines;
  state.stats = result.stats;
  if (state.wrap && result.lines.length > WRAP_LINE_LIMIT) {
    state.wrap = false;
    storageSet('wrap', false);
    $('#wrap-values').checked = false;
    document.body.classList.remove('wrap-values');
    editorView?.dispatch({ effects: wrapCompartment.reconfigure([]) });
    setToast(`换行模式最多支持 ${WRAP_LINE_LIMIT} 行，已保持虚拟滚动`, 'error');
  }
  state.activeIndex = clamp(state.activeIndex, 0, Math.max(0, result.lines.length - 1));
  hideError();
  updateEmptyAndTree();
  setParseState('成功', 'success');
  renderStats();
  if (state.search) {
    applySearch(false);
    if (document.activeElement === dom.searchInput && state.matches.length) {
      scrollToIndex(state.matches[0], 'center');
      paintRows();
    }
  }
  renderTree();
  if (state.view !== 'tree') scheduleOutput(state.view);
}

function parseCurrentSync() {
  parseRequestText = state.text;
  try {
    const result = core.parseJson(state.text, state.collapsed);
    applyParsedResult(result, [...core.collectContainerPaths(result.root)]);
  } catch (error) {
    applyParseError(error);
  }
}

function parseCurrent() {
  state.parsing = false;
  if (isEmptyState()) {
    parseRequestId++;
    resetState();
    dom.treeRows.replaceChildren();
    dom.treeTop.style.height = '0px';
    dom.treeBottom.style.height = '0px';
    return;
  }
  if (jsonWorker && !workerDisabled && state.text.length >= WORKER_PARSE_THRESHOLD) {
    const id = ++parseRequestId;
    parseRequestText = state.text;
    state.parsing = true;
    setParseState('解析中', 'success');
    jsonWorker.postMessage({ id, type: 'parse', text: state.text, collapsed: [...state.collapsed] });
    return;
  }
  parseRequestId++;
  parseCurrentSync();
}

function scheduleParse() {
  if (!state.parsing) {
    state.parsing = true;
    setParseState('解析中', 'success');
  }
  debouncedParse();
}

const debouncedParse = debounce(parseCurrent, 300);

function setInputValue(value, options = {}) {
  setEditorValue(value, options);
}

function scrollToIndex(index, align = 'center') {
  if (!state.lines.length) return;
  const target = clamp(index, 0, state.lines.length - 1);
  const viewport = dom.treeScroll.clientHeight;
  if (state.wrap) {
    const row = dom.treeRows.querySelector(`[data-index="${target}"]`);
    if (!row) return;
    const scrollRect = dom.treeScroll.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const itemTop = rowRect.top - scrollRect.top + dom.treeScroll.scrollTop;
    const itemBottom = itemTop + rowRect.height;
    let next = dom.treeScroll.scrollTop;
    if (align === 'center') next = Math.max(0, itemTop - viewport / 2 + rowRect.height / 2);
    else if (itemTop < next) next = itemTop;
    else if (itemBottom > next + viewport) next = itemBottom - viewport;
    dom.treeScroll.scrollTop = next;
    return;
  }
  const itemTop = target * ROW_HEIGHT;
  const itemBottom = itemTop + ROW_HEIGHT;
  let next = dom.treeScroll.scrollTop;
  if (align === 'center') {
    next = Math.max(0, itemTop - viewport / 2 + ROW_HEIGHT / 2);
  } else if (itemTop < next) {
    next = itemTop;
  } else if (itemBottom > next + viewport) {
    next = itemBottom - viewport;
  }
  if (next !== dom.treeScroll.scrollTop) dom.treeScroll.scrollTop = next;
  paintRows();
}

function setActiveIndex(index, focus = false) {
  if (!state.lines.length) return;
  state.activeIndex = clamp(index, 0, state.lines.length - 1);
  if (state.wrap) {
    scrollToIndex(state.activeIndex, 'center');
    updateRowStates();
    if (focus) dom.treeScroll.focus({ preventScroll: true });
    return;
  }
  const start = Math.floor(dom.treeScroll.scrollTop / ROW_HEIGHT) - OVERSCAN;
  const end = start + Math.ceil(dom.treeScroll.clientHeight / ROW_HEIGHT) + OVERSCAN * 2;
  if (state.activeIndex < start || state.activeIndex > end) scrollToIndex(state.activeIndex, 'center');
  paintRows();
  if (focus) dom.treeScroll.focus({ preventScroll: true });
}

function parentIndex(index) {
  const line = state.lines[index];
  if (!line) return index;
  const path = line.path;
  const parentPath = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
  if (!parentPath) return index;
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    if (state.lines[cursor].path === parentPath) return cursor;
  }
  return index;
}

function togglePath(path) {
  if (!path) return;
  const top = dom.treeScroll.scrollTop;
  if (state.collapsed.has(path)) state.collapsed.delete(path);
  else state.collapsed.add(path);
  parseCurrent();
  dom.treeScroll.scrollTop = top;
  paintRows();
}

function toggleLine(index) {
  const line = state.lines[index];
  if (!line || !line.hasChildren) return;
  togglePath(line.path);
}

function updateSearchCount() {
  if (!state.search) {
    dom.searchCount.textContent = '';
    return;
  }
  if (!state.matches.length) {
    dom.searchCount.textContent = '0 个结果';
    return;
  }
  const position = state.currentMatch >= 0 ? state.currentMatch + 1 : 1;
  dom.searchCount.textContent = `${position}/${state.matches.length} 结果`;
}

function applySearch(scroll = true) {
  state.search = dom.searchInput.value.trim();
  state.matches = core.findMatches(state.lines, state.search);
  state.matchSet = new Set(state.matches);
  state.currentMatch = state.matches.length ? 0 : -1;
  updateSearchCount();
  paintRows();
  if (state.wrap) updateRowStates();
  if (state.search && scroll && state.matches.length) {
    scrollToIndex(state.matches[0], 'center');
    paintRows();
  }
}

const debouncedSearch = debounce(() => applySearch(true), 250);

function jumpMatch(direction) {
  if (!state.matches.length) return;
  const current = state.currentMatch < 0 ? 0 : state.currentMatch;
  const next = (current + direction + state.matches.length) % state.matches.length;
  state.currentMatch = next;
  updateSearchCount();
  scrollToIndex(state.matches[next], 'center');
  setActiveIndex(state.matches[next], true);
}

function renderRow(line, index) {
  const row = element('div', 'json-row');
  row.dataset.index = String(index);
  row.id = `json-row-${index}`;
  row.setAttribute('role', 'treeitem');
  row.setAttribute('aria-level', String(line.level + 1));
  if (line.hasChildren) row.setAttribute('aria-expanded', String(!line.collapsed));
  if (index === state.activeIndex) row.classList.add('active');
  if (state.matchSet.has(index)) row.classList.add('search-match');
  const currentLine = currentMatchLine();
  if (index === currentLine) row.classList.add('current-match');

  if (state.showLineNumbers) row.appendChild(element('span', 'line-no', String(index + 1)));
  const content = element('div', 'row-content');
  const indent = element('span', 'indent');
  indent.style.inlineSize = `${line.level * 18}px`;
  content.appendChild(indent);

  if (line.showKey) {
    const key = element('span', 'key-text');
    appendHighlighted(key, line.key, state.search);
    content.appendChild(key);
    content.appendChild(element('span', 'colon', ':'));
  }

  if (line.hasChildren) {
    const twisty = element('span', 'twisty', line.collapsed ? '+' : '−');
    twisty.dataset.path = line.path;
    twisty.setAttribute('aria-hidden', 'true');
    twisty.title = line.collapsed ? '展开' : '折叠';
    content.appendChild(twisty);
  }

  if (line.type === 'open' || line.type === 'close' || line.type === 'collapsed') {
    const bracket = element('span', 'bracket');
    if (line.type === 'collapsed') {
      bracket.textContent = `${line.bracketOpen}...${line.bracketClose}`;
    } else if (line.type === 'open') {
      bracket.textContent = line.bracketOpen;
    } else {
      bracket.textContent = line.bracketClose;
    }
    content.appendChild(bracket);
  }

  if (line.type === 'value') {
    const value = element('span', `value-${line.valueType}`);
    appendHighlighted(value, line.rawValue, state.search);
    content.appendChild(value);
  }

  if (line.trailingComma) content.appendChild(element('span', 'comma', ','));

  if (state.showNodeActions && line.type !== 'close') {
    const actions = element('span', 'row-actions');
    const path = element('button', 'node-path', line.path);
    path.type = 'button';
    path.dataset.path = line.path;
    path.setAttribute('aria-label', `复制路径 ${line.path}`);
    path.title = `复制路径 ${line.path}`;
    actions.appendChild(path);
    if (line.type === 'value') {
      const copy = element('button', 'copy-value', '复制');
      copy.type = 'button';
      copy.dataset.value = line.rawValue;
      copy.setAttribute('aria-label', `复制值 ${line.rawValue}`);
      copy.title = '复制当前值';
      actions.appendChild(copy);
    }
    content.appendChild(actions);
  }

  row.appendChild(content);
  return row;
}

function paintRows() {
  if (!state.lines.length || dom.treeScroll.hidden) {
    dom.treeRows.replaceChildren();
    delete dom.treeRows.dataset.wrap;
    dom.treeTop.style.height = '0px';
    dom.treeBottom.style.height = '0px';
    dom.treeScroll.removeAttribute('aria-activedescendant');
    return;
  }
  if (state.wrap) {
    dom.treeTop.style.height = '0px';
    dom.treeBottom.style.height = '0px';
    if (dom.treeRows.dataset.wrap !== 'true' || dom.treeRows.childElementCount !== state.lines.length) {
      const fragment = document.createDocumentFragment();
      state.lines.forEach((line, index) => fragment.appendChild(renderRow(line, index)));
      dom.treeRows.replaceChildren(fragment);
      dom.treeRows.dataset.wrap = 'true';
      updateRowStates();
    }
    return;
  }
  delete dom.treeRows.dataset.wrap;
  const total = state.lines.length;
  const viewport = Math.max(dom.treeScroll.clientHeight, ROW_HEIGHT);
  const maxScrollTop = Math.max(0, total * ROW_HEIGHT - dom.treeScroll.clientHeight);
  if (dom.treeScroll.scrollTop > maxScrollTop) dom.treeScroll.scrollTop = maxScrollTop;
  const scrollTop = dom.treeScroll.scrollTop;
  const start = Math.min(Math.max(0, total - 1), Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN));
  const end = Math.min(total, start + Math.ceil(viewport / ROW_HEIGHT) + OVERSCAN * 2);
  dom.treeTop.style.height = `${start * ROW_HEIGHT}px`;
  dom.treeBottom.style.height = `${Math.max(0, total - end) * ROW_HEIGHT}px`;
  const fragment = document.createDocumentFragment();
  for (let index = start; index < end; index++) fragment.appendChild(renderRow(state.lines[index], index));
  dom.treeRows.replaceChildren(fragment);
  if (state.activeIndex >= start && state.activeIndex < end) {
    dom.treeScroll.setAttribute('aria-activedescendant', `json-row-${state.activeIndex}`);
  } else {
    dom.treeScroll.removeAttribute('aria-activedescendant');
  }
}

const rafPaint = () => requestAnimationFrame(paintRows);

function renderTree() {
  const scrollTop = dom.treeScroll.scrollTop;
  if (state.wrap) {
    dom.treeRows.dataset.wrap = 'false';
    paintRows();
  } else {
    dom.treeRows.replaceChildren();
    paintRows();
  }
  const maxScrollTop = state.wrap
    ? Math.max(0, dom.treeScroll.scrollHeight - dom.treeScroll.clientHeight)
    : Math.max(0, state.lines.length * ROW_HEIGHT - dom.treeScroll.clientHeight);
  const targetScroll = Math.min(scrollTop, maxScrollTop);
  if (dom.treeScroll.scrollTop !== targetScroll) {
    dom.treeScroll.scrollTop = targetScroll;
    paintRows();
  }
  renderStats();
}

async function copyToClipboard(text) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('浏览器不支持剪贴板');
  await navigator.clipboard.writeText(text);
}

async function copyText(text, message) {
  try {
    await copyToClipboard(text);
    setToast(message || '已复制');
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      const ok = document.execCommand('copy');
      setToast(ok ? message || '已复制' : '复制失败，请手动复制', ok ? 'info' : 'error');
    } catch {
      setToast('复制失败，请手动复制', 'error');
    } finally {
      area.remove();
    }
  }
}

function download(kind) {
  if (!state.text.trim()) {
    setToast('没有可下载的内容', 'error');
    return;
  }
  const stamp = formatDate(new Date(), 'yyyy-MM-dd_HHmm');
  downloadBlob(new Blob([state.text], { type: kind === 'json' ? 'application/json' : 'text/plain' }), `${stamp}.${kind}`);
  dom.downloadMenu.open = false;
  setToast(`已下载 ${kind.toUpperCase()}`);
}

function applyTheme(value) {
  const theme = ['system', 'light', 'dark'].includes(value) ? value : 'system';
  state.theme = theme;
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  $('#theme').value = theme;
  storageSet('theme', theme);
}

function setSplit(percent) {
  const value = clamp(Number(percent) || 50, 20, 80);
  state.split = value;
  document.documentElement.style.setProperty('--split', `${value}%`);
  dom.splitter.setAttribute('aria-valuenow', String(Math.round(value)));
  storageSet('split', value);
}

function setupSplitter() {
  setSplit(state.split);
  let dragging = false;
  let startX = 0;
  let startSplit = state.split;
  dom.splitter.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragging = true;
    startX = event.clientX;
    startSplit = state.split;
    dom.splitter.classList.add('dragging');
    dom.splitter.setPointerCapture(event.pointerId);
  });
  dom.splitter.addEventListener('pointermove', event => {
    if (!dragging) return;
    const workspace = dom.splitter.parentElement.getBoundingClientRect().width;
    if (!workspace) return;
    setSplit(startSplit + ((event.clientX - startX) / workspace) * 100);
  });
  const endDrag = event => {
    if (!dragging) return;
    dragging = false;
    dom.splitter.classList.remove('dragging');
    if (dom.splitter.hasPointerCapture(event.pointerId)) dom.splitter.releasePointerCapture(event.pointerId);
  };
  dom.splitter.addEventListener('pointerup', endDrag);
  dom.splitter.addEventListener('pointercancel', endDrag);
  dom.splitter.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      setSplit(state.split + (event.key === 'ArrowRight' ? 2 : -2));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setSplit(20);
    } else if (event.key === 'End') {
      event.preventDefault();
      setSplit(80);
    }
  });
  dom.splitter.addEventListener('dblclick', () => setSplit(50));
}

function setupTreeKeyboard() {
  dom.treeScroll.addEventListener('keydown', event => {
    if (!state.lines.length) return;
    if (event.target !== dom.treeScroll) return;
    const current = state.lines[state.activeIndex];
    let handled = true;
    switch (event.key) {
      case 'ArrowDown':
        setActiveIndex(state.activeIndex + 1);
        break;
      case 'ArrowUp':
        setActiveIndex(state.activeIndex - 1);
        break;
      case 'Home':
        setActiveIndex(0);
        break;
      case 'End':
        setActiveIndex(state.lines.length - 1);
        break;
      case 'ArrowRight':
        if (current && current.hasChildren && current.type === 'collapsed') toggleLine(state.activeIndex);
        else if (current && current.hasChildren) setActiveIndex(state.activeIndex + 1);
        break;
      case 'ArrowLeft':
        if (current && current.hasChildren && !current.collapsed) toggleLine(state.activeIndex);
        else setActiveIndex(parentIndex(state.activeIndex));
        break;
      case 'Enter':
      case ' ':
        if (current && current.hasChildren) toggleLine(state.activeIndex);
        break;
      default:
        handled = false;
    }
    if (handled) event.preventDefault();
  });
}

function setupViewTabs() {
  const views = ['tree', 'schema', 'typescript'];
  dom.viewTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setView(views[index]));
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % views.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + views.length) % views.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = views.length - 1;
      else return;
      event.preventDefault();
      setView(views[next]);
      dom.viewTabs[next].focus();
    });
  });
  $('#copy-output').addEventListener('click', () => {
    if (!state.outputText) {
      setToast('当前没有可复制的生成结果', 'error');
      return;
    }
    copyText(state.outputText, `已复制 ${outputKindLabel(state.outputKind)}`);
  });
  $('#download-output').addEventListener('click', () => {
    if (!state.outputText) {
      setToast('当前没有可下载的生成结果', 'error');
      return;
    }
    const isSchema = state.outputKind === 'schema';
    downloadBlob(
      new Blob([state.outputText], { type: isSchema ? 'application/json' : 'text/plain' }),
      isSchema ? 'schema.json' : 'types.ts'
    );
    setToast(`已下载 ${isSchema ? 'schema.json' : 'types.ts'}`);
  });
}

function setupActions() {
  $('#format').addEventListener('click', () => {
    try {
      if (!state.text.trim()) throw new Error('请先输入 JSON 内容');
      setInputValue(core.formatJson(state.text));
      setToast('格式化成功');
    } catch (error) {
      showError(error);
      setToast(`格式化失败：${error.message}`, 'error');
    }
  });
  $('#compress').addEventListener('click', () => {
    try {
      if (!state.text.trim()) throw new Error('请先输入 JSON 内容');
      setInputValue(core.minifyJson(state.text));
      setToast('压缩成功');
    } catch (error) {
      showError(error);
      setToast(`压缩失败：${error.message}`, 'error');
    }
  });
  $('#escape').addEventListener('click', () => {
    try {
      if (!state.text.trim()) throw new Error('请先输入 JSON 内容');
      setInputValue(core.escapeJson(state.text));
      setToast('转义成功');
    } catch (error) {
      showError(error);
      setToast(`转义失败：${error.message}`, 'error');
    }
  });
  $('#unescape').addEventListener('click', () => {
    try {
      if (!state.text.trim()) throw new Error('请先输入 JSON 内容');
      setInputValue(core.unescapeJson(state.text));
      setToast('取消转义成功');
    } catch (error) {
      // Do not hide the current valid tree for a no-op unescape attempt.
      setToast(`${error.message || '当前内容不是已转义的字符串'}，已保留当前内容`, 'error');
    }
  });
  $('#clear').addEventListener('click', () => {
    state.collapsed.clear();
    setInputValue('', { immediate: true });
    setToast('已清空内容');
  });
  $('#sample').addEventListener('click', () => {
    state.collapsed.clear();
    state.search = '';
    dom.searchInput.value = '';
    state.matches = [];
    state.matchSet = new Set();
    state.currentMatch = -1;
    updateSearchCount();
    setInputValue(SAMPLE);
    setToast('已加载示例数据');
  });
  $('#copy-json').addEventListener('click', () => {
    try {
      if (!state.text.trim()) throw new Error('没有可复制的内容');
      copyText(core.formatJson(state.text), '已复制整个 JSON');
    } catch (error) {
      setToast(`复制失败：${error.message}`, 'error');
    }
  });
  $('#expand-all').addEventListener('click', () => {
    state.collapsed.clear();
    parseCurrent();
    setToast('已展开全部节点');
  });
  $('#collapse-all').addEventListener('click', () => {
    if (!state.lines.length) return;
    state.collapsed = new Set(state.containerPaths);
    parseCurrent();
    setToast('已折叠全部节点');
  });
  dom.downloadMenu.addEventListener('click', event => {
    const button = event.target.closest('[data-download]');
    if (button) download(button.dataset.download);
  });
  document.addEventListener('click', event => {
    if (dom.downloadMenu.open && !dom.downloadMenu.contains(event.target)) dom.downloadMenu.open = false;
  });

  $('#show-line-numbers').addEventListener('change', event => {
    state.showLineNumbers = event.target.checked;
    document.body.classList.toggle('no-line-numbers', !state.showLineNumbers);
    storageSet('showLineNumbers', state.showLineNumbers);
    editorView?.dispatch({
      effects: lineNumberCompartment.reconfigure(state.showLineNumbers ? lineNumbers() : [])
    });
    renderTree();
  });
  $('#wrap-values').addEventListener('change', event => {
    if (event.target.checked && state.lines.length > WRAP_LINE_LIMIT) {
      event.target.checked = false;
      setToast(`换行模式最多支持 ${WRAP_LINE_LIMIT} 行，当前内容请使用虚拟滚动`, 'error');
      return;
    }
    state.wrap = event.target.checked;
    document.body.classList.toggle('wrap-values', state.wrap);
    storageSet('wrap', state.wrap);
    editorView?.dispatch({
      effects: wrapCompartment.reconfigure(state.wrap ? EditorView.lineWrapping : [])
    });
    renderTree();
  });
  $('#show-node-actions').addEventListener('change', event => {
    state.showNodeActions = event.target.checked;
    storageSet('showNodeActions', state.showNodeActions);
    renderTree();
  });
  $('#theme').addEventListener('change', event => applyTheme(event.target.value));

  dom.searchInput.addEventListener('input', debouncedSearch);
  dom.searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (state.matches.length) jumpMatch(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Escape') {
      dom.searchInput.value = '';
      applySearch(false);
    }
  });
  dom.searchPrev.addEventListener('click', () => jumpMatch(-1));
  dom.searchNext.addEventListener('click', () => jumpMatch(1));

  dom.treeScroll.addEventListener('scroll', throttle(rafPaint, 16));
  dom.treeScroll.addEventListener('click', event => {
    const twisty = event.target.closest('.twisty');
    const pathButton = event.target.closest('.node-path');
    const copyButton = event.target.closest('.copy-value');
    if (twisty) {
      event.preventDefault();
      togglePath(twisty.dataset.path);
      return;
    }
    if (pathButton) {
      event.preventDefault();
      copyText(pathButton.dataset.path, '已复制路径');
      return;
    }
    if (copyButton) {
      event.preventDefault();
      copyText(copyButton.dataset.value, '已复制值');
      return;
    }
    const row = event.target.closest('.json-row');
    if (row) {
      state.activeIndex = Number(row.dataset.index) || 0;
      paintRows();
      if (state.wrap) updateRowStates();
      dom.treeScroll.focus({ preventScroll: true });
    }
  });
}

function setupResponsive() {
  const resize = () => {
    paintRows();
  };
  window.addEventListener('resize', throttle(resize, 100));
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(throttle(() => {
      paintRows();
    }, 50));
    observer.observe(dom.treeScroll);
    observer.observe(dom.editorHost);
  }
}

function boot() {
  state.text = SAMPLE;
  document.body.classList.toggle('no-line-numbers', !state.showLineNumbers);
  document.body.classList.toggle('wrap-values', state.wrap);
  $('#show-line-numbers').checked = state.showLineNumbers;
  $('#wrap-values').checked = state.wrap;
  $('#show-node-actions').checked = state.showNodeActions;
  $('#theme').value = state.theme;
  applyTheme(state.theme);
  renderLineCount();
  setupWorker();
  createJsonEditor();
  setupViewTabs();
  setupSplitter();
  setupTreeKeyboard();
  setupActions();
  setupResponsive();
  parseCurrent();
  requestAnimationFrame(() => {
    paintRows();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
