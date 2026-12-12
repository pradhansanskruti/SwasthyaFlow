import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ClaimRecord } from '../types/claims';
import { safeJsonFetch } from '../utils/safeFetch';

interface DocumentIntelligenceProps {
  claims?: ClaimRecord[];
  selectedClaimId?: string;
  initialSampleId?: string;
  onAttachVerifiedDocument?: (claimId: string, documentCategory: string, extracted?: ExtractedFields) => void;
  onRecordAudit: (action: string, targetId: string, details: string) => void;
}

export interface ExtractedLineItem {
  description: string;
  quantity: number;
  amountInr: number;
}

export interface ExtractedFields {
  documentType: string;
  patientName: string;
  demoIdentifier: string;
  abhaId: string;
  hospitalName: string;
  admissionDate: string;
  dischargeDate: string;
  diagnosis: string;
  procedure: string;
  invoiceNumber: string;
  lineItems: ExtractedLineItem[];
  billAmountInr: number;
  insurerName: string;
  policyNumber: string;
  documentDate: string;
  extractionConfidence: 'High' | 'Medium' | 'Low' | string;
  missingInformation: string[];
  inconsistentDates: string[];
  duplicateIndicators: string[];
  unreadableOrAmbiguousFields: string[];
  extractionNote: string;
}

interface DocumentHistoryEntry {
  id: string;
  timestamp: string;
  fileName: string;
  documentType: string;
  confidence: string;
  status: 'Extracted (Unverified)' | 'Human Verified' | 'Extraction Failed';
  detail: string;
}

