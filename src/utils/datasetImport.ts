import * as XLSX from 'xlsx';
import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import { buildJourneyStages } from '../data/claimsDataset';
import type {
  AdjudicationMode,
  CellValidationIssue,
  ClaimRecord,
  ClaimStatus,
  ConsentStatus,
  DatasetPreviewAnalysis,
  PayerType,
  PublishedBenchmarkItem,
  SubmissionChannel,
} from '../types/claims';

export interface ParsedWorkbookMeta {
  fileName: string;
  fileType: 'xlsx' | 'csv';
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}

export const RECOGNIZED_WORKSHEETS = [
  'Claims_Synthetic',
  'Published_Benchmarks',
  'Data_Dictionary',
  'Read_Me',
] as const;

const COLUMN_ALIASES: Record<string, string[]> = {
  claimId: ['claimid', 'claim_id', 'claim_no', 'claimnumber', 'id'],
  patientDemoId: ['patientdemoid', 'patient_demo_id', 'patient_id', 'patientid', 'beneficiary_id'],
  patientName: ['patientname', 'patient_name', 'beneficiary_name', 'patient'],
  abhaId: ['abhaid', 'abha_id', 'abha_number', 'abha'],
  abhaLinked: ['abhalinked', 'abha_linked', 'abhaverified', 'abha_verified', 'is_abha_linked'],
  consentStatus: ['consentstatus', 'consent_status', 'abdm_consent_status', 'abdmconsentstatus'],
  consentGranted: ['consentgranted', 'consent_granted', 'abdm_consent_granted'],
  fhirValidated: ['fhirvalidated', 'fhir_validated', 'is_fhir_validated', 'fhir'],
  submissionDate: ['submissiondate', 'submission_date', 'claim_date', 'date', 'admission_date'],
  state: ['state', 'state_ut', 'region'],
  cityState: ['citystate', 'city_state', 'city', 'location'],
  hospitalName: ['hospitalname', 'hospital_name', 'hospital', 'facility_name'],
  hospitalTier: ['hospitaltier', 'hospital_tier', 'hospital_type', 'hospitaltype', 'facility_type'],
  payerType: ['payertype', 'payer_type', 'payer_category', 'payer'],
  insurerName: ['insurername', 'insurer_name', 'insurer', 'tpa_insurer'],
  submissionChannel: ['submissionchannel', 'submission_channel', 'channel', 'mode'],
  diagnosisGroup: ['diagnosisgroup', 'diagnosis_group', 'procedure_category', 'procedurecategory', 'specialty', 'category'],
  icd10Code: ['icd10code', 'icd10_code', 'icd10', 'icd_code'],
  procedureSummary: ['proceduresummary', 'procedure_summary', 'procedure', 'treatment'],
  clinicalNote: ['clinicalnote', 'clinical_note', 'notes', 'remarks'],
  adjudicationMode: ['adjudicationmode', 'adjudication_mode', 'review_mode'],
  aiAssisted: ['aiassisted', 'ai_assisted', 'is_ai_assisted', 'ai_claim'],
  claimedInr: ['claimedinr', 'claimed_inr', 'claim_amount', 'claimed_amount', 'claimed_amount_inr', 'claim_amount_inr', 'billed_amount'],
  approvedInr: ['approvedinr', 'approved_inr', 'approved_amount', 'approved_amount_inr', 'settled_amount'],
  estimatedOopInr: ['estimatedoopinr', 'estimated_oop_inr', 'oop_inr', 'out_of_pocket', 'out_of_pocket_inr', 'patient_oop_inr', 'estimated_patient_oop'],
  deductionReason: ['deductionreason', 'deduction_reason'],
  denialReason: ['denialreason', 'denial_reason', 'rejection_reason'],
  preAuthHours: ['preauthhours', 'pre_auth_hours', 'pre_auth_time_hours', 'preauth_time_hrs'],
  turnaroundHours: ['turnaroundhours', 'turnaround_hours', 'settlement_time_hours', 'settlement_hours', 'tat_hours'],
  ehrCompletenessScore: ['ehrcompletenessscore', 'ehr_completeness_score', 'ehr_score', 'completeness_score'],
  fwaFlag: ['fwaflag', 'fwa_flag', 'anomaly_flag'],
  outcome: ['outcome', 'claim_status', 'claimstatus', 'status'],
  preAuthReference: ['preauthreference', 'pre_auth_reference', 'preauth_ref'],
  admissionDate: ['admissiondate', 'admission_date'],
  dischargeDate: ['dischargedate', 'discharge_date'],
  missingDocuments: ['missingdocuments', 'missing_documents', 'missing_docs'],
};

function normalizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveColumnMap(columns: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  const normalizedCols = columns.map((col) => ({
    raw: col,
    norm: normalizeKey(col),
  }));

  for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
    const normalizedAliases = aliases.map(normalizeKey);
    const match = normalizedCols.find(
      (c) => c.norm === normalizeKey(canonical) || normalizedAliases.includes(c.norm)
    );
    if (match) {
      map[canonical] = match.raw;
    }
  }
  return map;
}

function isBlank(val: unknown): boolean {
  return val === null || val === undefined || String(val).trim() === '';
}

function parseStrictNumber(
  raw: unknown
): { ok: true; value: number } | { ok: false; reason: string } {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { ok: false, reason: 'Value is not a finite number.' };
    if (raw < 0) return { ok: false, reason: 'Numeric amount/duration cannot be negative.' };
    return { ok: true, value: raw };
  }
  const str = String(raw).trim();
  // Strip currency symbol ₹, INR, commas, and spaces
  const cleaned = str.replace(/^(₹|INR|Rs\.?)\s*/i, '').replace(/,/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return { ok: false, reason: `Expected a valid number, received "${str}".` };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return { ok: false, reason: 'Parsed value is not finite.' };
  if (num < 0) return { ok: false, reason: 'Negative values are not allowed here.' };
  return { ok: true, value: num };
}

function parseStrictBoolean(
  raw: unknown
): { ok: true; value: boolean } | { ok: false; reason: string } {
  if (typeof raw === 'boolean') return { ok: true, value: raw };
  if (typeof raw === 'number') {
    if (raw === 1) return { ok: true, value: true };
    if (raw === 0) return { ok: true, value: false };
    return { ok: false, reason: `Expected Yes/No or true/false, received "${raw}".` };
  }
  const str = String(raw).trim().toLowerCase();
  if (['true', 'yes', 'y', '1', 'linked', 'verified'].includes(str)) {
    return { ok: true, value: true };
  }
  if (['false', 'no', 'n', '0', 'unlinked', 'unverified'].includes(str)) {
    return { ok: true, value: false };
  }
  return { ok: false, reason: `Expected Yes/No or true/false, received "${String(raw)}".` };
}

function parseDateValue(
  raw: unknown
): { ok: true; isoDate: string } | { ok: false; reason: string } {
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return { ok: true, isoDate: `${y}-${m}-${d}` };
    }
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) return { ok: true, isoDate: str };
  }
  // Support DD-MM-YYYY or DD/MM/YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { ok: true, isoDate: iso };
    }
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime()) && str.length >= 6) {
    return { ok: true, isoDate: parsed.toISOString().slice(0, 10) };
  }
  return { ok: false, reason: `Invalid date "${str}". Expected YYYY-MM-DD or DD/MM/YYYY.` };
}

function parseClaimStatus(
  raw: unknown
): { ok: true; status: ClaimStatus } | { ok: false; reason: string } {
  const s = String(raw).trim().toLowerCase();
  const map: Record<string, ClaimStatus> = {
    submitted: 'Submitted',
    'under review': 'Under review',
    underreview: 'Under review',
    'in review': 'Under review',
    'query raised': 'Query raised',
    query: 'Query raised',
    'additional documents required': 'Additional documents required',
    'docs required': 'Additional documents required',
    approved: 'Approved',
    'partially approved': 'Partially approved',
    partial: 'Partially approved',
    rejected: 'Rejected',
    denied: 'Rejected',
    settled: 'Settled',
  };
  if (map[s]) return { ok: true, status: map[s] };
  return {
    ok: false,
    reason: `Unrecognized Claim Status "${String(raw)}". Allowed: Settled, Approved, Partially approved, Rejected, Query raised, Under review, Submitted, Additional documents required.`,
  };
}

function parsePayerType(raw: unknown): PayerType {
  const s = String(raw).trim().toLowerCase();
  if (s.includes('pm-jay') || s.includes('pmjay') || s.includes('govt') || s.includes('government')) {
    return 'PM-JAY / Govt Assurance';
  }
  if (s.includes('psu')) return 'PSU General Insurer';
  if (s.includes('corporate') || s.includes('self')) return 'Corporate Self-Funded';
  return 'Private Insurer';
}

function parseChannel(raw: unknown): SubmissionChannel {
  const s = String(raw).trim().toLowerCase();
  if (s.includes('fhir') || s.includes('nhcx')) return 'NHCX FHIR R4';
  if (s.includes('hybrid') || s.includes('abdm')) return 'ABDM Hybrid';
  if (s.includes('pdf') || s.includes('legacy')) return 'Legacy PDF';
  return 'NHCX FHIR R4';
}

