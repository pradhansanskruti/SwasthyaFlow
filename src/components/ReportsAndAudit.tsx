import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import type { AuditLogEntry, ClaimAnomalyFlag, ClaimRecord, UserRole } from '../types/claims';
import { ROLE_PERMISSIONS } from '../utils/rbac';

interface ReportsAndAuditProps {
  claims: ClaimRecord[];
  anomalies: ClaimAnomalyFlag[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  auditLogs: AuditLogEntry[];
  onRecordAudit: (action: string, targetId: string, details: string) => void;
}

export function ReportsAndAudit({
  claims,
  anomalies,
  selectedClaimId,
  onSelectClaimId,
  auditLogs,
  onRecordAudit,
}: ReportsAndAuditProps) {
  const activeClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];
  const [auditSearch, setAuditSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | UserRole>('All');

  const claimAnomalies = useMemo(
    () => anomalies.filter((a) => a.claimId === activeClaim.claimId),
    [anomalies, activeClaim.claimId]
  );

  const currentStage = useMemo(() => {
    const inProg = activeClaim.journeyStages.find(
      (s) => s.status === 'Blocked' || s.status === 'In Progress'
    );
    return (
      inProg ??
      activeClaim.journeyStages[activeClaim.journeyStages.length - 1]
    );
  }, [activeClaim]);

  const mgmtSummary = useMemo(() => {
    const total = claims.length;
    const rejected = claims.filter((c) => c.outcome === 'Rejected').length;
    const queries = claims.filter(
      (c) => c.outcome === 'Query raised' || c.outcome === 'Additional documents required'
    ).length;
    const legacyClaims = claims.filter((c) => c.submissionChannel === 'Legacy PDF');
    const fhirClaims = claims.filter((c) => c.submissionChannel === 'NHCX FHIR R4');

    const avgLegacyHrs =
      legacyClaims.length > 0
        ? (
            legacyClaims.reduce((s, c) => s + c.turnaroundHours, 0) / legacyClaims.length
          ).toFixed(1)
        : '0.0';
    const avgFhirHrs =
      fhirClaims.length > 0
        ? (
            fhirClaims.reduce((s, c) => s + c.turnaroundHours, 0) / fhirClaims.length
          ).toFixed(1)
        : '0.0';

    const denialMap = new Map<string, number>();
    claims.forEach((c) => {
      if (c.denialReason && c.denialReason !== 'None') {
        denialMap.set(c.denialReason, (denialMap.get(c.denialReason) || 0) + 1);
      }
    });
    const topDenials = Array.from(denialMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      total,
      rejected,
      queries,
      denialRatePct: ((rejected / Math.max(1, total)) * 100).toFixed(1),
      avgLegacyHrs,
      avgFhirHrs,
      topDenials,
    };
  }, [claims]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (roleFilter !== 'All' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.targetId.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.module.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, roleFilter]);

  const triggerDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadClaimSummaryReport = () => {
    const reportText = [
      '====================================================================',
      'SWASTHYAFLOW — SIMULATED DEMO OUTPUT (NOT AN ACTUAL INSURER OR CLINICAL RECORD)',
      '====================================================================',
      `Report Type       : Claim Summary Report`,
      `Generated At      : ${new Date().toISOString()}`,
      `Claim ID          : ${activeClaim.claimId}`,
      `Patient (Demo)    : ${activeClaim.patientName} (${activeClaim.patientDemoId})`,
      `Hospital          : ${activeClaim.hospitalName}, ${activeClaim.cityState}`,
      `Payer / Insurer   : ${activeClaim.insurerName} (${activeClaim.payerType})`,
      `Claim Amount      : INR ${activeClaim.claimedInr.toLocaleString('en-IN')}`,
      `Approved Amount   : INR ${activeClaim.approvedInr.toLocaleString('en-IN')}`,
      `Current Status    : ${activeClaim.outcome}`,
      `Workflow Stage    : Stage ${currentStage.stageNumber} — ${currentStage.stageName} (${currentStage.status})`,
      `Missing Documents : ${
        activeClaim.missingDocuments.length > 0
          ? activeClaim.missingDocuments.join(', ')
          : 'None detected'
      }`,
      `AI Anomaly Flags  : ${
        claimAnomalies.length > 0
          ? claimAnomalies.map((f) => `[${f.riskLevel}] ${f.riskCategory} (${f.humanDecision})`).join('; ')
          : 'No anomaly flags raised'
      }`,
      `Recommended Next  : ${currentStage.nextRecommendedStep}`,
      '--------------------------------------------------------------------',
      'DISCLAIMER: Synthetic demo report. Final claim decisions belong solely to the authorised insurer.',
    ].join('\n');

    triggerDownload(`swasthyaflow-claim-summary-${activeClaim.claimId}.txt`, reportText);
    onRecordAudit(
      'Downloaded Claim Summary Report',
      activeClaim.claimId,
      'Exported simulated Claim Summary Report (.txt)'
    );
  };

  const downloadManagementSummaryReport = () => {
    const reportText = [
      '====================================================================',
      'SWASTHYAFLOW — SIMULATED DEMO OUTPUT (MANAGEMENT SUMMARY REPORT)',
      'Synthetic Demo Data – Not Actual Patient or Insurer Records.',
      '====================================================================',
      `Generated At            : ${new Date().toISOString()}`,
      `Total Claims Evaluated  : ${mgmtSummary.total}`,
      `Rejected Claims         : ${mgmtSummary.rejected} (${mgmtSummary.denialRatePct}%)`,
      `Pending Query / Docs    : ${mgmtSummary.queries}`,
      `Avg Turnaround (FHIR)   : ${mgmtSummary.avgFhirHrs} hrs`,
      `Avg Turnaround (Legacy) : ${mgmtSummary.avgLegacyHrs} hrs`,
      '',
      'TOP DENIAL / DEDUCTION PATTERNS:',
      ...mgmtSummary.topDenials.map(([reason, count], i) => `  ${i + 1}. ${reason}: ${count} claims`),
      '',
      'MAJOR OPERATIONAL BOTTLENECKS:',
      '  - Legacy PDF submissions lacking ICD-10 / LOINC coding take substantially longer to review.',
      '  - Missing ABDM consent or incomplete discharge/investigation packets drive deficiency queries.',
      '',
      'SUGGESTED IMPROVEMENT AREAS:',
      '  1. Mandate pre-submission Readiness Checker (>80/100) at Hospital Billing Desk.',
      '  2. Capture granular ABDM DEPA consent during admission registration.',
      '  3. Route verified FHIR R4 bundles over NHCX to cut manual re-entry errors.',
      '--------------------------------------------------------------------',
      'SIMULATED DEMO OUTPUT — FOR DEMONSTRATION AND ANALYTICS REVIEW ONLY.',
    ].join('\n');

    triggerDownload('swasthyaflow-management-summary-demo.txt', reportText);
    onRecordAudit(
      'Downloaded Management Report',
      'PORTFOLIO-500',
      'Exported simulated Management Summary Report (.txt)'
    );
  };

  const downloadExcelReport = () => {
    const wb = XLSX.utils.book_new();
    const claimRows = claims.map((c) => ({
      Claim_ID: c.claimId,
      Patient_Demo_ID: c.patientDemoId,
      Patient_Name: c.patientName,
      Hospital_Name: c.hospitalName,
      Insurer: c.insurerName,
      Department: c.diagnosisGroup,
      Claimed_INR: c.claimedInr,
      Approved_INR: c.approvedInr,
      Outcome: c.outcome,
      EHR_Readiness_Score: c.ehrCompletenessScore,
      Turnaround_Hours: c.turnaroundHours,
      Consent_Status: c.consentStatus,
    }));
    const wsClaims = XLSX.utils.json_to_sheet(claimRows);
    const wsBenchmarks = XLSX.utils.json_to_sheet(
      NATIONAL_BENCHMARKS.map((b) => ({
        Indicator: b.label,
        Published_Value: b.value,
        Source_Context: b.context,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsClaims, 'Claims_Synthetic');
    XLSX.utils.book_append_sheet(wb, wsBenchmarks, 'Published_Benchmarks');
    XLSX.writeFile(wb, 'swasthyaflow-claims-export-demo.xlsx');
    onRecordAudit(
      'Exported Excel Management Workbook',
      'PORTFOLIO-500',
      'Downloaded .xlsx workbook keeping synthetic claims and published benchmarks on separate worksheets.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Simulated Demo Output:</strong> All downloadable reports and audit logs represent simulated platform activity using synthetic data.
        </div>
      </div>

      {/* Report Generators */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Claim Summary Report Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Claim Summary Report (Simulated Demo Output)
                </h3>
              </div>
              <select
                value={activeClaim.claimId}
                onChange={(e) => onSelectClaimId(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                {claims.slice(0, 40).map((c) => (
                  <option key={c.claimId} value={c.claimId}>
                    {c.claimId} · {c.outcome}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <div className="text-slate-500">Claim ID</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {activeClaim.claimId}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Status</div>
                <div className="font-semibold text-blue-700 mt-0.5">{activeClaim.outcome}</div>
              </div>
              <div>
                <div className="text-slate-500">Claim / Approved Amount</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  ₹{activeClaim.claimedInr.toLocaleString('en-IN')} / ₹
                  {activeClaim.approvedInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Current Workflow Stage</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  Stage {currentStage.stageNumber}: {currentStage.stageName}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500">Missing Documents</div>
                <div className="text-slate-800 mt-0.5">
                  {activeClaim.missingDocuments.length > 0
                    ? activeClaim.missingDocuments.join(', ')
                    : 'None'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500">AI Flags</div>
                <div className="text-slate-800 mt-0.5">
                  {claimAnomalies.length > 0
                    ? claimAnomalies.map((a) => `${a.riskCategory} (${a.riskLevel})`).join('; ')
                    : 'None'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500">Recommended Next Step</div>
                <div className="font-medium text-emerald-700 mt-0.5">
                  {currentStage.nextRecommendedStep}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={downloadClaimSummaryReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Claim Summary Report (.txt)
          </button>
        </div>

        {/* Management Summary Report Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <ClipboardList className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Management Summary Report (Simulated Demo Output)
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <div className="text-slate-500">Operational Claims Pool</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {mgmtSummary.total} synthetic claims
                </div>
              </div>
              <div>
                <div className="text-slate-500">Denial / Query Load</div>
                <div className="font-mono tabular-nums font-semibold text-rose-700 mt-0.5">
                  {mgmtSummary.denialRatePct}% rejected · {mgmtSummary.queries} queries
                </div>
              </div>
              <div>
                <div className="text-slate-500">FHIR vs. Legacy Settlement</div>
                <div className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                  {mgmtSummary.avgFhirHrs}h vs. {mgmtSummary.avgLegacyHrs}h
                </div>
              </div>
              <div>
                <div className="text-slate-500">Top Bottleneck</div>
                <div className="text-slate-800 mt-0.5">
                  Legacy PDF scans & missing consent
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500">Top Denial / Deduction Patterns</div>
                <ul className="mt-1 space-y-1 text-slate-800">
                  {mgmtSummary.topDenials.map(([reason, count]) => (
                    <li key={reason} className="flex justify-between">
                      <span>{reason}</span>
                      <span className="font-mono tabular-nums font-semibold">{count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadManagementSummaryReport}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Text (.txt)
            </button>
            <button
              type="button"
              onClick={downloadExcelReport}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => {
                onRecordAudit(
                  'Printed Management Summary',
                  'PORTFOLIO-500',
                  'Opened browser print / Save-as-PDF dialog.'
                );
                window.print();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Platform Activity & Compliance Audit Logs ({filteredLogs.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'All' | UserRole)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All Roles</option>
              {(Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search action or Claim ID..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Actor Role</th>
                <th className="py-3 px-4 font-semibold">Module</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Target ID</th>
                <th className="py-3 px-4 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No matching audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                      {log.actorRole}
                    </td>
                    <td className="py-2.5 px-4 text-blue-700 font-medium whitespace-nowrap">
                      {log.module}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {log.targetId}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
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
