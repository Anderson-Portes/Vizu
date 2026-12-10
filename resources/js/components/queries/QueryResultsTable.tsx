import { ArrowDown, ArrowUp, ArrowUpDown, Clock, Download, Rows3, Search, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
    DEFAULT_RESULTS_PAGE_SIZE,
    downloadCsvFile,
    filterResultRows,
    formatCellValue,
    sortResultRows,
} from '@/lib/queries';
import type { QueryExecutionResult, SortState } from '@/types/queries';

interface QueryResultsTableProps {
    result: QueryExecutionResult;
    exportFilename?: string;
}

export function QueryResultsTable({ result, exportFilename = 'query-results.csv' }: QueryResultsTableProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [sortState, setSortState] = useState<SortState | null>(null);
    const [currentPage, setCurrentPage] = useState(1);

    const processedRows = useMemo(() => {
        const filtered = filterResultRows(result.rows, searchTerm);
        if (!sortState) {
            return filtered;
        }

        return sortResultRows(filtered, sortState.columnIndex, sortState.direction);
    }, [result.rows, searchTerm, sortState]);

    const totalPages = Math.max(1, Math.ceil(processedRows.length / DEFAULT_RESULTS_PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const pageStart = (safePage - 1) * DEFAULT_RESULTS_PAGE_SIZE;
    const pagedRows = processedRows.slice(pageStart, pageStart + DEFAULT_RESULTS_PAGE_SIZE);

    function handleSearchChange(value: string) {
        setSearchTerm(value);
        setCurrentPage(1);
    }

    function handleToggleSort(columnIndex: number) {
        setCurrentPage(1);
        setSortState((prev) => {
            if (!prev || prev.columnIndex !== columnIndex) {
                return { columnIndex, direction: 'asc' };
            }
            if (prev.direction === 'asc') {
                return { columnIndex, direction: 'desc' };
            }

            return null;
        });
    }

    function renderSortIcon(columnIndex: number) {
        if (!sortState || sortState.columnIndex !== columnIndex) {
            return <ArrowUpDown className="size-3.5 text-muted-foreground" />;
        }

        if (sortState.direction === 'asc') {
            return <ArrowUp className="size-3.5 text-primary" />;
        }

        return <ArrowDown className="size-3.5 text-primary" />;
    }

    return (
        <Card>
            <CardHeader className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">Query Results</CardTitle>
                        <Badge variant="secondary" className="gap-1">
                            <Rows3 className="size-3" />
                            {result.rowCount} {result.rowCount === 1 ? 'row' : 'rows'}
                        </Badge>
                        <Badge variant="outline" className="gap-1">
                            <Clock className="size-3" />
                            {result.durationMs} ms
                        </Badge>
                        {result.truncated && (
                            <Badge variant="destructive" className="gap-1">
                                <TriangleAlert className="size-3" />
                                Truncated at {result.rowCount} rows
                            </Badge>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-56">
                            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                            <Input
                                value={searchTerm}
                                onChange={(event) => handleSearchChange(event.target.value)}
                                placeholder="Filter result rows..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={result.columns.length === 0}
                            onClick={() => downloadCsvFile(exportFilename, result.columns, processedRows)}
                        >
                            <Download />
                            Export CSV
                        </Button>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {result.columns.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        Query executed successfully and returned no columns.
                    </p>
                ) : processedRows.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        {result.rows.length === 0
                            ? 'Query returned 0 rows.'
                            : 'No rows match the current search filter.'}
                    </p>
                ) : (
                    <>
                        <div className="overflow-x-auto rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {result.columns.map((column, colIdx) => (
                                            <TableHead key={`${column.name}-${colIdx}`} className="whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleSort(colIdx)}
                                                    className="inline-flex items-center gap-1.5 font-mono text-xs font-medium hover:text-foreground"
                                                >
                                                    <span>{column.name}</span>
                                                    {column.type && (
                                                        <span className="text-[10px] font-normal text-muted-foreground">
                                                            {column.type}
                                                        </span>
                                                    )}
                                                    {renderSortIcon(colIdx)}
                                                </button>
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {pagedRows.map((row, rowIdx) => (
                                        <TableRow key={pageStart + rowIdx}>
                                            {result.columns.map((col, colIdx) => {
                                                const cell = row[colIdx] ?? null;

                                                return (
                                                    <TableCell
                                                        key={`${pageStart + rowIdx}-${col.name}-${colIdx}`}
                                                        className="max-w-xs truncate font-mono text-xs"
                                                        title={cell === null ? 'NULL' : formatCellValue(cell)}
                                                    >
                                                        {cell === null ? (
                                                            <Badge variant="outline" className="font-mono text-[10px]">
                                                                NULL
                                                            </Badge>
                                                        ) : (
                                                            formatCellValue(cell)
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {totalPages > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span>
                                    Showing {pageStart + 1}–
                                    {Math.min(pageStart + DEFAULT_RESULTS_PAGE_SIZE, processedRows.length)} of{' '}
                                    {processedRows.length} rows
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={safePage <= 1}
                                        onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                                    >
                                        Previous
                                    </Button>
                                    <span>
                                        Page {safePage} of {totalPages}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={safePage >= totalPages}
                                        onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}

