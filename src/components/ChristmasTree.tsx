import styles from "./ChristmasTree.module.css";

const STAR = "M110 10 L114.5 23 L128 23 L117 31 L121 44 L110 36 L99 44 L103 31 L92 23 L105.5 23 Z";

/** [x, y, raio do brilho, atraso em segundos] */
const LIGHTS: [number, number, number, number][] = [
  [80, 105, 4.5, 0],
  [110, 111, 4.5, 0.6],
  [140, 103, 4.5, 1.2],
  [64, 157, 4.5, 0.3],
  [94, 166, 4.5, 1.5],
  [128, 165, 4.5, 0.9],
  [156, 154, 4.5, 0.2],
  [104, 70, 4, 1.8],
  [122, 84, 4, 0.7],
];

export function ChristmasTree({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 236" className={`${styles.tree} ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="tree-halo" cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#F4D9A0" stopOpacity=".5" />
          <stop offset="1" stopColor="#F4D9A0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tree-leaves" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22625C" />
          <stop offset="1" stopColor="#0A2B31" />
        </linearGradient>
        <linearGradient id="tree-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8E7C0" />
          <stop offset="1" stopColor="#B8915A" />
        </linearGradient>
        <filter id="tree-blur" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>

      <circle cx="110" cy="112" r="108" fill="url(#tree-halo)" />
      <rect x="102" y="198" width="16" height="18" fill="#3A2A1E" />
      <path
        d="M110 34 L166 108 L146 106 L182 156 L158 154 L198 204 L22 204 L62 154 L38 156 L74 106 L54 108 Z"
        fill="url(#tree-leaves)"
      />
      <path d="M110 34 L166 108 L146 106 L182 156 L158 154 L198 204 L110 204 Z" opacity=".2" />

      <g fill="none" stroke="url(#tree-gold)" strokeWidth="1.6">
        <path d="M70 100 Q110 122 150 98" />
        <path d="M52 150 Q110 178 168 148" />
        <path d="M34 196 Q110 222 186 194" opacity=".8" />
      </g>

      <g fill="#FFE2A6" filter="url(#tree-blur)">
        {LIGHTS.map(([cx, cy, r, wait]) => (
          <circle key={`${cx}-${cy}`} className={styles.light} cx={cx} cy={cy} r={r} style={{ animationDelay: `${wait}s` }} />
        ))}
      </g>
      <g fill="#FFF7E6">
        {LIGHTS.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.6} />
        ))}
      </g>

      <circle cx="88" cy="134" r="5" fill="#A8232E" />
      <circle cx="86.5" cy="132.5" r="1.4" fill="#FFF" opacity=".6" />
      <circle cx="140" cy="132" r="5" fill="url(#tree-gold)" />
      <circle cx="116" cy="186" r="5.5" fill="#A8232E" />
      <circle cx="114.5" cy="184.5" r="1.5" fill="#FFF" opacity=".6" />
      <circle cx="72" cy="184" r="5" fill="url(#tree-gold)" />

      <path d={STAR} fill="#FFE7B0" filter="url(#tree-blur)" opacity=".9" />
      <path d={STAR} fill="url(#tree-gold)" />

      <rect x="44" y="200" width="32" height="24" rx="2" fill="#A8232E" />
      <rect x="57" y="200" width="6" height="24" fill="#E3C48C" />
      <rect x="44" y="209" width="32" height="5" fill="#E3C48C" />
      <rect x="146" y="204" width="28" height="20" rx="2" fill="#16485A" />
      <rect x="157" y="204" width="6" height="20" fill="#E3C48C" />
      <rect x="146" y="211" width="28" height="5" fill="#E3C48C" />
    </svg>
  );
}
