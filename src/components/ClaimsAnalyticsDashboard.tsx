import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Database,
  FileSpreadsheet,
  Info,
  Printer,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { DatasetExplorer } from './DatasetExplorer';
import { ImpactSimulator } from './ImpactSimulator';
import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import type { ClaimDatasetRecord } from '../data/claimsDataset';
import { BASE_ROOM_CATALOG, DEMO_HOSPITALS } from '../data/roomSelectionData';
import type {
  ActiveDatasetMeta,
  ClaimBillingLedger,
  ClaimRecord,
  ClaimStatus,
  ConsentStatus,
  InsurerQueryRecord,
  PayerType,
  PublishedBenchmarkItem,
  SavedRoomAdmissionRecord,
} from '../types/claims';

interface ClaimsAnalyticsDashboardProps {
  claims: ClaimRecord[];
  legacyClaims: ClaimDatasetRecord[];
  benchmarks?: PublishedBenchmarkItem[];
  datasetMeta?: ActiveDatasetMeta;
  roomAdmissions?: SavedRoomAdmissionRecord[];
  ledgersByClaim?: Record<string, ClaimBillingLedger>;
  queries?: InsurerQueryRecord[];
  onOpenClaimInHub: (claimId: string) => void;
  onNavigateToDataset?: () => void;
}

const ALL_STATUSES: ClaimStatus[] = [
  'Submitted',
  'Under review',
  'Query raised',
  'Additional documents required',
  'Approved',
  'Partially approved',
  'Rejected',
  'Settled',
];

const ALL_PAYERS: PayerType[] = [
  'Private Insurer',
  'PSU General Insurer',
  'PM-JAY / Govt Assurance',
  'Corporate Self-Funded',
];

const ALL_CONSENTS: ConsentStatus[] = [
  'Granted',
  'Pending',
  'Denied',
  'Revoked',
  'Not Requested',
];

