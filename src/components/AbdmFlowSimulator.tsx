import { useEffect, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Clock,
  ShieldCheck,
  FileWarning,
} from 'lucide-react';
import { ARCHITECTURE_STEPS, ECOSYSTEM_NODES } from '../data/claimsData';

type FlowMode = 'digital' | 'legacy';

export function AbdmFlowSimulator() {
  const [mode, setMode] = useState<FlowMode>('digital');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % ARCHITECTURE_STEPS.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const currentStep = ARCHITECTURE_STEPS[activeStepIndex];
  const fromNode = ECOSYSTEM_NODES.find((n) => n.id === currentStep.fromNodeId);
  const toNode = ECOSYSTEM_NODES.find((n) => n.id === currentStep.toNodeId);

  const handleStepSelect = (index: number) => {
    setIsPlaying(false);
    setActiveStepIndex(index);
  };

  const handlePrev = () => {
    setIsPlaying(false);
    setActiveStepIndex((prev) => (prev - 1 + ARCHITECTURE_STEPS.length) % ARCHITECTURE_STEPS.length);
  };

  const handleNext = () => {
    setIsPlaying(false);
    setActiveStepIndex((prev) => (prev + 1) % ARCHITECTURE_STEPS.length);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveStepIndex(0);
  };

  const totalEndToEnd = mode === 'digital' ? '12–45 min' : '18–48 hrs';

  return (
    <div className="space-y-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#0D4A43] mb-2">
            01 · ABDM & NHCX Exchange Pipeline
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111C1A] text-balance">
            Trace how consent-backed FHIR packets replace scanned PDF queues
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A5A56] leading-relaxed">
            Inspect each handoff across India’s Ayushman Bharat Digital Mission (ABDM) and National Health Claims Exchange (NHCX). Switch modes to compare turnaround and manual friction.
          </p>
          <p className="mt-2 text-xs text-[#0D4A43] font-medium">
            Quick tip: Click any step card below (Step 01–06) or any box in the diagram to see what happens at that stage.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#E9EFEA] rounded-xl border border-[#DCE3E0] shrink-0 self-start lg:self-auto"
          role="tablist"
          aria-label="Workflow comparison mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'digital'}
            onClick={() => setMode('digital')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'digital'
                ? 'bg-[#0D4A43] text-white shadow-sm'
                : 'text-[#4A5A56] hover:text-[#111C1A]'
            }`}
          >
            ABDM + NHCX + AI
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'legacy'}
            onClick={() => setMode('legacy')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'legacy'
                ? 'bg-[#B45309] text-white shadow-sm'
                : 'text-[#4A5A56] hover:text-[#111C1A]'
            }`}
          >
            Legacy PDF / TPA
          </button>
        </div>
      </div>

      {/* Stepper Timeline Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {ARCHITECTURE_STEPS.map((step, idx) => {
          const isActive = idx === activeStepIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => handleStepSelect(idx)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isActive
                  ? mode === 'digital'
                    ? 'bg-[#0D4A43] border-[#0D4A43] text-white'
                    : 'bg-[#B45309] border-[#B45309] text-white'
                  : 'bg-white border-[#DCE3E0] text-[#111C1A] hover:border-[#0D4A43]/40'
              }`}
            >
              <div
                className={`text-[11px] font-mono tabular-nums mb-1 ${
                  isActive ? 'text-white/80' : 'text-[#5C6E69]'
                }`}
              >
                Step 0{step.id}
              </div>
              <div className="text-xs font-semibold leading-snug line-clamp-2">
                {step.title.replace(/^\d+\.\s*/, '')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Two-Zone Interactive Simulation Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Interactive Architectural Stage (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DCE3E0]">
            <div className="flex items-center gap-2 text-xs font-medium text-[#4A5A56]">
              {mode === 'digital' ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#0D4A43] shrink-0" />
                  <span className="text-[#0D4A43] font-semibold">Digital Pipeline Active</span>
                  <span aria-hidden="true">·</span>
                  <span>Encrypted FHIR R4 Exchange</span>
                </>
              ) : (
                <>
                  <FileWarning className="w-4 h-4 text-[#B45309] shrink-0" />
                  <span className="text-[#B45309] font-semibold">Legacy Workflow Active</span>
                  <span aria-hidden="true">·</span>
                  <span>Manual PDF Portals & Email</span>
                </>
              )}
            </div>
            <div className="text-xs font-mono tabular-nums text-[#4A5A56]">
              Total Cycle: <strong className="text-[#111C1A]">{totalEndToEnd}</strong>
            </div>
          </div>

          <div className="relative my-5 w-full overflow-x-auto">
            <svg
              viewBox="0 0 720 355"
              className="w-full h-auto min-w-[540px]"
              role="img"
              aria-label="ABDM and NHCX claim exchange architecture diagram"
            >
              <defs>
                <marker
                  id="mint-arrow-digital"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0D4A43" />
                </marker>
                <marker
                  id="mint-arrow-legacy"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
                </marker>
                <marker
                  id="mint-arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#CBD5D1" />
                </marker>
              </defs>

              {/* Zone background bands */}
              <rect x="12" y="10" width="196" height="334" rx="14" fill="#F5F7F5" />
              <rect x="262" y="10" width="196" height="334" rx="14" fill="#F5F7F5" />
              <rect x="512" y="10" width="196" height="334" rx="14" fill="#F5F7F5" />

              <text x="110" y="32" textAnchor="middle" className="fill-[#5C6E69] text-[10.5px] font-semibold tracking-wider">
                CITIZEN & CONSENT
              </text>
              <text x="360" y="32" textAnchor="middle" className="fill-[#5C6E69] text-[10.5px] font-semibold tracking-wider">
                PROVIDER & EXCHANGE
              </text>
              <text x="610" y="32" textAnchor="middle" className="fill-[#5C6E69] text-[10.5px] font-semibold tracking-wider">
                PAYER & AI AUDIT
              </text>

              {/* Inactive edges */}
              {ARCHITECTURE_STEPS.map((step) => {
                const sFrom = ECOSYSTEM_NODES.find((n) => n.id === step.fromNodeId);
                const sTo = ECOSYSTEM_NODES.find((n) => n.id === step.toNodeId);
                if (!sFrom || !sTo || step.id === currentStep.id) return null;
                const yOffset = step.id === 6 ? 12 : 0;
                return (
                  <line
                    key={step.id}
                    x1={sFrom.x}
                    y1={sFrom.y + yOffset}
                    x2={sTo.x}
                    y2={sTo.y + yOffset}
                    stroke="#CBD5D1"
                    strokeWidth="1.5"
                    strokeDasharray={mode === 'legacy' ? '5 5' : undefined}
                    markerEnd="url(#mint-arrow-muted)"
                  />
                );
              })}

              {/* Active pathway */}
              {fromNode && toNode && (
                <g>
                  <line
                    x1={fromNode.x}
                    y1={fromNode.y + (currentStep.id === 6 ? 12 : 0)}
                    x2={toNode.x}
                    y2={toNode.y + (currentStep.id === 6 ? 12 : 0)}
                    stroke={mode === 'digital' ? '#0D4A43' : '#B45309'}
                    strokeWidth="3"
                    strokeDasharray={mode === 'legacy' ? '6 4' : undefined}
                    markerEnd={
                      mode === 'digital' ? 'url(#mint-arrow-digital)' : 'url(#mint-arrow-legacy)'
                    }
                  />
                  <circle r="5.5" fill={mode === 'digital' ? '#10B981' : '#D97706'}>
                    <animateMotion
                      dur={mode === 'digital' ? '1.25s' : '2.7s'}
                      repeatCount="indefinite"
                      path={`M ${fromNode.x} ${fromNode.y + (currentStep.id === 6 ? 12 : 0)} L ${toNode.x} ${toNode.y + (currentStep.id === 6 ? 12 : 0)}`}
                    />
                  </circle>
                </g>
              )}

              {/* Nodes */}
              {ECOSYSTEM_NODES.map((node) => {
                const isActive = node.id === currentStep.fromNodeId || node.id === currentStep.toNodeId;
                const isBypassedInLegacy =
                  mode === 'legacy' && (node.id === 'consent' || node.id === 'nhcx' || node.id === 'ai');

                const rectWidth = 172;
                const rectHeight = 78;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x - rectWidth / 2}, ${node.y - rectHeight / 2})`}
                    className="cursor-pointer"
                    onClick={() => {
                      const matchIdx = ARCHITECTURE_STEPS.findIndex(
                        (s) => s.fromNodeId === node.id || s.toNodeId === node.id
                      );
                      if (matchIdx !== -1) handleStepSelect(matchIdx);
                    }}
                  >
                    <rect
                      width={rectWidth}
                      height={rectHeight}
                      rx="12"
                      fill={isBypassedInLegacy ? '#EDF2EE' : '#FFFFFF'}
                      stroke={
                        isBypassedInLegacy
                          ? '#CBD5D1'
                          : isActive
                          ? mode === 'digital'
                            ? '#0D4A43'
                            : '#B45309'
                          : '#DCE3E0'
                      }
                      strokeWidth={isActive ? '2.2' : '1.2'}
                      strokeDasharray={isBypassedInLegacy ? '4 3' : undefined}
                    />
                    <text
                      x={rectWidth / 2}
                      y="27"
                      textAnchor="middle"
                      className={`text-[12.5px] font-semibold ${
                        isBypassedInLegacy ? 'fill-[#8A9994]' : 'fill-[#111C1A]'
                      }`}
                    >
                      {node.label}
                    </text>
                    <text
                      x={rectWidth / 2}
                      y="45"
                      textAnchor="middle"
                      className={`text-[10.5px] ${
                        isBypassedInLegacy ? 'fill-[#8A9994]' : 'fill-[#4A5A56]'
                      }`}
                    >
                      {isBypassedInLegacy ? 'Bypassed in Legacy Flow' : node.role}
                    </text>
                    <text
                      x={rectWidth / 2}
                      y="63"
                      textAnchor="middle"
                      className={`text-[9.5px] font-mono ${
                        isActive && !isBypassedInLegacy
                          ? mode === 'digital'
                            ? 'fill-[#0D4A43]'
                            : 'fill-[#B45309]'
                          : 'fill-[#6C7D78]'
                      }`}
                    >
                      {node.abdmRegistry}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Playback Controls */}
          <div className="pt-4 border-t border-[#DCE3E0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous step"
                className="p-2 rounded-lg border border-[#DCE3E0] bg-[#F5F7F5] text-[#111C1A] hover:bg-[#E9EFEA] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#DCE3E0] bg-[#F5F7F5] text-xs font-semibold text-[#111C1A] hover:bg-[#E9EFEA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next step"
                className="p-2 rounded-lg border border-[#DCE3E0] bg-[#F5F7F5] text-[#111C1A] hover:bg-[#E9EFEA] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE3E0] bg-white text-xs font-medium text-[#4A5A56] hover:text-[#111C1A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="text-xs text-[#5C6E69] font-mono tabular-nums">
              Active Handoff: {currentStep.id} / {ARCHITECTURE_STEPS.length}
            </div>
          </div>
        </div>

        {/* Right: Protocol & Comparison Deck (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-[#DCE3E0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#5C6E69] pb-4 border-b border-[#DCE3E0]">
              <span className="font-mono font-semibold text-[#0D4A43]">{currentStep.standard}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Stage 0{currentStep.id}</span>
            </div>

            <h3 className="mt-5 text-xl font-semibold text-[#111C1A] font-editorial">
              {currentStep.title}
            </h3>

            <div className="mt-2 flex items-center gap-2 text-xs font-medium text-[#4A5A56]">
              <span>{currentStep.actorFrom}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#8A9994] shrink-0" />
              <span>{currentStep.actorTo}</span>
            </div>

            <div className="mt-6 space-y-4">
              <div
                className={`p-4 rounded-xl border transition-colors ${
                  mode === 'digital'
                    ? 'bg-[#F5F7F5] border-[#0D4A43]/35'
                    : 'bg-white border-[#DCE3E0] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#0D4A43]">
                    ABDM & NHCX Digital Flow
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#0D4A43] font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    {currentStep.digitalLatency}
                  </span>
                </div>
                <p className="text-sm text-[#354440] leading-relaxed">
                  {currentStep.digitalSummary}
                </p>
              </div>

              <div
                className={`p-4 rounded-xl border transition-colors ${
                  mode === 'legacy'
                    ? 'bg-amber-50/70 border-[#B45309]/35'
                    : 'bg-white border-[#DCE3E0] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#B45309]">
                    Legacy PDF / Manual TPA
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#B45309] font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    {currentStep.legacyLatency}
                  </span>
                </div>
                <p className="text-sm text-[#354440] leading-relaxed">
                  {currentStep.legacySummary}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#DCE3E0]">
            <div className="text-xs font-medium text-[#5C6E69] mb-1.5">Wire Payload Snapshot</div>
            <div className="p-3.5 rounded-xl bg-[#0F1E1C] text-[#D4E4DF] font-mono text-xs overflow-x-auto">
              {currentStep.dataPayload}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
