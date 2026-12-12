import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { buildJourneyStages } from '../data/claimsDataset';
import type { ClaimRecord, NavModuleId, PayerType, SubmissionChannel } from '../types/claims';

interface NewClaimFormProps {
  existingCount: number;
  onCreateClaim: (claim: ClaimRecord) => void;
  onNavigate: (module: NavModuleId) => void;
}

interface LineItem {
  category: string;
  description: string;
  amountInr: number;
}

export function NewClaimForm({ existingCount, onCreateClaim, onNavigate }: NewClaimFormProps) {
  const [patientName, setPatientName] = useState('Aarav Verma (Demo)');
  const [abhaId, setAbhaId] = useState('91-5520-8812-3049');
  const [abhaLinked, setAbhaLinked] = useState(true);
  const [consentGranted, setConsentGranted] = useState(true);

  const [hospitalName, setHospitalName] = useState('Narayana Multi-Specialty Hospital');
  const [hospitalTier, setHospitalTier] = useState('Metro Tertiary');
  const [stateName, setStateName] = useState('Karnataka');
  const [cityName, setCityName] = useState('Bengaluru');

  const [payerType, setPayerType] = useState<PayerType>('Private Insurer');
  const [insurerName, setInsurerName] = useState('NivaShield Health Insurance');
  const [preAuthReference, setPreAuthReference] = useState(`PA-2026-${9100 + existingCount}`);

  const [admissionDate, setAdmissionDate] = useState('2026-12-07');
  const [dischargeDate, setDischargeDate] = useState('2026-12-10');
  const [diagnosisGroup, setDiagnosisGroup] = useState('Surgical');
  const [icd10Code, setIcd10Code] = useState('K80.00');
  const [procedureSummary, setProcedureSummary] = useState('Laparoscopic Cholecystectomy');
  const [submissionChannel, setSubmissionChannel] = useState<SubmissionChannel>('NHCX FHIR R4');

  const [hasDischargeSummary, setHasDischargeSummary] = useState(true);
  const [hasInvestigationReports, setHasInvestigationReports] = useState(true);
  const [hasSupportingDocs, setHasSupportingDocs] = useState(true);

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { category: 'Room & Nursing', description: 'Twin Sharing Room (3 days)', amountInr: 16500 },
    { category: 'Surgery & OT', description: 'Laparoscopic OT & Anaesthesia', amountInr: 34000 },
    { category: 'Surgeon Fees', description: 'Lead Surgeon & Assistant Fee', amountInr: 38000 },
    { category: 'Diagnostics & Pharmacy', description: 'USG Abdomen, Labs & Meds', amountInr: 14500 },
  ]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const totalBillInr = lineItems.reduce((s, li) => s + (Number(li.amountInr) || 0), 0);

  const handleAddLine = () => {
    setLineItems((prev) => [
      ...prev,
      { category: 'Consumables', description: 'Medical Consumables', amountInr: 2500 },
    ]);
  };

  const handleUpdateLine = (index: number, field: keyof LineItem, val: string | number) => {
    setLineItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              [field]: field === 'amountInr' ? Math.max(0, Number(val) || 0) : String(val),
            }
          : item
      )
    );
  };

  const handleRemoveLine = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!patientName.trim() || !hospitalName.trim() || !procedureSummary.trim()) {
      setErrorMsg('Patient name, hospital name, and procedure summary are required.');
      return;
    }
    if (dischargeDate < admissionDate) {
      setErrorMsg('Discharge date cannot be earlier than admission date.');
      return;
    }
    if (totalBillInr <= 0) {
      setErrorMsg('Total itemised bill amount must be greater than ₹0.');
      return;
    }

    const newId = `CLM-IN-2026-${String(101 + existingCount).padStart(4, '0')}`;
    const missingDocuments: string[] = [];
    if (!hasDischargeSummary) missingDocuments.push('Signed Discharge Summary');
    if (!hasInvestigationReports) missingDocuments.push('Investigation Report');
    if (!hasSupportingDocs) missingDocuments.push('Supporting Policy / KYC Attachment');

    const ehrScore = Math.min(
      100,
      40 +
        (submissionChannel === 'NHCX FHIR R4' ? 25 : submissionChannel === 'ABDM Hybrid' ? 15 : 0) +
        (hasDischargeSummary ? 15 : 0) +
        (hasInvestigationReports ? 10 : 0) +
        (hasSupportingDocs ? 10 : 0)
    );

    const status = missingDocuments.length > 0 ? 'Additional documents required' : 'Submitted';
    const consentStatus = consentGranted ? 'Granted' : 'Pending';

    const newClaim: ClaimRecord = {
      claimId: newId,
      patientDemoId: `DEMO-PT-${1001 + existingCount}`,
      patientName: patientName.trim(),
      abhaId: abhaId.trim() || 'Not Linked',
      abhaLinked,
      consentStatus,
      consentGranted,
      fhirValidated: submissionChannel === 'NHCX FHIR R4',
      submissionDate: dischargeDate,
      state: stateName,
      cityState: `${cityName}, ${stateName}`,
      hospitalName: hospitalName.trim(),
      hospitalTier,
      payerType,
      insurerName,
      submissionChannel,
      diagnosisGroup,
      icd10Code: icd10Code.trim().toUpperCase() || 'Z00.0',
      procedureSummary: procedureSummary.trim(),
      clinicalNote: `Submitted via Hospital Billing Desk (${submissionChannel}). Pre-Auth Ref: ${preAuthReference}. Itemised lines: ${lineItems.length}.`,
      adjudicationMode:
        submissionChannel === 'NHCX FHIR R4' && consentGranted
          ? 'AI Straight-Through'
          : submissionChannel === 'Legacy PDF'
          ? 'Manual TPA Review'
          : 'AI-Assisted TPA',
      aiAssisted: submissionChannel !== 'Legacy PDF',
      claimedInr: totalBillInr,
      approvedInr: 0,
      estimatedOopInr: Math.round(totalBillInr * 0.08),
      deductionReason:
        missingDocuments.length > 0
          ? `Missing: ${missingDocuments.join(', ')}`
          : 'Pending Insurer Review',
      denialReason: 'None',
      preAuthHours: submissionChannel === 'NHCX FHIR R4' ? 0.5 : 3.2,
      turnaroundHours: 0.2,
      ehrCompletenessScore: ehrScore,
      fwaFlag: 'Pending Screening',
      outcome: status,
      preAuthReference: preAuthReference.trim() || 'Pending',
      admissionDate,
      dischargeDate,
      missingDocuments,
      journeyStages: buildJourneyStages(
        status,
        dischargeDate,
        abhaLinked,
        consentStatus,
        missingDocuments
      ),
    };

    onCreateClaim(newClaim);
    setCreatedId(newId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-1">
            Hospital Billing Team · Intake
          </p>
          <h2 className="text-2xl font-semibold text-slate-900">Create & Submit Demo Claim</h2>
          <p className="text-sm text-slate-600 mt-1">
            Submit a synthetic cashless or reimbursement claim into the live platform queue for readiness scoring, journey tracking, and anomaly screening.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('room-selection')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-xs font-semibold text-sky-800 hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Check Room Selection & Policy Rent Cap →
        </button>
      </div>

      {createdId && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              Claim <strong className="font-mono">{createdId}</strong> created and added to the live dataset & audit log.
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('readiness')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Check Readiness
            </button>
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Track Journey
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-2.5 text-sm text-rose-900">
          <AlertCircle className="w-5 h-5 text-rose-700 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
            1. Patient, Hospital & Policy Metadata
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Patient Demo Name
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Demo ABHA Identifier
              </label>
              <input
                type="text"
                value={abhaId}
                onChange={(e) => setAbhaId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hospital Name</label>
              <input
                type="text"
                required
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="Karnataka">Karnataka</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Delhi NCR">Delhi NCR</option>
                  <option value="Tamil Nadu">Tamil Nadu</option>
                  <option value="Telangana">Telangana</option>
                  <option value="Gujarat">Gujarat</option>
                  <option value="Kerala">Kerala</option>
                  <option value="West Bengal">West Bengal</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Payer Type</label>
              <select
                value={payerType}
                onChange={(e) => setPayerType(e.target.value as PayerType)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Private Insurer">Private Insurer</option>
                <option value="PSU General Insurer">PSU General Insurer</option>
                <option value="PM-JAY / Govt Assurance">PM-JAY / Govt Assurance</option>
                <option value="Corporate Self-Funded">Corporate Self-Funded</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hospital Category
              </label>
              <select
                value={hospitalTier}
                onChange={(e) => setHospitalTier(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Metro Tertiary">Metro Tertiary</option>
                <option value="Corporate Surgical">Corporate Surgical</option>
                <option value="Tier-2 Multi-Specialty">Tier-2 Multi-Specialty</option>
                <option value="Cardiac Super-Specialty">Cardiac Super-Specialty</option>
                <option value="Public Medical College">Public Medical College</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Admission Date
              </label>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Discharge Date
              </label>
              <input
                type="date"
                value={dischargeDate}
                onChange={(e) => setDischargeDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <h3 className="text-sm font-semibold text-slate-900 pt-2 pb-3 border-b border-slate-200">
            2. Clinical & Submission Channel Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Procedure Category
              </label>
              <select
                value={diagnosisGroup}
                onChange={(e) => setDiagnosisGroup(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Surgical">Surgical</option>
                <option value="Cardiac">Cardiac</option>
                <option value="Infectious Disease">Infectious Disease</option>
                <option value="Orthopedic">Orthopedic</option>
                <option value="Maternity">Maternity</option>
                <option value="Respiratory">Respiratory</option>
                <option value="Renal">Renal</option>
                <option value="Oncology">Oncology</option>
                <option value="Ophthalmology">Ophthalmology</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ICD-10 Code</label>
              <input
                type="text"
                value={icd10Code}
                onChange={(e) => setIcd10Code(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pre-Auth Reference
              </label>
              <input
                type="text"
                value={preAuthReference}
                onChange={(e) => setPreAuthReference(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Procedure & Diagnosis Summary
              </label>
              <input
                type="text"
                required
                value={procedureSummary}
                onChange={(e) => setProcedureSummary(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Submission Channel
              </label>
              <select
                value={submissionChannel}
                onChange={(e) => setSubmissionChannel(e.target.value as SubmissionChannel)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="NHCX FHIR R4">NHCX FHIR R4 (Structured EHR)</option>
                <option value="ABDM Hybrid">ABDM Hybrid</option>
                <option value="Legacy PDF">Legacy PDF Scan</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: Itemised Bill + Documentation Checklist + Submit */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">3. Itemised Hospital Bill</h3>
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Row
            </button>
          </div>

          <div className="space-y-2">
            {lineItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200"
              >
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => handleUpdateLine(idx, 'description', e.target.value)}
                  className="col-span-7 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded"
                />
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={item.amountInr}
                  onChange={(e) => handleUpdateLine(idx, 'amountInr', e.target.value)}
                  className="col-span-4 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-200 rounded"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveLine(idx)}
                  disabled={lineItems.length <= 1}
                  aria-label="Remove item"
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">Total Claimed Amount</span>
            <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
              ₹{totalBillInr.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900">4. Attached Documentation & ABDM</div>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={abhaLinked}
                onChange={(e) => setAbhaLinked(e.target.checked)}
                className="accent-blue-700"
              />
              ABHA Identifier Verified (does not auto-grant record access)
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="accent-blue-700"
              />
              Patient ABDM Consent Granted (Simulated)
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDischargeSummary}
                onChange={(e) => setHasDischargeSummary(e.target.checked)}
                className="accent-blue-700"
              />
              Signed Discharge Summary Attached
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasInvestigationReports}
                onChange={(e) => setHasInvestigationReports(e.target.checked)}
                className="accent-blue-700"
              />
              Investigation / Lab Reports Attached
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasSupportingDocs}
                onChange={(e) => setHasSupportingDocs(e.target.checked)}
                className="accent-blue-700"
              />
              Supporting Policy & ID Documents Attached
            </label>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Submit Demo Claim to Live Queue
          </button>
        </div>
      </form>
    </div>
  );
}