function parseConsentStatus(raw: unknown): ConsentStatus {
  const s = String(raw).trim().toLowerCase();
  if (s === 'granted' || s === 'true' || s === 'yes') return 'Granted';
  if (s === 'denied') return 'Denied';
  if (s === 'revoked') return 'Revoked';
  if (s.includes('not')) return 'Not Requested';
  return 'Pending';
}

export async function parseUploadedSpreadsheet(file: File): Promise<ParsedWorkbookMeta> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
    throw new Error('Unsupported file format. Please upload an .xlsx Excel workbook or .csv file.');
  }
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded file contains no readable worksheets.');
  }
  return {
    fileName: file.name,
    fileType: lower.endsWith('.csv') ? 'csv' : 'xlsx',
    sheetNames: workbook.SheetNames,
    workbook,
  };
}

export function extractWorksheetRawRows(
  workbook: XLSX.WorkBook,
  worksheetName: string
): { columns: string[]; rawRows: Record<string, unknown>[] } {
  const sheet = workbook.Sheets[worksheetName];
  if (!sheet) {
    return { columns: [], rawRows: [] };
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (matrix.length === 0) {
    return { columns: [], rawRows: [] };
  }
  const headerRow = (matrix[0] || []).map((cell, idx) => {
    const cleaned = String(cell ?? '').trim();
    return cleaned || `Column_${idx + 1}`;
  });
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });
  return { columns: headerRow, rawRows };
}

