'use client'
import React, {useRef, useState} from 'react';
import Papa from 'papaparse';
import {calculateColumnWidths, decodeUtf8Csv, nextCellPosition, prepareCsvRows, shouldNavigate} from './grid.mjs';

export default function Csv() {
    const [data, setData] = useState<string[][]>([]);
    const [colWidths, setColWidths] = useState<number[]>([]);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const parseRequestId = useRef(0);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        const file = input.files ? input.files[0] : undefined;
        if (!file) return;
        const requestId = ++parseRequestId.current;
        setErrorMessage('');
        file.arrayBuffer().then(
            (buffer) => {
                if (requestId !== parseRequestId.current) return;
                input.value = '';
                const decoded = decodeUtf8Csv(buffer);
                if (!decoded.ok) {
                    setData([]);
                    setColWidths([]);
                    setErrorMessage(decoded.error);
                    return;
                }
                const rawText = decoded.text;
                const result = Papa.parse<string[]>(rawText);
                const prepared = prepareCsvRows(result, { rawText });
                if (!prepared.ok) {
                    setData([]);
                    setColWidths([]);
                    setErrorMessage(prepared.error);
                    return;
                }
                setData(prepared.rows);
                setColWidths(calculateColumnWidths(prepared.rows));
            },
            () => {
                if (requestId !== parseRequestId.current) return;
                input.value = '';
                setData([]);
                setColWidths([]);
                setErrorMessage('Could not read that CSV file. Choose a valid UTF-8 CSV file.');
            },
        );
    };

    const handleCellChange = (rowIndex: number, cellIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
        const newData = [...data];
        newData[rowIndex] = [...data[rowIndex]];
        newData[rowIndex][cellIndex] = e.target.value;
        setData(newData);
        setColWidths(calculateColumnWidths(newData));
    };

    const handleKeyDown = (rowIndex: number, cellIndex: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const {selectionStart, selectionEnd, value} = e.currentTarget;
        if (!shouldNavigate(e.key, selectionStart, selectionEnd, value.length)) return;
        const next = nextCellPosition(data, rowIndex, cellIndex, e.key);
        if (!next) return;
        const target = document.getElementById(`${next.row}-${next.col}`);
        if (target) {
            e.preventDefault();
            target.focus();
        }
    };

    return (
        <div className="container p-2">
            {!data.length ? (
                <div lang="en" className="flex flex-col justify-center items-center min-h-screen gap-2">
                    <label htmlFor="csv-file" className="font-semibold">Open a UTF-8 CSV file</label>
                    <input
                        id="csv-file"
                        aria-describedby="csv-help"
                        type="file"
                        accept=".csv"
                        onChange={handleFileChange}
                        className="max-w-full p-2 shadow cursor-pointer"
                    />
                    <p id="csv-help" className="text-center text-sm text-gray-600">
                        Edits stay in this tab. Reloading discards edits.
                    </p>
                    {errorMessage ? (
                        <p role="alert" className="text-center text-sm text-red-700">
                            {errorMessage}
                        </p>
                    ) : null}
                </div>
            ) : (
                <table className="min-w-full bg-white border border-gray-200">
                    <tbody>
                    {data.map((row, rowIndex) => (
                        <tr key={rowIndex} className={rowIndex % 2 === 0 ? 'bg-gray-100' : ''}>
                            <td style={{width: '100px', textAlign: 'center'}}
                                className="border-t border-gray-200 text-gray-600">{rowIndex + 1}</td>
                            {row.map((cell, cellIndex) => (
                                <td key={cellIndex} className="border-t border-gray-200 text-gray-600">
                                    <input
                                        id={`${rowIndex}-${cellIndex}`}
                                        aria-label={`Row ${rowIndex + 1}, column ${cellIndex + 1}`}
                                        value={cell}
                                        onChange={(e) => handleCellChange(rowIndex, cellIndex, e)}
                                        onKeyDown={(e) => handleKeyDown(rowIndex, cellIndex, e)}
                                        style={{width: colWidths[cellIndex]}}
                                    />
                                </td>
                            ))}
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
