import { useState } from 'react';
import { FileCode2, FileText, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { CLINICAL_CASE_PRESETS, type ClinicalCasePreset } from '../data/claimsData';

type FhirResourceTab = 'Patient' | 'Condition' | 'DiagnosticReport' | 'Claim';

interface FhirExplorerProps {
  onSendCaseToAdjudicator: (preset: ClinicalCasePreset) => void;
}

export function FhirExplorer({ onSendCaseToAdjudicator }: FhirExplorerProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(CLINICAL_CASE_PRESETS[0].id);
  const [activeTab, setActiveTab] = useState<FhirResourceTab>('Claim');
  const [imageFailed, setImageFailed] = useState(false);

  const selectedCase =
    CLINICAL_CASE_PRESETS.find((c) => c.id === selectedCaseId) ?? CLINICAL_CASE_PRESETS[0];

  const tabs: FhirResourceTab[] = ['Patient', 'Condition', 'DiagnosticReport', 'Claim'];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            02 · Electronic Health Records & HL7 FHIR R4
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Side-by-side: Unstructured hospital PDFs vs. FHIR R4 bundles
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            AI claim engines fail when forced to guess handwritten bills. NRCeS-compliant Electronic Health Records encode ICD-10 diagnoses, LOINC lab results, and room tariffs cleanly.
          </p>
          <p className="mt-2 text-xs text-[#0D4A43] font-medium">
            Quick tip: Pick a hospital case below, switch between Patient / Condition / Lab / Claim tabs on the right, then click “Send Case to AI Adjudicator”.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSendCaseToAdjudicator(selectedCase)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          Send Case to AI Adjudicator
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Case Selector Strip */}
      <div
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
        role="tablist"
        aria-label="Select Indian clinical claim scenario"
      >
        {CLINICAL_CASE_PRESETS.map((item) => {
          const isSelected = item.id === selectedCase.id;
          const totalInr = item.lineItems.reduce((sum, li) => sum + li.amountInr, 0);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedCaseId(item.id)}
              className={`text-left p-5 rounded-2xl border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-white border-[#0D4A43] shadow-sm'
                  : 'bg-white/70 border-[#DCE3E0] hover:bg-white hover:border-[#0D4A43]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C6E69] mb-2">
                <span>{item.city}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums font-medium text-[#111C1A]">
                  ICD-10: {item.icd10Code}
                </span>
              </div>
              <div className="text-sm font-semibold text-[#111C1A] leading-snug">
                {item.title}
              </div>
              <div className="mt-3 pt-3 border-t border-[#EDF2EE] flex items-center justify-between text-xs">
                <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                  ₹{totalInr.toLocaleString('en-IN')}
                </span>
                <span className={isSelected ? 'text-[#0D4A43] font-semibold' : 'text-[#5C6E69]'}>
                  {isSelected ? 'Inspecting' : 'Load Bundle'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Studio Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Legacy Paper & Clinical Image (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 flex-1">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#B45309] shrink-0" />
                <h3 className="text-sm font-semibold text-[#111C1A]">
                  Legacy Scanned Bill & Discharge Note
                </h3>
              </div>
              <span className="text-xs text-[#B45309] font-medium">Unstructured</span>
            </div>

            <pre className="mt-4 p-4 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] font-mono text-xs text-[#354440] whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {selectedCase.legacyDocumentText}
            </pre>

            <div className="mt-4 flex items-start gap-2.5 text-xs text-[#4A5A56] leading-relaxed">
              <Info className="w-4 h-4 text-[#5C6E69] shrink-0 mt-0.5" />
              <span>
                Manual PDF uploads strip out clinical codes, causing deficiency queries and multi-hour discharge holds.
              </span>
            </div>
          </div>

          <figure className="bg-white border border-[#DCE3E0] rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] w-full bg-[#E9EFEA] overflow-hidden">
              {!imageFailed ? (
                <img
                  src="/src/assets/images/ehr_fhir_clinical_1797009341898.jpg"
                  alt="Indian physician consulting structured electronic health records on a clinical tablet inside a hospital ward"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#4A5A56]">
                  <FileCode2 className="w-8 h-8 text-[#5C6E69] mb-2" />
                  <span className="text-sm font-medium">Point-of-Care EHR Entry</span>
                </div>
              )}
            </div>
            <figcaption className="px-5 py-3 text-xs text-[#5C6E69] border-t border-[#DCE3E0]">
              Fig. 1 — Bedside EHR entry captures coded SNOMED-CT and LOINC diagnostics at the source.
            </figcaption>
          </figure>
        </div>

        {/* Right: Structured FHIR Inspector & AI Extraction Map (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DCE3E0]">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[#0D4A43] shrink-0" />
                <h3 className="text-sm font-semibold text-[#111C1A]">
                  NRCeS HL7 FHIR R4 Bundle
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F5F7F5] rounded-xl border border-[#DCE3E0] overflow-x-auto">
                {tabs.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab
                        ? 'bg-[#0D4A43] text-white shadow-sm'
                        : 'text-[#4A5A56] hover:text-[#111C1A]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-[#0F1E1C] text-[#E6F0EC] p-5 overflow-x-auto">
              <div className="flex items-center justify-between text-xs text-[#8AA39B] font-mono pb-3 mb-3 border-b border-[#1E332F]">
                <span>Resource: {activeTab}</span>
                <span>ABHA: {selectedCase.abhaId}</span>
              </div>
              <pre className="font-mono text-xs leading-relaxed text-[#D4E4DF]">
                {JSON.stringify(selectedCase.fhirResources[activeTab], null, 2)}
              </pre>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#DCE3E0]">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-3">
              Machine-Verifiable Signals Extracted by AI
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {selectedCase.fhirAnnotations.map((note) => (
                <div
                  key={note.path}
                  className="p-4 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0]"
                >
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0D4A43] mb-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0D4A43] shrink-0" />
                    <span className="truncate">{note.path}</span>
                  </div>
                  <p className="text-xs text-[#4A5A56] leading-relaxed mb-1.5">
                    {note.meaning}
                  </p>
                  <p className="text-xs font-medium text-[#111C1A] leading-relaxed">
                    AI Impact: {note.aiUsage}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
