import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import type {
  ActiveDatasetMeta,
  ClaimRecord,
  ImportHistoryEntry,
  PublishedBenchmarkItem,
} from '../types/claims';

const STORAGE_KEYS = {
  claims: 'swasthyaflow_imported_claims_v1',
  benchmarks: 'swasthyaflow_imported_benchmarks_v1',
  meta: 'swasthyaflow_dataset_meta_v1',
  history: 'swasthyaflow_import_history_v1',
} as const;

export const DEFAULT_DATASET_META: ActiveDatasetMeta = {
  source: 'built-in',
  fileName: 'Built-in Synthetic Portfolio (Default)',
  worksheetName: 'Claims_Synthetic (Seeded)',
  uploadedAt: 'Built-in Demo Dataset',
  recordCount: 500,
  columnCount: 28,
};

export interface PersistedDatasetState {
  importedClaims: ClaimRecord[] | null;
  importedBenchmarks: PublishedBenchmarkItem[] | null;
  meta: ActiveDatasetMeta;
  history: ImportHistoryEntry[];
}

export function loadPersistedDatasetState(): PersistedDatasetState {
  try {
    const rawClaims = localStorage.getItem(STORAGE_KEYS.claims);
    const rawBenchmarks = localStorage.getItem(STORAGE_KEYS.benchmarks);
    const rawMeta = localStorage.getItem(STORAGE_KEYS.meta);
    const rawHistory = localStorage.getItem(STORAGE_KEYS.history);

    const importedClaims = rawClaims ? (JSON.parse(rawClaims) as ClaimRecord[]) : null;
    const importedBenchmarks = rawBenchmarks
      ? (JSON.parse(rawBenchmarks) as PublishedBenchmarkItem[])
      : null;
    const meta = rawMeta ? (JSON.parse(rawMeta) as ActiveDatasetMeta) : DEFAULT_DATASET_META;
    const history = rawHistory ? (JSON.parse(rawHistory) as ImportHistoryEntry[]) : [];

    return {
      importedClaims: Array.isArray(importedClaims) && importedClaims.length > 0 ? importedClaims : null,
      importedBenchmarks:
        Array.isArray(importedBenchmarks) && importedBenchmarks.length > 0
          ? importedBenchmarks
          : null,
      meta,
      history: Array.isArray(history) ? history : [],
    };
  } catch {
    return {
      importedClaims: null,
      importedBenchmarks: null,
      meta: DEFAULT_DATASET_META,
      history: [],
    };
  }
}

export function saveImportedClaimsToBrowser(
  claims: ClaimRecord[],
  meta: ActiveDatasetMeta,
  history: ImportHistoryEntry[]
): { ok: true } | { ok: false; error: string } {
  try {
    localStorage.setItem(STORAGE_KEYS.claims, JSON.stringify(claims));
    localStorage.setItem(STORAGE_KEYS.meta, JSON.stringify(meta));
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    return { ok: true };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Browser storage quota exceeded while saving dataset.';
    return {
      ok: false,
      error: `Could not persist dataset in browser storage (${msg}). Connect a cloud database such as Supabase for large multi-user datasets.`,
    };
  }
}

export function saveImportedBenchmarksToBrowser(
  benchmarks: PublishedBenchmarkItem[],
  history: ImportHistoryEntry[]
): { ok: true } | { ok: false; error: string } {
  try {
    localStorage.setItem(STORAGE_KEYS.benchmarks, JSON.stringify(benchmarks));
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save benchmarks.',
    };
  }
}

export function clearImportedDatasetFromBrowser(
  history: ImportHistoryEntry[]
): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.claims);
    localStorage.removeItem(STORAGE_KEYS.meta);
    localStorage.removeItem(STORAGE_KEYS.benchmarks);
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
  } catch {
    // Ignore storage errors on clear
  }
}

export function getActiveBenchmarks(
  importedBenchmarks: PublishedBenchmarkItem[] | null
): PublishedBenchmarkItem[] {
  return importedBenchmarks && importedBenchmarks.length > 0
    ? importedBenchmarks
    : NATIONAL_BENCHMARKS;
}

/**
 * Multi-User Persistence Blueprint (Supabase / PostgreSQL)
 * Ready to swap in place of browser localStorage when persistent multi-user
 * storage is provisioned — never rely on serverless/Vercel deployment filesystem.
 */
export const SUPABASE_SCHEMA_SQL = `-- Prepared PostgreSQL / Supabase schema for multi-user dataset persistence
CREATE TABLE IF NOT EXISTS dataset_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL,
  worksheet_name TEXT NOT NULL,
  record_count INTEGER NOT NULL,
  uploaded_by TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS synthetic_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id UUID REFERENCES dataset_imports(id) ON DELETE CASCADE,
  claim_id TEXT NOT NULL,
  submission_date DATE NOT NULL,
  state TEXT NOT NULL,
  hospital_name TEXT NOT NULL,
  hospital_tier TEXT NOT NULL,
  payer_type TEXT NOT NULL,
  diagnosis_group TEXT NOT NULL,
  claimed_inr NUMERIC(12,2) NOT NULL,
  approved_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  estimated_oop_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  pre_auth_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  turnaround_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  ehr_completeness_score INTEGER CHECK (ehr_completeness_score BETWEEN 0 AND 100),
  outcome TEXT NOT NULL,
  abha_linked BOOLEAN NOT NULL DEFAULT FALSE,
  consent_status TEXT NOT NULL DEFAULT 'Pending',
  ai_assisted BOOLEAN NOT NULL DEFAULT FALSE
);`;
