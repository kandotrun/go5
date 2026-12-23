/**
 * @param {string[][]} rows
 * @returns {number[]}
 */
export function calculateColumnWidths(rows) {
    /** @type {number[]} */
    const widths = [];
    for (const row of rows) {
        row.forEach((cell, i) => {
            widths[i] = Math.max(widths[i] ?? 20, Math.min(480, cell.length * 10));
        });
    }
    return widths;
}

/** @type {Record<string, [number, number]>} */
const DELTA = {
    ArrowRight: [0, 1],
    ArrowLeft: [0, -1],
    ArrowDown: [1, 0],
    ArrowUp: [-1, 0],
};

/**
 * Compute the next focusable cell position for arrow-key navigation.
 * Skips empty rows vertically and clamps column index to ragged row lengths.
 *
 * @param {string[][]} rows
 * @param {number} rowIndex
 * @param {number} cellIndex
 * @param {string} key
 * @returns {{ row: number, col: number } | null}
 */
export function nextCellPosition(rows, rowIndex, cellIndex, key) {
    if (!Object.prototype.hasOwnProperty.call(DELTA, key)) return null;
    const [dy, dx] = DELTA[key];
    if (dy !== 0) {
        let row = rowIndex + dy;
        while (row >= 0 && row < rows.length && (!rows[row] || rows[row].length === 0)) {
            row += dy;
        }
        if (row < 0 || row >= rows.length) return null;
        return { row, col: Math.min(cellIndex, rows[row].length - 1) };
    }
    const currentRow = rows[rowIndex];
    if (!currentRow) return null;
    const col = cellIndex + dx;
    if (col < 0 || col >= currentRow.length) return null;
    return { row: rowIndex, col };
}

/**
 * Leave horizontal arrows to the input until its caret reaches the edge.
 * @param {string} key
 * @param {number | null} start
 * @param {number | null} end
 * @param {number} length
 */
export function shouldNavigate(key, start, end, length) {
    if (key === 'ArrowLeft') return start === 0 && end === 0;
    if (key === 'ArrowRight') return start === length && end === length;
    return true;
}

/**
 * Validate a PapaParse result, drop a single trailing blank row created by a
 * terminal record separator, and reject malformed quotes or empty-only files.
 *
 * @param {{ data?: unknown, errors?: Array<{ type?: string, code?: string, row?: number, message?: string }>, meta?: { linebreak?: string } }} result
 * @param {{ endsWithNewline?: boolean, rawText?: string }} [options]
 * @returns {{ ok: true, rows: string[][] } | { ok: false, error: string }}
 */
export function prepareCsvRows(result, options = {}) {
    const errors = Array.isArray(result?.errors) ? result.errors : [];
    const quoteError = errors.find((entry) => entry && entry.type === 'Quotes');
    if (quoteError) {
        const line = typeof quoteError.row === 'number' ? ` on row ${quoteError.row + 1}` : '';
        return {
            ok: false,
            error: `Could not parse that CSV file: malformed quotes${line}. Fix unmatched quotes and try again.`,
        };
    }

    const rawRows = Array.isArray(result?.data)
        ? result.data
              .filter((row) => Array.isArray(row))
              .map((row) => row.map((cell) => (cell == null ? '' : String(cell))))
        : [];

    const rawText = typeof options.rawText === 'string' ? options.rawText : undefined;
    const endsWithNewline =
        typeof options.endsWithNewline === 'boolean'
            ? options.endsWithNewline
            : rawText !== undefined
              ? /(?:\r\n|\n|\r)$/.test(rawText)
              : false;

    const rows = rawRows.slice();
    if (endsWithNewline && rows.length > 1) {
        const last = rows[rows.length - 1];
        const isTrailingCrLfArtifact =
            rawText !== undefined &&
            rawText.endsWith('\r\n') &&
            result?.meta?.linebreak === '\r' &&
            last.length === 1 &&
            last[0] === '\n';
        if ((last.length === 1 && last[0] === '') || isTrailingCrLfArtifact) {
            rows.pop();
        }
    }

    const isBlankRawText =
        rawText !== undefined && rawText.replace(/^\uFEFF/, '').replace(/[\r\n]/g, '') === '';
    const hasCells =
        !isBlankRawText &&
        (rawText !== undefined
            ? rows.some((row) => row.length > 0)
            : rows.some((row) => row.length > 1 || (row.length === 1 && row[0] !== '')));
    if (!hasCells) {
        return {
            ok: false,
            error: 'The selected CSV file is empty. Choose a non-empty UTF-8 CSV file.',
        };
    }

    return { ok: true, rows };
}

/**
 * Strictly decode UTF-8 CSV bytes (stripping a single leading UTF-8 BOM) so
 * non-UTF-8 files (e.g. Shift_JIS or UTF-16) fail cleanly instead of loading
 * U+FFFD replacement characters into the editable grid.
 *
 * @param {ArrayBuffer | ArrayBufferView} bytes
 * @returns {{ ok: true, text: string } | { ok: false, error: string }}
 */
export function decodeUtf8Csv(bytes) {
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (text.includes('\0')) {
            return {
                ok: false,
                error: 'Could not decode that file as UTF-8. Save it as a UTF-8 CSV file and try again.',
            };
        }
        return { ok: true, text };
    } catch {
        return {
            ok: false,
            error: 'Could not decode that file as UTF-8. Save it as a UTF-8 CSV file and try again.',
        };
    }
}
