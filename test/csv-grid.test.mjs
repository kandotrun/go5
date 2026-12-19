import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateColumnWidths, nextCellPosition, shouldNavigate } from '../src/app/csv/grid.mjs';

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
