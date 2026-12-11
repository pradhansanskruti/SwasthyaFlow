export function BackgroundGraphics() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Soft Aurora Mesh Orbs */}
      <div className="absolute -top-28 right-8 w-[440px] h-[440px] rounded-full bg-sky-300/20 blur-3xl" />
      <div className="absolute top-1/3 left-48 w-[360px] h-[360px] rounded-full bg-emerald-300/15 blur-3xl" />
      <div className="absolute -bottom-28 right-1/4 w-[400px] h-[400px] rounded-full bg-indigo-200/20 blur-3xl" />

      {/* Top-Right: ABDM Connected Care Orbit & Medical Shield Geometry */}
      <svg
        viewBox="0 0 640 520"
        fill="none"
        className="absolute -top-10 -right-12 w-[540px] sm:w-[640px] h-auto text-sky-700"
      >
        <defs>
          <linearGradient id="cp-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#0D9488" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="cp-petal-fill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        {/* Concentric Dashed & Solid Orbital Rings */}
        <circle
          cx="460"
          cy="140"
          r="250"
          stroke="url(#cp-orbit-grad)"
          strokeWidth="1.25"
          strokeDasharray="6 8"
        />
        <circle
          cx="460"
          cy="140"
          r="190"
          stroke="url(#cp-orbit-grad)"
          strokeWidth="1.25"
        />
        <circle
          cx="460"
          cy="140"
          r="128"
          stroke="#0D9488"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeDasharray="3 6"
        />

        {/* Soft Clover / Medical Petal Geometry */}
        <path
          d="M460 56c24 0 42 18 42 42v20h20c24 0 42 18 42 42s-18 42-42 42h-20v20c0 24-18 42-42 42s-42-18-42-42v-20h-20c-24 0-42-18-42-42s18-42 42-42h20V98c0-24 18-42 42-42Z"
          fill="url(#cp-petal-fill)"
          stroke="#0284C7"
          strokeOpacity="0.14"
          strokeWidth="1.2"
        />

        {/* Connected FHIR / ABDM Exchange Paths */}
        <path
          d="M120 96 C215 62, 290 158, 376 124"
          stroke="#0284C7"
          strokeOpacity="0.2"
          strokeWidth="1.25"
          strokeDasharray="4 5"
        />
        <path
          d="M210 264 C288 228, 340 278, 420 232"
          stroke="#10B981"
          strokeOpacity="0.2"
          strokeWidth="1.25"
        />

        {/* Subtle Node Icons along Orbit */}
        <g stroke="#0284C7" strokeOpacity="0.24" strokeWidth="1.25" fill="#FFFFFF" fillOpacity="0.45">
          <rect x="256" y="132" width="22" height="22" rx="6" />
          <path d="M267 138v10M262 143h10" strokeLinecap="round" />

          <rect x="330" y="256" width="24" height="24" rx="7" />
          <path d="M337 268l4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />

          <circle cx="120" cy="96" r="5" />
          <circle cx="210" cy="264" r="4.5" />
          <circle cx="520" cy="316" r="5" />
        </g>

        {/* Fine Plus Motifs */}
        <g stroke="#0D9488" strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round">
          <path d="M182 44v10M177 49h10" />
          <path d="M294 82v8M290 86h8" />
          <path d="M560 264v10M555 269h10" />
        </g>
      </svg>

      {/* Left / Sidebar-Adjacent Subtle Botanical & Claim Card Blueprint */}
      <svg
        viewBox="0 0 360 440"
        fill="none"
        className="hidden md:block absolute top-1/4 left-56 w-[280px] h-auto"
      >
        <path
          d="M28 190 C70 110, 145 110, 178 188 C210 264, 130 330, 62 292 C10 262, 4 234, 28 190 Z"
          fill="#10B981"
          fillOpacity="0.06"
          stroke="#0D9488"
          strokeOpacity="0.12"
          strokeWidth="1.2"
        />
        <rect
          x="74"
          y="78"
          width="96"
          height="118"
          rx="16"
          transform="rotate(-8 74 78)"
          fill="#FFFFFF"
          fillOpacity="0.28"
          stroke="#0284C7"
          strokeOpacity="0.16"
          strokeWidth="1.2"
        />
        <path
          d="M96 112h48M98 130h34M100 148h42"
          stroke="#0284C7"
          strokeOpacity="0.18"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          cx="148"
          cy="168"
          r="10"
          fill="#10B981"
          fillOpacity="0.12"
          stroke="#059669"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />
        <path
          d="M144 168l3 3 5-6"
          stroke="#059669"
          strokeOpacity="0.35"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Bottom Wave Contours + Subtle ECG Heart-Pulse Line */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        className="absolute bottom-0 inset-x-0 w-full h-[180px] sm:h-[220px]"
      >
        <defs>
          <linearGradient id="cp-wave-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.09" />
            <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.09" />
          </linearGradient>
          <linearGradient id="cp-wave-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.08" />
            <stop offset="60%" stopColor="#14B8A6" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="cp-ecg-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0" />
            <stop offset="22%" stopColor="#0284C7" stopOpacity="0.22" />
            <stop offset="52%" stopColor="#0D9488" stopOpacity="0.28" />
            <stop offset="80%" stopColor="#6366F1" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M0 154 C260 108, 480 198, 760 142 C1020 90, 1240 168, 1440 120 L1440 240 L0 240 Z"
          fill="url(#cp-wave-1)"
        />
        <path
          d="M0 182 C310 218, 610 122, 920 176 C1160 216, 1320 150, 1440 170 L1440 240 L0 240 Z"
          fill="url(#cp-wave-2)"
        />

        {/* Delicate Heart-Pulse / ECG Ribbon */}
        <path
          d="M140 148 L360 148 L380 132 L396 164 L416 106 L434 176 L450 140 L466 148 L740 148 L758 136 L774 158 L792 114 L810 170 L824 142 L840 148 L1120 148 L1138 134 L1154 162 L1172 110 L1188 172 L1204 140 L1220 148 L1360 148"
          stroke="url(#cp-ecg-stroke)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Bottom-Right Subtle Healthcare Verification Emblem */}
      <svg
        viewBox="0 0 240 240"
        fill="none"
        className="hidden xl:block absolute bottom-12 right-10 w-44 h-44"
      >
        <path
          d="M120 26l64 26v52c0 46-27 84-64 102-37-18-64-56-64-102V52l64-26Z"
          fill="#FFFFFF"
          fillOpacity="0.22"
          stroke="#0D9488"
          strokeOpacity="0.16"
          strokeWidth="1.3"
        />
        <path
          d="M120 44l48 19v39c0 35-20 64-48 78-28-14-48-43-48-78V63l48-19Z"
          stroke="#0284C7"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d="M100 108h14l7-14 10 26 8-12h16"
          stroke="#0D9488"
          strokeOpacity="0.24"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