export function ClaimsAnalyticsDashboard({
  claims,
  legacyClaims,
  benchmarks,
  datasetMeta,
  roomAdmissions = [],
  queries = [],
  onOpenClaimInHub,
  onNavigateToDataset,
}: ClaimsAnalyticsDashboardProps) {
  const [subTab, setSubTab] = useState<'analytics' | 'explorer' | 'simulator'>('analytics');

  // 8 Required Live Filters (empty dateFrom/dateTo supports any imported date range automatically)
  const [stateFilter, setStateFilter] = useState<string>('All');
  const [payerFilter, setPayerFilter] = useState<'All' | PayerType>('All');
  const [hospitalTypeFilter, setHospitalTypeFilter] = useState<string>('All');
  const [procedureFilter, setProcedureFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ClaimStatus>('All');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [abhaFilter, setAbhaFilter] = useState<'All' | 'Linked' | 'Unlinked'>('All');
  const [consentFilter, setConsentFilter] = useState<'All' | ConsentStatus>('All');

  const filterOptions = useMemo(() => {
    const states = Array.from(new Set(claims.map((c) => c.state))).sort();
    const hospitalTypes = Array.from(new Set(claims.map((c) => c.hospitalTier))).sort();
    const procedures = Array.from(new Set(claims.map((c) => c.diagnosisGroup))).sort();
    return { states, hospitalTypes, procedures };
  }, [claims]);

  const filtered = useMemo(() => {
    return claims.filter((c) => {
      if (stateFilter !== 'All' && c.state !== stateFilter) return false;
      if (payerFilter !== 'All' && c.payerType !== payerFilter) return false;
      if (hospitalTypeFilter !== 'All' && c.hospitalTier !== hospitalTypeFilter) return false;
      if (procedureFilter !== 'All' && c.diagnosisGroup !== procedureFilter) return false;
      if (statusFilter !== 'All' && c.outcome !== statusFilter) return false;
      if (dateFrom && c.submissionDate < dateFrom) return false;
      if (dateTo && c.submissionDate > dateTo) return false;
      if (abhaFilter === 'Linked' && !c.abhaLinked) return false;
      if (abhaFilter === 'Unlinked' && c.abhaLinked) return false;
      if (consentFilter !== 'All' && c.consentStatus !== consentFilter) return false;
      return true;
    });
  }, [
    claims,
    stateFilter,
    payerFilter,
    hospitalTypeFilter,
    procedureFilter,
    statusFilter,
    dateFrom,
    dateTo,
    abhaFilter,
    consentFilter,
  ]);

  const resetFilters = () => {
    setStateFilter('All');
    setPayerFilter('All');
    setHospitalTypeFilter('All');
    setProcedureFilter('All');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
    setAbhaFilter('All');
    setConsentFilter('All');
  };

  // 11 Live KPIs
  const kpis = useMemo(() => {
    const total = filtered.length;
    if (total === 0) {
      return {
        total: 0,
        approved: 0,
        rejected: 0,
        partiallyApproved: 0,
        denialRate: '0.0',
        avgClaimInr: 0,
        avgPreAuthHrs: '0.0',
        avgSettlementHrs: '0.0',
        avgEhrScore: 0,
        aiAssistedShare: '0.0',
        avgOopInr: 0,
      };
    }

    const approved = filtered.filter(
      (c) => c.outcome === 'Approved' || c.outcome === 'Settled'
    ).length;
    const rejected = filtered.filter((c) => c.outcome === 'Rejected').length;
    const partiallyApproved = filtered.filter(
      (c) => c.outcome === 'Partially approved'
    ).length;

    const avgClaimInr = Math.round(
      filtered.reduce((s, c) => s + c.claimedInr, 0) / total
    );
    const avgPreAuthHrs = (
      filtered.reduce((s, c) => s + c.preAuthHours, 0) / total
    ).toFixed(1);
    const avgSettlementHrs = (
      filtered.reduce((s, c) => s + c.turnaroundHours, 0) / total
    ).toFixed(1);
    const avgEhrScore = Math.round(
      filtered.reduce((s, c) => s + c.ehrCompletenessScore, 0) / total
    );
    const aiAssistedShare = (
      (filtered.filter((c) => c.aiAssisted).length / total) *
      100
    ).toFixed(1);
    const avgOopInr = Math.round(
      filtered.reduce((s, c) => s + c.estimatedOopInr, 0) / total
    );

    return {
      total,
      approved,
      rejected,
      partiallyApproved,
      denialRate: ((rejected / total) * 100).toFixed(1),
      avgClaimInr,
      avgPreAuthHrs,
      avgSettlementHrs,
      avgEhrScore,
      aiAssistedShare,
      avgOopInr,
    };
  }, [filtered]);

  // Chart Aggregations (9 Interactive Charts)
  const charts = useMemo(() => {
    const countMap = (getter: (c: ClaimRecord) => string) => {
      const m = new Map<string, number>();
      filtered.forEach((c) => {
        const key = getter(c);
        m.set(key, (m.get(key) || 0) + 1);
      });
      return Array.from(m.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);
    };

    // 1. Claims by payer type
    const byPayer = countMap((c) => c.payerType);
    // 2. Claims by hospital type
    const byHospital = countMap((c) => c.hospitalTier);
    // 3. Claims by procedure category
    const byProcedure = countMap((c) => c.diagnosisGroup);
    // 4. Claim status distribution
    const byStatus = countMap((c) => c.outcome);
    // 5. Denial reasons (for non-"None" denial reasons)
    const denialMap = new Map<string, number>();
    filtered.forEach((c) => {
      if (c.denialReason && c.denialReason !== 'None') {
        denialMap.set(c.denialReason, (denialMap.get(c.denialReason) || 0) + 1);
      }
    });
    const byDenialReason = Array.from(denialMap.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    // 6. Settlement time comparison by channel
    const channels: ('NHCX FHIR R4' | 'ABDM Hybrid' | 'Legacy PDF')[] = [
      'NHCX FHIR R4',
      'ABDM Hybrid',
      'Legacy PDF',
    ];
    const settlementByChannel = channels.map((ch) => {
      const items = filtered.filter((c) => c.submissionChannel === ch);
      const avg =
        items.length > 0
          ? Number(
              (
                items.reduce((s, c) => s + c.turnaroundHours, 0) / items.length
              ).toFixed(1)
            )
          : 0;
      return { label: ch, value: avg, count: items.length };
    });

    // 7. EHR completeness vs denial rate
    const ehrBuckets = [
      { label: 'Low (<55)', min: 0, max: 54 },
      { label: 'Medium (55–79)', min: 55, max: 79 },
      { label: 'High (80–100)', min: 80, max: 100 },
    ].map((b) => {
      const items = filtered.filter(
        (c) => c.ehrCompletenessScore >= b.min && c.ehrCompletenessScore <= b.max
      );
      const deniedOrQuery = items.filter(
        (c) =>
          c.outcome === 'Rejected' ||
          c.outcome === 'Query raised' ||
          c.outcome === 'Additional documents required'
      ).length;
      const rate = items.length > 0 ? Number(((deniedOrQuery / items.length) * 100).toFixed(1)) : 0;
      return { label: b.label, value: rate, count: items.length };
    });

    // 8. AI-assisted vs non-AI-assisted comparison
    const aiGroup = filtered.filter((c) => c.aiAssisted);
    const nonAiGroup = filtered.filter((c) => !c.aiAssisted);
    const aiCompare = [
      {
        label: 'AI-Assisted Claims',
        count: aiGroup.length,
        avgSettlement:
          aiGroup.length > 0
            ? Number(
                (aiGroup.reduce((s, c) => s + c.turnaroundHours, 0) / aiGroup.length).toFixed(1)
              )
            : 0,
        denialRate:
          aiGroup.length > 0
            ? Number(
                (
                  (aiGroup.filter((c) => c.outcome === 'Rejected').length / aiGroup.length) *
                  100
                ).toFixed(1)
              )
            : 0,
      },
      {
        label: 'Manual / Non-AI Claims',
        count: nonAiGroup.length,
        avgSettlement:
          nonAiGroup.length > 0
            ? Number(
                (
                  nonAiGroup.reduce((s, c) => s + c.turnaroundHours, 0) / nonAiGroup.length
                ).toFixed(1)
              )
            : 0,
        denialRate:
          nonAiGroup.length > 0
            ? Number(
                (
                  (nonAiGroup.filter((c) => c.outcome === 'Rejected').length /
                    nonAiGroup.length) *
                  100
                ).toFixed(1)
              )
            : 0,
      },
    ];

    // 9. Estimated patient OOP by payer
    const oopByPayer = ALL_PAYERS.map((payer) => {
      const items = filtered.filter((c) => c.payerType === payer);
      const avgOop =
        items.length > 0
          ? Math.round(items.reduce((s, c) => s + c.estimatedOopInr, 0) / items.length)
          : 0;
      return { label: payer, value: avgOop, count: items.length };
    });

    return {
      byPayer,
      byHospital,
      byProcedure,
      byStatus,
      byDenialReason,
      settlementByChannel,
      ehrBuckets,
      aiCompare,
      oopByPayer,
    };
  }, [filtered]);

  const filteredLegacyClaims = useMemo(() => {
    const idSet = new Set(filtered.map((f) => f.claimId));
    return legacyClaims.filter((lc) => idSet.has(lc.claimId));
  }, [filtered, legacyClaims]);

  const renderHorizontalBars = (
    data: { label: string; value: number; count?: number }[],
    unitSuffix = '',
    barColor = 'bg-blue-600',
    currencyPrefix = ''
  ) => {
    const maxVal = Math.max(1, ...data.map((d) => d.value));
    if (data.length === 0) {
      return <p className="text-xs text-slate-500 py-6 text-center">No matching records for this view.</p>;
    }
    return (
      <div className="space-y-3">
        {data.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-700 font-medium truncate" title={item.label}>
                  {item.label}
                  {typeof item.count === 'number' && (
                    <span className="text-slate-400 font-normal ml-1">({item.count})</span>
                  )}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                  {currencyPrefix}
                  {item.value.toLocaleString('en-IN')}
                  {unitSuffix}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${barColor} rounded-full transition-all duration-200`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Persistent Synthetic Demo Data Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-950">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div>
              <strong>
                DEMO DATA: These 500 claim records are synthetic and do not represent actual patient,
                hospital, insurer or PM-JAY records.
              </strong>
            </div>
            <div className="text-[11px] text-blue-900">
              Active source:{' '}
              <strong>{datasetMeta ? datasetMeta.fileName : 'Built-in Synthetic Portfolio'}</strong>
              {datasetMeta ? ` · ${datasetMeta.worksheetName} · Updated: ${datasetMeta.uploadedAt}` : ''}.
              Published aggregate benchmarks are kept strictly separate below.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono font-semibold text-blue-800 tabular-nums">
            Showing {filtered.length} / {claims.length} claims
          </span>
          {onNavigateToDataset && (
            <button
              type="button"
              onClick={onNavigateToDataset}
              className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-800 font-semibold hover:bg-blue-100/60 cursor-pointer"
            >
              Manage Dataset
            </button>
          )}
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
          role="tablist"
          aria-label="Analytics sub-views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'analytics'}
            onClick={() => setSubTab('analytics')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'analytics'
                ? 'bg-blue-700 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Analytics Dashboard (11 KPIs · 9 Charts)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'explorer'}
            onClick={() => setSubTab('explorer')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'explorer'
                ? 'bg-blue-700 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            500-Claim Table & AI Portfolio Intel
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'simulator'}
            onClick={() => setSubTab('simulator')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'simulator'
                ? 'bg-blue-700 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Policy & ROI Impact Simulator
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const wb = XLSX.utils.book_new();
              const wsClaims = XLSX.utils.json_to_sheet(
                filtered.map((c) => ({
                  Claim_ID: c.claimId,
                  Patient_Name: c.patientName,
                  State: c.state,
                  Hospital: c.hospitalName,
                  Insurer: c.insurerName,
                  Department: c.diagnosisGroup,
                  Claimed_INR: c.claimedInr,
                  Approved_INR: c.approvedInr,
                  Outcome: c.outcome,
                  Turnaround_Hours: c.turnaroundHours,
                  EHR_Score: c.ehrCompletenessScore,
                }))
              );
              const wsBm = XLSX.utils.json_to_sheet(
                (benchmarks && benchmarks.length > 0 ? benchmarks : NATIONAL_BENCHMARKS).map((b) => ({
                  Indicator: b.label,
                  Value: b.value,
                  Context: b.context,
                }))
              );
              XLSX.utils.book_append_sheet(wb, wsClaims, 'Filtered_Synthetic_Claims');
              XLSX.utils.book_append_sheet(wb, wsBm, 'Published_Benchmarks');
              XLSX.writeFile(wb, 'swasthyaflow-analytics-filtered-demo.xlsx');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Filtered Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {subTab === 'explorer' && (
        <DatasetExplorer
          claims={filteredLegacyClaims.length > 0 ? filteredLegacyClaims : legacyClaims}
          onOpenClaimInHub={onOpenClaimInHub}
        />
      )}

      {subTab === 'simulator' && <ImpactSimulator />}

      {subTab === 'analytics' && (
        <div className="space-y-6">
          {/* 8 Live Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Interactive Portfolio Filters (8 Dimensions)
                </h3>
                <p className="text-xs text-slate-500">
                  All 11 KPIs and 9 charts update instantaneously when you change any filter.
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset All Filters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  1. State / UT
                </label>
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All States ({filterOptions.states.length})</option>
                  {filterOptions.states.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  2. Payer Type
                </label>
                <select
                  value={payerFilter}
                  onChange={(e) => setPayerFilter(e.target.value as 'All' | PayerType)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All Payers</option>
                  {ALL_PAYERS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  3. Hospital Type / Tier
                </label>
                <select
                  value={hospitalTypeFilter}
                  onChange={(e) => setHospitalTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All Hospital Types</option>
                  {filterOptions.hospitalTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  4. Procedure Category
                </label>
                <select
                  value={procedureFilter}
                  onChange={(e) => setProcedureFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All Categories</option>
                  {filterOptions.procedures.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  5. Claim Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | ClaimStatus)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All Statuses</option>
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  6. Date Range (From — To)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  7. ABHA Linkage
                </label>
                <select
                  value={abhaFilter}
                  onChange={(e) => setAbhaFilter(e.target.value as 'All' | 'Linked' | 'Unlinked')}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All (Linked & Unlinked)</option>
                  <option value="Linked">ABHA Linked Only</option>
                  <option value="Unlinked">ABHA Unlinked Only</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  8. ABDM Consent Status
                </label>
                <select
                  value={consentFilter}
                  onChange={(e) => setConsentFilter(e.target.value as 'All' | ConsentStatus)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="All">All Consent States</option>
                  {ALL_CONSENTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 11 Live KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">1. Total Claims</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.total}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">2. Approved / Settled</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
                {kpis.approved}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">3. Rejected Claims</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
                {kpis.rejected}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">4. Partially Approved</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
                {kpis.partiallyApproved}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">5. Claim Denial Rate</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
                {kpis.denialRate}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">6. Avg Claim Amount</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                ₹{kpis.avgClaimInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">7. Avg Pre-Auth Time</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-blue-700 mt-1">
                {kpis.avgPreAuthHrs} hrs
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">8. Avg Settlement Time</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-blue-700 mt-1">
                {kpis.avgSettlementHrs} hrs
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">9. EHR Completeness</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
                {kpis.avgEhrScore}/100
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">10. AI-Assisted Share</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-blue-700 mt-1">
                {kpis.aiAssistedShare}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:col-span-2">
              <div className="text-[11px] text-slate-500">
                11. Est. Avg Patient Out-of-Pocket (OOP)
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                ₹{kpis.avgOopInr.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* 9 Interactive Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Chart 1 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">1. Claims by Payer Type</h4>
                <span className="text-[11px] text-slate-400">Count</span>
              </div>
              {renderHorizontalBars(charts.byPayer, '', 'bg-blue-600')}
            </div>

            {/* Chart 2 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">2. Claims by Hospital Type</h4>
                <span className="text-[11px] text-slate-400">Count</span>
              </div>
              {renderHorizontalBars(charts.byHospital, '', 'bg-sky-600')}
            </div>

            {/* Chart 3 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">3. Claims by Procedure Category</h4>
                <span className="text-[11px] text-slate-400">Count</span>
              </div>
              {renderHorizontalBars(charts.byProcedure, '', 'bg-emerald-600')}
            </div>

            {/* Chart 4 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">4. Claim Status Distribution</h4>
                <span className="text-[11px] text-slate-400">Count</span>
              </div>
              {renderHorizontalBars(charts.byStatus, '', 'bg-indigo-600')}
            </div>

            {/* Chart 5 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">5. Top Denial & Deduction Reasons</h4>
                <span className="text-[11px] text-slate-400">Count</span>
              </div>
              {renderHorizontalBars(charts.byDenialReason.slice(0, 6), '', 'bg-rose-600')}
            </div>

            {/* Chart 6 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">6. Settlement Time by Channel</h4>
                <span className="text-[11px] text-slate-400">Avg hrs</span>
              </div>
              {renderHorizontalBars(charts.settlementByChannel, ' hrs', 'bg-blue-700')}
            </div>

            {/* Chart 7 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  7. EHR Completeness vs. Denial/Query Rate
                </h4>
                <span className="text-[11px] text-slate-400">%</span>
              </div>
              {renderHorizontalBars(charts.ehrBuckets, '%', 'bg-amber-600')}
              <p className="text-[11px] text-slate-500">
                Lower EHR completeness corresponds to higher query and denial rates in the synthetic demo cohort.
              </p>
            </div>

            {/* Chart 8 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  8. AI-Assisted vs. Non-AI Claims
                </h4>
                <span className="text-[11px] text-slate-400">Comparison</span>
              </div>
              <div className="space-y-4">
                {charts.aiCompare.map((row) => (
                  <div
                    key={row.label}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>{row.label}</span>
                      <span className="font-mono tabular-nums text-blue-700">
                        {row.count} claims
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                      <div>
                        Avg Settlement:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {row.avgSettlement} hrs
                        </strong>
                      </div>
                      <div>
                        Denial Rate:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {row.denialRate}%
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chart 9 */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  9. Est. Patient OOP by Payer
                </h4>
                <span className="text-[11px] text-slate-400">Avg ₹</span>
              </div>
              {renderHorizontalBars(charts.oopByPayer, '', 'bg-emerald-600', '₹')}
            </div>
          </div>

          {/* Hospital Operations, Insurer Performance & Document Deficiency Trends */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Operational Efficiency, Occupancy & Document Deficiency Trends
                </h4>
                <p className="text-xs text-slate-500">
                  Room occupancy, average length of stay, insurer turnaround, and active query deficiency drivers.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Simulated Bed Occupancy Rate</div>
                <div className="text-xl font-bold font-mono text-sky-700 mt-1">
                  {Math.min(
                    100,
                    Math.round(
                      ((BASE_ROOM_CATALOG.reduce((s, r) => s + r.occupiedSimulatedBeds, 0) *
                        DEMO_HOSPITALS.length +
                        roomAdmissions.length) /
                        Math.max(
                          1,
                          BASE_ROOM_CATALOG.reduce((s, r) => s + r.totalSimulatedBeds, 0) *
                            DEMO_HOSPITALS.length
                        )) *
                        100
                    )
                  )}
                  %
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Across {DEMO_HOSPITALS.length} demo hospitals
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Avg Length of Stay (LOS)</div>
                <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
                  {roomAdmissions.length > 0
                    ? (
                        roomAdmissions.reduce((s, a) => s + a.stayDays, 0) / roomAdmissions.length
                      ).toFixed(1)
                    : '4.0'}{' '}
                  days
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  From {roomAdmissions.length} saved admissions
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Department Revenue Share (Top)</div>
                <div className="text-sm font-bold text-slate-900 mt-1 truncate">
                  {charts.byProcedure[0]?.label || 'Cardiology'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {charts.byProcedure[0]?.value || 0} claims in active filter
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Active Deficiency / Query Queue</div>
                <div className="text-xl font-bold font-mono text-amber-700 mt-1">
                  {queries.filter((q) => q.status !== 'Resolved').length} open
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {filtered.filter((c) => c.missingDocuments.length > 0).length} claims with missing docs
                </div>
              </div>
            </div>
          </div>

          {/* Published Aggregate Benchmarks Kept Strictly Separate */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Published Indian Healthcare Aggregate Benchmarks (Reference Only)
                </h4>
                <p className="text-xs text-slate-500">
                  Industry-wide macro indicators shown separately from synthetic patient/claim demo records.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {(benchmarks && benchmarks.length > 0 ? benchmarks : NATIONAL_BENCHMARKS).map((b) => (
                <div key={b.label}>
                  <div className="text-xl font-semibold font-mono tabular-nums text-blue-700">
                    {b.value}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 mt-0.5">{b.label}</div>
                  <div className="text-[11px] text-slate-500">{b.context}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
