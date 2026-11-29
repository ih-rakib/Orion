type VisualKind =
  | "signals"
  | "radio"
  | "satellite"
  | "wind"
  | "orbit-debris"
  | "spectrum"
  | "nasa"
  | "stars"
  | "lightning"
  | "solar"
  | "fishing"
  | "truesize";

const visualKinds: Record<string, VisualKind> = {
  "gods-eye-view": "signals",
  "radio-garden": "radio",
  "zoom-earth": "satellite",
  windy: "wind",
  "stuff-in-space": "orbit-debris",
  "earth-nullschool": "wind",
  websdr: "spectrum",
  "nasa-eyes": "nasa",
  "stellarium-web": "stars",
  lightningmaps: "lightning",
  "solar-system-scope": "solar",
  "global-fishing-watch": "fishing",
  "true-size-of-countries": "truesize",
};

const livePreviewUrls: Record<string, string> = {
  // God's Eye View has no official hosted app yet; its official site is the
  // live preview/waitlist page, while GitHub remains only a source link.
  "gods-eye-view": "https://godseyeview.ai/",
};

const captions: Record<VisualKind, string> = {
  signals: "Official preview of the live globe — the hosted version is on waitlist, and the open-source app runs locally.",
  radio: "A planet-sized radio dial — every dot is a place broadcasting now.",
  satellite: "Earth from orbit, refreshed as weather satellites sweep past.",
  wind: "Forecast wind drawn as moving streams across the planet.",
  "orbit-debris": "Satellites, rocket bodies and debris circling Earth right now.",
  spectrum: "Real radio spectrum, tuned live from receivers around the world.",
  nasa: "NASA missions in 3D — Earth vital signs, spacecraft and deep-space contacts.",
  stars: "The sky above a chosen place, with planets and constellations named.",
  lightning: "Lightning strikes appearing on the map as storms fire.",
  solar: "Planets and stars in real-time positions, ready to explore in 3D.",
  fishing: "Vessel activity at sea, revealed by satellites and machine learning.",
  truesize: "Drag a country across the map and watch Mercator stretch it.",
};

const chips: Record<VisualKind, string[]> = {
  signals: ["AIRCRAFT", "SHIPS", "QUAKES"],
  radio: ["LIVE RADIO", "40,000+ STATIONS"],
  satellite: ["10-MIN SATELLITE", "STORMS", "FIRES"],
  wind: ["WIND", "WAVES", "FORECAST MODELS"],
  "orbit-debris": ["GPS", "DEBRIS", "SPACEX"],
  spectrum: ["SHORTWAVE", "LIVE TUNING"],
  nasa: ["CO₂", "OZONE", "SEA LEVEL", "DSN LIVE"],
  stars: ["YOUR SKY", "RISE + SET"],
  lightning: ["REAL TIME", "BLITZORTUNG"],
  solar: ["REAL TIME", "3D MODEL"],
  fishing: ["AIS + VMS", "2012 → NOW"],
  truesize: ["MERCATOR ×16.4", "EQUATOR ×1.01"],
};

function Globe({ cx = 320, cy = 180, r = 104 }: { cx?: number; cy?: number; r?: number }) {
  return (
    <g className="iv-globe">
      <circle cx={cx} cy={cy} r={r} />
      <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.34} />
      <ellipse cx={cx} cy={cy} rx={r * 0.42} ry={r} />
      <ellipse cx={cx} cy={cy} rx={r * 0.78} ry={r} />
      <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} />
    </g>
  );
}

