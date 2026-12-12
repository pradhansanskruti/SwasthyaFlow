import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Info,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  MasterPatientProfile,
  MasterPolicyProfile,
  PolicyClauseRecord,
  UserRole,
} from '../types/claims';
import { ROLE_PERMISSIONS } from '../utils/rbac';
import { safeJsonFetch } from '../utils/safeFetch';

interface PolicyEligibilityCheckerProps {
  role: UserRole;
  patient: MasterPatientProfile;
  onUpdatePolicy: (
    patientId: string,
    nextPolicy: MasterPolicyProfile,
    auditDetails: string
  ) => void;
  onRecordAudit: (action: string, targetId: string, details: string) => void;
}

interface ExtractedPolicyApiResponse {
  insurerName: string;
  policyName: string;
  policyNumber: string;
  tpaName: string;
  policyValidity: string;
  networkHospitalStatus: string;
  sumInsuredInr?: number | null;
  availableBalanceInr?: number | null;
  roomRentLimitPerDayInr?: number | null;
  icuCoverageLimitPerDayInr?: number | null;
  copaymentPercent?: number | null;
  deductibleInr?: number | null;
  roomCategoryEligibility: string;
  waitingPeriods: string;
  exclusions: string;
  diseaseSubLimits: string;
  preExistingClause: string;
  preAuthRequirement: string;
  proportionateDeductionClause: string;
  clauses: PolicyClauseRecord[];
}

const SAMPLE_POLICIES: {
  id: string;
  label: string;
  fileName: string;
  textContent: string;
}[] = [
  {
    id: 'clear-gold',
    label: 'Complete Policy Schedule (NivaShield Gold)',
    fileName: 'nivashield-gold-schedule-demo.txt',
    textContent: `HEALTH INSURANCE POLICY SCHEDULE (DEMO DOCUMENT)
Insurer: NivaShield Health Insurance
Policy Name: NivaShield Gold Protect 10L
Policy Number: POL-DEMO-884210
TPA: MediAssist Demo TPA
Policy Validity: 2026-04-01 to 2027-03-31
Network Status: Empanelled Network Hospital (Cashless Eligible)
Sum Insured: INR 10,00,000 | Available Balance: INR 9,45,000
Section 2.1 Room Rent Eligibility: Single Private A/C Room up to INR 7,500 per day.
Section 2.2 ICU Coverage Limit: Up to INR 15,000 per day (including monitoring & nursing).
Section 3.1 Waiting Periods: 30-day initial waiting period waived for accidents; 24-month specified illness waiting period for cataract/joint replacement.
Section 3.2 Pre-Existing Disease (PED): 36 months continuous coverage waiting period.
Section 4.1 Co-payment & Deductible: 10% co-payment for zone upgrade; INR 0 deductible.
Section 4.2 Disease Sub-Limits: Cataract capped at INR 45,000 per eye; cardiac stent per NPPA statutory ceiling.
Section 5.1 Exclusions: IRDAI List I non-medical consumables, cosmetic procedures, OPD dental unless accidental.
Section 6.1 Proportionate Deduction: Proportionate deduction applies on associate medical expenses if room chosen exceeds Single Private Room cap.
Section 7.1 Pre-Authorisation: Mandatory 48 hours prior for planned admission; within 24 hours for emergency.`,
  },
  {
    id: 'incomplete-ambiguous',
    label: 'Incomplete / Ambiguous Policy Wording (Test Manual Guardrail)',
    fileName: 'partial-policy-card-scan-demo.txt',
    textContent: `CASHLESS E-CARD EXCERPT (LOW CLARITY / INCOMPLETE DEMO)
Insurer: StarCare Health Demo
Policy Number: POL-DEMO-119044
Sum Insured: INR 5,00,000
Note: Policy endorsement booklet page 2 missing. Room rent cap, ICU ceiling, waiting period waiver, and disease sub-limits are not printed on this summary e-card.`,
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded policy file.'));
    reader.readAsDataURL(file);
  });
}

