import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  CLINICAL_CASE_PRESETS,
  type ClaimLineItem,
  type ClinicalCasePreset,
} from '../data/claimsData';

interface AuditCheck {
  checkName: string;
  status: 'PASS' | 'WARNING' | 'FLAG';
  finding: string;
}

interface FwaSignal {
  signalTitle: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  explanation: string;
}

interface ReadinessItem {
  artefact: string;
  present: boolean;
  note: string;
}

export interface AdjudicationResult {
  decision: 'APPROVED' | 'PARTIAL_APPROVAL' | 'QUERY_RAISED';
  decisionSummary: string;
  claimedTotalInr: number;
  nonPayableDeductionInr: number;
  roomRentProportionateDeductionInr: number;
  copayDeductionInr: number;
  recommendedPayableInr: number;
  estimatedTurnaroundMinutes: number;
  clinicalCodingAudit: AuditCheck[];
  fwaSignals: FwaSignal[];
  abdmFhirReadiness: ReadinessItem[];
  irdaiComplianceNotes: string[];
}

interface AiClaimAdjudicatorProps {
  externalPreset: ClinicalCasePreset | null;
}

export function AiClaimAdjudicator({ externalPreset }: AiClaimAdjudicatorProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(CLINICAL_CASE_PRESETS[0].id);
  const [patientSummary, setPatientSummary] = useState(CLINICAL_CASE_PRESETS[0].patientSummary);
  const [diagnosis, setDiagnosis] = useState(CLINICAL_CASE_PRESETS[0].diagnosis);
  const [icd10Code, setIcd10Code] = useState(CLINICAL_CASE_PRESETS[0].icd10Code);
  const [hospitalCategory, setHospitalCategory] = useState(CLINICAL_CASE_PRESETS[0].hospitalCategory);
  const [lengthOfStayDays, setLengthOfStayDays] = useState(CLINICAL_CASE_PRESETS[0].lengthOfStayDays);
  const [abdmConsentVerified, setAbdmConsentVerified] = useState(
    CLINICAL_CASE_PRESETS[0].abdmConsentVerified
  );
  const [fhirStructured, setFhirStructured] = useState(CLINICAL_CASE_PRESETS[0].fhirStructured);
  const [sumInsuredInr, setSumInsuredInr] = useState(
    CLINICAL_CASE_PRESETS[0].policyTerms.sumInsuredInr
  );
  const [roomRentCapPercent, setRoomRentCapPercent] = useState(
    CLINICAL_CASE_PRESETS[0].policyTerms.roomRentCapPercent
  );
  const [copayPercent, setCopayPercent] = useState(
    CLINICAL_CASE_PRESETS[0].policyTerms.copayPercent
  );
  const [waitingPeriodCleared, setWaitingPeriodCleared] = useState(
    CLINICAL_CASE_PRESETS[0].policyTerms.waitingPeriodCleared
  );
  const [clinicalNotes, setClinicalNotes] = useState(CLINICAL_CASE_PRESETS[0].clinicalNotes);
  const [lineItems, setLineItems] = useState<ClaimLineItem[]>(CLINICAL_CASE_PRESETS[0].lineItems);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AdjudicationResult | null>(null);

  const applyPreset = (preset: ClinicalCasePreset) => {
    setSelectedPresetId(preset.id);
    setPatientSummary(preset.patientSummary);
    setDiagnosis(preset.diagnosis);
    setIcd10Code(preset.icd10Code);
    setHospitalCategory(preset.hospitalCategory);
    setLengthOfStayDays(preset.lengthOfStayDays);
    setAbdmConsentVerified(preset.abdmConsentVerified);
    setFhirStructured(preset.fhirStructured);
    setSumInsuredInr(preset.policyTerms.sumInsuredInr);
    setRoomRentCapPercent(preset.policyTerms.roomRentCapPercent);
    setCopayPercent(preset.policyTerms.copayPercent);
    setWaitingPeriodCleared(preset.policyTerms.waitingPeriodCleared);
    setClinicalNotes(preset.clinicalNotes);
    setLineItems(preset.lineItems.map((item) => ({ ...item })));
    setErrorMessage(null);
    setResult(null);
  };

  useEffect(() => {
    if (externalPreset) {
      applyPreset(externalPreset);
    }
  }, [externalPreset]);

  const claimedTotalInr = lineItems.reduce((sum, item) => sum + (Number(item.amountInr) || 0), 0);

  const handleUpdateLineItem = (
    index: number,
    field: keyof ClaimLineItem,
    value: string | number
  ) => {
    setLineItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              [field]: field === 'amountInr' ? Math.max(0, Number(value) || 0) : String(value),
            }
          : item
      )
    );
  };

  const handleAddLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { category: 'Pharmacy', description: 'Additional Medication / Test', amountInr: 1500 },
    ]);
  };

  const handleRemoveLineItem = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleRunAdjudication = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/analyze-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientSummary,
          diagnosis,
          icd10Code,
          hospitalCategory,
          lengthOfStayDays,
          clinicalNotes,
          abdmConsentVerified,
          fhirStructured,
          policyTerms: {
            sumInsuredInr,
            roomRentCapPercent,
            copayPercent,
            waitingPeriodCleared,
          },
          lineItems,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze claim.');
      }

      setResult(data as AdjudicationResult);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reach AI adjudication service.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `swasthyaflow-adjudication-${icd10Code || 'claim'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderDecisionBanner = (decision: AdjudicationResult['decision']) => {
    if (decision === 'APPROVED') {
      return (
        <div className="flex items-center gap-2 text-[#0D4A43] font-semibold text-sm">
          <CheckCircle2 className="w-5 h-5 text-[#0D4A43] shrink-0" />
          <span>Approved for Cashless Settlement</span>
        </div>
      );
    }
    if (decision === 'PARTIAL_APPROVAL') {
      return (
        <div className="flex items-center gap-2 text-[#B45309] font-semibold text-sm">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" />
          <span>Partial Approval (Policy Deductions Applied)</span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 text-rose-800 font-semibold text-sm">
        <XCircle className="w-5 h-5 text-rose-700 shrink-0" />
        <span>Query Raised · Manual Review Required</span>
      </div>
    );
  };

  const payableSharePct =
    result && result.claimedTotalInr > 0
      ? Math.max(0, Math.min(100, (result.recommendedPayableInr / result.claimedTotalInr) * 100))
      : 0;
  const nonPayableSharePct =
    result && result.claimedTotalInr > 0
      ? Math.max(0, Math.min(100, (result.nonPayableDeductionInr / result.claimedTotalInr) * 100))
      : 0;
  const sublimitCopaySharePct =
    result && result.claimedTotalInr > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((result.roomRentProportionateDeductionInr + result.copayDeductionInr) /
              result.claimedTotalInr) *
              100
          )
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Header & Presets */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            03 · Live AI Claim Adjudicator
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Simulate automated IRDAI, NPPA, and clinical coding checks
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            Edit any clinical summary, room-rent sub-limit, ABDM consent status, or itemized charge below. Our AI engine audits medical necessity, List I consumables, and fraud anomalies in real time.
          </p>
          <p className="mt-2 text-xs text-[#0D4A43] font-medium">
            Quick tip: Try toggling “ABDM DEPA Consent” or raising the Room Cap (%) and click “Run AI Adjudication” to see how the payout changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {CLINICAL_CASE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedPresetId === preset.id
                  ? 'bg-[#0D4A43] text-white'
                  : 'bg-white border border-[#DCE3E0] text-[#354440] hover:border-[#0D4A43]/40'
              }`}
            >
              {preset.city} · {preset.icd10Code}
            </button>
          ))}
        </div>
      </div>

      {/* Split Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Claim Payload Editor (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-[#DCE3E0] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#DCE3E0]">
            <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
              NHCX Claim & Policy Builder
            </h3>
            <button
              type="button"
              onClick={() => {
                const found =
                  CLINICAL_CASE_PRESETS.find((c) => c.id === selectedPresetId) ??
                  CLINICAL_CASE_PRESETS[0];
                applyPreset(found);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C6E69] hover:text-[#111C1A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#354440] mb-1.5">
                Primary Diagnosis
              </label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D4A43]/20 focus:border-[#0D4A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1.5">
                ICD-10 Code
              </label>
              <input
                type="text"
                value={icd10Code}
                onChange={(e) => setIcd10Code(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D4A43]/20 focus:border-[#0D4A43]"
              />
            </div>
          </div>

          {/* ABDM Consent & FHIR Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setAbdmConsentVerified((v) => !v)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                abdmConsentVerified
                  ? 'bg-[#F5F7F5] border-[#0D4A43]/40'
                  : 'bg-amber-50/50 border-[#B45309]/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <span className="text-[#111C1A]">ABDM DEPA Consent</span>
                <span className={abdmConsentVerified ? 'text-[#0D4A43]' : 'text-[#B45309]'}>
                  {abdmConsentVerified ? 'Verified' : 'Missing'}
                </span>
              </div>
              <div className="text-xs text-[#5C6E69]">
                {abdmConsentVerified ? 'Signed consent artefact attached' : 'Click to verify consent'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFhirStructured((v) => !v)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                fhirStructured
                  ? 'bg-[#F5F7F5] border-[#0D4A43]/40'
                  : 'bg-amber-50/50 border-[#B45309]/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <span className="text-[#111C1A]">EHR Structure</span>
                <span className={fhirStructured ? 'text-[#0D4A43]' : 'text-[#B45309]'}>
                  {fhirStructured ? 'FHIR R4' : 'Scanned PDF'}
                </span>
              </div>
              <div className="text-xs text-[#5C6E69]">
                {fhirStructured ? 'Coded LOINC & ICD-10 bundle' : 'Unstructured scanned note'}
              </div>
            </button>
          </div>

          {/* Policy Params */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">
                Sum Insured (₹)
              </label>
              <input
                type="number"
                min={50000}
                step={50000}
                value={sumInsuredInr}
                onChange={(e) => setSumInsuredInr(Math.max(50000, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:border-[#0D4A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">
                Room Cap (%)
              </label>
              <input
                type="number"
                min={0.5}
                max={5}
                step={0.5}
                value={roomRentCapPercent}
                onChange={(e) => setRoomRentCapPercent(Math.max(0.5, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:border-[#0D4A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">
                Co-pay (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={5}
                value={copayPercent}
                onChange={(e) => setCopayPercent(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:border-[#0D4A43]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">
                Stay (Days)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={lengthOfStayDays}
                onChange={(e) => setLengthOfStayDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:border-[#0D4A43]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#354440] mb-1.5">
              Clinical Notes & Discharge Summary
            </label>
            <textarea
              rows={3}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs leading-relaxed bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D4A43]/20 focus:border-[#0D4A43]"
            />
          </div>

          {/* Itemized Bill */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#354440]">Itemized Hospital Bill</span>
              <button
                type="button"
                onClick={handleAddLineItem}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D4A43] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Line Item
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item, idx) => (
                <div
                  key={`${item.category}-${idx}`}
                  className="grid grid-cols-12 gap-2 items-center bg-[#F5F7F5] p-2 rounded-xl border border-[#DCE3E0]"
                >
                  <input
                    type="text"
                    value={item.category}
                    onChange={(e) => handleUpdateLineItem(idx, 'category', e.target.value)}
                    aria-label="Category"
                    className="col-span-3 px-2 py-1.5 text-xs font-medium bg-white border border-[#DCE3E0] rounded-lg"
                  />
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => handleUpdateLineItem(idx, 'description', e.target.value)}
                    aria-label="Description"
                    className="col-span-5 px-2 py-1.5 text-xs bg-white border border-[#DCE3E0] rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={item.amountInr}
                    onChange={(e) => handleUpdateLineItem(idx, 'amountInr', e.target.value)}
                    aria-label="Amount in INR"
                    className="col-span-3 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-[#DCE3E0] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveLineItem(idx)}
                    disabled={lineItems.length <= 1}
                    aria-label="Remove line item"
                    className="col-span-1 flex items-center justify-center p-1.5 text-[#8A9994] hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#4A5A56]">
                Total Claimed:{' '}
                <strong className="font-mono tabular-nums text-sm text-[#111C1A]">
                  ₹{claimedTotalInr.toLocaleString('en-IN')}
                </strong>
              </div>

              <button
                type="button"
                onClick={handleRunAdjudication}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Adjudicating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Run AI Adjudication
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: AI Output Console (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-[#DCE3E0] rounded-2xl p-6 min-h-[540px] flex flex-col">
          {errorMessage && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm mb-4">
              <div className="flex items-center gap-2 font-semibold mb-1">
                <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
                <span>Adjudication Error</span>
              </div>
              <p className="text-xs leading-relaxed text-rose-800">{errorMessage}</p>
            </div>
          )}

          {isLoading && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
              <Loader2 className="w-8 h-8 text-[#0D4A43] animate-spin mb-4" />
              <h4 className="text-base font-semibold text-[#111C1A] font-editorial">
                Evaluating Clinical Coding, IRDAI Exclusions & FWA Signals
              </h4>
              <p className="mt-2 text-xs text-[#5C6E69] max-w-sm leading-relaxed">
                Checking room-rent sub-limits, IRDAI List I consumables, NPPA price ceilings, and ABDM consent readiness...
              </p>
            </div>
          )}

          {!isLoading && !result && (
            <div className="flex-1 flex flex-col justify-between py-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-2">
                  Adjudication Console Ready
                </div>
                <h3 className="text-xl font-semibold text-[#111C1A] font-editorial mb-3">
                  {diagnosis}
                </h3>
                <p className="text-sm text-[#4A5A56] leading-relaxed mb-6">
                  Select <strong>Run AI Adjudication</strong> to execute an automated Indian health insurance audit across four deterministic and clinical criteria:
                </p>

                <div className="divide-y divide-[#EDF2EE] border-t border-b border-[#DCE3E0]">
                  <div className="py-3.5 flex items-start justify-between gap-4 text-xs">
                    <span className="font-semibold text-[#111C1A]">01. IRDAI List I Consumables</span>
                    <span className="text-[#5C6E69] text-right">Filters admission kits, gloves, thermometers</span>
                  </div>
                  <div className="py-3.5 flex items-start justify-between gap-4 text-xs">
                    <span className="font-semibold text-[#111C1A]">02. Room-Rent Proportionate Math</span>
                    <span className="text-[#5C6E69] text-right">
                      Checks room rate vs. ₹
                      {Math.round((sumInsuredInr * roomRentCapPercent) / 100).toLocaleString('en-IN')}
                      /day cap
                    </span>
                  </div>
                  <div className="py-3.5 flex items-start justify-between gap-4 text-xs">
                    <span className="font-semibold text-[#111C1A]">03. NPPA & Unbundling Audit</span>
                    <span className="text-[#5C6E69] text-right">Flags stent/implant ceiling breaches</span>
                  </div>
                  <div className="py-3.5 flex items-start justify-between gap-4 text-xs">
                    <span className="font-semibold text-[#111C1A]">04. ABDM & NHCX Readiness</span>
                    <span className="text-[#5C6E69] text-right">Checks DEPA consent & FHIR completeness</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-4 flex items-center justify-between">
                <span className="text-xs text-[#5C6E69]">
                  Claimed Pool:{' '}
                  <strong className="font-mono tabular-nums text-[#111C1A]">
                    ₹{claimedTotalInr.toLocaleString('en-IN')}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={handleRunAdjudication}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0D4A43] text-[#0D4A43] text-xs font-semibold hover:bg-[#0D4A43] hover:text-white transition-colors cursor-pointer"
                >
                  Analyze Active Case
                </button>
              </div>
            </div>
          )}

          {!isLoading && result && (
            <div className="space-y-6">
              {/* Decision Header */}
              <div className="pb-5 border-b border-[#DCE3E0]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  {renderDecisionBanner(result.decision)}
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono tabular-nums text-[#5C6E69]">
                      Turnaround:{' '}
                      <strong className="text-[#111C1A]">
                        {result.estimatedTurnaroundMinutes} min
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE3E0] text-xs font-medium text-[#354440] hover:bg-[#F5F7F5] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#354440] leading-relaxed">{result.decisionSummary}</p>
              </div>

              {/* Financial Waterfall Bar + Breakdown */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold uppercase tracking-wider text-[#5C6E69]">
                    Settlement Breakdown (INR)
                  </span>
                  <span className="font-mono tabular-nums text-[#0D4A43] font-semibold">
                    {Math.round(payableSharePct)}% Payable
                  </span>
                </div>

                {/* Stacked Proportional Bar */}
                <div className="h-3 w-full rounded-full bg-[#EDF2EE] overflow-hidden flex mb-3">
                  <div
                    className="h-full bg-[#0D4A43] transition-all duration-300"
                    style={{ width: `${payableSharePct}%` }}
                    title="Recommended Payable"
                  />
                  <div
                    className="h-full bg-[#D97706] transition-all duration-300"
                    style={{ width: `${nonPayableSharePct}%` }}
                    title="Non-Medical / Tariff Deductions"
                  />
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${sublimitCopaySharePct}%` }}
                    title="Room-Rent & Co-pay Deductions"
                  />
                </div>

                <div className="border border-[#DCE3E0] rounded-xl overflow-hidden text-xs">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-[#F5F7F5] border-b border-[#DCE3E0]">
                    <span className="text-[#4A5A56]">Total Claimed by Hospital</span>
                    <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                      ₹{result.claimedTotalInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EDF2EE]">
                    <span className="text-[#4A5A56]">IRDAI Non-Medical / Tariff Deductions</span>
                    <span className="font-mono tabular-nums text-[#B45309]">
                      - ₹{result.nonPayableDeductionInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EDF2EE]">
                    <span className="text-[#4A5A56]">Room-Rent Proportionate Deduction</span>
                    <span className="font-mono tabular-nums text-rose-700">
                      - ₹{result.roomRentProportionateDeductionInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#DCE3E0]">
                    <span className="text-[#4A5A56]">Policy Co-pay Deduction</span>
                    <span className="font-mono tabular-nums text-rose-700">
                      - ₹{result.copayDeductionInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 bg-[#F5F7F5] font-semibold">
                    <span className="text-[#111C1A]">Net Recommended Payable</span>
                    <span className="font-mono tabular-nums text-sm text-[#0D4A43]">
                      ₹{result.recommendedPayableInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Clinical Coding Audit */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-2.5">
                  Clinical & ICD-10 Coding Audit
                </h4>
                <div className="space-y-2">
                  {result.clinicalCodingAudit.map((audit, idx) => (
                    <div
                      key={`${audit.checkName}-${idx}`}
                      className="p-3 rounded-xl border border-[#DCE3E0] bg-[#F5F7F5]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-[#111C1A]">
                          {audit.checkName}
                        </span>
                        <span
                          className={`text-xs font-mono font-semibold ${
                            audit.status === 'PASS'
                              ? 'text-[#0D4A43]'
                              : audit.status === 'WARNING'
                              ? 'text-[#B45309]'
                              : 'text-rose-700'
                          }`}
                        >
                          {audit.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A5A56] leading-relaxed">{audit.finding}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* FWA Signals */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-2.5">
                  Fraud, Waste & Abuse (FWA) Screening
                </h4>
                <div className="space-y-2">
                  {result.fwaSignals.map((sig, idx) => (
                    <div
                      key={`${sig.signalTitle}-${idx}`}
                      className="p-3 rounded-xl border border-[#DCE3E0] bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-[#111C1A]">
                          {sig.signalTitle}
                        </span>
                        <span
                          className={`text-xs font-mono font-semibold ${
                            sig.severity === 'LOW'
                              ? 'text-[#5C6E69]'
                              : sig.severity === 'MEDIUM'
                              ? 'text-[#B45309]'
                              : 'text-rose-700'
                          }`}
                        >
                          Severity: {sig.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A5A56] leading-relaxed">{sig.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* ABDM Readiness & IRDAI Notes */}
              <div className="pt-4 border-t border-[#DCE3E0] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-2">
                    ABDM / NHCX Readiness
                  </h4>
                  <ul className="space-y-2 text-xs">
                    {result.abdmFhirReadiness.map((item, idx) => (
                      <li key={`${item.artefact}-${idx}`} className="flex items-start gap-2">
                        {item.present ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0D4A43] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <span className="font-semibold text-[#111C1A]">{item.artefact}: </span>
                          <span className="text-[#4A5A56]">{item.note}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-2">
                    IRDAI Compliance Notes
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#4A5A56] list-disc pl-4">
                    {result.irdaiComplianceNotes.map((note, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {note}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