function Scene({ kind }: { kind: VisualKind }) {
  if (kind === "nasa") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <Globe cx={292} cy={184} r={96} />
        <g className="iv-orbit iv-flow">
          <ellipse cx="292" cy="184" rx="190" ry="62" transform="rotate(-18 292 184)" />
          <ellipse cx="292" cy="184" rx="160" ry="110" transform="rotate(24 292 184)" />
          <ellipse cx="292" cy="184" rx="230" ry="44" transform="rotate(8 292 184)" />
        </g>
        <circle className="iv-sat" cx="470" cy="112" r="7" />
        <circle className="iv-sat" cx="150" cy="238" r="6" />
        <circle className="iv-sat" cx="392" cy="292" r="5" />
        <g className="iv-dsn">
          <path d="M92 318 Q292 250 492 318" />
          <path d="M150 318 Q292 272 434 318" />
          <circle cx="292" cy="318" r="5" />
        </g>
        <g className="iv-vitals">
          <rect x="486" y="74" width="112" height="30" rx="15" />
          <rect x="486" y="116" width="112" height="30" rx="15" />
          <rect x="486" y="158" width="112" height="30" rx="15" />
        </g>
      </svg>
    );
  }

  if (kind === "stars") {
    const stars = [
      [70, 60], [130, 110], [190, 70], [250, 130], [320, 80], [390, 120], [460, 70], [530, 120],
      [95, 170], [215, 185], [345, 175], [475, 190], [575, 80], [160, 230], [420, 235], [540, 225],
    ] as const;
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <path className="iv-horizon" d="M0 292 Q320 238 640 292 L640 360 L0 360 Z" />
        <g className="iv-stars">
          {stars.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 4 : 2.4} />)}
        </g>
        <polyline className="iv-constellation" points="130,110 250,130 320,80 390,120 475,190 540,225" />
        <circle className="iv-planet" cx="392" cy="120" r="10" />
        <circle className="iv-planet-ring" cx="392" cy="120" r="22" />
        <path className="iv-sky-grid" d="M80 300 Q320 120 560 300 M170 310 Q320 170 470 310" />
      </svg>
    );
  }

  if (kind === "lightning") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <g className="iv-map-grid">
          {Array.from({ length: 7 }, (_, i) => <line key={`v${i}`} x1={80 + i * 80} y1="36" x2={80 + i * 80} y2="324" />)}
          {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1="40" y1={60 + i * 60} x2="600" y2={60 + i * 60} />)}
        </g>
        <path className="iv-coast" d="M70 240 C150 190 190 250 270 205 C350 160 410 225 500 175 C545 150 575 165 600 150" />
        <g className="iv-strikes">
          <circle cx="205" cy="150" r="26" /><circle cx="205" cy="150" r="5" />
          <circle cx="430" cy="225" r="34" /><circle cx="430" cy="225" r="5" />
          <circle cx="520" cy="105" r="20" /><circle cx="520" cy="105" r="4" />
        </g>
        <polygon className="iv-bolt" points="332,72 292,176 326,176 282,282 386,150 344,150 386,72" />
      </svg>
    );
  }

  if (kind === "solar") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <g className="iv-orbits">
          <circle cx="320" cy="180" r="52" /><circle cx="320" cy="180" r="92" />
          <circle cx="320" cy="180" r="132" /><circle cx="320" cy="180" r="168" />
        </g>
        <circle className="iv-sun" cx="320" cy="180" r="24" />
        <circle className="iv-planet-dot" cx="372" cy="180" r="7" />
        <circle className="iv-planet-dot" cx="255" cy="118" r="10" />
        <circle className="iv-planet-dot" cx="438" cy="238" r="13" />
        <circle className="iv-planet-dot" cx="170" cy="250" r="9" />
        <path className="iv-comet" d="M520 70 Q455 105 420 150" />
      </svg>
    );
  }

  if (kind === "fishing") {
    const dots = Array.from({ length: 42 }, (_, i) => [70 + (i % 7) * 78 + ((i * 17) % 23), 70 + Math.floor(i / 7) * 42 + ((i * 11) % 17)] as const);
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <path className="iv-ocean-line" d="M30 260 C130 210 210 285 320 235 C430 185 510 255 610 205" />
        <path className="iv-ocean-line" d="M30 120 C150 80 250 145 370 105 C470 72 540 120 610 95" />
        <g className="iv-heat">
          {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 5 === 0 ? 9 : 5} />)}
        </g>
        <polyline className="iv-track" points="90,285 190,235 285,260 390,190 505,215 575,150" />
        <circle className="iv-vessel" cx="390" cy="190" r="8" />
      </svg>
    );
  }

  if (kind === "truesize") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <g className="iv-mercator">
          {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={60 + i * 65} y1="30" x2={60 + i * 65} y2="330" />)}
          {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="35" y1={45 + i * 55} x2="605" y2={45 + i * 55} />)}
        </g>
        <polygon className="iv-country iv-country-north" points="150,70 245,55 285,105 235,150 155,140 125,100" />
        <polygon className="iv-country iv-country-equator" points="385,205 445,198 465,228 430,252 390,240 375,220" />
        <path className="iv-drag-arrow" d="M270 128 C330 160 355 185 382 205" />
        <circle className="iv-drag-dot" cx="382" cy="205" r="6" />
      </svg>
    );
  }

  if (kind === "spectrum") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <g className="iv-waterfall">
          {Array.from({ length: 28 }, (_, i) => {
            const h = 70 + ((i * 37) % 150);
            return <rect key={i} x={52 + i * 19} y={300 - h} width="11" height={h} rx="3" />;
          })}
        </g>
        <line className="iv-tune" x1="382" y1="42" x2="382" y2="318" />
        <path className="iv-wave" d="M45 88 C120 55 175 118 250 86 C325 54 380 116 455 84 C515 60 560 82 600 70" />
      </svg>
    );
  }

  if (kind === "satellite") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <rect className="iv-sat-frame" x="58" y="42" width="524" height="276" rx="18" />
        <path className="iv-cloud" d="M120 230 C190 150 285 255 360 170 C430 92 520 150 555 105" />
        <path className="iv-cloud" d="M105 285 C210 225 300 300 410 235 C470 200 525 225 560 200" />
        <g className="iv-storm">
          <circle cx="430" cy="150" r="48" /><circle cx="430" cy="150" r="28" /><circle cx="430" cy="150" r="7" />
        </g>
        <circle className="iv-fire" cx="190" cy="245" r="8" />
        <circle className="iv-fire" cx="230" cy="225" r="5" />
      </svg>
    );
  }

  if (kind === "radio") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <Globe />
        <g className="iv-radio-dots">
          <circle cx="250" cy="135" r="7" /><circle cx="330" cy="105" r="6" /><circle cx="405" cy="170" r="8" />
          <circle cx="285" cy="225" r="6" /><circle cx="370" cy="250" r="5" /><circle cx="215" cy="190" r="5" />
        </g>
        <g className="iv-radio-waves">
          <path d="M405 170 m-28 0 a28 28 0 0 1 56 0" />
          <path d="M405 170 m-48 0 a48 48 0 0 1 96 0" />
        </g>
      </svg>
    );
  }

  if (kind === "orbit-debris") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <Globe r={62} />
        <g className="iv-debris-orbits">
          <circle cx="320" cy="180" r="96" /><circle cx="320" cy="180" r="132" /><circle cx="320" cy="180" r="166" />
        </g>
        <g className="iv-debris">
          {Array.from({ length: 26 }, (_, i) => {
            const a = (i / 26) * Math.PI * 2;
            const r = 96 + (i % 3) * 34;
            return <circle key={i} cx={320 + Math.cos(a) * r} cy={180 + Math.sin(a) * r * 0.72} r={i % 5 === 0 ? 5 : 3} />;
          })}
        </g>
      </svg>
    );
  }

  if (kind === "wind") {
    return (
      <svg viewBox="0 0 640 360" aria-hidden="true">
        <Globe r={112} />
        <g className="iv-wind-lines iv-flow">
          <path d="M120 130 C220 95 300 150 410 110 C470 88 520 105 560 90" />
          <path d="M105 190 C215 160 315 215 430 175 C490 155 535 170 575 155" />
          <path d="M135 250 C235 220 330 270 445 232 C500 214 540 228 575 218" />
          <path d="M230 90 C285 150 285 220 235 285" />
          <path d="M405 85 C360 150 365 225 420 282" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 640 360" aria-hidden="true">
      <Globe />
      <g className="iv-signal-arcs iv-flow">
        <path d="M205 130 Q320 55 440 130" />
        <path d="M190 245 Q320 315 455 240" />
        <path d="M250 95 Q330 180 250 270" />
      </g>
      <g className="iv-signal-dots">
        <circle cx="250" cy="135" r="7" /><circle cx="405" cy="150" r="6" />
        <circle cx="330" cy="235" r="7" /><circle cx="455" cy="240" r="5" />
      </g>
    </svg>
  );
}