export function PolicyEligibilityChecker({
  role,
  patient,
  onUpdatePolicy,
  onRecordAudit,
}: PolicyEligibilityCheckerProps) {
  const perms = ROLE_PERMISSIONS[role];
  const [draft, setDraft] = useState<MasterPolicyProfile>(patient.policy);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSuccess, setExtractSuccess] = useState<string | null>(null);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    setDraft(patient.policy);
    setExtractError(null);
    setExtractSuccess(null);
  }, [patient.patientId, patient.policy]);

  const applyExtractedResponse = (data: ExtractedPolicyApiResponse, docName: string) => {
    const toNumberOrEmpty = (v: number | null | undefined): number | '' =>
      typeof v === 'number' && !Number.isNaN(v) && v >= 0 ? v : '';

    const nextNetwork: MasterPolicyProfile['networkHospitalStatus'] =
      data.networkHospitalStatus?.toLowerCase().includes('non')
        ? 'Non-Network / Out-of-Network'
        : data.networkHospitalStatus?.toLowerCase().includes('empanel') ||
          data.networkHospitalStatus?.toLowerCase().includes('network')
        ? 'Empanelled Network Hospital'
        : 'Unknown';

    const nextProp: MasterPolicyProfile['proportionateDeductionClause'] =
      data.proportionateDeductionClause?.toLowerCase().includes('proportionate')
        ? 'Proportionate Deduction Applies (Per Policy Wording)'
        : data.proportionateDeductionClause?.toLowerCase().includes('none')
        ? 'None / Not Applicable'
        : 'Unknown / Verify Policy Wording';

    const roomVal = toNumberOrEmpty(data.roomRentLimitPerDayInr);
    const updated: MasterPolicyProfile = {
      ...draft,
      insurerName: data.insurerName || draft.insurerName,
      policyName: data.policyName || draft.policyName,
      policyNumber: data.policyNumber || draft.policyNumber,
      tpaName: data.tpaName || draft.tpaName,
      policyValidity: data.policyValidity || 'Manual verification required',
      networkHospitalStatus: nextNetwork,
      sumInsuredInr: toNumberOrEmpty(data.sumInsuredInr),
      availableBalanceInr: toNumberOrEmpty(data.availableBalanceInr),
      roomRentLimitPerDayInr: roomVal,
      icuCoverageLimitPerDayInr: toNumberOrEmpty(data.icuCoverageLimitPerDayInr),
      copaymentPercent: toNumberOrEmpty(data.copaymentPercent),
      deductibleInr: toNumberOrEmpty(data.deductibleInr),
      roomCategoryEligibility: data.roomCategoryEligibility || 'Manual verification required',
      waitingPeriods: data.waitingPeriods || 'Manual verification required',
      exclusions: data.exclusions || 'Manual verification required',
      diseaseSubLimits: data.diseaseSubLimits || 'Manual verification required',
      preExistingClause: data.preExistingClause || 'Manual verification required',
      preAuthRequirement: data.preAuthRequirement || 'Manual verification required',
      proportionateDeductionClause: nextProp,
      policyExclusionsNote: data.exclusions || draft.policyExclusionsNote,
      subLimitsNote: data.diseaseSubLimits || draft.subLimitsNote,
      policyDocumentName: docName,
      clauses: Array.isArray(data.clauses) && data.clauses.length > 0 ? data.clauses : draft.clauses,
    };

    setDraft(updated);
    onUpdatePolicy(
      patient.patientId,
      updated,
      `Extracted policy schedule from "${docName}" for ${patient.patientId} (${patient.patientName}).`
    );
    setExtractSuccess(
      `Extracted clauses from "${docName}" and synced to ${patient.patientId}. Missing/unclear terms are marked "Manual verification required".`
    );
  };

  const handleRunExtraction = async (payload: {
    fileName: string;
    textContent?: string;
    inlineBase64?: string;
    mimeType?: string;
  }) => {
    setExtracting(true);
    setExtractError(null);
    setExtractSuccess(null);

    try {
      const res = await safeJsonFetch<ExtractedPolicyApiResponse>('/api/policy-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(res.message);
      }
      applyExtractedResponse(res.data, payload.fileName);
    } catch (err: unknown) {
      setExtractError(
        err instanceof Error
          ? err.message
          : 'Unable to parse policy document. Marked for manual verification.'
      );
      onRecordAudit(
        'Policy Document Parse Failed',
        patient.patientId,
        `Policy extraction failed for ${payload.fileName}; retained manual verification state.`
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (file.size > 8 * 1024 * 1024) {
      setExtractError('Policy document exceeds 8 MB limit. Upload a smaller PDF, image, or text file.');
      return;
    }

    if (ext === 'txt' || file.type.startsWith('text/')) {
      const textContent = await file.text();
      await handleRunExtraction({ fileName: file.name, textContent });
      return;
    }

    if (['pdf', 'png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      const inlineBase64 = await fileToBase64(file);
      const mimeType =
        file.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`);
      await handleRunExtraction({ fileName: file.name, inlineBase64, mimeType });
      return;
    }

    setExtractError(`Unsupported policy file format ".${ext}". Use PDF, PNG, JPG, WEBP, or TXT.`);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManagePolicy) return;
    onUpdatePolicy(
      patient.patientId,
      draft,
      `Saved verified insurance policy terms (${draft.insurerName} · ${draft.policyNumber}) for ${patient.patientId}.`
    );
    setExtractSuccess(`Saved policy terms to Master Profile ${patient.patientId}.`);
  };

  const hasMissingCoreTerms =
    draft.sumInsuredInr === '' ||
    draft.roomRentLimitPerDayInr === '' ||
    draft.icuCoverageLimitPerDayInr === '' ||
    draft.waitingPeriods.toLowerCase().includes('manual') ||
    draft.exclusions.toLowerCase().includes('manual');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
            Policy Clause Extraction · Active Patient: {patient.patientId} ({patient.patientName})
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
            Insurance Eligibility & Policy Checker
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Verify sum insured, waiting periods, exclusions, room/ICU caps, and sub-limits with supporting policy clauses.
          </p>
        </div>

        <div
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            hasMissingCoreTerms
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {hasMissingCoreTerms ? (
            <>
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              Manual verification required
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Policy Terms Documented
            </>
          )}
        </div>
      </div>

      {/* Guardrail Banner */}
      <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-sky-950">
        <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <div>
          <strong>Zero-Hallucination Policy Rule:</strong> SwasthyaFlow never invents insurance coverage rules. Any missing or ambiguous policy wording displays <strong>"Manual verification required"</strong> and must be confirmed against the insurer's schedule before guaranteeing cashless benefits.
        </div>
      </div>

      {/* Upload & Extract Policy Document */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-sky-600" />
              Upload Policy Document or Test Clause Extraction
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload PDF, image, or TXT policy wording to extract structured limits and supporting clauses.
            </p>
          </div>

          <label
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              perms.canManagePolicy
                ? 'bg-sky-700 text-white hover:bg-sky-800'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            {extracting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            Upload Policy Document
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
              disabled={!perms.canManagePolicy || extracting}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_POLICIES.map((sp) => (
            <button
              key={sp.id}
              type="button"
              disabled={!perms.canManagePolicy || extracting}
              onClick={() =>
                handleRunExtraction({ fileName: sp.fileName, textContent: sp.textContent })
              }
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-xs font-medium text-slate-800 cursor-pointer disabled:opacity-50"
            >
              Load Sample: {sp.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            rows={2}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Or paste raw policy schedule clauses here to extract and verify..."
            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
          />
          <button
            type="button"
            disabled={!perms.canManagePolicy || extracting || !customText.trim()}
            onClick={() =>
              handleRunExtraction({
                fileName: 'pasted-policy-clauses.txt',
                textContent: customText,
              })
            }
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            Extract Clauses
          </button>
        </div>

        {extractError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>{extractError}</span>
          </div>
        )}

        {extractSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{extractSuccess}</span>
          </div>
        )}
      </div>

      {/* Two-Column: Supporting Clause Table + Editable Policy Parameters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Supporting Clauses Card (5 cols) */}
        <div className="lg:col-span-5 bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Supporting Policy Clauses
            </h3>
            <span className="text-[11px] text-slate-500">
              {draft.policyDocumentName || 'Policy Schedule'}
            </span>
          </div>

          <div className="space-y-3">
            {draft.clauses.map((clause, idx) => {
              const needsManual = clause.verificationStatus === 'Manual verification required';
              return (
                <div
                  key={`${clause.topic}-${idx}`}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    needsManual
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{clause.topic}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        needsManual
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {clause.verificationStatus}
                    </span>
                  </div>
                  <div className="font-medium text-slate-800">{clause.result}</div>
                  <div className="text-[11px] text-slate-600 italic">
                    Clause: {clause.supportingClause || 'No supporting wording extracted — manual verification required.'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Editable Structured Policy Parameters (7 cols) */}
        <form
          onSubmit={handleSaveManual}
          className="lg:col-span-7 bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Verified Policy Schedule Terms (Synced to Master Profile)
            </h3>
            {!perms.canManagePolicy && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Lock className="w-3.5 h-3.5" /> Read-only for {role}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Insurer Name</label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.insurerName}
                onChange={(e) => setDraft({ ...draft, insurerName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Policy Number & TPA</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  disabled={!perms.canManagePolicy}
                  value={draft.policyNumber}
                  onChange={(e) => setDraft({ ...draft, policyNumber: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  disabled={!perms.canManagePolicy}
                  value={draft.tpaName}
                  onChange={(e) => setDraft({ ...draft, tpaName: e.target.value })}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Policy Validity</label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.policyValidity}
                onChange={(e) => setDraft({ ...draft, policyValidity: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Network Hospital Status
              </label>
              <select
                disabled={!perms.canManagePolicy}
                value={draft.networkHospitalStatus}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    networkHospitalStatus: e.target.value as MasterPolicyProfile['networkHospitalStatus'],
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Empanelled Network Hospital">Empanelled Network Hospital</option>
                <option value="Non-Network / Out-of-Network">Non-Network / Out-of-Network</option>
                <option value="Unknown">Unknown (Manual Verification Required)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sum Insured (INR)</label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.sumInsuredInr}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sumInsuredInr: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Available Balance (INR)
              </label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.availableBalanceInr}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    availableBalanceInr: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Room Rent Limit / Day (INR)
              </label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.roomRentLimitPerDayInr}
                placeholder="Blank = Manual verification"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    roomRentLimitPerDayInr: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                ICU Coverage Limit / Day (INR)
              </label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.icuCoverageLimitPerDayInr}
                placeholder="Blank = Manual verification"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    icuCoverageLimitPerDayInr: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Co-payment (%)</label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.copaymentPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    copaymentPercent: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Deductible (INR)</label>
              <input
                type="number"
                disabled={!perms.canManagePolicy}
                value={draft.deductibleInr}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    deductibleInr: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Waiting Periods</label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.waitingPeriods}
                onChange={(e) => setDraft({ ...draft, waitingPeriods: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Pre-Existing Condition Clauses
              </label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.preExistingClause}
                onChange={(e) => setDraft({ ...draft, preExistingClause: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Disease-Specific Sub-limits
              </label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.diseaseSubLimits}
                onChange={(e) => setDraft({ ...draft, diseaseSubLimits: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Exclusions</label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.exclusions}
                onChange={(e) => setDraft({ ...draft, exclusions: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Pre-Authorisation Requirements
              </label>
              <input
                type="text"
                disabled={!perms.canManagePolicy}
                value={draft.preAuthRequirement}
                onChange={(e) => setDraft({ ...draft, preAuthRequirement: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {perms.canManagePolicy && (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save & Sync to Master Patient Profile
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
