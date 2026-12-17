import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateColumnWidths, nextCellPosition } from '../src/app/csv/grid.mjs';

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
