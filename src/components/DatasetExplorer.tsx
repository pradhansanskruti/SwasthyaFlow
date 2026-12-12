import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Download,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ClaimDatasetRecord, SubmissionChannel } from '../data/claimsDataset';

type ChannelFilter = 'All' | SubmissionChannel;
type SortField = 'claimedInr' | 'approvedInr' | 'turnaroundHours';

interface PortfolioIntelligenceReport {
  headline: string;
  executiveAnswer: string;
  keyPatterns: { title: string; detail: string }[];
  recommendedActions: { stakeholder: string; action: string }[];
}

interface DatasetExplorerProps {
  claims: ClaimDatasetRecord[];
  onOpenClaimInHub: (claimId: string) => void;
}

export function DatasetExplorer({ claims, onOpenClaimInHub }: DatasetExplorerProps) {
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('All');
  const [diagnosisFilter, setDiagnosisFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('turnaroundHours');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Portfolio AI Intelligence State
  const [intelQuestion, setIntelQuestion] = useState<string>(
    'Where are turnaround delays and fraud leakage concentrated across this portfolio?'
  );
  const [intelLoading, setIntelLoading] = useState(false);
  const [intelError, setIntelError] = useState<string | null>(null);
  const [intelReport, setIntelReport] = useState<PortfolioIntelligenceReport | null>(null);

  const diagnosisGroups = useMemo(() => {
    const groups = Array.from(new Set(claims.map((r) => r.diagnosisGroup)));
    return ['All', ...groups.sort()];
  }, [claims]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims
      .filter((row) => {
        if (channelFilter !== 'All' && row.submissionChannel !== channelFilter) return false;
        if (diagnosisFilter !== 'All' && row.diagnosisGroup !== diagnosisFilter) return false;
        if (!q) return true;
        return (
          row.claimId.toLowerCase().includes(q) ||
          row.patientName.toLowerCase().includes(q) ||
          row.cityState.toLowerCase().includes(q) ||
          row.icd10Code.toLowerCase().includes(q) ||
          row.procedureSummary.toLowerCase().includes(q) ||
          row.deductionReason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = a[sortField] - b[sortField];
        return sortAsc ? diff : -diff;
      });
  }, [claims, channelFilter, diagnosisFilter, searchQuery, sortField, sortAsc]);

  const summary = useMemo(() => {
    const count = filteredRecords.length;
    if (count === 0) {
      return {
        count: 0,
        totalClaimed: 0,
        totalApproved: 0,
        avgTurnaround: 0,
        stpShare: 0,
      };
    }
    const totalClaimed = filteredRecords.reduce((s, r) => s + r.claimedInr, 0);
    const totalApproved = filteredRecords.reduce((s, r) => s + r.approvedInr, 0);
    const avgTurnaround =
      filteredRecords.reduce((s, r) => s + r.turnaroundHours, 0) / count;
    const stpCount = filteredRecords.filter(
      (r) => r.adjudicationMode === 'AI Straight-Through'
    ).length;

    return {
      count,
      totalClaimed,
      totalApproved,
      avgTurnaround: Number(avgTurnaround.toFixed(1)),
      stpShare: Math.round((stpCount / count) * 100),
    };
  }, [filteredRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'turnaroundHours');
    }
  };

  const handleAskIntelligence = async (customPrompt?: string) => {
    const q = customPrompt ?? intelQuestion;
    if (customPrompt) setIntelQuestion(customPrompt);
    setIntelLoading(true);
    setIntelError(null);

    try {
      const response = await fetch('/api/claims-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          claims: filteredRecords.length > 0 ? filteredRecords : claims,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate portfolio intelligence.');
      }
      setIntelReport(data as PortfolioIntelligenceReport);
    } catch (err: unknown) {
      setIntelError(err instanceof Error ? err.message : 'Unable to reach AI Intelligence.');
    } finally {
      setIntelLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Claim ID',
      'Patient',
      'Hospital',
      'City/State',
      'Submission Channel',
      'Diagnosis Group',
      'ICD-10',
      'Procedure Summary',
      'Adjudication Mode',
      'Claimed INR',
      'Approved INR',
      'Deduction Reason',
      'Turnaround Hours',
      'FWA Screening',
      'ABHA Verified',
      'Outcome',
    ];
    const escapeCsv = (val: string | number | boolean) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredRecords.map((r) =>
      [
        r.claimId,
        r.patientName,
        r.hospitalName,
        r.cityState,
        r.submissionChannel,
        r.diagnosisGroup,
        r.icd10Code,
        r.procedureSummary,
        r.adjudicationMode,
        r.claimedInr,
        r.approvedInr,
        r.deductionReason,
        r.turnaroundHours,
        r.fwaFlag,
        r.abhaVerified ? 'Yes' : 'No',
        r.outcome,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'swasthyaflow-live-health-claims-dataset.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const channels: ChannelFilter[] = ['All', 'NHCX FHIR R4', 'ABDM Hybrid', 'Legacy PDF'];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            05 · Live Claims Dataset & Portfolio AI Intelligence
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Analyze live claims and ask AI for portfolio diagnostics
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            Every claim created or settled in the 4-Stakeholder Hub updates here immediately. Query the portfolio with AI to spot bottlenecks, or click any row to manage it across Patient, Hospital, Tech, and Insurer.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={filteredRecords.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download Filtered CSV
        </button>
      </div>

      {/* AI Portfolio Intelligence Panel */}
      <div className="bg-white border border-[#DCE3E0] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0D4A43] shrink-0" />
            <h3 className="text-base font-semibold text-[#111C1A] font-editorial">
              AI Portfolio Intelligence Console
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleAskIntelligence('Where are turnaround delays concentrated across channels?')
              }
              className="px-3 py-1.5 rounded-lg bg-[#F5F7F5] border border-[#DCE3E0] text-xs font-medium text-[#354440] hover:border-[#0D4A43]/40 cursor-pointer"
            >
              Turnaround Delays
            </button>
            <button
              type="button"
              onClick={() =>
                handleAskIntelligence('Which claims show fraud, unbundling, or NPPA implant overbilling alerts?')
              }
              className="px-3 py-1.5 rounded-lg bg-[#F5F7F5] border border-[#DCE3E0] text-xs font-medium text-[#354440] hover:border-[#0D4A43]/40 cursor-pointer"
            >
              FWA & Overbilling Risks
            </button>
            <button
              type="button"
              onClick={() =>
                handleAskIntelligence('Compare NHCX FHIR R4 vs Legacy PDF approval outcomes and give stakeholder actions.')
              }
              className="px-3 py-1.5 rounded-lg bg-[#F5F7F5] border border-[#DCE3E0] text-xs font-medium text-[#354440] hover:border-[#0D4A43]/40 cursor-pointer"
            >
              FHIR vs. Legacy Impact
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={intelQuestion}
            onChange={(e) => setIntelQuestion(e.target.value)}
            placeholder="Ask AI a question about these claims..."
            className="flex-1 px-4 py-2.5 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl text-[#111C1A] focus:outline-none focus:border-[#0D4A43]"
          />
          <button
            type="button"
            onClick={() => handleAskIntelligence()}
            disabled={intelLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {intelLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing Portfolio...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Analyze Portfolio
              </>
            )}
          </button>
        </div>

        {intelError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {intelError}
          </div>
        )}

        {intelReport && (
          <div className="pt-4 border-t border-[#DCE3E0] space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-[#111C1A] mb-1">{intelReport.headline}</h4>
              <p className="text-xs text-[#4A5A56] leading-relaxed">
                {intelReport.executiveAnswer}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69]">
                  Key Patterns Detected
                </div>
                {intelReport.keyPatterns.map((pat, idx) => (
                  <div key={idx} className="text-xs">
                    <span className="font-semibold text-[#111C1A]">{pat.title}: </span>
                    <span className="text-[#4A5A56]">{pat.detail}</span>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#F5F7F5] border border-[#DCE3E0] space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6E69]">
                  Recommended Stakeholder Actions
                </div>
                {intelReport.recommendedActions.map((act, idx) => (
                  <div key={idx} className="text-xs">
                    <span className="font-semibold text-[#0D4A43]">{act.stakeholder}: </span>
                    <span className="text-[#4A5A56]">{act.action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Filtered Summary Strip */}
      <div className="bg-white border border-[#DCE3E0] rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-6">
        <div>
          <div className="text-xs text-[#5C6E69] mb-1">Matching Claims</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111C1A]">
            {summary.count} / {claims.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#5C6E69] mb-1">Avg Turnaround Time</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#0D4A43]">
            {summary.avgTurnaround} hrs
          </div>
        </div>
        <div>
          <div className="text-xs text-[#5C6E69] mb-1">AI Straight-Through Rate</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#111C1A]">
            {summary.stpShare}%
          </div>
        </div>
        <div>
          <div className="text-xs text-[#5C6E69] mb-1">Approved / Claimed Pool</div>
          <div className="text-base sm:text-lg font-semibold font-mono tabular-nums text-[#111C1A]">
            ₹{summary.totalApproved.toLocaleString('en-IN')}{' '}
            <span className="text-xs font-normal text-[#5C6E69]">
              / ₹{summary.totalClaimed.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white border border-[#DCE3E0] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#F5F7F5] rounded-xl border border-[#DCE3E0]"
          role="tablist"
          aria-label="Filter by submission channel"
        >
          {channels.map((ch) => (
            <button
              key={ch}
              type="button"
              role="tab"
              aria-selected={channelFilter === ch}
              onClick={() => setChannelFilter(ch)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                channelFilter === ch
                  ? 'bg-[#0D4A43] text-white'
                  : 'text-[#4A5A56] hover:text-[#111C1A]'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by diagnosis category"
            value={diagnosisFilter}
            onChange={(e) => setDiagnosisFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl text-[#111C1A] focus:outline-none focus:border-[#0D4A43]"
          >
            {diagnosisGroups.map((group) => (
              <option key={group} value={group}>
                {group === 'All' ? 'All Specialties' : group}
              </option>
            ))}
          </select>

          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#5C6E69] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, city, ICD-10..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#F5F7F5] border border-[#DCE3E0] rounded-xl text-[#111C1A] placeholder:text-[#8A9994] focus:outline-none focus:border-[#0D4A43]"
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#DCE3E0] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5F7F5] border-b border-[#DCE3E0] text-[#5C6E69]">
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">Claim & Patient</th>
                <th className="py-3.5 px-4 font-semibold">Channel & Mode</th>
                <th className="py-3.5 px-4 font-semibold">Diagnosis & Care</th>
                <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('claimedInr')}
                    className="inline-flex items-center gap-1 hover:text-[#111C1A] cursor-pointer"
                  >
                    Claimed (₹)
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('approvedInr')}
                    className="inline-flex items-center gap-1 hover:text-[#111C1A] cursor-pointer"
                  >
                    Approved (₹)
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('turnaroundHours')}
                    className="inline-flex items-center gap-1 hover:text-[#111C1A] cursor-pointer"
                  >
                    Turnaround
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3.5 px-4 font-semibold">Outcome & Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EE]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#5C6E69]">
                    No claims match your current filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.claimId} className="hover:bg-[#F5F7F5]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className="font-mono font-semibold text-[#111C1A]">{row.claimId}</div>
                      <div className="text-[#354440] font-medium mt-0.5">{row.patientName}</div>
                      <div className="text-[#5C6E69] mt-0.5">{row.cityState}</div>
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          row.submissionChannel === 'NHCX FHIR R4'
                            ? 'text-[#0D4A43]'
                            : row.submissionChannel === 'ABDM Hybrid'
                            ? 'text-[#354440]'
                            : 'text-[#B45309]'
                        }`}
                      >
                        {row.submissionChannel}
                      </div>
                      <div className="text-[#5C6E69] mt-0.5">{row.adjudicationMode}</div>
                    </td>

                    <td className="py-3.5 px-4 align-top min-w-[210px]">
                      <div className="font-semibold text-[#111C1A]">
                        <span className="font-mono text-[#0D4A43] mr-1.5">{row.icd10Code}</span>
                        {row.diagnosisGroup}
                      </div>
                      <div className="text-[#4A5A56] mt-0.5">{row.procedureSummary}</div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-medium text-[#111C1A] whitespace-nowrap">
                      ₹{row.claimedInr.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-semibold text-[#0D4A43] whitespace-nowrap">
                      ₹{row.approvedInr.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          row.turnaroundHours <= 3
                            ? 'font-semibold text-[#0D4A43]'
                            : 'font-semibold text-[#B45309]'
                        }
                      >
                        {row.turnaroundHours} hrs
                      </span>
                    </td>

                    <td className="py-3.5 px-4 align-top min-w-[190px]">
                      <div className="font-medium text-[#111C1A]">
                        {row.outcome} · {row.fwaFlag}
                      </div>
                      <div className="text-[#5C6E69] mt-0.5 mb-1.5">{row.deductionReason}</div>
                      <button
                        type="button"
                        onClick={() => onOpenClaimInHub(row.claimId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D4A43] hover:underline cursor-pointer"
                      >
                        Manage in Live Hub
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
