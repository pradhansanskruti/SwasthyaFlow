import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { ClaimDatasetRecord } from '../data/claimsDataset';
import type { AdjudicationResult } from './AiClaimAdjudicator';

interface StakeholderHubProps {
  claims: ClaimDatasetRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onUpdateClaim: (claimId: string, updater: (prev: ClaimDatasetRecord) => ClaimDatasetRecord) => void;
  onAddClaim: (newClaim: ClaimDatasetRecord) => void;
}

export function StakeholderHub({
  claims,
  selectedClaimId,
  onSelectClaimId,
  onUpdateClaim,
  onAddClaim,
}: StakeholderHubProps) {
  const activeClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResultsById, setAiResultsById] = useState<Record<string, AdjudicationResult>>({});

  // New Hospital Claim Form State
  const [showNewForm, setShowNewForm] = useState(false);
  const [newPatientName, setNewPatientName] = useState('Aarav Verma');
  const [newCity, setNewCity] = useState('Bengaluru, KA');
  const [newHospital, setNewHospital] = useState('Narayana Multi-Specialty');
  const [newDiagnosisGroup, setNewDiagnosisGroup] = useState('Surgical');
  const [newIcd10, setNewIcd10] = useState('K80.00');
  const [newProcedure, setNewProcedure] = useState('Laparoscopic Appendectomy · 2-Day Stay');
  const [newClaimedInr, setNewClaimedInr] = useState(78500);
  const [newAsFhir, setNewAsFhir] = useState(true);

  const activeAiResult = aiResultsById[activeClaim.claimId] ?? null;

  const handleToggleConsent = () => {
    onUpdateClaim(activeClaim.claimId, (prev) => ({
      ...prev,
      consentGranted: !prev.consentGranted,
      abhaVerified: true,
    }));
  };

  const handleUpgradeToFhir = () => {
    onUpdateClaim(activeClaim.claimId, (prev) => ({
      ...prev,
      fhirValidated: true,
      submissionChannel: 'NHCX FHIR R4',
      adjudicationMode: prev.consentGranted ? 'AI Straight-Through' : 'AI-Assisted TPA',
    }));
  };

  const handleRunTechAiCheck = async () => {
    setAiLoading(true);
    setAiError(null);

    try {
      const estimatedRoom = Math.round(activeClaim.claimedInr * 0.22);
      const estimatedProcedure = Math.round(activeClaim.claimedInr * 0.48);
      const estimatedDiagnostics = Math.round(activeClaim.claimedInr * 0.18);
      const estimatedConsumables =
        activeClaim.claimedInr - estimatedRoom - estimatedProcedure - estimatedDiagnostics;

      const response = await fetch('/api/analyze-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientSummary: `${activeClaim.patientName} (ABHA: ${activeClaim.abhaId})`,
          diagnosis: activeClaim.procedureSummary,
          icd10Code: activeClaim.icd10Code,
          hospitalCategory: `${activeClaim.hospitalName} (${activeClaim.hospitalTier})`,
          lengthOfStayDays: 3,
          clinicalNotes: activeClaim.clinicalNote,
          abdmConsentVerified: activeClaim.consentGranted,
          fhirStructured: activeClaim.fhirValidated,
          policyTerms: {
            sumInsuredInr: 500000,
            roomRentCapPercent: 1,
            copayPercent: 0,
            waitingPeriodCleared: true,
          },
          lineItems: [
            { category: 'Room & Nursing', description: 'Inpatient Ward & Nursing', amountInr: estimatedRoom },
            { category: 'Procedure & Care', description: activeClaim.procedureSummary, amountInr: estimatedProcedure },
            { category: 'Diagnostics & Pharmacy', description: 'Lab Panels & Medications', amountInr: estimatedDiagnostics },
            { category: 'Consumables (Non-Medical)', description: 'Admission Kit, Gloves & Disposables', amountInr: estimatedConsumables },
          ],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to run AI adjudication.');
      }

      const parsed = data as AdjudicationResult;
      setAiResultsById((prev) => ({ ...prev, [activeClaim.claimId]: parsed }));
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'AI service error.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleInsurerSettle = (mode: 'SETTLE' | 'QUERY') => {
    if (mode === 'QUERY') {
      onUpdateClaim(activeClaim.claimId, (prev) => ({
        ...prev,
        outcome: 'Query Raised',
        deductionReason: prev.consentGranted
          ? 'Clinical Clarification Requested by TPA'
          : 'Missing ABDM DEPA Consent Artefact',
        turnaroundHours: Math.max(prev.turnaroundHours, 12.0),
      }));
      return;
    }

    const recommendedPayable = activeAiResult
      ? activeAiResult.recommendedPayableInr
      : Math.round(activeClaim.claimedInr * 0.94);

    const isFull = recommendedPayable >= activeClaim.claimedInr;
    const fastTurnaround =
      activeClaim.consentGranted && activeClaim.fhirValidated
        ? Number(((activeAiResult?.estimatedTurnaroundMinutes ?? 24) / 60).toFixed(1))
        : 4.5;

    onUpdateClaim(activeClaim.claimId, (prev) => ({
      ...prev,
      approvedInr: recommendedPayable,
      outcome: isFull ? 'Settled' : 'Partial',
      adjudicationMode:
        prev.consentGranted && prev.fhirValidated ? 'AI Straight-Through' : 'AI-Assisted TPA',
      deductionReason: isFull
        ? 'Zero Deduction (Verified via NHCX)'
        : activeAiResult?.decisionSummary.slice(0, 68) || 'IRDAI List I / Policy Sub-limit Applied',
      turnaroundHours: fastTurnaround,
      fwaFlag: 'Clear',
    }));
  };

  const handleCreateNewClaim = (e: React.FormEvent) => {
    e.preventDefault();
    const nextNum = 119 + claims.length;
    const newId = `CLM-IN-2026-0${nextNum}`;
    const created: ClaimDatasetRecord = {
      claimId: newId,
      patientName: newPatientName.trim() || 'Patient',
      abhaId: '91-5520-8812-3049',
      cityState: newCity,
      hospitalName: newHospital,
      hospitalTier: 'Metro Multi-Specialty',
      insurerName: 'NivaShield Health Insurance',
      submissionChannel: newAsFhir ? 'NHCX FHIR R4' : 'Legacy PDF',
      diagnosisGroup: newDiagnosisGroup,
      icd10Code: newIcd10.toUpperCase() || 'K35.80',
      procedureSummary: newProcedure,
      clinicalNote: `${newProcedure}. Submitted directly from Hospital Desk (${newAsFhir ? 'HL7 FHIR R4 structured' : 'Scanned PDF'}).`,
      adjudicationMode: newAsFhir ? 'AI-Assisted TPA' : 'Manual TPA Review',
      claimedInr: Math.max(5000, Number(newClaimedInr) || 50000),
      approvedInr: 0,
      deductionReason: 'Awaiting AI & Insurer Review',
      turnaroundHours: 0.2,
      fwaFlag: 'Pending Screening',
      abhaVerified: true,
      consentGranted: false,
      fhirValidated: newAsFhir,
      outcome: 'In Review',
    };
    onAddClaim(created);
    onSelectClaimId(newId);
    setShowNewForm(false);
  };

  return (
    <div className="space-y-8">
      {/* Header + New Claim Action */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            01 · Connected 4-Stakeholder Claims Hub
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Watch Hospital, Patient, Tech System, and Insurer coordinate live
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            Pick any claim from the live queue or submit a new hospital claim. Grant DEPA consent as the patient, upgrade to HL7 FHIR, run Gemini AI adjudication, and settle the claim as the insurer.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          {showNewForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showNewForm ? 'Close New Claim Form' : 'Submit New Hospital Claim'}
        </button>
      </div>

      {/* Inline New Claim Form (Hospital Admission & Billing) */}
      {showNewForm && (
        <form
          onSubmit={handleCreateNewClaim}
          className="bg-white border border-[#0D4A43]/40 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE3E0]">
            <h3 className="text-sm font-semibold text-[#111C1A]">
              New Cashless Claim Submission (Hospital Desk)
            </h3>
            <span className="text-xs text-[#5C6E69]">Enters live queue immediately</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">Patient Name</label>
              <input
                type="text"
                required
                value={newPatientName}
                onChange={(e) => setNewPatientName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">Hospital Name</label>
              <input
                type="text"
                required
                value={newHospital}
                onChange={(e) => setNewHospital(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">City / State</label>
              <input
                type="text"
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">Claimed Amount (₹)</label>
              <input
                type="number"
                min={5000}
                step={500}
                required
                value={newClaimedInr}
                onChange={(e) => setNewClaimedInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">Specialty</label>
              <select
                value={newDiagnosisGroup}
                onChange={(e) => setNewDiagnosisGroup(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              >
                <option value="Surgical">Surgical</option>
                <option value="Cardiac">Cardiac</option>
                <option value="Infectious Disease">Infectious Disease</option>
                <option value="Orthopedic">Orthopedic</option>
                <option value="Maternity">Maternity</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#354440] mb-1">ICD-10 Code</label>
              <input
                type="text"
                required
                value={newIcd10}
                onChange={(e) => setNewIcd10(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#354440] mb-1">Procedure & Clinical Summary</label>
              <input
                type="text"
                required
                value={newProcedure}
                onChange={(e) => setNewProcedure(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#354440] cursor-pointer">
              <input
                type="checkbox"
                checked={newAsFhir}
                onChange={(e) => setNewAsFhir(e.target.checked)}
                className="accent-[#0D4A43] rounded"
              />
              Package directly as HL7 FHIR R4 bundle over NHCX (uncheck to test Legacy PDF friction)
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Dispatch to Live Queue
            </button>
          </div>
        </form>
      )}

      {/* Live Queue Selector + 4-Actor Status Ribbon */}
      <div className="bg-white border border-[#DCE3E0] rounded-2xl p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#DCE3E0]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <label htmlFor="live-claim-select" className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] whitespace-nowrap">
              Active Claim Queue
            </label>
            <select
              id="live-claim-select"
              value={activeClaim.claimId}
              onChange={(e) => onSelectClaimId(e.target.value)}
              className="w-full max-w-xl px-3.5 py-2 text-xs font-medium bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl text-[#111C1A] focus:outline-none focus:border-[#0D4A43]"
            >
              {claims.map((c) => (
                <option key={c.claimId} value={c.claimId}>
                  {c.claimId} · {c.patientName} · {c.procedureSummary} ({c.outcome})
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs font-mono tabular-nums text-[#4A5A56] shrink-0">
            Claimed: <strong className="text-[#111C1A]">₹{activeClaim.claimedInr.toLocaleString('en-IN')}</strong>
            <span className="mx-2" aria-hidden="true">·</span>
            Status: <strong className="text-[#0D4A43]">{activeClaim.outcome}</strong>
          </div>
        </div>

        {/* Synchronized 4-Stakeholder Handshake Status */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
            <div className="text-[#5C6E69] mb-1">1. Hospital (HIP)</div>
            <div className="font-semibold text-[#111C1A]">
              {activeClaim.fhirValidated ? 'FHIR R4 Dispatched' : 'Legacy PDF Uploaded'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
            <div className="text-[#5C6E69] mb-1">2. Patient (ABHA)</div>
            <div className={`font-semibold ${activeClaim.consentGranted ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
              {activeClaim.consentGranted ? 'DEPA Consent Granted' : 'Consent Required'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
            <div className="text-[#5C6E69] mb-1">3. Tech System (NHCX + AI)</div>
            <div className={`font-semibold ${activeAiResult ? 'text-[#0D4A43]' : 'text-[#354440]'}`}>
              {activeAiResult
                ? `AI Audited (₹${activeAiResult.recommendedPayableInr.toLocaleString('en-IN')})`
                : activeClaim.fhirValidated
                ? 'Ready for AI Check'
                : 'Unstructured Payload'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
            <div className="text-[#5C6E69] mb-1">4. Insurer (HIU)</div>
            <div className="font-semibold text-[#111C1A]">
              {activeClaim.outcome} · {activeClaim.turnaroundHours}h
            </div>
          </div>
        </div>
      </div>

      {/* 2x2 Interactive Stakeholder Consoles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* 1. HOSPITAL DESK */}
        <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0D4A43] shrink-0" />
                <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
                  Hospital Desk (HIP · Provider)
                </h3>
              </div>
              <span className="text-xs font-mono text-[#5C6E69]">{activeClaim.hospitalTier}</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <div className="text-[#5C6E69]">Provider & Location</div>
                <div className="font-semibold text-sm text-[#111C1A] mt-0.5">
                  {activeClaim.hospitalName} · {activeClaim.cityState}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="text-[#5C6E69]">Diagnosis & ICD-10</div>
                  <div className="font-semibold text-[#111C1A] mt-0.5">
                    <span className="font-mono text-[#0D4A43] mr-1">{activeClaim.icd10Code}</span>
                    {activeClaim.diagnosisGroup}
                  </div>
                </div>
                <div>
                  <div className="text-[#5C6E69]">EHR Transmission Format</div>
                  <div className={`font-semibold mt-0.5 ${activeClaim.fhirValidated ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
                    {activeClaim.submissionChannel}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
                <div className="font-semibold text-[#111C1A] mb-1">Clinical & Billing Summary</div>
                <p className="text-[#4A5A56] leading-relaxed">{activeClaim.clinicalNote}</p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono tabular-nums text-[#111C1A]">
              Billed: <strong>₹{activeClaim.claimedInr.toLocaleString('en-IN')}</strong>
            </span>

            {!activeClaim.fhirValidated ? (
              <button
                type="button"
                onClick={handleUpgradeToFhir}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Convert to HL7 FHIR R4 Bundle
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D4A43]">
                <CheckCircle2 className="w-4 h-4" />
                FHIR R4 Bundle Active on NHCX
              </span>
            )}
          </div>
        </div>

        {/* 2. PATIENT PORTAL */}
        <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#0D4A43] shrink-0" />
                <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
                  Patient PHR App (ABHA · Citizen)
                </h3>
              </div>
              <span className="text-xs font-mono text-[#0D4A43]">ABHA: {activeClaim.abhaId}</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[#5C6E69]">Policyholder</div>
                  <div className="font-semibold text-sm text-[#111C1A] mt-0.5">
                    {activeClaim.patientName}
                  </div>
                </div>
                <div>
                  <div className="text-[#5C6E69]">DEPA Record Consent</div>
                  <div className={`font-semibold mt-0.5 ${activeClaim.consentGranted ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
                    {activeClaim.consentGranted ? 'Approved by Patient' : 'Pending Patient Tap'}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] space-y-1.5">
                <div className="font-semibold text-[#111C1A]">Plain-English Status for Patient</div>
                <p className="text-[#4A5A56] leading-relaxed">
                  {!activeClaim.consentGranted
                    ? `Your insurer (${activeClaim.insurerName}) needs your one-tap DEPA permission to read your lab and discharge records from ${activeClaim.hospitalName}.`
                    : activeClaim.outcome === 'Settled' || activeClaim.outcome === 'Partial'
                    ? `Your cashless claim is ${activeClaim.outcome.toLowerCase()}. Insurer approved ₹${activeClaim.approvedInr.toLocaleString('en-IN')} out of ₹${activeClaim.claimedInr.toLocaleString('en-IN')}.`
                    : activeClaim.outcome === 'Query Raised'
                    ? `Insurer paused settlement because: ${activeClaim.deductionReason}.`
                    : `Consent shared! Technology system and insurer are reviewing your claim now.`}
                </p>
              </div>

              {activeClaim.approvedInr > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-xl border border-[#DCE3E0]">
                    <div className="text-[#5C6E69]">Insurer Cashless Share</div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-[#0D4A43] mt-0.5">
                      ₹{activeClaim.approvedInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#DCE3E0]">
                    <div className="text-[#5C6E69]">Out-of-Pocket / Non-Medical</div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-[#111C1A] mt-0.5">
                      ₹{Math.max(0, activeClaim.claimedInr - activeClaim.approvedInr).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#5C6E69]">
              Time-bound to current episode only
            </span>
            <button
              type="button"
              onClick={handleToggleConsent}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeClaim.consentGranted
                  ? 'border border-[#DCE3E0] bg-white text-[#354440] hover:bg-[#F5F7F5]'
                  : 'bg-[#0D4A43] text-white hover:bg-[#093631]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {activeClaim.consentGranted ? 'Revoke DEPA Consent' : 'Grant DEPA Consent'}
            </button>
          </div>
        </div>

        {/* 3. TECHNOLOGY SYSTEM (ABDM + NHCX + FHIR + GEMINI AI) */}
        <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#0D4A43] shrink-0" />
                <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
                  Technology System (ABDM · NHCX · AI)
                </h3>
              </div>
              <span className="text-xs font-mono text-[#5C6E69]">FHIR + Gemini Engine</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
                  <div className="text-[#5C6E69]">ABHA Check</div>
                  <div className="font-semibold text-[#0D4A43] mt-0.5">
                    {activeClaim.abhaVerified ? 'Verified' : 'Unverified'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
                  <div className="text-[#5C6E69]">DEPA Token</div>
                  <div className={`font-semibold mt-0.5 ${activeClaim.consentGranted ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
                    {activeClaim.consentGranted ? 'Signed JWS' : 'Blocked'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]">
                  <div className="text-[#5C6E69]">NHCX Schema</div>
                  <div className={`font-semibold mt-0.5 ${activeClaim.fhirValidated ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
                    {activeClaim.fhirValidated ? 'FHIR Pass' : 'PDF Only'}
                  </div>
                </div>
              </div>

              {aiError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                  {aiError}
                </div>
              )}

              {activeAiResult ? (
                <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#0D4A43]/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0D4A43]">
                      AI Recommendation: {activeAiResult.decision.replace('_', ' ')}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                      Payable: ₹{activeAiResult.recommendedPayableInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[#354440] leading-relaxed">{activeAiResult.decisionSummary}</p>
                  <div className="text-[#5C6E69] font-mono tabular-nums">
                    Est. AI Settlement Time: {activeAiResult.estimatedTurnaroundMinutes} min · FWA Checks:{' '}
                    {activeAiResult.fwaSignals.length}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] text-[#4A5A56] leading-relaxed">
                  Click <strong>Run AI Claim Engine</strong> to verify ICD-10 medical necessity, IRDAI List I non-medical exclusions, NPPA ceilings, and FWA signals before passing the recommendation to the insurer.
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#5C6E69]">
              Zero-trust encrypted exchange
            </span>
            <button
              type="button"
              onClick={handleRunTechAiCheck}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] disabled:opacity-60 cursor-pointer"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Running AI Engine...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  {activeAiResult ? 'Re-run AI Claim Engine' : 'Run AI Claim Engine'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4. INSURER & TPA CONSOLE */}
        <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0D4A43] shrink-0" />
                <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
                  Insurer & TPA Desk (HIU · Payer)
                </h3>
              </div>
              <span className="text-xs font-medium text-[#5C6E69]">{activeClaim.insurerName}</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[#5C6E69]">Adjudication Workflow</div>
                  <div className="font-semibold text-[#111C1A] mt-0.5">
                    {activeClaim.adjudicationMode}
                  </div>
                </div>
                <div>
                  <div className="text-[#5C6E69]">FWA Risk Signal</div>
                  <div className={`font-semibold mt-0.5 ${activeClaim.fwaFlag === 'Clear' ? 'text-[#0D4A43]' : 'text-[#B45309]'}`}>
                    {activeClaim.fwaFlag}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#111C1A]">Current Decision & Reason</span>
                  <span className="font-mono tabular-nums font-semibold text-[#0D4A43]">
                    {activeClaim.turnaroundHours} hrs turnaround
                  </span>
                </div>
                <p className="text-[#4A5A56]">
                  Outcome: <strong>{activeClaim.outcome}</strong> — {activeClaim.deductionReason}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl border border-[#DCE3E0]">
                  <div className="text-[#5C6E69]">Hospital Claimed</div>
                  <div className="text-sm font-mono tabular-nums font-semibold text-[#111C1A] mt-0.5">
                    ₹{activeClaim.claimedInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[#DCE3E0]">
                  <div className="text-[#5C6E69]">Approved Payout</div>
                  <div className="text-sm font-mono tabular-nums font-semibold text-[#0D4A43] mt-0.5">
                    ₹{activeClaim.approvedInr.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleInsurerSettle('QUERY')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE3E0] bg-white text-xs font-semibold text-[#B45309] hover:bg-amber-50 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Raise Query
            </button>

            <button
              type="button"
              onClick={() => handleInsurerSettle('SETTLE')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {activeAiResult ? 'Apply AI & Settle Claim' : 'Approve Cashless Settlement'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
