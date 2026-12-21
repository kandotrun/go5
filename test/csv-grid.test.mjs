import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import Papa from 'papaparse';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { calculateColumnWidths, nextCellPosition, prepareCsvRows, shouldNavigate } from '../src/app/csv/grid.mjs';

test('calculateColumnWidths handles ragged rows and minimum cell width', () => {
    assert.deepEqual(calculateColumnWidths([['a', 'hello'], ['123456', '', 'x']]), [60, 50, 20]);
    assert.deepEqual(calculateColumnWidths([]), []);
});

test('nextCellPosition clamps ragged rows and skips empty rows vertically', () => {
    const rows = [
        ['a', 'b', 'c'],
        [],
        ['d'],
        ['e', 'f'],
    ];
    assert.deepEqual(nextCellPosition(rows, 0, 2, 'ArrowDown'), { row: 2, col: 0 });
    assert.deepEqual(nextCellPosition(rows, 2, 0, 'ArrowUp'), { row: 0, col: 0 });
    assert.deepEqual(nextCellPosition(rows, 2, 0, 'ArrowDown'), { row: 3, col: 0 });
    assert.equal(nextCellPosition(rows, 0, 0, 'ArrowUp'), null);
    assert.equal(nextCellPosition(rows, 3, 1, 'ArrowDown'), null);
});

test('nextCellPosition stays within row bounds horizontally and ignores other keys', () => {
    const rows = [['a', 'b']];
    assert.deepEqual(nextCellPosition(rows, 0, 0, 'ArrowRight'), { row: 0, col: 1 });
    assert.equal(nextCellPosition(rows, 0, 1, 'ArrowRight'), null);
    assert.deepEqual(nextCellPosition(rows, 0, 1, 'ArrowLeft'), { row: 0, col: 0 });
    assert.equal(nextCellPosition(rows, 0, 0, 'ArrowLeft'), null);
    assert.equal(nextCellPosition(rows, 0, 0, 'Enter'), null);
});

test('horizontal arrows edit text before leaving a cell', () => {
    assert.equal(shouldNavigate('ArrowRight', 1, 1, 3), false);
    assert.equal(shouldNavigate('ArrowLeft', 1, 1, 3), false);
    assert.equal(shouldNavigate('ArrowLeft', 0, 3, 3), false);
    assert.equal(shouldNavigate('ArrowRight', 0, 3, 3), false);
    assert.equal(shouldNavigate('ArrowLeft', 0, 0, 3), true);
    assert.equal(shouldNavigate('ArrowRight', 3, 3, 3), true);
    assert.equal(shouldNavigate('ArrowDown', 1, 1, 3), true);
});

test('long CSV fields remain editable without pushing the next column off screen', () => {
    assert.deepEqual(calculateColumnWidths([['x'.repeat(10000), 'abc']]), [480, 30]);
    assert.deepEqual(calculateColumnWidths([['x'.repeat(47)]]), [470]);
});

test('nested CSV layout renders children without duplicate html or body tags', () => {
    const layoutPath = new URL('../src/app/csv/layout.tsx', import.meta.url);
    const source = readFileSync(layoutPath, 'utf8');
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const req = createRequire(import.meta.url);
    const mod = { exports: {} };
    const load = new Function('require', 'module', 'exports', outputText);
    load((id) => (id.endsWith('.css') ? {} : req(id)), mod, mod.exports);

    assert.equal(mod.exports.metadata.title, 'CSV Viewer | 🧪Go5 Lab.');
    const markup = renderToStaticMarkup(
        React.createElement(mod.exports.default, null, React.createElement('div', { id: 'probe' }, 'ok')),
    );
    assert.equal(markup, '<div id="probe">ok</div>');
    assert.doesNotMatch(markup, /<(?:html|body)\b/i);
});

test('prepareCsvRows strips trailing EOF empty row while preserving ragged, middle blank, and quoted empty rows', () => {
    const raggedCsv = 'item,quantity\nTea,2,"green, loose leaf"\nCoffee\n';
    const withTrailingNewline = prepareCsvRows(Papa.parse(raggedCsv), { rawText: raggedCsv });
    assert.deepEqual(withTrailingNewline, {
        ok: true,
        rows: [
            ['item', 'quantity'],
            ['Tea', '2', 'green, loose leaf'],
            ['Coffee'],
        ],
    });

    const singleColumnCsv = 'alpha\n\nbeta\n';
    const singleColumn = prepareCsvRows(Papa.parse(singleColumnCsv), { rawText: singleColumnCsv });
    assert.deepEqual(singleColumn, {
        ok: true,
        rows: [['alpha'], [''], ['beta']],
    });

    const quotedEmptyNoEof = 'alpha\n""';
    const quotedEmptyWithEof = 'alpha\n""\n';
    assert.deepEqual(prepareCsvRows(Papa.parse(quotedEmptyNoEof), { rawText: quotedEmptyNoEof }), {
        ok: true,
        rows: [['alpha'], ['']],
    });
    assert.deepEqual(prepareCsvRows(Papa.parse(quotedEmptyWithEof), { rawText: quotedEmptyWithEof }), {
        ok: true,
        rows: [['alpha'], ['']],
    });

    const singleQuotedEmpty = '""';
    const singleQuotedEmptyEof = '""\n';
    assert.deepEqual(prepareCsvRows(Papa.parse(singleQuotedEmpty), { rawText: singleQuotedEmpty }), {
        ok: true,
        rows: [['']],
    });
    assert.deepEqual(prepareCsvRows(Papa.parse(singleQuotedEmptyEof), { rawText: singleQuotedEmptyEof }), {
        ok: true,
        rows: [['']],
    });

    const mixedCrLf = 'a\rb\r\n';
    assert.deepEqual(prepareCsvRows(Papa.parse(mixedCrLf), { rawText: mixedCrLf }), {
        ok: true,
        rows: [['a'], ['b']],
    });
    const quotedLfAfterCr = 'a\r"\n"';
    const quotedLfAfterCrWithEof = 'a\r"\n"\r\n';
    assert.deepEqual(prepareCsvRows(Papa.parse(quotedLfAfterCr), { rawText: quotedLfAfterCr }), {
        ok: true,
        rows: [['a'], ['\n']],
    });
    assert.deepEqual(prepareCsvRows(Papa.parse(quotedLfAfterCrWithEof), { rawText: quotedLfAfterCrWithEof }), {
        ok: true,
        rows: [['a'], ['\n']],
    });
});

test('prepareCsvRows rejects empty, newline-only, and malformed quoted CSV files', () => {
    for (const content of ['', '\uFEFF', '\n\n', '\r\n\r\n']) {
        const res = prepareCsvRows(Papa.parse(content), { rawText: content });
        assert.equal(res.ok, false, JSON.stringify(content));
        assert.match(res.error, /empty/i);
    }

    const badQuotesCsv = 'a,b\n"unclosed,value';
    const badQuotes = prepareCsvRows(Papa.parse(badQuotesCsv), { rawText: badQuotesCsv });
    assert.equal(badQuotes.ok, false);
    assert.match(badQuotes.error, /malformed quotes on row 2/i);
});