export function analyzeWorksheetRows(params: {
  fileName: string;
  fileType: 'xlsx' | 'csv';
  worksheetName: string;
  columns: string[];
  rawRows: Record<string, unknown>[];
}): DatasetPreviewAnalysis {
  const { fileName, fileType, worksheetName, columns, rawRows } = params;
  const errors: CellValidationIssue[] = [];
  const warnings: CellValidationIssue[] = [];
  const missingByColumn: Record<string, number> = {};
  columns.forEach((col) => {
    missingByColumn[col] = 0;
  });

  let missingValueCells = 0;
  rawRows.forEach((row) => {
    columns.forEach((col) => {
      if (isBlank(row[col])) {
        missingValueCells += 1;
        missingByColumn[col] = (missingByColumn[col] || 0) + 1;
      }
    });
  });

  const lowerSheet = worksheetName.toLowerCase();

  // Handle Published_Benchmarks worksheet separately
  if (lowerSheet === 'published_benchmarks') {
    const parsedBenchmarks: PublishedBenchmarkItem[] = [];
    rawRows.forEach((row, idx) => {
      const valueCol =
        columns.find((c) => ['value', 'metricvalue', 'benchmarkvalue'].includes(normalizeKey(c))) ||
        columns[0];
      const labelCol =
        columns.find((c) =>
          ['label', 'metric', 'metricname', 'indicator', 'benchmark'].includes(normalizeKey(c))
        ) || columns[1];
      const contextCol =
        columns.find((c) =>
          ['context', 'source', 'notes', 'reference'].includes(normalizeKey(c))
        ) || columns[2];

      const rawVal = valueCol ? String(row[valueCol] ?? '').trim() : '';
      const rawLabel = labelCol ? String(row[labelCol] ?? '').trim() : '';
      const rawCtx = contextCol ? String(row[contextCol] ?? '').trim() : '';

      if (!rawVal || !rawLabel) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: idx + 2,
          column: !rawLabel ? labelCol || 'Label' : valueCol || 'Value',
          rawValue: !rawLabel ? rawLabel : rawVal,
          severity: 'error',
          message: 'Published benchmark row requires both a label and a value.',
        });
      } else {
        parsedBenchmarks.push({
          value: rawVal,
          label: rawLabel,
          context: rawCtx || 'Published Benchmark Import',
        });
      }
    });

    return {
      fileName,
      fileType,
      worksheetName,
      totalRecords: rawRows.length,
      totalColumns: columns.length,
      columns,
      rawRows,
      missingValueCells,
      missingByColumn,
      duplicateClaimIds: [],
      duplicateFullRows: 0,
      errors,
      warnings,
      parsedClaims: [],
      parsedBenchmarks,
    };
  }

  // Handle Data_Dictionary or Read_Me documentation sheets (preview-only)
  if (lowerSheet === 'data_dictionary' || lowerSheet === 'read_me') {
    return {
      fileName,
      fileType,
      worksheetName,
      totalRecords: rawRows.length,
      totalColumns: columns.length,
      columns,
      rawRows,
      missingValueCells,
      missingByColumn,
      duplicateClaimIds: [],
      duplicateFullRows: 0,
      errors: [],
      warnings: [
        {
          rowIndex: 0,
          excelRowNumber: 1,
          column: worksheetName,
          rawValue: worksheetName,
          severity: 'warning',
          message: `${worksheetName} is a reference documentation worksheet. Select Claims_Synthetic to import claims into the Analytics Dashboard, or Published_Benchmarks to update aggregate benchmarks.`,
        },
      ],
      parsedClaims: [],
      parsedBenchmarks: [],
    };
  }

  // Claims_Synthetic (or CSV) strict validation & mapping
  const colMap = resolveColumnMap(columns);

  if (!colMap.claimId) {
    errors.push({
      rowIndex: 0,
      excelRowNumber: 1,
      column: 'Header',
      rawValue: columns.join(', '),
      severity: 'error',
      message:
        'Required column "Claim_ID" / "claimId" was not found. Please select the Claims_Synthetic worksheet or ensure your file includes a Claim ID header.',
    });
  }
  if (!colMap.claimedInr) {
    errors.push({
      rowIndex: 0,
      excelRowNumber: 1,
      column: 'Header',
      rawValue: columns.join(', '),
      severity: 'error',
      message:
        'Required numeric column "Claimed_Amount_INR" / "claimedInr" was not found in the headers.',
    });
  }

  const seenClaimIds = new Map<string, number>();
  const duplicateIdSet = new Set<string>();
  const seenRowSignatures = new Set<string>();
  let duplicateFullRows = 0;

  const parsedClaims: ClaimRecord[] = [];

  rawRows.forEach((row, idx) => {
    const excelRow = idx + 2;
    const sig = JSON.stringify(row);
    if (seenRowSignatures.has(sig)) {
      duplicateFullRows += 1;
    } else {
      seenRowSignatures.add(sig);
    }

    // 1. Claim ID (Required)
    const rawClaimId = colMap.claimId ? String(row[colMap.claimId] ?? '').trim() : '';
    if (colMap.claimId && !rawClaimId) {
      errors.push({
        rowIndex: idx,
        excelRowNumber: excelRow,
        column: colMap.claimId,
        rawValue: '',
        severity: 'error',
        message: 'Claim ID is required and cannot be empty.',
      });
    } else if (rawClaimId) {
      const count = (seenClaimIds.get(rawClaimId) || 0) + 1;
      seenClaimIds.set(rawClaimId, count);
      if (count > 1) {
        duplicateIdSet.add(rawClaimId);
        warnings.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.claimId,
          rawValue: rawClaimId,
          severity: 'warning',
          message: `Duplicate Claim ID "${rawClaimId}" detected in uploaded file.`,
        });
      }
    }

    // 2. Claimed Amount (Required Numeric >= 0)
    let claimedInr = 0;
    if (colMap.claimedInr) {
      const rawVal = row[colMap.claimedInr];
      if (isBlank(rawVal)) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.claimedInr,
          rawValue: '',
          severity: 'error',
          message: 'Claimed Amount (INR) is required and cannot be blank.',
        });
      } else {
        const res = parseStrictNumber(rawVal);
        if (!res.ok) {
          errors.push({
            rowIndex: idx,
            excelRowNumber: excelRow,
            column: colMap.claimedInr,
            rawValue: String(rawVal),
            severity: 'error',
            message: res.reason,
          });
        } else {
          claimedInr = res.value;
        }
      }
    }

    // 3. Approved Amount (Optional Numeric >= 0)
    let approvedInr = 0;
    if (colMap.approvedInr && !isBlank(row[colMap.approvedInr])) {
      const res = parseStrictNumber(row[colMap.approvedInr]);
      if (!res.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.approvedInr,
          rawValue: String(row[colMap.approvedInr]),
          severity: 'error',
          message: res.reason,
        });
      } else {
        approvedInr = res.value;
        if (claimedInr > 0 && approvedInr > claimedInr) {
          warnings.push({
            rowIndex: idx,
            excelRowNumber: excelRow,
            column: colMap.approvedInr,
            rawValue: String(row[colMap.approvedInr]),
            severity: 'warning',
            message: `Approved amount (₹${approvedInr}) exceeds claimed amount (₹${claimedInr}).`,
          });
        }
      }
    }

    // 4. Status (Optional, defaults to 'Submitted' if column missing, error if invalid value)
    let outcome: ClaimStatus = 'Submitted';
    if (colMap.outcome) {
      const rawStatus = row[colMap.outcome];
      if (isBlank(rawStatus)) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.outcome,
          rawValue: '',
          severity: 'error',
          message: 'Claim Status is required and cannot be blank.',
        });
      } else {
        const stRes = parseClaimStatus(rawStatus);
        if (!stRes.ok) {
          errors.push({
            rowIndex: idx,
            excelRowNumber: excelRow,
            column: colMap.outcome,
            rawValue: String(rawStatus),
            severity: 'error',
            message: stRes.reason,
          });
        } else {
          outcome = stRes.status;
        }
      }
    }

    // 5. Estimated OOP
    let estimatedOopInr =
      outcome === 'Rejected'
        ? claimedInr
        : approvedInr > 0
        ? Math.max(0, claimedInr - approvedInr)
        : 0;
    if (colMap.estimatedOopInr && !isBlank(row[colMap.estimatedOopInr])) {
      const res = parseStrictNumber(row[colMap.estimatedOopInr]);
      if (!res.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.estimatedOopInr,
          rawValue: String(row[colMap.estimatedOopInr]),
          severity: 'error',
          message: res.reason,
        });
      } else {
        estimatedOopInr = res.value;
      }
    }

    // 6. Pre-Auth Hours & Settlement Turnaround Hours
    let preAuthHours = 1.2;
    if (colMap.preAuthHours && !isBlank(row[colMap.preAuthHours])) {
      const res = parseStrictNumber(row[colMap.preAuthHours]);
      if (!res.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.preAuthHours,
          rawValue: String(row[colMap.preAuthHours]),
          severity: 'error',
          message: res.reason,
        });
      } else {
        preAuthHours = Number(res.value.toFixed(1));
      }
    }

    let turnaroundHours = 4.0;
    if (colMap.turnaroundHours && !isBlank(row[colMap.turnaroundHours])) {
      const res = parseStrictNumber(row[colMap.turnaroundHours]);
      if (!res.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.turnaroundHours,
          rawValue: String(row[colMap.turnaroundHours]),
          severity: 'error',
          message: res.reason,
        });
      } else {
        turnaroundHours = Number(res.value.toFixed(1));
      }
    }

    // 7. EHR Completeness Score (0 - 100)
    let ehrCompletenessScore = 82;
    if (colMap.ehrCompletenessScore && !isBlank(row[colMap.ehrCompletenessScore])) {
      const res = parseStrictNumber(row[colMap.ehrCompletenessScore]);
      if (!res.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.ehrCompletenessScore,
          rawValue: String(row[colMap.ehrCompletenessScore]),
          severity: 'error',
          message: res.reason,
        });
      } else if (res.value > 100) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.ehrCompletenessScore,
          rawValue: String(row[colMap.ehrCompletenessScore]),
          severity: 'error',
          message: `EHR Completeness Score must be between 0 and 100 (received ${res.value}).`,
        });
      } else {
        ehrCompletenessScore = Math.round(res.value);
      }
    }

    // 8. Submission Date
    let submissionDate = '2026-12-11';
    if (colMap.submissionDate && !isBlank(row[colMap.submissionDate])) {
      const dRes = parseDateValue(row[colMap.submissionDate]);
      if (!dRes.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.submissionDate,
          rawValue: String(row[colMap.submissionDate]),
          severity: 'error',
          message: dRes.reason,
        });
      } else {
        submissionDate = dRes.isoDate;
      }
    }

    // 9. Booleans: ABHA Linked & AI Assisted & FHIR Validated
    let abhaLinked = true;
    if (colMap.abhaLinked && !isBlank(row[colMap.abhaLinked])) {
      const bRes = parseStrictBoolean(row[colMap.abhaLinked]);
      if (!bRes.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.abhaLinked,
          rawValue: String(row[colMap.abhaLinked]),
          severity: 'error',
          message: bRes.reason,
        });
      } else {
        abhaLinked = bRes.value;
      }
    }

    const channel: SubmissionChannel = colMap.submissionChannel
      ? parseChannel(row[colMap.submissionChannel])
      : 'NHCX FHIR R4';

    let fhirValidated = channel === 'NHCX FHIR R4';
    if (colMap.fhirValidated && !isBlank(row[colMap.fhirValidated])) {
      const bRes = parseStrictBoolean(row[colMap.fhirValidated]);
      if (!bRes.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.fhirValidated,
          rawValue: String(row[colMap.fhirValidated]),
          severity: 'error',
          message: bRes.reason,
        });
      } else {
        fhirValidated = bRes.value;
      }
    }

    let aiAssisted = channel !== 'Legacy PDF';
    if (colMap.aiAssisted && !isBlank(row[colMap.aiAssisted])) {
      const bRes = parseStrictBoolean(row[colMap.aiAssisted]);
      if (!bRes.ok) {
        errors.push({
          rowIndex: idx,
          excelRowNumber: excelRow,
          column: colMap.aiAssisted,
          rawValue: String(row[colMap.aiAssisted]),
          severity: 'error',
          message: bRes.reason,
        });
      } else {
        aiAssisted = bRes.value;
      }
    }

    const consentStatus: ConsentStatus = colMap.consentStatus
      ? parseConsentStatus(row[colMap.consentStatus])
      : colMap.consentGranted
      ? parseConsentStatus(row[colMap.consentGranted])
      : 'Granted';

    const state =
      colMap.state && !isBlank(row[colMap.state])
        ? String(row[colMap.state]).trim()
        : colMap.cityState && String(row[colMap.cityState]).includes(',')
        ? String(row[colMap.cityState]).split(',')[1].trim()
        : 'Maharashtra';

    const cityState =
      colMap.cityState && !isBlank(row[colMap.cityState])
        ? String(row[colMap.cityState]).trim()
        : `${state}`;

    const hospitalName =
      colMap.hospitalName && !isBlank(row[colMap.hospitalName])
        ? String(row[colMap.hospitalName]).trim()
        : 'Demo Network Hospital';

    const hospitalTier =
      colMap.hospitalTier && !isBlank(row[colMap.hospitalTier])
        ? String(row[colMap.hospitalTier]).trim()
        : 'Metro Tertiary';

    const payerType = colMap.payerType
      ? parsePayerType(row[colMap.payerType])
      : 'Private Insurer';

    const insurerName =
      colMap.insurerName && !isBlank(row[colMap.insurerName])
        ? String(row[colMap.insurerName]).trim()
        : payerType === 'PM-JAY / Govt Assurance'
        ? 'PM-JAY / State Health Assurance'
        : 'NivaShield Health Insurance';

    const diagnosisGroup =
      colMap.diagnosisGroup && !isBlank(row[colMap.diagnosisGroup])
        ? String(row[colMap.diagnosisGroup]).trim()
        : 'General Medicine';

    const icd10Code =
      colMap.icd10Code && !isBlank(row[colMap.icd10Code])
        ? String(row[colMap.icd10Code]).trim()
        : 'Z00.0';

    const procedureSummary =
      colMap.procedureSummary && !isBlank(row[colMap.procedureSummary])
        ? String(row[colMap.procedureSummary]).trim()
        : `${diagnosisGroup} Care`;

    const adjudicationMode: AdjudicationMode =
      colMap.adjudicationMode && !isBlank(row[colMap.adjudicationMode])
        ? (String(row[colMap.adjudicationMode]).trim() as AdjudicationMode)
        : aiAssisted
        ? 'AI-Assisted TPA'
        : 'Manual TPA Review';

    const missingDocuments: string[] =
      colMap.missingDocuments && !isBlank(row[colMap.missingDocuments])
        ? String(row[colMap.missingDocuments])
            .split(/[,;|]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : outcome === 'Additional documents required' || outcome === 'Query raised'
        ? ['Supporting Clinical Record']
        : [];

    const denialReason =
      colMap.denialReason && !isBlank(row[colMap.denialReason])
        ? String(row[colMap.denialReason]).trim()
        : outcome === 'Rejected'
        ? 'Policy Exclusion / Documentation Gap'
        : 'None';

    const deductionReason =
      colMap.deductionReason && !isBlank(row[colMap.deductionReason])
        ? String(row[colMap.deductionReason]).trim()
        : outcome === 'Rejected'
        ? denialReason
        : 'Standard Policy Terms';

    if (
      colMap.hospitalName &&
      isBlank(row[colMap.hospitalName]) &&
      warnings.length < 40
    ) {
      warnings.push({
        rowIndex: idx,
        excelRowNumber: excelRow,
        column: colMap.hospitalName,
        rawValue: '',
        severity: 'warning',
        message: 'Hospital name is blank; defaulted to "Demo Network Hospital" in preview.',
      });
    }

    parsedClaims.push({
      claimId: rawClaimId || `IMP-ROW-${idx + 1}`,
      patientDemoId:
        colMap.patientDemoId && !isBlank(row[colMap.patientDemoId])
          ? String(row[colMap.patientDemoId]).trim()
          : `DEMO-PT-${2000 + idx}`,
      patientName:
        colMap.patientName && !isBlank(row[colMap.patientName])
          ? String(row[colMap.patientName]).trim()
          : `Demo Patient #${idx + 1}`,
      abhaId:
        colMap.abhaId && !isBlank(row[colMap.abhaId])
          ? String(row[colMap.abhaId]).trim()
          : `91-${String(1000 + (idx % 8999))}-4400-${String(1000 + (idx % 8999))}`,
      abhaLinked,
      consentStatus,
      consentGranted: consentStatus === 'Granted',
      fhirValidated,
      submissionDate,
      state,
      cityState,
      hospitalName,
      hospitalTier,
      payerType,
      insurerName,
      submissionChannel: channel,
      diagnosisGroup,
      icd10Code,
      procedureSummary,
      clinicalNote:
        colMap.clinicalNote && !isBlank(row[colMap.clinicalNote])
          ? String(row[colMap.clinicalNote]).trim()
          : `Imported synthetic claim (${diagnosisGroup} · ${icd10Code}) via ${channel}.`,
      adjudicationMode,
      aiAssisted,
      claimedInr,
      approvedInr,
      estimatedOopInr,
      deductionReason,
      denialReason,
      preAuthHours,
      turnaroundHours,
      ehrCompletenessScore,
      fwaFlag:
        colMap.fwaFlag && !isBlank(row[colMap.fwaFlag])
          ? String(row[colMap.fwaFlag]).trim()
          : 'Clear',
      outcome,
      preAuthReference:
        colMap.preAuthReference && !isBlank(row[colMap.preAuthReference])
          ? String(row[colMap.preAuthReference]).trim()
          : `PA-IMP-${3000 + idx}`,
      admissionDate:
        colMap.admissionDate && !isBlank(row[colMap.admissionDate])
          ? String(row[colMap.admissionDate]).trim()
          : submissionDate,
      dischargeDate:
        colMap.dischargeDate && !isBlank(row[colMap.dischargeDate])
          ? String(row[colMap.dischargeDate]).trim()
          : submissionDate,
      missingDocuments,
      journeyStages: buildJourneyStages(
        outcome,
        submissionDate,
        abhaLinked,
        consentStatus,
        missingDocuments
      ),
    });
  });

  return {
    fileName,
    fileType,
    worksheetName,
    totalRecords: rawRows.length,
    totalColumns: columns.length,
    columns,
    rawRows,
    missingValueCells,
    missingByColumn,
    duplicateClaimIds: Array.from(duplicateIdSet),
    duplicateFullRows,
    errors,
    warnings,
    parsedClaims,
    parsedBenchmarks: [],
  };
}

