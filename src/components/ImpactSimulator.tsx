import { useState } from 'react';
import { REGULATORY_MILESTONES } from '../data/claimsData';

export function ImpactSimulator() {
  const [annualClaims, setAnnualClaims] = useState(120000);
  const [fhirAdoptionPct, setFhirAdoptionPct] = useState(75);
  const [aiCoveragePct, setAiCoveragePct] = useState(70);
  const [nhcxIntegrationPct, setNhcxIntegrationPct] = useState(80);

  const applyScenario = (fhir: number, ai: number, nhcx: number) => {
    setFhirAdoptionPct(fhir);
    setAiCoveragePct(ai);
    setNhcxIntegrationPct(nhcx);
  };

  const avgClaimValueInr = 68000;
  const legacyTurnaroundHours = 18.5;
  const legacyAdminCostInr = 780;
  const legacyLeakageRate = 0.068;

  const combinedDigitalIndex =
    (fhirAdoptionPct * 0.4 + aiCoveragePct * 0.35 + nhcxIntegrationPct * 0.25) / 100;

  const stpRatePct = Math.round(
    Math.min(82, (fhirAdoptionPct / 100) * (aiCoveragePct / 100) * (nhcxIntegrationPct / 100) * 92)
  );

  const digitalTurnaroundHours = Number(
    Math.max(1.2, legacyTurnaroundHours * (1 - combinedDigitalIndex * 0.86)).toFixed(1)
  );

  const digitalAdminCostInr = Math.round(
    Math.max(165, legacyAdminCostInr * (1 - combinedDigitalIndex * 0.74))
  );

  const totalClaimsPoolInr = annualClaims * avgClaimValueInr;
  const annualLeakageSavedCr = Number(
    ((totalClaimsPoolInr * legacyLeakageRate * combinedDigitalIndex * 0.62) / 1e7).toFixed(1)
  );
  const annualAdminSavedCr = Number(
    (((legacyAdminCostInr - digitalAdminCostInr) * annualClaims) / 1e7).toFixed(1)
  );

  const comparisonMetrics = [
    {
      label: 'Discharge Turnaround (hrs)',
      legacy: legacyTurnaroundHours,
      digital: digitalTurnaroundHours,
      max: 20,
      unit: 'hrs',
    },
    {
      label: 'Processing Cost / Claim (₹)',
      legacy: legacyAdminCostInr,
      digital: digitalAdminCostInr,
      max: 900,
      unit: '₹',
    },
    {
      label: 'Manual Query Rate (%)',
      legacy: 38,
      digital: Math.round(Math.max(6, 38 * (1 - combinedDigitalIndex * 0.78))),
      max: 45,
      unit: '%',
    },
    {
      label: 'Straight-Through Processing (%)',
      legacy: 8,
      digital: Math.max(8, stpRatePct),
      max: 100,
      unit: '%',
    },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            04 · Transformation Economics & Policy Impact
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Model insurer and hospital network gains at scale
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            Adjust ABDM FHIR adoption, AI auto-adjudication, and NHCX gateway connectivity to simulate discharge compliance and annual fraud leakage savings.
          </p>
          <p className="mt-2 text-xs text-[#0D4A43] font-medium">
            Quick tip: Use the three preset buttons on the right or drag any slider to check when discharge turnaround drops under the 3-hour IRDAI target.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => applyScenario(25, 20, 30)}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#DCE3E0] text-xs font-semibold text-[#354440] hover:border-[#0D4A43]/40 transition-colors cursor-pointer"
          >
            2024 Transition Mix
          </button>
          <button
            type="button"
            onClick={() => applyScenario(75, 70, 80)}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#DCE3E0] text-xs font-semibold text-[#354440] hover:border-[#0D4A43]/40 transition-colors cursor-pointer"
          >
            2026 NHCX Mandate
          </button>
          <button
            type="button"
            onClick={() => applyScenario(95, 90, 95)}
            className="px-3.5 py-2 rounded-xl bg-[#0D4A43] text-white text-xs font-semibold hover:bg-[#093631] transition-colors cursor-pointer"
          >
            Full AI STP Target
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Control Sliders (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between space-y-6">
          <div>
            <h3 className="text-base font-semibold text-[#111C1A] font-editorial pb-4 border-b border-[#DCE3E0]">
              Ecosystem Adoption Levers
            </h3>

            <div className="mt-5 space-y-5">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="slider-volume" className="font-medium text-[#354440]">
                    Annual Claim Volume
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                    {annualClaims.toLocaleString('en-IN')} claims/yr
                  </span>
                </div>
                <input
                  id="slider-volume"
                  type="range"
                  min={10000}
                  max={500000}
                  step={10000}
                  value={annualClaims}
                  onChange={(e) => setAnnualClaims(Number(e.target.value))}
                  className="w-full accent-[#0D4A43] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="slider-fhir" className="font-medium text-[#354440]">
                    ABDM / FHIR R4 Structured EHR Share
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                    {fhirAdoptionPct}%
                  </span>
                </div>
                <input
                  id="slider-fhir"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={fhirAdoptionPct}
                  onChange={(e) => setFhirAdoptionPct(Number(e.target.value))}
                  className="w-full accent-[#0D4A43] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="slider-ai" className="font-medium text-[#354440]">
                    AI Auto-Adjudication Coverage
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                    {aiCoveragePct}%
                  </span>
                </div>
                <input
                  id="slider-ai"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={aiCoveragePct}
                  onChange={(e) => setAiCoveragePct(Number(e.target.value))}
                  className="w-full accent-[#0D4A43] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="slider-nhcx" className="font-medium text-[#354440]">
                    Hospital Network NHCX Integration
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#111C1A]">
                    {nhcxIntegrationPct}%
                  </span>
                </div>
                <input
                  id="slider-nhcx"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={nhcxIntegrationPct}
                  onChange={(e) => setNhcxIntegrationPct(Number(e.target.value))}
                  className="w-full accent-[#0D4A43] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DCE3E0] flex items-center justify-between text-xs text-[#5C6E69]">
            <span>IRDAI 3-Hour Discharge Mandate</span>
            <span
              className={`font-semibold ${
                digitalTurnaroundHours <= 3.0 ? 'text-[#0D4A43]' : 'text-[#B45309]'
              }`}
            >
              {digitalTurnaroundHours <= 3.0 ? 'Target Met (<= 3.0h)' : 'Exceeds 3.0h Target'}
            </span>
          </div>
        </div>

        {/* Live Outputs & Comparison Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-[#DCE3E0]">
            <div>
              <div className="text-xs text-[#5C6E69] mb-1">Avg Settlement</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#111C1A]">
                {digitalTurnaroundHours} hrs
              </div>
              <div className="text-xs text-[#5C6E69] mt-0.5">vs. {legacyTurnaroundHours}h legacy</div>
            </div>

            <div>
              <div className="text-xs text-[#5C6E69] mb-1">Auto-STP Rate</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#0D4A43]">
                {stpRatePct}%
              </div>
              <div className="text-xs text-[#5C6E69] mt-0.5">Zero manual touch</div>
            </div>

            <div>
              <div className="text-xs text-[#5C6E69] mb-1">FWA Leakage Saved</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#0D4A43]">
                ₹{annualLeakageSavedCr} Cr
              </div>
              <div className="text-xs text-[#5C6E69] mt-0.5">Annualized savings</div>
            </div>

            <div>
              <div className="text-xs text-[#5C6E69] mb-1">Admin Cost Saved</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#111C1A]">
                ₹{annualAdminSavedCr} Cr
              </div>
              <div className="text-xs text-[#5C6E69] mt-0.5">₹{digitalAdminCostInr}/claim</div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#5C6E69]">
              <span className="font-semibold uppercase tracking-wider">
                Legacy Manual TPA vs. Configured Digital Pipeline
              </span>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#D4DCD7] inline-block" />
                  Legacy
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0D4A43] inline-block" />
                  ClaimPulse AI Digital
                </span>
              </div>
            </div>

            {comparisonMetrics.map((metric) => {
              const legacyPct = Math.min(100, (metric.legacy / metric.max) * 100);
              const digitalPct = Math.min(100, (metric.digital / metric.max) * 100);

              return (
                <div key={metric.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#354440]">{metric.label}</span>
                    <span className="font-mono tabular-nums text-[#4A5A56]">
                      {metric.unit === '₹'
                        ? `₹${metric.legacy} → ₹${metric.digital}`
                        : `${metric.legacy}${metric.unit} → ${metric.digital}${metric.unit}`}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-[#EDF2EE] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#CBD5CF] rounded-full transition-all duration-200"
                        style={{ width: `${legacyPct}%` }}
                      />
                    </div>
                    <div className="h-2 w-full bg-[#EDF2EE] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0D4A43] rounded-full transition-all duration-200"
                        style={{ width: `${digitalPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Regulatory Timeline */}
      <div className="pt-8 border-t border-[#DCE3E0]">
        <h3 className="text-xl font-semibold text-[#111C1A] font-editorial mb-5">
          India’s Digital Health Claims Policy Trajectory
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {REGULATORY_MILESTONES.map((item) => (
            <div
              key={item.year}
              className="bg-white border border-[#DCE3E0] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#5C6E69] mb-2">
                  <span className="font-mono font-semibold text-[#0D4A43]">{item.year}</span>
                  <span>{item.authority}</span>
                </div>
                <h4 className="text-sm font-semibold text-[#111C1A] leading-snug mb-2">
                  {item.milestone}
                </h4>
                <p className="text-xs text-[#4A5A56] leading-relaxed">{item.impact}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
