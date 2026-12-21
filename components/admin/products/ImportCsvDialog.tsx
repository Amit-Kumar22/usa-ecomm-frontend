'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import {
  apiErrorData,
  apiErrorStatus,
  describeCsvError,
  formatFileSize,
  isCsvFile,
  normalizeCsvImportReport,
} from '../../../lib/product-csv';
import type { CsvImportMode, CsvImportReport } from '../../../types/product-csv.types';

interface ImportCsvDialogProps {
  open: boolean;
  token: string | null;
  onClose: () => void;
  onImported: (report: CsvImportReport) => void;
}

interface ImportResult {
  report: CsvImportReport;
  status: number | null;
  message?: string;
}

export default function ImportCsvDialog({
  open,
  token,
  onClose,
  onImported,
}: ImportCsvDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const [busy, setBusy] = useState<CsvImportMode | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [requestFailure, setRequestFailure] = useState<CsvImportMode | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    busyRef.current = false;
    setFile(null);
    setDryRun(false);
    setBusy(null);
    setResult(null);
    setError('');
    setRequestFailure(null);
    setDragging(false);
  }, [open]);

  const chooseFile = useCallback((next: File | null | undefined) => {
    if (!next) return;
    if (!isCsvFile(next)) {
      setError('Please select a valid CSV file (.csv). Other file types are not accepted.');
      setFile(null);
      setResult(null);
      setRequestFailure(null);
      return;
    }
    setFile(next);
    setResult(null);
    setError('');
    setRequestFailure(null);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    chooseFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busyRef.current) return;
    setFile(null);
    setResult(null);
    setError('');
    setRequestFailure(null);
  };

  const replaceFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busyRef.current) return;
    inputRef.current?.click();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (busyRef.current) return;
    chooseFile(e.dataTransfer.files?.[0]);
  };

  const runImport = async (mode: CsvImportMode) => {
    if (!file || busyRef.current) return;
    busyRef.current = true;
    const effectiveDryRun = mode === 'validate' ? true : dryRun;

    setBusy(mode);
    setError('');
    setRequestFailure(null);
    setResult(null);

    try {
      const report = await adminProductService.importCsv(file, effectiveDryRun, token);
      setResult({ report, status: null });
      if (
        report.applied &&
        !report.dryRun &&
        report.errors.length === 0 &&
        report.rowsWithErrors === 0
      ) {
        onImported(report);
        onClose();
      }
    } catch (err: unknown) {
      const report = normalizeCsvImportReport(apiErrorData(err));
      if (report) {
        setResult({
          report,
          status: apiErrorStatus(err) ?? null,
          message: describeCsvError(err, 'The server rejected this CSV.'),
        });
      } else {
        setError(describeCsvError(err, 'Import failed. Please try again.'));
        setRequestFailure(mode);
      }
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const handleClose = () => {
    if (busyRef.current) return;
    onClose();
  };

  if (!open) return null;

  const report = result?.report ?? null;
  const rejected = result !== null && result.status !== null && result.status >= 400;
  const hasErrors = !!report && (report.errors.length > 0 || report.rowsWithErrors > 0);
  const imported = !!report && !report.dryRun && report.applied && !hasErrors && !rejected;
  const valid = !!report && report.dryRun && !hasErrors && !rejected;
  const invalid = !!report && report.dryRun && !valid;
  const importFailed = !!result && !imported && !valid && !invalid;

  const statusTone = imported || valid ? 'green' : 'red';
  const statusLabel = busy
    ? busy === 'validate'
      ? 'Validating'
      : 'Importing'
    : imported
      ? 'Imported Successfully'
      : valid
        ? 'Valid'
        : invalid
          ? 'Invalid'
          : importFailed
            ? 'Import Failed'
            : '';

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal csv-import-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-import-title"
      >
        <div className="csv-modal-head">
          <div>
            <h3 id="csv-import-title">Import Products CSV</h3>
            <p className="muted">
              Import is all-or-nothing. Products match by <b>product_slug</b>, variants by{' '}
              <b>SKU</b>. Nothing is saved unless every row is valid.
            </p>
          </div>
          <button data-modal-close
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={!!busy}
            aria-label="Close import dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="csv-modal-body">
          <div
            className={`csv-dropzone${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`}
            onClick={() => !busyRef.current && inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busyRef.current) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!busyRef.current && e.target === e.currentTarget) {
                  inputRef.current?.click();
                }
              }
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv,application/vnd.ms-excel"
              onChange={handleInputChange}
              disabled={!!busy}
              hidden
            />

            {file ? (
              <div className="csv-file">
                <span className="csv-file-icon">
                  <FileSpreadsheet size={22} />
                </span>
                <div className="csv-file-meta">
                  <b>{file.name}</b>
                  <small>{formatFileSize(file.size)}</small>
                </div>
                <div className="csv-file-actions">
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={replaceFile}
                    disabled={!!busy}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={removeFile}
                    disabled={!!busy}
                    aria-label="Remove file"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="csv-dropzone-empty">
                <UploadCloud size={26} />
                <b>Drag &amp; drop your CSV file</b>
                <span>or click to browse. Only .csv files are accepted.</span>
              </div>
            )}
          </div>

          <label className="csv-dryrun">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
              disabled={!!busy}
            />
            <span>
              <b>Dry Run</b>
              <small>
                Validate the CSV without saving any changes. When enabled, Import Products only
                validates.
              </small>
            </span>
          </label>

          {error && (
            <div className="auth-error csv-inline-error">
              <AlertCircle size={15} />
              <span style={{ flex: 1 }}>{error}</span>
              {requestFailure && (
                <span className="badge red">
                  {requestFailure === 'validate' ? 'Validation Failed' : 'Import Failed'}
                </span>
              )}
            </div>
          )}

          {busy && !result && (
            <div className="csv-status is-pending">
              <Loader2 size={16} className="spin" />
              <span>
                {busy === 'validate' || dryRun ? 'Validating CSV...' : 'Importing products...'}
              </span>
            </div>
          )}

          {result && report && (
            <div className="csv-result">
              <div className="csv-result-head">
                <span className={`badge ${statusTone}`}>{statusLabel}</span>
                <span className="muted">
                  {report.dryRun ? 'Dry run' : 'Import'} response from server
                </span>
              </div>

              {result.message && (
                <div className="csv-result-note">
                  <AlertCircle size={14} />
                  <span>{result.message}</span>
                </div>
              )}

              <div className="csv-stats">
                <div>
                  <span>Total rows</span>
                  <b>{report.totalRows}</b>
                </div>
                <div>
                  <span>Rows with errors</span>
                  <b className={report.rowsWithErrors > 0 ? 'is-bad' : ''}>
                    {report.rowsWithErrors}
                  </b>
                </div>
                <div>
                  <span>Products created</span>
                  <b>{report.productsCreated}</b>
                </div>
                <div>
                  <span>Products updated</span>
                  <b>{report.productsUpdated}</b>
                </div>
                <div>
                  <span>Variants created</span>
                  <b>{report.variantsCreated}</b>
                </div>
                <div>
                  <span>Variants updated</span>
                  <b>{report.variantsUpdated}</b>
                </div>
              </div>

              {hasErrors ? (
                <div className="csv-errors">
                  <h4>
                    Row-level validation errors ({report.errors.length})
                    <span className="muted">Row numbers count the header as row 1.</span>
                  </h4>
                  <div className="csv-errors-scroll">
                    {report.errors.length === 0 ? (
                      <p className="muted" style={{ margin: 0 }}>
                        The server reported {report.rowsWithErrors} row(s) with errors but did not
                        return error details.
                      </p>
                    ) : (
                      report.errors.map((rowError, index) => (
                        <div
                          className="csv-error-item"
                          key={`${rowError.row ?? 'row'}-${rowError.sku ?? index}-${index}`}
                        >
                          <div className="csv-error-tags">
                            {typeof rowError.row === 'number' && (
                              <span className="badge red">Row {rowError.row}</span>
                            )}
                            {rowError.productSlug && (
                              <span className="mono">slug: {rowError.productSlug}</span>
                            )}
                            {rowError.sku && <span className="mono">sku: {rowError.sku}</span>}
                          </div>
                          <ul className="csv-error-messages">
                            {rowError.messages.map((message, messageIndex) => (
                              <li key={messageIndex}>{message}</li>
                            ))}
                          </ul>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className={`csv-status ${imported || valid ? 'is-ok' : 'is-bad'}`}>
                  {imported || valid ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  <span>
                    {imported
                      ? `Import complete. ${report.productsCreated + report.productsUpdated} product(s) and ${
                          report.variantsCreated + report.variantsUpdated
                        } variant(s) processed. The products listing has been refreshed.`
                      : valid
                        ? 'No validation errors. This CSV is valid and ready to import.'
                        : invalid
                          ? 'The CSV contains validation errors. Correct them and validate the file again.'
                          : 'The import was not applied. Please review the CSV and try again.'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="csv-modal-foot">
          <button data-modal-close type="button" className="btn ghost" onClick={handleClose} disabled={!!busy}>
            Cancel
          </button>
          <div className="csv-foot-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => runImport('validate')}
              disabled={!file || !!busy}
            >
              {busy === 'validate' && <Loader2 size={15} className="spin" />}
              {busy === 'validate' ? 'Validating...' : 'Validate CSV'}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => runImport('import')}
              disabled={!file || !!busy}
            >
              {busy === 'import' && <Loader2 size={15} className="spin" />}
              {busy === 'import'
                ? dryRun
                  ? 'Validating...'
                  : 'Importing...'
                : 'Import Products'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
