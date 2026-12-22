import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import Papa from 'papaparse';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { calculateColumnWidths, decodeUtf8Csv, nextCellPosition, prepareCsvRows, shouldNavigate } from '../src/app/csv/grid.mjs';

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

test('decodeUtf8Csv accepts valid UTF-8 (including BOM and Japanese) and rejects non-UTF-8 encodings', () => {
    const utf8Bytes = new TextEncoder().encode('名前,金額\nお茶,100\n');
    assert.deepEqual(decodeUtf8Csv(utf8Bytes), { ok: true, text: '名前,金額\nお茶,100\n' });

    const utf8Bom = new Uint8Array([0xef, 0xbb, 0xbf, ...utf8Bytes]);
    assert.deepEqual(decodeUtf8Csv(utf8Bom), { ok: true, text: '名前,金額\nお茶,100\n' });

    const slicedBuffer = new Uint8Array([0xff, ...new TextEncoder().encode('a,b'), 0xff]).subarray(1, 4);
    assert.deepEqual(decodeUtf8Csv(slicedBuffer), { ok: true, text: 'a,b' });

    const shiftJisBytes = new Uint8Array([
        0x96, 0xbc, 0x91, 0x4f, 0x2c, 0x8b, 0xe0, 0x8a, 0x7a, 0x0a,
        0x82, 0xa8, 0x92, 0x83, 0x2c, 0x31, 0x30, 0x30,
    ]);
    const utf16LeBom = new Uint8Array([0xff, 0xfe, 0x61, 0x00, 0x2c, 0x00, 0x62, 0x00]);
    const utf16BeBom = new Uint8Array([0xfe, 0xff, 0x00, 0x61, 0x00, 0x2c, 0x00, 0x62]);
    const utf16LeNoBom = new Uint8Array([0x61, 0x00, 0x2c, 0x00, 0x62, 0x00]);
    const utf16BeNoBom = new Uint8Array([0x00, 0x61, 0x00, 0x2c, 0x00, 0x62]);
    const truncatedUtf8 = new Uint8Array([0xe3, 0x81]);
    for (const bad of [
        shiftJisBytes,
        shiftJisBytes.buffer,
        utf16LeBom,
        utf16BeBom,
        utf16LeNoBom,
        utf16BeNoBom,
        truncatedUtf8,
    ]) {
        const res = decodeUtf8Csv(bad);
        assert.equal(res.ok, false);
        assert.match(res.error, /UTF-8/);
    }

    const pageSource = readFileSync(new URL('../src/app/csv/page.tsx', import.meta.url), 'utf8');
    assert.match(pageSource, /file\.arrayBuffer\(\)/);
    assert.match(pageSource, /decodeUtf8Csv\(/);
    assert.doesNotMatch(pageSource, /file\.text\(\)/);
});
