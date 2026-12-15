// Fastest Nested JSON Flattener to Dotted CSV.
//
// Reads the single /input/<id>.in file (a JSON array of objects), flattens
// nested plain objects into dotted column names, keeps arrays as compact
// JSON text, and writes /output/<id>.out as CSV: header of all column
// names in JavaScript's default string order, one line per input row,
// fields quoted only when they hold a comma, quote, LF or CR, LF line
// ends with a final LF.
//
// Where the time goes, measured on the practice case: JSON.parse first,
// then converting leaves, then assembling mostly-empty wide rows. So:
// parse with the built-in (it beats a hand scanner), convert each leaf
// to its final CSV field text during the single collecting walk (one
// regex test decides quoting for strings; numbers, booleans, nulls and
// arrays need no scan beyond a quote check), keep the column index in a
// null-prototype object, and assemble sparse rows from comma runs between their few cells
// instead of filling and joining a full-width field array. Dense rows
// still take the fill-and-join path.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

// Quote a field exactly when it holds a comma, double quote, LF or CR,
// doubling any inner quotes. Short fields take four indexOf scans (less
// overhead than the regex), long ones a single regex pass; either way a
// field with no quote at all (the common comma-only case) skips the
// replace pass.
function quoteField(s) {
  const needs =
    s.length > 24
      ? NEEDS_QUOTE.test(s)
      : s.indexOf(',') !== -1 ||
        s.indexOf('"') !== -1 ||
        s.indexOf('\n') !== -1 ||
        s.indexOf('\r') !== -1;
  if (!needs) return s;
  if (s.indexOf('"') === -1) return '"' + s + '"';
  return '"' + s.replaceAll('"', '""') + '"';
}

function main() {
  // Locate the one input case: /input/<id>.in -> /output/<id>.out.
  // Optional argv paths exist only so the program can be tried locally.
  let inPath = process.argv[2];
  let outPath = process.argv[3];
  if (!inPath) {
    const names = readdirSync('/input');
    let id = '';
    for (let i = 0; i < names.length; i++) {
      if (names[i].endsWith('.in')) {
        id = names[i].slice(0, -3);
        break;
      }
    }
    inPath = '/input/' + id + '.in';
    outPath = '/output/' + id + '.out';
  }

  const rows = JSON.parse(readFileSync(inPath, 'utf8'));

  // Provisional column index: name -> position in colNames, first-seen
  // order. A null-prototype object keeps keys like __proto__ and
  // constructor ordinary, and repeated lookups on it measured faster
  // than a Map on row-shaped inputs.
  const colIndex = Object.create(null);
  const colNames = [];
  // Per row, a flat list [provisionalIndex, fieldText, ...].
  const rowCells = new Array(rows.length);

  // Walk one object, appending its leaves to `cells` already converted
  // to final CSV field text. `prefix` is the dotted path so far
  // including its trailing dot ('' at the top level, so top-level names
  // need no concatenation).
  function walk(obj, prefix, cells) {
    for (const key in obj) {
      const v = obj[key];
      const t = typeof v;
      if (t === 'object' && v !== null && !Array.isArray(v)) {
        walk(v, prefix + key + '.', cells);
        continue;
      }
      const name = prefix + key;
      let idx = colIndex[name];
      if (idx === undefined) {
        idx = colNames.length;
        colIndex[name] = idx;
        colNames.push(name);
      }
      let field;
      if (t === 'string') {
        field = quoteField(v);
      } else if (t === 'number') {
        field = String(v); // same text JSON.stringify writes
      } else if (t === 'boolean') {
        field = v ? 'true' : 'false';
      } else if (v === null) {
        field = '';
      } else {
        // Array: compact JSON text, which holds no raw LF or CR, so
        // quoting turns only on a quote or a comma: [] and [{}] stay
        // unquoted, [1,2] and ["a"] quote.
        const text = JSON.stringify(v);
        if (text.indexOf('"') === -1) {
          field = text.indexOf(',') === -1 ? text : '"' + text + '"';
        } else {
          field = '"' + text.replaceAll('"', '""') + '"';
        }
      }
      cells.push(idx, field);
    }
  }

  for (let r = 0; r < rows.length; r++) {
    const cells = [];
    walk(rows[r], '', cells);
    rowCells[r] = cells;
  }

  // Header order is JavaScript's default string sort (UTF-16 code
  // units). remap[provisionalIndex] = final column position.
  const sorted = colNames.slice().sort();
  const nCols = sorted.length;
  const remap = new Array(nCols);
  for (let i = 0; i < nCols; i++) remap[colIndex[sorted[i]]] = i;

  const lines = new Array(rows.length + 1);
  const header = new Array(nCols);
  for (let i = 0; i < nCols; i++) header[i] = quoteField(sorted[i]);
  lines[0] = header.join(',');

  // Comma runs for sparse assembly, precomputed only while their total
  // size stays modest; wider tables repeat on the fly instead.
  let commaRuns = null;
  if (nCols <= 4096) {
    commaRuns = new Array(nCols + 1);
    for (let i = 0; i <= nCols; i++) commaRuns[i] = ','.repeat(i);
  }
  const run = commaRuns
    ? (k) => commaRuns[k]
    : (k) => ','.repeat(k);

  const fields = new Array(nCols);
  for (let r = 0; r < rows.length; r++) {
    const cells = rowCells[r];
    const m = cells.length / 2;
    if (m * 4 >= nCols) {
      // Dense row: fill the full-width array and join it.
      fields.fill('');
      for (let i = 0; i < cells.length; i += 2) {
        fields[remap[cells[i]]] = cells[i + 1];
      }
      lines[r + 1] = fields.join(',');
      continue;
    }
    // Sparse row: order its few cells by final column, then lay down
    // comma runs for the empty stretches between them. Commas before a
    // cell at column idx, previous cell at prev (0 before the first),
    // number idx - prev; the tail after the last cell is nCols-1-prev.
    const order = new Array(m);
    const at = new Array(m);
    for (let j = 0; j < m; j++) {
      order[j] = j;
      at[j] = remap[cells[2 * j]];
    }
    order.sort((a, b) => at[a] - at[b]);
    let line = '';
    let prev = 0;
    for (let j = 0; j < m; j++) {
      const idx = at[order[j]];
      line += run(idx - prev) + cells[2 * order[j] + 1];
      prev = idx;
    }
    line += m === 0 ? (nCols > 0 ? run(nCols - 1) : '') : run(nCols - 1 - prev);
    lines[r + 1] = line;
  }

  writeFileSync(outPath, lines.join('\n') + '\n');
}

main();
