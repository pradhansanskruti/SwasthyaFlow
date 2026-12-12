import { useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  FilePlus2,
  FileSpreadsheet,
  History,
  Info,
  Layers,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ActiveDatasetMeta,
  ClaimRecord,
  DatasetPreviewAnalysis,
  ImportHistoryEntry,
  NavModuleId,
  PublishedBenchmarkItem,
} from '../types/claims';
import {
  analyzeWorksheetRows,
  buildSample4SheetWorkbookBlob,
  exportClaimsAsCsvBlob,
  extractWorksheetRawRows,
  parseUploadedSpreadsheet,
  RECOGNIZED_WORKSHEETS,
  type ParsedWorkbookMeta,
} from '../utils/datasetImport';
import { SUPABASE_SCHEMA_SQL } from '../utils/datasetRepository';

interface StagedFileItem {
  id: string;
  wbMeta: ParsedWorkbookMeta;
  selectedSheet: string;
  preview: DatasetPreviewAnalysis;
  duplicateNotice: string | null;
  included: boolean;
}

interface DatasetManagementProps {
  claims: ClaimRecord[];
  benchmarks: PublishedBenchmarkItem[];
  datasetMeta: ActiveDatasetMeta;
  importHistory: ImportHistoryEntry[];
  onImportClaims: (
    claims: ClaimRecord[],
    meta: ActiveDatasetMeta,
    warningsCount: number,
    duplicateCount: number,
    actionMode: 'Imported' | 'Replaced' | 'Merged'
  ) => void;
  onImportBenchmarks: (
    benchmarks: PublishedBenchmarkItem[],
    fileName: string,
    warningsCount: number
  ) => void;
  onRemoveImportedDataset: () => void;
  onNavigate: (module: NavModuleId) => void;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function DatasetManagement({
  claims,
  benchmarks,
  datasetMeta,
  importHistory,
  onImportClaims,
  onImportBenchmarks,
  onRemoveImportedDataset,
  onNavigate,
}: DatasetManagementProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Multi-file staged queue + active inspected file
  const [stagedFiles, setStagedFiles] = useState<StagedFileItem[]>([]);
  const [activeStagedId, setActiveStagedId] = useState<string | null>(null);
  const [applyMode, setApplyMode] = useState<'replace' | 'merge'>('replace');

  // Confirmation banners after upload & after apply
  const [uploadSuccessBanner, setUploadSuccessBanner] = useState<{
    fileNames: string[];
    totalRows: number;
    uploadedAt: string;
  } | null>(null);
  const [applySuccessBanner, setApplySuccessBanner] = useState<{
    title: string;
    details: string;
    recordCount: number;
    timestamp: string;
  } | null>(null);

  // Confirmations for Replace and Remove
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  // Toggle panels
  const [showSchemaBlueprint, setShowSchemaBlueprint] = useState(false);
  const [showHistorySection, setShowHistorySection] = useState(true);

  const hasImportedDataset = datasetMeta.source === 'imported';

  const activeStaged = useMemo(
    () => stagedFiles.find((s) => s.id === activeStagedId) ?? stagedFiles[0] ?? null,
    [stagedFiles, activeStagedId]
  );

  const buildDuplicateNotice = (
    fileName: string,
    sheetName: string,
    totalRecords: number
  ): string | null => {
    const priorMatch = importHistory.find(
      (h) =>
        h.action !== 'Removed' &&
        h.fileName === fileName &&
        h.worksheetName === sheetName &&
        h.recordCount === totalRecords
    );
    if (!priorMatch) return null;
    return `Duplicate upload notice: "${fileName}" (${sheetName}, ${totalRecords} records) was previously imported on ${priorMatch.timestamp}. You can still review and apply if intended.`;
  };

  const handleFilesSelected = async (fileList: FileList | File[] | null | undefined) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;

    setUploadError(null);
    setApplySuccessBanner(null);
    setConfirmReplaceOpen(false);
    setIsParsing(true);

    const newlyStaged: StagedFileItem[] = [];
    const failedMessages: string[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      try {
        const wbMeta = await parseUploadedSpreadsheet(file);
        const defaultSheet = wbMeta.sheetNames.includes('Claims_Synthetic')
          ? 'Claims_Synthetic'
          : wbMeta.sheetNames[0];
        const { columns, rawRows } = extractWorksheetRawRows(wbMeta.workbook, defaultSheet);
        const preview = analyzeWorksheetRows({
          fileName: wbMeta.fileName,
          fileType: wbMeta.fileType,
          worksheetName: defaultSheet,
          columns,
          rawRows,
        });
        const dupNotice = buildDuplicateNotice(
          wbMeta.fileName,
          defaultSheet,
          preview.totalRecords
        );
        newlyStaged.push({
          id: `STG-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          wbMeta,
          selectedSheet: defaultSheet,
          preview,
          duplicateNotice: dupNotice,
          included: true,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to parse file.';
        failedMessages.push(`${file.name}: ${msg}`);
      }
    }

    if (failedMessages.length > 0) {
      setUploadError(failedMessages.join(' | '));
    }

    if (newlyStaged.length > 0) {
      setStagedFiles((prev) => [...prev, ...newlyStaged]);
      setActiveStagedId(newlyStaged[0].id);

      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const totalParsedRows = newlyStaged.reduce((s, f) => s + f.preview.totalRecords, 0);
      setUploadSuccessBanner({
        fileNames: newlyStaged.map((f) => f.wbMeta.fileName),
        totalRows: totalParsedRows,
        uploadedAt: nowTime,
      });
    }

    setIsParsing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFilesSelected(e.dataTransfer.files);
  };

  const handleSwitchWorksheet = (stagedId: string, sheetName: string) => {
    setStagedFiles((prev) =>
      prev.map((item) => {
        if (item.id !== stagedId) return item;
        const { columns, rawRows } = extractWorksheetRawRows(item.wbMeta.workbook, sheetName);
        const preview = analyzeWorksheetRows({
          fileName: item.wbMeta.fileName,
          fileType: item.wbMeta.fileType,
          worksheetName: sheetName,
          columns,
          rawRows,
        });
        return {
          ...item,
          selectedSheet: sheetName,
          preview,
          duplicateNotice: buildDuplicateNotice(
            item.wbMeta.fileName,
            sheetName,
            preview.totalRecords
          ),
        };
      })
    );
    setConfirmReplaceOpen(false);
  };

  const handleToggleIncludeFile = (stagedId: string) => {
    setStagedFiles((prev) =>
      prev.map((item) =>
        item.id === stagedId ? { ...item, included: !item.included } : item
      )
    );
  };

  const handleRemoveStagedFile = (stagedId: string) => {
    setStagedFiles((prev) => {
      const next = prev.filter((item) => item.id !== stagedId);
      if (activeStagedId === stagedId) {
        setActiveStagedId(next[0]?.id ?? null);
      }
      if (next.length === 0) {
        setUploadSuccessBanner(null);
      }
      return next;
    });
    setConfirmReplaceOpen(false);
  };

  const handleCellCorrection = (
    stagedId: string,
    rowIndex: number,
    column: string,
    nextValue: string
  ) => {
    setStagedFiles((prev) =>
      prev.map((item) => {
        if (item.id !== stagedId) return item;
        const updatedRows = item.preview.rawRows.map((row, i) =>
          i === rowIndex ? { ...row, [column]: nextValue } : row
        );
        const revalidated = analyzeWorksheetRows({
          fileName: item.preview.fileName,
          fileType: item.preview.fileType,
          worksheetName: item.preview.worksheetName,
          columns: item.preview.columns,
          rawRows: updatedRows,
        });
        return {
          ...item,
          preview: revalidated,
        };
      })
    );
  };

  const handleCancelAllStaged = () => {
    setStagedFiles([]);
    setActiveStagedId(null);
    setConfirmReplaceOpen(false);
    setUploadSuccessBanner(null);
    setUploadError(null);
  };

  const includedFiles = useMemo(
    () => stagedFiles.filter((f) => f.included),
    [stagedFiles]
  );

  const includedSummary = useMemo(() => {
    let errorFiles = 0;
    let totalErrors = 0;
    let totalWarnings = 0;
    let totalDuplicates = 0;
    const claimFiles: StagedFileItem[] = [];
    const benchmarkFiles: StagedFileItem[] = [];
    const docOnlyFiles: StagedFileItem[] = [];

    includedFiles.forEach((f) => {
      const lowerSheet = f.selectedSheet.toLowerCase();
      if (lowerSheet === 'data_dictionary' || lowerSheet === 'read_me') {
        docOnlyFiles.push(f);
        return;
      }
      if (f.preview.errors.length > 0) {
        errorFiles += 1;
        totalErrors += f.preview.errors.length;
      }
      totalWarnings += f.preview.warnings.length;
      totalDuplicates +=
        f.preview.duplicateClaimIds.length + f.preview.duplicateFullRows;
      if (lowerSheet === 'published_benchmarks') {
        benchmarkFiles.push(f);
      } else {
        claimFiles.push(f);
      }
    });

    const totalClaimsInQueue = claimFiles.reduce(
      (s, f) => s + f.preview.parsedClaims.length,
      0
    );

    return {
      errorFiles,
      totalErrors,
      totalWarnings,
      totalDuplicates,
      claimFiles,
      benchmarkFiles,
      docOnlyFiles,
      totalClaimsInQueue,
    };
  }, [includedFiles]);

  const executeApplyFiles = () => {
    if (includedFiles.length === 0 || includedSummary.errorFiles > 0) return;

    const nowFormatted = new Date().toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    let appliedClaimsCount = 0;
    let appliedBenchmarksCount = 0;

    if (includedSummary.benchmarkFiles.length > 0) {
      const mergedBenchmarks = includedSummary.benchmarkFiles.flatMap(
        (f) => f.preview.parsedBenchmarks
      );
      if (mergedBenchmarks.length > 0) {
        appliedBenchmarksCount = mergedBenchmarks.length;
        const bmNames = includedSummary.benchmarkFiles
          .map((f) => f.wbMeta.fileName)
          .join(', ');
        onImportBenchmarks(mergedBenchmarks, bmNames, includedSummary.totalWarnings);
      }
    }

    if (includedSummary.claimFiles.length > 0) {
      const incomingClaims = includedSummary.claimFiles.flatMap(
        (f) => f.preview.parsedClaims
      );
      const isMerge = applyMode === 'merge';
      const combinedClaims = isMerge ? [...claims, ...incomingClaims] : incomingClaims;
      appliedClaimsCount = combinedClaims.length;

      const fileLabel =
        includedSummary.claimFiles.length === 1
          ? includedSummary.claimFiles[0].wbMeta.fileName
          : `${includedSummary.claimFiles.length} files (${includedSummary.claimFiles
              .map((f) => f.wbMeta.fileName)
              .join(', ')})`;

      const sheetLabel = Array.from(
        new Set(includedSummary.claimFiles.map((f) => f.selectedSheet))
      ).join(', ');

      const maxCols = Math.max(
        ...includedSummary.claimFiles.map((f) => f.preview.totalColumns)
      );

      const nextMeta: ActiveDatasetMeta = {
        source: 'imported',
        fileName: isMerge ? `${datasetMeta.fileName} + ${fileLabel}` : fileLabel,
        worksheetName: sheetLabel,
        uploadedAt: nowFormatted,
        recordCount: combinedClaims.length,
        columnCount: maxCols,
        isDuplicateUpload: includedSummary.claimFiles.some((f) =>
          Boolean(f.duplicateNotice)
        ),
      };

      const actionMode: 'Imported' | 'Replaced' | 'Merged' = isMerge
        ? 'Merged'
        : hasImportedDataset
        ? 'Replaced'
        : 'Imported';

      onImportClaims(
        combinedClaims,
        nextMeta,
        includedSummary.totalWarnings,
        includedSummary.totalDuplicates,
        actionMode
      );
    }

    setApplySuccessBanner({
      title:
        includedSummary.claimFiles.length > 1
          ? `Successfully applied ${includedSummary.claimFiles.length} uploaded files to SwasthyaFlow!`
          : 'Uploaded file applied successfully!',
      details:
        appliedClaimsCount > 0
          ? `${appliedClaimsCount.toLocaleString('en-IN')} synthetic claim records are now active in Claims Analytics${
              appliedBenchmarksCount > 0
                ? `, and ${appliedBenchmarksCount} published benchmarks were updated separately.`
                : '.'
            }`
          : `${appliedBenchmarksCount} published benchmark indicators updated separately.`,
      recordCount: appliedClaimsCount || appliedBenchmarksCount,
      timestamp: nowFormatted,
    });

    handleCancelAllStaged();
  };

  const handleAttemptApplyClick = () => {
    if (
      includedFiles.length === 0 ||
      includedSummary.errorFiles > 0 ||
      (includedSummary.claimFiles.length === 0 &&
        includedSummary.benchmarkFiles.length === 0)
    ) {
      return;
    }

    if (
      includedSummary.claimFiles.length > 0 &&
      applyMode === 'replace' &&
      hasImportedDataset &&
      !confirmReplaceOpen
    ) {
      setConfirmReplaceOpen(true);
      return;
    }

    executeApplyFiles();
  };

  const preview = activeStaged?.preview ?? null;

  const isDocOnlyActive =
    preview?.worksheetName.toLowerCase() === 'data_dictionary' ||
    preview?.worksheetName.toLowerCase() === 'read_me';

  const missingColumnsSummary = useMemo(() => {
    if (!preview) return [];
    return Object.entries(preview.missingByColumn)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [preview]);

  const errorRowsUnique = useMemo(() => {
    if (!preview) return [];
    const seen = new Set<number>();
    const list: { rowIndex: number; excelRowNumber: number; columns: string[] }[] = [];
    preview.errors.forEach((err) => {
      if (err.column === 'Header') return;
      if (!seen.has(err.rowIndex)) {
        seen.add(err.rowIndex);
        list.push({
          rowIndex: err.rowIndex,
          excelRowNumber: err.excelRowNumber,
          columns: preview.errors
            .filter((e) => e.rowIndex === err.rowIndex)
            .map((e) => e.column),
        });
      }
    });
    return list;
  }, [preview]);

  return (
    <div className="space-y-6">
      {/* Mandatory Synthetic Demo Warning Banner */}
      <div className="bg-amber-50/90 border border-amber-200 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>
              DEMO DATA: These 500 claim records are synthetic and do not represent actual patient,
              hospital, insurer or PM-JAY records.
            </strong>{' '}
            {claims.length !== 500 && (
              <span className="font-mono font-semibold text-amber-900">
                (Currently loaded dataset: {claims.length} records.)
              </span>
            )}{' '}
            Published aggregate benchmarks remain strictly separated from synthetic claim-level records.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100/60 cursor-pointer shrink-0"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Open Analytics Dashboard
        </button>
      </div>

      {/* Post-Apply Persistent Success Confirmation Banner */}
      {applySuccessBanner && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-emerald-950 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-emerald-950">
                {applySuccessBanner.title}
              </div>
              <div className="text-emerald-900">
                {applySuccessBanner.details}{' '}
                <span className="font-mono text-[11px] text-emerald-700">
                  ({applySuccessBanner.timestamp})
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              View Claims Analytics →
            </button>
            <button
              type="button"
              onClick={() => setApplySuccessBanner(null)}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              aria-label="Dismiss confirmation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Active Dataset Summary + Controls */}
      <div className="bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Active Analytics Data Source
            </div>
            <h2 className="text-xl font-semibold text-slate-900 font-editorial">
              {datasetMeta.fileName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>
                Worksheet:{' '}
                <strong className="font-mono text-slate-800">{datasetMeta.worksheetName}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Records:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {claims.length.toLocaleString('en-IN')}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Columns:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {datasetMeta.columnCount}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Last Upload:{' '}
                <strong className="font-mono text-slate-800">{datasetMeta.uploadedAt}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              {stagedFiles.length > 0
                ? 'Add More Files'
                : hasImportedDataset
                ? 'Upload / Replace Files'
                : 'Upload Files'}
            </button>

            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(
                  exportClaimsAsCsvBlob(claims),
                  `swasthyaflow-active-claims-${claims.length}.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Dataset (.csv)
            </button>

            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(
                  buildSample4SheetWorkbookBlob(claims, benchmarks),
                  'SwasthyaFlow_Claims_Workbook_4Sheets.xlsx'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/70 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Download 4-Sheet Sample (.xlsx)
            </button>

            {hasImportedDataset && (
              <button
                type="button"
                onClick={() => setConfirmRemoveOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Imported Dataset
              </button>
            )}
          </div>
        </div>

        {/* Confirm Remove Imported Dataset Banner */}
        {confirmRemoveOpen && hasImportedDataset && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-950">
            <div className="space-y-0.5">
              <div className="font-semibold">
                Confirm removal of imported dataset "{datasetMeta.fileName}"?
              </div>
              <div className="text-rose-800">
                This will clear the browser-stored import and restore the built-in 500-record synthetic claims portfolio.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoveImportedDataset();
                  setConfirmRemoveOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer"
              >
                Confirm Remove & Restore Default
              </button>
            </div>
          </div>
        )}

        {/* Multi-File Drag-and-Drop Upload Control */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? 'border-sky-500 bg-sky-50/80'
              : 'border-slate-300 bg-slate-50/60 hover:border-sky-400 hover:bg-sky-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            multiple
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
            aria-label="Upload one or more Excel or CSV datasets"
          />

          <div className="mx-auto w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>

          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Drag and drop one or multiple Excel (.xlsx) or CSV (.csv) files here
          </h3>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl mx-auto leading-relaxed">
            Upload multiple files at once or add files sequentially to combine them. Supports workbooks with{' '}
            <span className="font-mono font-semibold text-slate-800">Claims_Synthetic</span>,{' '}
            <span className="font-mono font-semibold text-slate-800">Published_Benchmarks</span>,{' '}
            <span className="font-mono font-semibold text-slate-800">Data_Dictionary</span>, and{' '}
            <span className="font-mono font-semibold text-slate-800">Read_Me</span>.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {isParsing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Parsing Files...
                </>
              ) : (
                <>
                  <FilePlus2 className="w-3.5 h-3.5" />
                  {stagedFiles.length > 0 ? 'Add More .xlsx / .csv Files' : 'Browse .xlsx or .csv Files'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Immediate Post-Upload Confirmation Banner */}
        {uploadSuccessBanner && (
          <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  {uploadSuccessBanner.fileNames.length > 1
                    ? `${uploadSuccessBanner.fileNames.length} files uploaded & parsed successfully!`
                    : `File "${uploadSuccessBanner.fileNames[0]}" uploaded & parsed successfully!`}
                </div>
                <div className="text-emerald-800 mt-0.5">
                  Loaded {uploadSuccessBanner.totalRows.toLocaleString('en-IN')} rows at{' '}
                  <span className="font-mono">{uploadSuccessBanner.uploadedAt}</span>. Review the preview & validation below, then click{' '}
                  <strong>Apply Selected Files</strong> to connect them to Claims Analytics.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadSuccessBanner(null)}
              className="p-1 rounded text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              aria-label="Dismiss upload confirmation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {uploadError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-rose-900">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">File Upload Error</div>
              <div className="mt-0.5">{uploadError}</div>
            </div>
          </div>
        )}
      </div>

      {/* Multi-File Queue + Worksheet Picker + Data Preview + Validation */}
      {stagedFiles.length > 0 && activeStaged && preview && (
        <div className="bg-white/95 backdrop-blur-sm border border-sky-200 rounded-2xl p-6 space-y-6 shadow-[0_4px_16px_rgba(14,165,233,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Staged Files Queue & Pre-Import Validator ({stagedFiles.length} File
                {stagedFiles.length > 1 ? 's' : ''})
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mt-0.5 font-editorial">
                Select, Validate & Apply Uploaded Files
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Check the files you want to apply together, inspect worksheets & data quality, and confirm below.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 text-xs font-semibold hover:bg-sky-100 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Add File
              </button>
              <button
                type="button"
                onClick={handleCancelAllStaged}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel All
              </button>
            </div>
          </div>

          {/* Staged Files Selector List */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Uploaded Files ({includedFiles.length} of {stagedFiles.length} selected to apply)
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                  <input
                    type="radio"
                    name="apply-mode"
                    checked={applyMode === 'replace'}
                    onChange={() => setApplyMode('replace')}
                    className="accent-sky-600"
                  />
                  <span>Replace active dataset with selected files</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                  <input
                    type="radio"
                    name="apply-mode"
                    checked={applyMode === 'merge'}
                    onChange={() => setApplyMode('merge')}
                    className="accent-sky-600"
                  />
                  <span>Merge / Append to active dataset ({claims.length} existing)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {stagedFiles.map((item) => {
                const isInspecting = item.id === activeStaged.id;
                const errCount = item.preview.errors.length;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                      isInspecting
                        ? 'border-sky-400 bg-sky-50/70'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.included}
                        onChange={() => handleToggleIncludeFile(item.id)}
                        aria-label={`Include ${item.wbMeta.fileName} when applying`}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => setActiveStagedId(item.id)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                          {item.wbMeta.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2">
                          <span className="font-mono text-sky-700">{item.selectedSheet}</span>
                          <span>·</span>
                          <span className="tabular-nums">{item.preview.totalRecords} rows</span>
                          <span>·</span>
                          {errCount > 0 ? (
                            <span className="text-rose-700 font-semibold">
                              {errCount} error(s)
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">Valid</span>
                          )}
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveStagedId(item.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          isInspecting
                            ? 'bg-sky-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isInspecting ? 'Inspecting' : 'Preview'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStagedFile(item.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label={`Remove ${item.wbMeta.fileName} from queue`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {activeStaged.duplicateNotice && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{activeStaged.duplicateNotice}</span>
            </div>
          )}

          {/* Worksheet Selector for Inspected File */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Layers className="w-4 h-4 text-sky-600" />
              Worksheets in{' '}
              <span className="font-mono text-slate-900">{activeStaged.wbMeta.fileName}</span> (
              {activeStaged.wbMeta.sheetNames.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {activeStaged.wbMeta.sheetNames.map((sheetName) => {
                const isActive = activeStaged.selectedSheet === sheetName;
                const isKnown = RECOGNIZED_WORKSHEETS.includes(
                  sheetName as (typeof RECOGNIZED_WORKSHEETS)[number]
                );
                return (
                  <button
                    key={sheetName}
                    type="button"
                    onClick={() => handleSwitchWorksheet(activeStaged.id, sheetName)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-2 ${
                      isActive
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50/50'
                    }`}
                  >
                    <span className="font-mono">{sheetName}</span>
                    {isKnown && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Supported
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 Data Preview Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Total Records</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {preview.totalRecords.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Total Columns</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {preview.totalColumns}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Missing Cell Values</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                {preview.missingValueCells.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Duplicate Records</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                {preview.duplicateClaimIds.length + preview.duplicateFullRows}
              </div>
              <div className="text-[10px] text-slate-500">
                {preview.duplicateClaimIds.length} IDs · {preview.duplicateFullRows} exact rows
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Validation Status</div>
              <div
                className={`text-sm font-semibold mt-1 flex items-center gap-1.5 ${
                  preview.errors.length > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {preview.errors.length > 0 ? (
                  <>
                    <XCircle className="w-4 h-4 shrink-0" />
                    {preview.errors.length} Error(s)
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Valid ({preview.warnings.length} warn)
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Column Names List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              Detected Columns ({preview.columns.length})
            </div>
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono leading-relaxed break-words">
              {preview.columns.length > 0 ? preview.columns.join('  ·  ') : 'No columns detected.'}
            </div>
            {missingColumnsSummary.length > 0 && (
              <div className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2">
                <strong>Missing values by column:</strong>{' '}
                {missingColumnsSummary
                  .slice(0, 8)
                  .map(([col, cnt]) => `${col} (${cnt})`)
                  .join(' · ')}
                {missingColumnsSummary.length > 8 && ` · +${missingColumnsSummary.length - 8} more`}
              </div>
            )}
          </div>

          {/* Strict Validation Errors + Inline Correction Editor */}
          {preview.errors.length > 0 && (
            <div className="bg-rose-50/90 border border-rose-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-rose-950">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Validation Errors Detected ({preview.errors.length}) — Import Blocked Until Corrected
                  </div>
                  <div className="text-rose-800 mt-0.5">
                    Incorrect or missing required values are never silently changed or discarded. Fix values inline below or uncheck/cancel this file.
                  </div>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto bg-white border border-rose-200 rounded-lg divide-y divide-rose-100 text-xs">
                {preview.errors.slice(0, 25).map((err, idx) => (
                  <div
                    key={`${err.rowIndex}-${err.column}-${idx}`}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-semibold text-rose-700">
                        Row {err.excelRowNumber}
                      </span>{' '}
                      · <span className="font-mono text-slate-800">{err.column}</span>:{' '}
                      <span className="text-slate-700">{err.message}</span>
                    </div>
                    <span className="font-mono text-[11px] text-rose-600">
                      Value: {err.rawValue === '' ? '<empty>' : `"${err.rawValue}"`}
                    </span>
                  </div>
                ))}
              </div>

              {errorRowsUnique.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold text-rose-950">
                    Correct Flagged Cells Inline (Updates Validation Immediately):
                  </div>
                  <div className="overflow-x-auto bg-white border border-rose-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-rose-100/60 border-b border-rose-200 text-rose-950">
                          <th className="py-2 px-3 font-semibold">Excel Row</th>
                          <th className="py-2 px-3 font-semibold">Field to Fix & Edit Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100">
                        {errorRowsUnique.slice(0, 10).map((item) => (
                          <tr key={item.rowIndex}>
                            <td className="py-2 px-3 font-mono font-semibold text-rose-800 whitespace-nowrap">
                              Row {item.excelRowNumber}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex flex-wrap gap-3">
                                {item.columns.map((col) => (
                                  <label key={col} className="inline-flex items-center gap-1.5">
                                    <span className="font-mono text-[11px] text-slate-600">{col}:</span>
                                    <input
                                      type="text"
                                      value={String(preview.rawRows[item.rowIndex]?.[col] ?? '')}
                                      onChange={(e) =>
                                        handleCellCorrection(
                                          activeStaged.id,
                                          item.rowIndex,
                                          col,
                                          e.target.value
                                        )
                                      }
                                      className="px-2 py-1 text-xs font-mono border border-rose-300 rounded bg-rose-50/40 text-slate-900 focus:outline-none focus:border-sky-500"
                                    />
                                  </label>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Non-Blocking Validation Warnings */}
          {preview.warnings.length > 0 && (
            <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-2 text-xs text-amber-950">
              <div className="font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                Data Validation & Duplicate Warnings ({preview.warnings.length})
              </div>
              <ul className="space-y-1 max-h-32 overflow-y-auto text-[11px] text-amber-900">
                {preview.warnings.slice(0, 15).map((w, i) => (
                  <li key={`${w.rowIndex}-${w.column}-${i}`}>
                    <span className="font-mono font-semibold">Row {w.excelRowNumber}</span> (
                    {w.column}): {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* First 10 Records Preview Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Data Preview — {activeStaged.wbMeta.fileName} ({activeStaged.selectedSheet}) · First{' '}
                {Math.min(10, preview.rawRows.length)} of {preview.totalRecords} Records
              </span>
              <span className="text-slate-500">Scroll horizontally to inspect all columns</span>
            </div>

            {preview.rawRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl">
                This worksheet contains no data rows.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <th className="py-2.5 px-3 font-mono font-semibold">#</th>
                      {preview.columns.map((col) => (
                        <th key={col} className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rawRows.slice(0, 10).map((row, idx) => (
                      <tr key={idx} className="hover:bg-sky-50/40">
                        <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">{idx + 1}</td>
                        {preview.columns.map((col) => {
                          const val = row[col];
                          const isEmpty =
                            val === null || val === undefined || String(val).trim() === '';
                          return (
                            <td
                              key={col}
                              className={`py-2 px-3 whitespace-nowrap max-w-[240px] truncate ${
                                isEmpty ? 'text-amber-600 italic' : 'text-slate-800'
                              }`}
                              title={String(val ?? '')}
                            >
                              {isEmpty ? '— missing —' : String(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Replace Confirmation Banner */}
          {confirmReplaceOpen && (
            <div className="bg-sky-50 border border-sky-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-950">
              <div>
                <div className="font-semibold">
                  Replace existing active dataset "{datasetMeta.fileName}"?
                </div>
                <div className="text-sky-800 mt-0.5">
                  Applying {includedSummary.totalClaimsInQueue.toLocaleString('en-IN')} records from{' '}
                  {includedSummary.claimFiles.length} file(s) will replace the currently loaded imported dataset and refresh all Analytics KPIs and charts.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReplaceOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-sky-200 bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeApplyFiles}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  Confirm Replace & Apply
                </button>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <div className="text-xs text-slate-600">
              {includedFiles.length === 0
                ? 'Select at least one file checkbox above to apply.'
                : includedSummary.errorFiles > 0
                ? `${includedSummary.errorFiles} selected file(s) have ${includedSummary.totalErrors} validation error(s). Fix errors or uncheck those files before applying.`
                : isDocOnlyActive &&
                  includedSummary.claimFiles.length === 0 &&
                  includedSummary.benchmarkFiles.length === 0
                ? 'Documentation worksheets are read-only previews. Switch to Claims_Synthetic or Published_Benchmarks to apply.'
                : `Ready to ${applyMode === 'merge' ? 'merge' : 'apply'} ${includedSummary.totalClaimsInQueue.toLocaleString(
                    'en-IN'
                  )} claim record(s) from ${includedSummary.claimFiles.length} file(s)${
                    includedSummary.benchmarkFiles.length > 0
                      ? ` + ${includedSummary.benchmarkFiles.length} benchmark sheet(s)`
                      : ''
                  }.`}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleCancelAllStaged}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  includedFiles.length === 0 ||
                  includedSummary.errorFiles > 0 ||
                  (includedSummary.claimFiles.length === 0 &&
                    includedSummary.benchmarkFiles.length === 0)
                }
                onClick={handleAttemptApplyClick}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {includedFiles.length > 1
                  ? `Confirm & Apply ${includedFiles.length} Files`
                  : applyMode === 'merge'
                  ? 'Confirm & Merge into Analytics'
                  : hasImportedDataset
                  ? 'Replace & Apply to Analytics'
                  : 'Confirm & Apply to Analytics'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import History Log */}
      <div className="bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-sky-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Dataset Import History ({importHistory.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowHistorySection((v) => !v)}
            className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
          >
            {showHistorySection ? 'Hide History' : 'View Import History'}
          </button>
        </div>

        {showHistorySection &&
          (importHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No dataset imports recorded yet in this browser. Upload one or more .xlsx / .csv files above to begin.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Timestamp</th>
                    <th className="py-2 px-3 font-semibold">Action</th>
                    <th className="py-2 px-3 font-semibold">File Name(s)</th>
                    <th className="py-2 px-3 font-semibold">Worksheet</th>
                    <th className="py-2 px-3 font-semibold text-right">Records</th>
                    <th className="py-2 px-3 font-semibold text-right">Duplicates</th>
                    <th className="py-2 pl-3 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {h.timestamp}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {h.action}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">{h.fileName}</td>
                      <td className="py-2.5 px-3 font-mono text-sky-700">{h.worksheetName}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {h.recordCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                        {h.duplicateCount}
                      </td>
                      <td className="py-2.5 pl-3 text-slate-600">{h.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>

      {/* Persistence Architecture & Multi-User Readiness Notice */}
      <div className="bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Database className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                Browser Storage Persistence & Multi-User Database Readiness
              </div>
              <p className="leading-relaxed">
                This demonstration stores uploaded datasets in <strong>browser localStorage</strong>{' '}
                so your imported claims survive page refreshes in this browser without writing temporary files to the deployment filesystem. Because browser storage is local to this device and browser profile, multi-user shared persistence requires connecting a hosted database such as{' '}
                <strong>Supabase / PostgreSQL</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSchemaBlueprint((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            {showSchemaBlueprint ? 'Hide Supabase SQL Blueprint' : 'View Prepared Supabase Schema'}
          </button>
        </div>

        {showSchemaBlueprint && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Info className="w-3.5 h-3.5" />
              Prepared relational schema ready for multi-user Supabase / PostgreSQL persistence:
            </div>
            <pre className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {SUPABASE_SCHEMA_SQL}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