const SAMPLE_DOCUMENTS: {
  id: string;
  label: string;
  category: string;
  content: string;
}[] = [
  {
    id: 'abdm-consent',
    label: 'Signed ABDM Consent Artefact',
    category: 'Signed ABDM Consent Artefact',
    content: `ABDM DEPA SIGNED CONSENT ARTEFACT (SIMULATED DEMO)
Consent Artefact ID: CONS-ABDM-2026-8841
Document Date: 2026-12-11
Patient Demo ID: DEMO-PT-1003
ABHA Identifier: 91-3395-8821-6072 (Verified Demo Format)
Hospital (HIP): Indraprastha Heart Institute, New Delhi (HFR: IN2910004812)
Insurer / TPA (HIU): Bharati MedProtect (IRDAI Reg: 104)
Admission Date: 2026-12-03 | Discharge Date: 2026-12-08
Purpose of Access: Insurance Claim Adjudication & Care Management (CLAIM / CAREMGT)
Permitted Health Info Types: DischargeSummary, DiagnosticReport, Condition, MedicationRequest
Consent Granted Timestamp: 2026-12-04 11:05:18 IST
Consent Expiry Timestamp: 2026-12-18 23:59:59 IST
Revocation Rights: Patient may revoke anytime via ABHA PHR App
Diagnosis Referenced: Acute Anterior STEMI (I21.09)
Procedure Referenced: Primary PTCA with Drug-Eluting Stent
Total Claim Reference Value: Rs. 3,24,000
Digital Signature: JWS-ES256-ABDM-DEMO-SIGNED-8841 (Valid Simulated Artefact)`,
  },
  {
    id: 'implant-usg',
    label: 'Itemised Implant / USG Report',
    category: 'Itemised Implant / USG Report',
    content: `ITEMISED IMPLANT INVOICE & DIAGNOSTIC USG / IMAGING REPORT (DEMO)
Document Date: 2026-12-06
Hospital: Indraprastha Heart Institute, New Delhi
Patient Demo ID: DEMO-PT-1003
Admission Date: 2026-12-03 | Discharge Date: 2026-12-08
Diagnosis: Acute Anterior Wall STEMI / Gallbladder Calculus Review (I21.09 / K80.00)
Procedure: Primary PTCA with Drug-Eluting Coronary Stent & Abdominal USG Screening

PART A — ITEMISED IMPLANT / DEVICE BREAKUP:
1. Drug-Eluting Coronary Stent (Everolimus-Eluting, 3.0 x 24mm): Rs. 38,260 (NPPA Statutory Cap Applied)
   - Manufacturer Batch No: DES-2026-441A | Serial/Barcode Sticker: Verified (#9940128-IN)
   - Cath Lab Guiding Catheter & Balloon Kit: Rs. 18,400
   - Implant Handling & Sterile Consumables: Rs. 5,340
Total Implant & Cath Consumables Amount: Rs. 62,000

PART B — DIAGNOSTIC USG & IMAGING REPORT (LOINC 24558-9 / 49563-0):
- USG Abdomen: Liver normal echotexture; Gallbladder distended, solitary calculus 11mm, wall 4.2mm; CBD normal (5mm).
- 2D Echo / Coronary Angiogram Summary: Proximal LAD 95% occlusion, LVEF 42%, TIMI-3 flow restored post-PTCA.
Signed By: Dr. R. Krishnan (MD Radiodiagnosis / Interventional Cardiology)
Note: Verify NPPA stent invoice attachment matches Rs. 38,260 statutory ceiling.`,
  },
  {
    id: 'bill',
    label: 'Hospital Bill (Sample)',
    category: 'Hospital Bill',
    content: `FINAL ITEMISED HOSPITAL BILL (DEMO)
Document Date: 2026-11-18
Hospital: Sahyadri Metro Care, Pune
Patient Demo ID: DEMO-PT-4410
Admission Date: 2026-11-15 | Discharge Date: 2026-11-18
Diagnosis: Calculus of gallbladder with acute cholecystitis (K80.00)
Procedure: 4-Port Laparoscopic Cholecystectomy
- Twin Sharing Room (3 days): Rs. 16,500
- OT & Anaesthesia: Rs. 34,000
- Surgeon Fee: Rs. 40,000
- Harmonic Probe (Unbundled line #4): Rs. 18,500
- Harmonic Probe (Duplicate line #5): Rs. 18,500
- Non-Medical Admission Kit: Rs. 2,800
Total Billed: Rs. 1,30,300
Note: Pre-authorisation reference field left blank; Doctor registration stamp faint/illegible.`,
  },
  {
    id: 'discharge',
    label: 'Discharge Summary (Sample)',
    category: 'Discharge Summary',
    content: `INPATIENT DISCHARGE SUMMARY (DEMO)
Hospital: Indraprastha Heart Institute, New Delhi
Patient Demo ID: DEMO-PT-2190
Admission Date: 2026-11-20 | Discharge Date: 2026-11-17
Primary Diagnosis: Acute Anterior Wall STEMI (I21.09)
Procedure: Primary PTCA with Drug-Eluting Stent to LAD
Course: Patient presented with chest pain, Troponin-I 4.8 ng/mL, underwent emergency PTCA.
Missing: Stent barcode sticker and batch serial number omitted; Discharge date typed earlier than admission date.`,
  },
  {
    id: 'investigation',
    label: 'Investigation Report (Sample)',
    category: 'Investigation Report',
    content: `DIAGNOSTIC LABORATORY REPORT (DEMO)
Lab: Metro Diagnostics Wing, Bengaluru
Patient Demo ID: DEMO-PT-1088
Report Date: 2026-12-01
Test: Dengue NS1 Antigen (ELISA) -> POSITIVE; Platelet Count -> 18,000 /cu.mm
Note: Hospital name and referring clinician signature missing from header.`,
  },
  {
    id: 'prescription',
    label: 'Prescription (Sample)',
    category: 'Prescription',
    content: `CLINICAL PRESCRIPTION (DEMO)
Hospital: Gomti PolyCare, Lucknow
Patient Demo ID: DEMO-PT-3302
Date: 2026-11-25
Dx: Acute Enteric Fever
Rx: Inj Ceftriaxone 1g IV BD x 5 days, Tab Paracetamol 650mg SOS.
Note: Dosage duration for oral discharge antibiotics partially smudged/illegible.`,
  },
  {
    id: 'preauth',
    label: 'Pre-Authorisation Form (Sample)',
    category: 'Pre-Authorisation Form',
    content: `CASHLESS PRE-AUTHORISATION REQUEST (DEMO)
Hospital: Manipal Care Bengaluru
Patient Demo ID: DEMO-PT-5012
Planned Admission Date: 2026-12-09
Diagnosis: Unilateral Osteoarthritis Right Knee (M17.11)
Planned Procedure: Total Knee Replacement
Estimated Package Cost: Rs. 2,15,000
Note: X-ray knee AP/Lateral report attachment checkbox ticked but file not enclosed.`,
  },
];

