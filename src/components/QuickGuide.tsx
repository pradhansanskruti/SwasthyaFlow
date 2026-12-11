import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from 'lucide-react';

export type WorkspaceTab = 'hub' | 'abdm' | 'fhir' | 'ai' | 'impact' | 'dataset' | 'all';

interface QuickGuideProps {
  onSelectTab: (tab: WorkspaceTab) => void;
}

const GUIDE_STEPS: {
  stepNumber: string;
  title: string;
  plainEnglish: string;
  actionLabel: string;
  targetTab: WorkspaceTab;
}[] = [
  {
    stepNumber: 'Step 1',
    title: 'Coordinate all 4 stakeholders',
    plainEnglish:
      'Pick a claim or submit a new one in the Live Claims Hub. Watch Hospital, Patient (DEPA consent), Technology (NHCX + AI), and Insurer collaborate in real time.',
    actionLabel: 'Open Live Claims Hub',
    targetTab: 'hub',
  },
  {
    stepNumber: 'Step 2',
    title: 'Trace ABDM & NHCX data flow',
    plainEnglish:
      'See how a patient’s ABHA (Ayushman Bharat Health Account) ID and digital consent move records across NHCX (National Health Claims Exchange) in minutes.',
    actionLabel: 'Open ABDM Pipeline',
    targetTab: 'abdm',
  },
  {
    stepNumber: 'Step 3',
    title: 'Compare PDFs vs. FHIR EHRs',
    plainEnglish:
      'Inspect how structured EHR (Electronic Health Record) bundles in HL7 FHIR format prevent manual errors and feed directly into the AI Adjudicator.',
    actionLabel: 'Open FHIR Records',
    targetTab: 'fhir',
  },
  {
    stepNumber: 'Step 4',
    title: 'Query AI Portfolio Intelligence',
    plainEnglish:
      'Explore all 18+ live claims, ask Gemini AI where delays or fraud alerts occur, or model national savings in the Impact Lab.',
    actionLabel: 'Open Dataset & AI Intel',
    targetTab: 'dataset',
  },
];

const ABBREVIATION_GLOSSARY: {
  abbr: string;
  fullForm: string;
  meaning: string;
}[] = [
  {
    abbr: 'ABDM',
    fullForm: 'Ayushman Bharat Digital Mission',
    meaning:
      'India’s national digital health infrastructure connecting patients, hospitals, and insurers securely.',
  },
  {
    abbr: 'ABHA',
    fullForm: 'Ayushman Bharat Health Account',
    meaning:
      'A unique 14-digit digital health ID used to identify patients and link medical records across India.',
  },
  {
    abbr: 'NHCX',
    fullForm: 'National Health Claims Exchange',
    meaning:
      'A single digital gateway connecting all hospitals and insurers so claims do not need separate portals.',
  },
  {
    abbr: 'EHR',
    fullForm: 'Electronic Health Record',
    meaning:
      'A digital, structured version of a patient’s medical history, diagnoses, prescriptions, and lab reports.',
  },
  {
    abbr: 'HL7 FHIR R4',
    fullForm: 'Health Level 7 · Fast Healthcare Interoperability Resources (Release 4)',
    meaning:
      'The global data standard adopted by India so hospital and insurer software can read clinical records accurately.',
  },
  {
    abbr: 'DEPA',
    fullForm: 'Data Empowerment and Protection Architecture',
    meaning:
      'India’s digital consent framework letting patients grant time-bound, one-tap permission to share records.',
  },
  {
    abbr: 'TPA',
    fullForm: 'Third-Party Administrator',
    meaning:
      'Licensed intermediaries that process hospital cashless approvals and claim settlements for insurers.',
  },
  {
    abbr: 'HIP / HIU',
    fullForm: 'Health Information Provider / Health Information User',
    meaning:
      'Hospitals generating medical records (HIP) and insurers or apps requesting them with consent (HIU).',
  },
  {
    abbr: 'IRDAI',
    fullForm: 'Insurance Regulatory and Development Authority of India',
    meaning:
      'India’s insurance regulator setting List I non-medical rules and the 3-hour cashless discharge mandate.',
  },
  {
    abbr: 'NPPA',
    fullForm: 'National Pharmaceutical Pricing Authority',
    meaning:
      'Government authority setting statutory price caps on essential devices such as cardiac drug-eluting stents.',
  },
  {
    abbr: 'ICD-10 & LOINC',
    fullForm: 'International Classification of Diseases (10th Rev.) & Logical Observation Identifiers Names and Codes',
    meaning:
      'Standardized medical codes for naming diseases (ICD-10) and laboratory diagnostic tests (LOINC).',
  },
  {
    abbr: 'STP & FWA',
    fullForm: 'Straight-Through Processing & Fraud, Waste, and Abuse',
    meaning:
      'Automated touchless claim approval (STP) paired with AI detection of upcoding or overbilling (FWA).',
  },
];

export function QuickGuide({ onSelectTab }: QuickGuideProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showGlossary, setShowGlossary] = useState(true);

  return (
    <div className="bg-white border border-[#DCE3E0] rounded-2xl overflow-hidden mb-8">
      <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 bg-[#EDF2EE]/60">
        <div className="flex items-center gap-3">
          <BookOpen className="w-4 h-4 text-[#0D4A43] shrink-0" />
          <div>
            <span className="text-sm font-semibold text-[#111C1A]">
              Quick Start Guide & Abbreviations
            </span>
            <span className="hidden sm:inline text-xs text-[#4A5A56] ml-2.5">
              Plain-English walkthrough for how Hospital, Patient, Tech System, and Insurer work together.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isOpen && (
            <button
              type="button"
              onClick={() => setShowGlossary((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE3E0] bg-white text-xs font-medium text-[#354440] hover:border-[#0D4A43]/40 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#0D4A43]" />
              {showGlossary ? 'Hide Abbreviations' : 'Show Abbreviations (12)'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DCE3E0] text-xs font-semibold text-[#0D4A43] hover:bg-[#F5F7F5] transition-colors cursor-pointer"
          >
            {isOpen ? (
              <>
                Hide Guide
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Open Guide & Abbreviations
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-6 space-y-6 border-t border-[#DCE3E0]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {GUIDE_STEPS.map((item) => (
              <div
                key={item.stepNumber}
                className="p-4 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-mono font-semibold text-[#0D4A43] mb-1">
                    {item.stepNumber}
                  </div>
                  <h3 className="text-sm font-semibold text-[#111C1A] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#4A5A56] leading-relaxed">
                    {item.plainEnglish}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTab(item.targetTab)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D4A43] hover:underline cursor-pointer self-start"
                >
                  {item.actionLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {showGlossary && (
            <div className="pt-5 border-t border-[#DCE3E0]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69] mb-3">
                Abbreviations & Full Forms Reference
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {ABBREVIATION_GLOSSARY.map((entry) => (
                  <div
                    key={entry.abbr}
                    className="p-3.5 rounded-xl bg-white border border-[#DCE3E0]"
                  >
                    <div className="flex flex-wrap items-baseline gap-1.5 mb-1">
                      <span className="text-xs font-mono font-semibold text-[#0D4A43]">
                        {entry.abbr}
                      </span>
                      <span className="text-xs text-[#5C6E69]" aria-hidden="true">
                        —
                      </span>
                      <span className="text-xs font-semibold text-[#111C1A]">
                        {entry.fullForm}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A5A56] leading-relaxed">
                      {entry.meaning}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
