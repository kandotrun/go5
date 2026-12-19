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