export function DocumentIntelligence({
  claims,
  selectedClaimId,
  initialSampleId,
  onAttachVerifiedDocument,
  onRecordAudit,
}: DocumentIntelligenceProps) {
  const initialSample =
    SAMPLE_DOCUMENTS.find((d) => d.id === initialSampleId) ?? SAMPLE_DOCUMENTS[0];

  const [selectedCategory, setSelectedCategory] = useState(initialSample.category);
  const [fileName, setFileName] = useState(`${initialSample.id}-demo.txt`);
  const [rawText, setRawText] = useState(initialSample.content);
  const [inlineBase64, setInlineBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [targetClaimId, setTargetClaimId] = useState<string>(
    selectedClaimId || claims?.[0]?.claimId || 'CLM-IN-2026-0103'
  );
  const [attachedToClaim, setAttachedToClaim] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedFields | null>(null);
  const [humanVerified, setHumanVerified] = useState(false);
  const [duplicateFileWarning, setDuplicateFileWarning] = useState<string | null>(null);
  const [processingHistory, setProcessingHistory] = useState<DocumentHistoryEntry[]>([]);

  useEffect(() => {
    if (selectedClaimId) {
      setTargetClaimId(selectedClaimId);
    }
  }, [selectedClaimId]);

  useEffect(() => {
    if (!initialSampleId) return;
    const match = SAMPLE_DOCUMENTS.find((d) => d.id === initialSampleId);
    if (match) {
      setSelectedCategory(match.category);
      setFileName(`${match.id}-demo.txt`);
      setRawText(match.content);
      setInlineBase64(null);
      setMimeType(null);
      setExtracted(null);
      setHumanVerified(false);
      setAttachedToClaim(false);
      setErrorMsg(null);
    }
  }, [initialSampleId]);

  const handleLoadSample = (sample: (typeof SAMPLE_DOCUMENTS)[number]) => {
    setSelectedCategory(sample.category);
    setFileName(`${sample.id}-demo.txt`);
    setRawText(sample.content);
    setInlineBase64(null);
    setMimeType(null);
    setExtracted(null);
    setHumanVerified(false);
    setAttachedToClaim(false);
    setErrorMsg(null);
  };

  const handleDownloadSampleDoc = () => {
    const blob = new Blob([rawText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName.endsWith('.txt') ? fileName : `${fileName}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    onRecordAudit(
      'Downloaded Sample Document',
      fileName,
      `Downloaded demo document (${selectedCategory}).`
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Please upload a demo file smaller than 4 MB.');
      return;
    }

    if (processingHistory.some((h) => h.fileName.toLowerCase() === file.name.toLowerCase())) {
      setDuplicateFileWarning(
        `Warning: "${file.name}" matches a previously processed file in this session. Verify this is not a duplicate upload.`
      );
    } else {
      setDuplicateFileWarning(null);
    }

    setFileName(file.name);
    setExtracted(null);
    setHumanVerified(false);
    setErrorMsg(null);

    if (file.type.startsWith('text/') || file.name.endsWith('.json') || file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        setRawText(String(reader.result || ''));
        setInlineBase64(null);
        setMimeType(null);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = String(reader.result || '');
        const base64Part = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
        setInlineBase64(base64Part);
        setMimeType(file.type || 'application/pdf');
        setRawText(`[Binary document uploaded: ${file.name} (${Math.round(file.size / 1024)} KB)]`);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleExtract = async () => {
    setLoading(true);
    setErrorMsg(null);
    setHumanVerified(false);
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');

    try {
      const apiRes = await safeJsonFetch<ExtractedFields>('/api/document-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentCategory: selectedCategory,
          fileName,
          textContent: inlineBase64 ? undefined : rawText,
          inlineBase64: inlineBase64 ?? undefined,
          mimeType: mimeType ?? undefined,
        }),
      });

      if (!apiRes.ok) {
        setProcessingHistory((prev) => [
          {
            id: `DOC-${Date.now()}`,
            timestamp: ts,
            fileName,
            documentType: selectedCategory,
            confidence: 'N/A',
            status: 'Extraction Failed',
            detail: `${apiRes.code} (HTTP ${apiRes.status}): ${apiRes.message}`,
          },
          ...prev,
        ]);
        throw new Error(apiRes.message);
      }

      const result = {
        ...apiRes.data,
        patientName: apiRes.data.patientName || '',
        abhaId: apiRes.data.abhaId || '',
        invoiceNumber: apiRes.data.invoiceNumber || '',
        insurerName: apiRes.data.insurerName || '',
        policyNumber: apiRes.data.policyNumber || '',
        extractionConfidence: apiRes.data.extractionConfidence || 'Medium',
        lineItems: Array.isArray(apiRes.data.lineItems) ? apiRes.data.lineItems : [],
      };
      setExtracted(result);
      setProcessingHistory((prev) => [
        {
          id: `DOC-${Date.now()}`,
          timestamp: ts,
          fileName,
          documentType: result.documentType || selectedCategory,
          confidence: result.extractionConfidence,
          status: 'Extracted (Unverified)',
          detail: `Bill ₹${(result.billAmountInr || 0).toLocaleString('en-IN')} · ${result.missingInformation.length} missing fields flagged`,
        },
        ...prev,
      ]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Extraction service error.');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldEdit = (field: keyof ExtractedFields, val: string | number) => {
    if (!extracted) return;
    setHumanVerified(false);
    setExtracted({
      ...extracted,
      [field]: field === 'billAmountInr' ? Math.max(0, Number(val) || 0) : String(val),
    });
  };

  const handleConfirmHumanReview = () => {
    if (!extracted) return;
    setHumanVerified(true);
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setProcessingHistory((prev) => [
      {
        id: `DOC-VER-${Date.now()}`,
        timestamp: ts,
        fileName,
        documentType: extracted.documentType,
        confidence: extracted.extractionConfidence,
        status: 'Human Verified',
        detail: `Verified by reviewer for ${extracted.demoIdentifier || fileName}.`,
      },
      ...prev,
    ]);
    onRecordAudit(
      'Document Fields Reviewed',
      extracted.demoIdentifier || fileName,
      `Human verified extracted fields for ${extracted.documentType} (${extracted.hospitalName}, ₹${extracted.billAmountInr.toLocaleString('en-IN')}).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Human Review Required:</strong> Extracted fields are provisional AI drafts and are{' '}
          <strong>never automatically treated as verified</strong>. Uploaded files are processed transiently and not stored permanently. Please do not upload real patient health information.
        </div>
      </div>

      {/* Sample Document Picker & Upload */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_DOCUMENTS.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => handleLoadSample(doc)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  selectedCategory === doc.category && !inlineBase64
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {doc.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-blue-700" />
            Upload Sample File (.txt / .pdf / image)
            <input
              type="file"
              accept=".txt,.csv,.json,.pdf,image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2">
          {/* Left: Document Input (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                <FileText className="w-4 h-4 text-blue-700" />
                {fileName}
              </span>
              <div className="flex items-center gap-2.5">
                <span>{selectedCategory}</span>
                <button
                  type="button"
                  onClick={handleDownloadSampleDoc}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-3 h-3 text-blue-700" />
                  Download .txt
                </button>
              </div>
            </div>

            <textarea
              rows={13}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setInlineBase64(null);
              }}
              className="w-full p-3.5 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
            />

            <button
              type="button"
              onClick={handleExtract}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Extracting & Checking Discrepancies...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Run Document Intelligence Extraction
                </>
              )}
            </button>
          </div>

          {/* Right: Editable Extracted Fields + Flags (7 cols) */}
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-5 min-h-[380px] flex flex-col justify-between">
            {errorMsg && (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            {!extracted && !loading && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                <FileText className="w-8 h-8 text-slate-400 mb-2" />
                <div className="text-sm font-semibold text-slate-900">
                  Select a sample document or upload a demo file
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Click Run Document Intelligence Extraction to extract fields, highlight missing or inconsistent dates, and edit values before confirming.
                </p>
              </div>
            )}

            {loading && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                <Loader2 className="w-7 h-7 text-blue-700 animate-spin mb-3" />
                <div className="text-xs font-semibold text-slate-900">
                  Scanning document fields, dates, duplicates & readability...
                </div>
              </div>
            )}

            {extracted && !loading && (
              <div className="space-y-5">
                {duplicateFileWarning && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    {duplicateFileWarning}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Extracted Fields (Editable Draft)
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800">
                      Confidence: {extracted.extractionConfidence}
                    </span>
                  </div>
                  {humanVerified ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Reviewed & Confirmed by Human
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                      <AlertTriangle className="w-4 h-4" />
                      Unverified Draft · Review Required
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 mb-1">Document Type</label>
                    <input
                      type="text"
                      value={extracted.documentType}
                      onChange={(e) => handleFieldEdit('documentType', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Patient Name (Demo)</label>
                    <input
                      type="text"
                      value={extracted.patientName}
                      onChange={(e) => handleFieldEdit('patientName', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Patient-Free Demo ID</label>
                    <input
                      type="text"
                      value={extracted.demoIdentifier}
                      onChange={(e) => handleFieldEdit('demoIdentifier', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">ABHA ID (If Present)</label>
                    <input
                      type="text"
                      value={extracted.abhaId}
                      onChange={(e) => handleFieldEdit('abhaId', e.target.value)}
                      placeholder="Not detected"
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Hospital Name</label>
                    <input
                      type="text"
                      value={extracted.hospitalName}
                      onChange={(e) => handleFieldEdit('hospitalName', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Invoice Number</label>
                    <input
                      type="text"
                      value={extracted.invoiceNumber}
                      onChange={(e) => handleFieldEdit('invoiceNumber', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Insurer</label>
                    <input
                      type="text"
                      value={extracted.insurerName}
                      onChange={(e) => handleFieldEdit('insurerName', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Policy Number</label>
                    <input
                      type="text"
                      value={extracted.policyNumber}
                      onChange={(e) => handleFieldEdit('policyNumber', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Total Bill Amount (INR)</label>
                    <input
                      type="number"
                      value={extracted.billAmountInr}
                      onChange={(e) => handleFieldEdit('billAmountInr', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Admission Date</label>
                    <input
                      type="text"
                      value={extracted.admissionDate}
                      onChange={(e) => handleFieldEdit('admissionDate', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Discharge Date</label>
                    <input
                      type="text"
                      value={extracted.dischargeDate}
                      onChange={(e) => handleFieldEdit('dischargeDate', e.target.value)}
                      className="w-full px-3 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Diagnosis</label>
                    <input
                      type="text"
                      value={extracted.diagnosis}
                      onChange={(e) => handleFieldEdit('diagnosis', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-600 mb-1">Procedure</label>
                    <input
                      type="text"
                      value={extracted.procedure}
                      onChange={(e) => handleFieldEdit('procedure', e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                {extracted.lineItems && extracted.lineItems.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
                    <div className="font-semibold text-slate-800">
                      Extracted Line Items ({extracted.lineItems.length})
                    </div>
                    <div className="divide-y divide-slate-100 max-h-36 overflow-y-auto">
                      {extracted.lineItems.map((li, idx) => (
                        <div key={idx} className="py-1 flex justify-between gap-3">
                          <span className="text-slate-700 truncate">
                            {li.description} (Qty: {li.quantity || 1})
                          </span>
                          <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                            ₹{(li.amountInr || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Highlighted Quality Issues */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-white border border-slate-200">
                    <div className="font-semibold text-amber-800 mb-1">Missing Information</div>
                    {extracted.missingInformation.length === 0 ? (
                      <div className="text-slate-500">None detected</div>
                    ) : (
                      <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                        {extracted.missingInformation.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="p-3 rounded-lg bg-white border border-slate-200">
                    <div className="font-semibold text-rose-800 mb-1">Inconsistent Dates</div>
                    {extracted.inconsistentDates.length === 0 ? (
                      <div className="text-slate-500">Dates consistent</div>
                    ) : (
                      <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                        {extracted.inconsistentDates.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="p-3 rounded-lg bg-white border border-slate-200">
                    <div className="font-semibold text-amber-800 mb-1">Duplicate Indicators</div>
                    {extracted.duplicateIndicators.length === 0 ? (
                      <div className="text-slate-500">No duplicate lines detected</div>
                    ) : (
                      <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                        {extracted.duplicateIndicators.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="p-3 rounded-lg bg-white border border-slate-200">
                    <div className="font-semibold text-slate-800 mb-1">Unreadable / Ambiguous Fields</div>
                    {extracted.unreadableOrAmbiguousFields.length === 0 ? (
                      <div className="text-slate-500">All fields legible</div>
                    ) : (
                      <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                        {extracted.unreadableOrAmbiguousFields.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <span className="text-[11px] text-slate-500">{extracted.extractionNote}</span>
                  <button
                    type="button"
                    onClick={handleConfirmHumanReview}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm Human Review
                  </button>
                </div>

                {humanVerified && onAttachVerifiedDocument && claims && claims.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-emerald-950">
                        Attach verified document to claim:
                      </span>
                      <select
                        value={targetClaimId}
                        onChange={(e) => {
                          setTargetClaimId(e.target.value);
                          setAttachedToClaim(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 font-mono text-xs text-slate-900"
                      >
                        {claims.slice(0, 40).map((c) => (
                          <option key={c.claimId} value={c.claimId}>
                            {c.claimId} ({c.missingDocuments.length} missing)
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={attachedToClaim}
                      onClick={() => {
                        onAttachVerifiedDocument(targetClaimId, selectedCategory, extracted);
                        setAttachedToClaim(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:bg-emerald-700 cursor-pointer whitespace-nowrap"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      {attachedToClaim ? 'Attached to Claim' : 'Attach & Clear Missing Doc'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {processingHistory.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-900">
              Upload & Processing History ({processingHistory.length})
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
              {processingHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-slate-500 mr-2">{item.timestamp}</span>
                    <span className="font-semibold text-slate-800">{item.fileName}</span>
                    <span className="text-slate-500 ml-2">({item.documentType})</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        item.status === 'Human Verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : item.status === 'Extraction Failed'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[11px] text-slate-600">{item.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