export function InterestingVisual({
  slug,
  title,
  accent,
  symbol,
  liveUrl,
  compact = false,
}: {
  slug: string;
  title: string;
  accent: string;
  symbol: string;
  liveUrl?: string;
  compact?: boolean;
}) {
  const kind = visualKinds[slug] ?? "signals";
  const previewUrl = livePreviewUrls[slug] ?? liveUrl;

  if (compact) {
    return (
      <span className={`interesting-visual interesting-visual-compact accent-${accent}`} role="img" aria-label={`${title} visual preview`}>
        <Scene kind={kind} />
        <span className="interesting-visual-symbol" aria-hidden="true">{symbol}</span>
      </span>
    );
  }

  return (
    <section className={`interesting-visual-panel accent-${accent}`} id="see-it" aria-label={`${title} visual preview`}>
      <div className="interesting-visual-copy">
        <p className="eyebrow">SEE IT</p>
        <h2>{title}, visualized.</h2>
        <p>{captions[kind]}</p>
        <div className="interesting-visual-chips" aria-hidden="true">
          {chips[kind].map((chip) => <span key={chip}>{chip}</span>)}
        </div>
        {previewUrl ? (
          <a className="button-primary interesting-visual-live" href={previewUrl} target="_blank" rel="noopener noreferrer">
            Open live preview <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
      <div className="interesting-visual" role="img" aria-label={`${title} visual preview`}>
        <Scene kind={kind} />
        <span className="interesting-visual-symbol" aria-hidden="true">{symbol}</span>
      </div>
    </section>
  );
}
