'use client'
import React, {useState} from 'react';
import Papa from 'papaparse';

export default function Csv() {
    const [data, setData] = useState<string[][]>([]);
    const [colWidths, setColWidths] = useState<number[]>([]);

    const calculateWidths = (data: string[][]) => {
        const widths: number[] = [];
        for (const row of data) {
            row.forEach((cell, i) => {
                widths[i] = Math.max(widths[i] ?? 20, cell.length * 10);
            });
        }
        setColWidths(widths);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files ? e.target.files[0] : undefined;
        if (file) {
            Papa.parse<string[]>(file, {
                complete: (result) => {
                    setData(result.data);
                    calculateWidths(result.data);
                },
            });
        }
    };

    const handleCellChange = (rowIndex: number, cellIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
        const newData = [...data];
        newData[rowIndex] = [...data[rowIndex]];
        newData[rowIndex][cellIndex] = e.target.value;
        setData(newData);
        calculateWidths(newData);
    };

    const handleKeyDown = (rowIndex: number, cellIndex: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const delta = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]};
        if (!Object.prototype.hasOwnProperty.call(delta, e.key)) return;
        const [dy, dx] = delta[e.key as keyof typeof delta];
        const row = rowIndex + dy;
        if (!data[row]) return;
        // Short rows have no placeholder cells. Stay on the last available column.
        const col = dy ? Math.min(cellIndex, data[row].length - 1) : cellIndex + dx;
        const target = document.getElementById(`${row}-${col}`);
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
