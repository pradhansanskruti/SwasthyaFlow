export function BackgroundGraphics() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Rich Soft Aurora Gradient Orbs */}
      <div className="absolute -top-24 right-4 w-[520px] h-[520px] rounded-full bg-sky-300/28 blur-3xl" />
      <div className="absolute top-1/4 left-44 w-[420px] h-[420px] rounded-full bg-emerald-300/22 blur-3xl" />
      <div className="absolute top-1/2 right-1/3 w-[360px] h-[360px] rounded-full bg-teal-200/20 blur-3xl" />
      <div className="absolute -bottom-24 right-1/5 w-[460px] h-[460px] rounded-full bg-indigo-200/25 blur-3xl" />

      {/* Sweeping Mid-Canvas Telemetry & Care Ribbons */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="cv-ribbon-1" x1="0%" y1="85%" x2="100%" y2="15%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.04" />
            <stop offset="38%" stopColor="#0EA5E9" stopOpacity="0.22" />
            <stop offset="72%" stopColor="#14B8A6" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="cv-ribbon-2" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.05" />
            <stop offset="45%" stopColor="#6366F1" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        <path
          d="M-60 760 C240 640, 420 460, 740 430 C1040 400, 1220 220, 1500 120"
          stroke="url(#cv-ribbon-1)"
          strokeWidth="2.2"
        />
        <path
          d="M-40 790 C270 675, 450 492, 765 462 C1065 432, 1255 258, 1510 162"
          stroke="url(#cv-ribbon-2)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
        <path
          d="M120 920 C420 770, 620 650, 930 610 C1190 576, 1340 480, 1500 410"
          stroke="url(#cv-ribbon-1)"
          strokeWidth="1.6"
          strokeDasharray="3 7"
        />

        {/* Geometric 4-Point Sparkles & Medical Crosses Scattered Along Ribbons */}
        <g fill="#0284C7" fillOpacity="0.24">
          <path d="M360 544l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" />
          <path d="M980 356l5 12 12 5-12 5-5 12-5-12-12-5 12-5 5-12Z" />
          <path d="M1240 218l3.5 8.5 8.5 3.5-8.5 3.5-3.5 8.5-3.5-8.5-8.5-3.5 8.5-3.5 3.5-8.5Z" />
        </g>
        <g fill="#0D9488" fillOpacity="0.22">
          <path d="M620 442l3.5 8.5 8.5 3.5-8.5 3.5-3.5 8.5-3.5-8.5-8.5-3.5 8.5-3.5 3.5-8.5Z" />
          <path d="M840 612l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" />
        </g>
      </svg>

      {/* Top-Right: ABDM Connected Care Constellation & Lotus-Cross Mandala */}
      <svg
        viewBox="0 0 680 560"
        fill="none"
        className="absolute -top-12 -right-14 w-[560px] sm:w-[680px] h-auto"
      >
        <defs>
          <linearGradient id="cv-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#0D9488" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id="cv-petal-fill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.14" />
          </linearGradient>
        </defs>

        {/* Concentric Orbital Rings */}
        <circle
          cx="480"
          cy="155"
          r="275"
          stroke="url(#cv-orbit-grad)"
          strokeWidth="1.4"
          strokeDasharray="7 8"
        />
        <circle
          cx="480"
          cy="155"
          r="212"
          stroke="url(#cv-orbit-grad)"
          strokeWidth="1.5"
        />
        <circle
          cx="480"
          cy="155"
          r="146"
          stroke="#0D9488"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="4 6"
        />
        <circle
          cx="480"
          cy="155"
          r="84"
          fill="#FFFFFF"
          fillOpacity="0.35"
          stroke="#0284C7"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />

        {/* Diagonal Lotus-Style Healthcare Mandala Petals */}
        <g transform="rotate(45 480 155)">
          <path
            d="M480 62c24 0 42 18 42 42v18h18c24 0 42 18 42 42s-18 42-42 42h-18v18c0 24-18 42-42 42s-42-18-42-42v-18h-18c-24 0-42-18-42-42s18-42 42-42h18v-18c0-24 18-42 42-42Z"
            fill="url(#cv-petal-fill)"
            stroke="#0D9488"
            strokeOpacity="0.18"
            strokeWidth="1.2"
          />
        </g>

        {/* Upright Soft Medical Clover Cross */}
        <path
          d="M480 66c24 0 42 18 42 42v20h20c24 0 42 18 42 42s-18 42-42 42h-20v20c0 24-18 42-42 42s-42-18-42-42v-20h-20c-24 0-42-18-42-42s18-42 42-42h20v-20c0-24 18-42 42-42Z"
          fill="url(#cv-petal-fill)"
          stroke="#0284C7"
          strokeOpacity="0.22"
          strokeWidth="1.35"
        />

        {/* Central Heart + Pulse Crest inside Mandala */}
        <path
          d="M480 185s-26-16-32-32c-5-12 3-25 16-25 7 0 13 4 16 9 3-5 9-9 16-9 13 0 21 13 16 25-6 16-32 32-32 32Z"
          fill="#0EA5E9"
          fillOpacity="0.14"
          stroke="#0284C7"
          strokeOpacity="0.34"
          strokeWidth="1.5"
        />
        <path
          d="M456 154h10l6-11 9 22 7-11h14"
          stroke="#059669"
          strokeOpacity="0.42"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Connected FHIR / ABDM Network Arcs */}
        <path
          d="M110 105 C215 62, 295 170, 385 130"
          stroke="#0284C7"
          strokeOpacity="0.28"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <path
          d="M196 296 C292 246, 355 304, 440 250"
          stroke="#10B981"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <path
          d="M320 412 C395 385, 455 340, 516 286"
          stroke="#6366F1"
          strokeOpacity="0.22"
          strokeWidth="1.4"
          strokeDasharray="4 6"
        />

        {/* Floating Illustrated Nodes along Orbit */}
        <g stroke="#0284C7" strokeOpacity="0.36" strokeWidth="1.4" fill="#FFFFFF" fillOpacity="0.72">
          {/* Hospital Cross Tile */}
          <rect x="260" y="138" width="32" height="32" rx="9" />
          <path d="M276 147v14M269 154h14" strokeLinecap="round" />

          {/* Verified Check Tile */}
          <rect x="336" y="274" width="34" height="34" rx="10" stroke="#059669" />
          <path
            d="M346 291l5 5 10-11"
            stroke="#059669"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Document Packet Tile */}
          <rect x="534" y="328" width="32" height="36" rx="8" stroke="#4F46E5" />
          <path d="M542 340h16M542 348h11M542 356h14" stroke="#4F46E5" strokeLinecap="round" />

          <circle cx="110" cy="105" r="7" />
          <circle cx="196" cy="296" r="6" stroke="#059669" />
          <circle cx="320" cy="412" r="6" stroke="#4F46E5" />
        </g>

        {/* Fine Decorative Medical Plus Cluster */}
        <g stroke="#0D9488" strokeOpacity="0.34" strokeWidth="1.8" strokeLinecap="round">
          <path d="M180 44v12M174 50h12" />
          <path d="M294 74v10M289 79h10" />
          <path d="M602 274v12M596 280h12" />
          <path d="M222 198v10M217 203h10" />
        </g>
      </svg>

      {/* Left / Sidebar-Adjacent Clinical Blueprint, Pill Capsule & Stethoscope Curve */}
      <svg
        viewBox="0 0 400 500"
        fill="none"
        className="hidden md:block absolute top-20 left-56 w-[320px] h-auto"
      >
        {/* Organic Botanical Leaf Backdrop */}
        <path
          d="M28 220 C76 120, 174 114, 212 204 C248 290, 152 372, 74 328 C12 292, 2 268, 28 220 Z"
          fill="#10B981"
          fillOpacity="0.10"
          stroke="#0D9488"
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />

        {/* Secondary Tilted Claim Document Sheet */}
        <rect
          x="104"
          y="72"
          width="112"
          height="140"
          rx="18"
          transform="rotate(7 104 72)"
          fill="#E0F2FE"
          fillOpacity="0.45"
          stroke="#0284C7"
          strokeOpacity="0.24"
          strokeWidth="1.3"
        />

        {/* Primary Clinical Claim Sheet Illustration */}
        <rect
          x="64"
          y="88"
          width="118"
          height="148"
          rx="18"
          transform="rotate(-7 64 88)"
          fill="#FFFFFF"
          fillOpacity="0.62"
          stroke="#0284C7"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <g transform="rotate(-7 64 88)">
          <rect x="82" y="108" width="22" height="22" rx="6" fill="#0EA5E9" fillOpacity="0.16" />
          <path
            d="M93 113v12M87 119h12"
            stroke="#0284C7"
            strokeOpacity="0.45"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M114 114h48M114 126h34M84 148h78M84 164h62M84 180h70"
            stroke="#0284C7"
            strokeOpacity="0.26"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle
            cx="154"
            cy="206"
            r="13"
            fill="#10B981"
            fillOpacity="0.20"
            stroke="#059669"
            strokeOpacity="0.36"
            strokeWidth="1.4"
          />
          <path
            d="M148 206l4 4 7-8"
            stroke="#059669"
            strokeOpacity="0.55"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Cute Tilted Medicine Capsule Illustration */}
        <g transform="translate(188, 294) rotate(-32)">
          <rect
            x="0"
            y="0"
            width="62"
            height="28"
            rx="14"
            fill="#FFFFFF"
            fillOpacity="0.65"
            stroke="#6366F1"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          <path
            d="M31 0h17a14 14 0 0 1 0 28H31V0Z"
            fill="#818CF8"
            fillOpacity="0.22"
          />
          <line x1="31" y1="0" x2="31" y2="28" stroke="#6366F1" strokeOpacity="0.26" strokeWidth="1.3" />
        </g>

        {/* Subtle Stethoscope / Care Curve */}
        <path
          d="M52 365 C52 418, 128 418, 128 365 C128 338, 166 338, 166 368 C166 408, 224 416, 246 382"
          stroke="#0D9488"
          strokeOpacity="0.26"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          cx="250"
          cy="376"
          r="9"
          fill="#FFFFFF"
          fillOpacity="0.65"
          stroke="#0D9488"
          strokeOpacity="0.34"
          strokeWidth="1.8"
        />
      </svg>

      {/* Mid-Right Molecular & FHIR Hexagonal Cluster */}
      <svg
        viewBox="0 0 280 340"
        fill="none"
        className="hidden lg:block absolute top-1/3 right-4 w-[240px] h-auto"
      >
        <g stroke="#0284C7" strokeOpacity="0.22" strokeWidth="1.4" fill="#FFFFFF" fillOpacity="0.35">
          <polygon points="140,36 178,58 178,102 140,124 102,102 102,58" />
          <polygon points="216,80 254,102 254,146 216,168 178,146 178,102" fill="#E0F2FE" fillOpacity="0.38" />
          <polygon points="140,124 178,146 178,190 140,212 102,190 102,146" fill="#D1FAE5" fillOpacity="0.34" />
          <polygon points="216,168 254,190 254,234 216,256 178,234 178,190" />
          <polygon points="140,212 178,234 178,278 140,300 102,278 102,234" fill="#EEF2FF" fillOpacity="0.36" />
        </g>
        <g fill="#0D9488" fillOpacity="0.34">
          <circle cx="140" cy="80" r="4.5" />
          <circle cx="216" cy="124" r="4.5" />
          <circle cx="140" cy="168" r="5" />
          <circle cx="216" cy="212" r="4" />
          <circle cx="140" cy="256" r="4.5" />
        </g>
        <path
          d="M140 80 L216 124 L140 168 L216 212 L140 256"
          stroke="#0D9488"
          strokeOpacity="0.24"
          strokeWidth="1.4"
          strokeDasharray="4 4"
        />
      </svg>

      {/* Bottom Panoramic Care Wave Landscape + Stylized Hospital Silhouette + ECG Trace */}
      <svg
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        fill="none"
        className="absolute bottom-0 inset-x-0 w-full h-[210px] sm:h-[250px]"
      >
        <defs>
          <linearGradient id="cv-wave-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="cv-wave-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#14B8A6" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id="cv-wave-3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.18" />
            <stop offset="50%" stopColor="#BAE6FD" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#C7D2FE" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="cv-ecg-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0" />
            <stop offset="18%" stopColor="#0284C7" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#0D9488" stopOpacity="0.42" />
            <stop offset="82%" stopColor="#6366F1" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Wave Layers */}
        <path
          d="M0 164 C240 106, 480 218, 760 150 C1040 84, 1240 182, 1440 124 L1440 280 L0 280 Z"
          fill="url(#cv-wave-1)"
        />
        <path
          d="M0 198 C310 238, 620 128, 930 186 C1180 232, 1330 162, 1440 184 L1440 280 L0 280 Z"
          fill="url(#cv-wave-2)"
        />
        <path
          d="M0 228 C360 194, 680 256, 1020 214 C1220 190, 1350 224, 1440 206 L1440 280 L0 280 Z"
          fill="url(#cv-wave-3)"
        />

        {/* Stylized Mini Hospital & Clinic Skyline on Bottom-Left */}
        <g transform="translate(285, 134)" opacity="0.55">
          <rect x="0" y="34" width="38" height="66" rx="6" fill="#FFFFFF" stroke="#0284C7" strokeOpacity="0.32" strokeWidth="1.2" />
          <rect x="42" y="14" width="54" height="86" rx="8" fill="#FFFFFF" stroke="#0284C7" strokeOpacity="0.36" strokeWidth="1.4" />
          <rect x="100" y="42" width="36" height="58" rx="6" fill="#FFFFFF" stroke="#0284C7" strokeOpacity="0.32" strokeWidth="1.2" />
          {/* Hospital Cross */}
          <path d="M69 26v14M62 33h14" stroke="#0D9488" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
          {/* Windows */}
          <g fill="#38BDF8" fillOpacity="0.28">
            <rect x="10" y="48" width="7" height="7" rx="1.5" />
            <rect x="21" y="48" width="7" height="7" rx="1.5" />
            <rect x="10" y="62" width="7" height="7" rx="1.5" />
            <rect x="21" y="62" width="7" height="7" rx="1.5" />
            <rect x="52" y="52" width="9" height="9" rx="2" />
            <rect x="65" y="52" width="9" height="9" rx="2" />
            <rect x="78" y="52" width="9" height="9" rx="2" />
            <rect x="52" y="68" width="9" height="9" rx="2" />
            <rect x="65" y="68" width="9" height="9" rx="2" />
            <rect x="78" y="68" width="9" height="9" rx="2" />
          </g>
        </g>

        {/* Crisp Heart-Pulse / ECG Ribbon */}
        <path
          d="M140 166 L360 166 L380 148 L396 184 L416 118 L434 198 L450 156 L466 166 L740 166 L758 152 L774 178 L792 126 L810 192 L824 158 L840 166 L1120 166 L1138 150 L1154 182 L1172 122 L1188 194 L1204 156 L1220 166 L1360 166"
          stroke="url(#cv-ecg-stroke)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Bottom-Right: Care Shield & Leaf Crest */}
      <svg
        viewBox="0 0 260 260"
        fill="none"
        className="hidden xl:block absolute bottom-10 right-8 w-48 h-48"
      >
        <path
          d="M130 24l72 28v58c0 50-30 92-72 112-42-20-72-62-72-112V52l72-28Z"
          fill="#FFFFFF"
          fillOpacity="0.44"
          stroke="#0D9488"
          strokeOpacity="0.28"
          strokeWidth="1.6"
        />
        <path
          d="M130 44l54 21v43c0 39-22 71-54 87-32-16-54-48-54-87V65l54-21Z"
          fill="#CCFBF1"
          fillOpacity="0.25"
          stroke="#0284C7"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <path
          d="M104 114h16l8-16 11 30 9-14h18"
          stroke="#0D9488"
          strokeOpacity="0.46"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Gentle Leaf Flourish beneath Crest */}
        <path
          d="M130 162c12-12 28-14 34-6-6 14-20 18-34 6Zm0 0c-12-12-28-14-34-6 6 14 20 18 34 6Z"
          fill="#10B981"
          fillOpacity="0.20"
          stroke="#059669"
          strokeOpacity="0.34"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