export function buildSample4SheetWorkbookBlob(
  claims: ClaimRecord[],
  benchmarks: PublishedBenchmarkItem[] = NATIONAL_BENCHMARKS
): Blob {
  const wb = XLSX.utils.book_new();

  // 1. Claims_Synthetic
  const claimRows = claims.map((c) => ({
    Claim_ID: c.claimId,
    Patient_Demo_ID: c.patientDemoId,
    Patient_Name: c.patientName,
    ABHA_ID: c.abhaId,
    ABHA_Linked: c.abhaLinked ? 'Yes' : 'No',
    ABDM_Consent_Status: c.consentStatus,
    FHIR_Validated: c.fhirValidated ? 'Yes' : 'No',
    Submission_Date: c.submissionDate,
    State: c.state,
    City_State: c.cityState,
    Hospital_Name: c.hospitalName,
    Hospital_Type: c.hospitalTier,
    Payer_Type: c.payerType,
    Insurer_Name: c.insurerName,
    Submission_Channel: c.submissionChannel,
    Procedure_Category: c.diagnosisGroup,
    ICD10_Code: c.icd10Code,
    Procedure_Summary: c.procedureSummary,
    AI_Assisted: c.aiAssisted ? 'Yes' : 'No',
    Claimed_Amount_INR: c.claimedInr,
    Approved_Amount_INR: c.approvedInr,
    Estimated_OOP_INR: c.estimatedOopInr,
    Pre_Auth_Hours: c.preAuthHours,
    Settlement_Time_Hours: c.turnaroundHours,
    EHR_Completeness_Score: c.ehrCompletenessScore,
    Claim_Status: c.outcome,
    Denial_Reason: c.denialReason,
    Deduction_Reason: c.deductionReason,
  }));
  const wsClaims = XLSX.utils.json_to_sheet(claimRows);
  XLSX.utils.book_append_sheet(wb, wsClaims, 'Claims_Synthetic');

  // 2. Published_Benchmarks
  const benchmarkRows = benchmarks.map((b) => ({
    Metric_Value: b.value,
    Metric_Label: b.label,
    Reference_Context: b.context,
  }));
  const wsBenchmarks = XLSX.utils.json_to_sheet(benchmarkRows);
  XLSX.utils.book_append_sheet(wb, wsBenchmarks, 'Published_Benchmarks');

  // 3. Data_Dictionary
  const dictionaryRows = [
    { Column_Name: 'Claim_ID', Data_Type: 'String (Required)', Description: 'Unique synthetic claim identifier (e.g. CLM-IN-2026-0101)' },
    { Column_Name: 'ABHA_Linked', Data_Type: 'Boolean (Yes/No)', Description: 'Whether patient 14-digit ABHA identifier is linked' },
    { Column_Name: 'ABDM_Consent_Status', Data_Type: 'Enum', Description: 'Granted, Pending, Denied, Revoked, or Not Requested' },
    { Column_Name: 'Submission_Date', Data_Type: 'Date (YYYY-MM-DD)', Description: 'Claim submission date for time-range filtering' },
    { Column_Name: 'Claimed_Amount_INR', Data_Type: 'Number >= 0 (Required)', Description: 'Total hospital billed amount in Indian Rupees' },
    { Column_Name: 'Approved_Amount_INR', Data_Type: 'Number >= 0', Description: 'Adjudicated approved payout in INR' },
    { Column_Name: 'Estimated_OOP_INR', Data_Type: 'Number >= 0', Description: 'Estimated patient out-of-pocket expenditure in INR' },
    { Column_Name: 'EHR_Completeness_Score', Data_Type: 'Number (0-100)', Description: 'Pre-submission electronic health record completeness score' },
    { Column_Name: 'Claim_Status', Data_Type: 'Enum (Required)', Description: 'Settled, Approved, Partially approved, Rejected, Query raised, Under review, Submitted, Additional documents required' },
  ];
  const wsDict = XLSX.utils.json_to_sheet(dictionaryRows);
  XLSX.utils.book_append_sheet(wb, wsDict, 'Data_Dictionary');

  // 4. Read_Me
  const readmeRows = [
    { Section: 'Demo Notice', Details: 'DEMO DATA: These 500 claim records are synthetic and do not represent actual patient, hospital, insurer or PM-JAY records.' },
    { Section: 'Worksheet Separation', Details: 'Claims_Synthetic holds claim-level synthetic records; Published_Benchmarks holds aggregate industry reference indicators kept strictly separate.' },
    { Section: 'Upload Instructions', Details: 'Upload this .xlsx file in SwasthyaFlow -> Dataset Management, select Claims_Synthetic, review validation, and confirm import.' },
  ];
  const wsReadme = XLSX.utils.json_to_sheet(readmeRows);
  XLSX.utils.book_append_sheet(wb, wsReadme, 'Read_Me');

  const outBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([outBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportClaimsAsCsvBlob(claims: ClaimRecord[]): Blob {
  const rows = claims.map((c) => ({
    Claim_ID: c.claimId,
    Patient_Demo_ID: c.patientDemoId,
    Patient_Name: c.patientName,
    ABHA_ID: c.abhaId,
    ABHA_Linked: c.abhaLinked ? 'Yes' : 'No',
    ABDM_Consent_Status: c.consentStatus,
    FHIR_Validated: c.fhirValidated ? 'Yes' : 'No',
    Submission_Date: c.submissionDate,
    State: c.state,
    Hospital_Name: c.hospitalName,
    Hospital_Type: c.hospitalTier,
    Payer_Type: c.payerType,
    Insurer_Name: c.insurerName,
    Submission_Channel: c.submissionChannel,
    Procedure_Category: c.diagnosisGroup,
    ICD10_Code: c.icd10Code,
    Procedure_Summary: c.procedureSummary,
    AI_Assisted: c.aiAssisted ? 'Yes' : 'No',
    Claimed_Amount_INR: c.claimedInr,
    Approved_Amount_INR: c.approvedInr,
    Estimated_OOP_INR: c.estimatedOopInr,
    Pre_Auth_Hours: c.preAuthHours,
    Settlement_Time_Hours: c.turnaroundHours,
    EHR_Completeness_Score: c.ehrCompletenessScore,
    Claim_Status: c.outcome,
    Denial_Reason: c.denialReason,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  return new Blob([csv], { type: 'text/csv;charset=utf-8;' });
}
