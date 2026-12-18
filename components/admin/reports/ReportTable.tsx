'use client';

import React, { memo, useMemo } from 'react';
import type { ReportColumn, ReportRow } from '../../../types/admin-report.types';
import { formatReportValue, isNumericColumn } from '../../../lib/admin-reports';

interface ReportTableProps {
  columns: ReportColumn[];
  rows: ReportRow[];
  totals: ReportRow | null;
  timeZone?: string;
}

function hasValue(row: ReportRow | null, key: string): boolean {
  if (!row) return false;
  const v = row[key];
  return v !== null && v !== undefined && v !== '';
}

/** Headers come from the API's columns; each cell reads row[column.key]. */
function ReportTable({ columns, rows, totals, timeZone }: ReportTableProps) {
  const showTotals = useMemo(
    () => Boolean(totals) && columns.some((c) => hasValue(totals, c.key)),
    [columns, totals],
  );

  if (columns.length === 0 || rows.length === 0) {
    return (
      <div className="report-empty" role="status">
        <strong>No Data Found</strong>
        <span>There is nothing to report for this period. Try a different date range.</span>
      </div>
    );
  }

  // The "Total" label goes in the first column unless that column has a total itself.
  const labelInFirst = !hasValue(totals, columns[0].key);
  const cellClass = (column: ReportColumn) => (isNumericColumn(column.type) ? 'num' : undefined);

  return (
    <div className="table-wrap report-table-wrap" tabIndex={0} aria-label="Report data (scrolls horizontally)">
      <table className="report-data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cellClass(column)}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            // Report rows have no id; their order is fixed by the server.
            <tr key={index}>
              {columns.map((column) => (
                <td key={column.key} className={cellClass(column)}>
                  {formatReportValue(row[column.key], column.type, timeZone, column.label)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {showTotals && totals && (
          <tfoot>
            <tr className="report-total-row">
              {columns.map((column, i) => {
                if (i === 0 && labelInFirst) return <th key={column.key} scope="row">Total</th>;
                return (
                  <td key={column.key} className={cellClass(column)}>
                    {hasValue(totals, column.key) ? formatReportValue(totals[column.key], column.type, timeZone, column.label) : ''}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export default memo(ReportTable);
