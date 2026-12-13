import type { CertificateTemplate } from "./model";
export function AwardSeal({
  x,
  y,
  color,
  id,
  red = false,
}: {
  x: number;
  y: number;
  color: string;
  id: string;
  red?: boolean;
}) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const a = (i * Math.PI) / 48;
    const r = i % 2 ? 52 : 59;
    return `${Math.cos(a) * r},${Math.sin(a) * r}`;
  }).join(" ");
  return (
    <g transform={`translate(${x} ${y})`}>
      {!red && (
        <>
          <path d="M-32 27L-44 108L-12 88L5 109L15 35" fill={color} />
          <path d="M9 37L23 107L40 87L67 99L43 24" fill={`url(#${id}-gold)`} />
        </>
      )}
      <polygon points={points} fill={red ? "#b73140" : `url(#${id}-gold)`} />
      <circle
        r="45"
        fill={red ? "#be3b4a" : "#e4c578"}
        stroke={red ? "#d96270" : "#936a24"}
        strokeWidth="1.5"
      />
      <circle
        r="39"
        fill="none"
        stroke={red ? "#e18991" : "#f7e5ab"}
        strokeWidth="1"
      />
      <path
        d="M0 -26L7 -9L26 -8L12 5L17 24L0 14L-17 24L-12 5L-26 -8L-7 -9Z"
        fill={red ? "#f4cdcf" : "#886622"}
      />
    </g>
  );
}
export function PremiumDecoration({
  template: t,
  color: c,
  id,
}: {
  template: CertificateTemplate;
  color: string;
  id: string;
}) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2=".8">
          <stop stopColor="#795c23" />
          <stop offset=".22" stopColor="#c5a553" />
          <stop offset=".43" stopColor="#fff1b4" />
          <stop offset=".6" stopColor="#b28b36" />
          <stop offset=".82" stopColor="#ecd48d" />
          <stop offset="1" stopColor="#8f6e27" />
        </linearGradient>
        <linearGradient id={`${id}-navy`} x2="1" y2="1">
          <stop stopColor="#0e273b" />
          <stop offset="1" stopColor="#274e6d" />
        </linearGradient>
        <pattern
          id={`${id}-texture`}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M-6 0L6 12M0 -6L12 6M6 0L18 12"
            stroke="#fff"
            strokeWidth=".5"
            opacity=".09"
          />
          <path d="M0 0L12 12" stroke="#000" strokeWidth=".5" opacity=".15" />
        </pattern>
      </defs>
      {t.style === "onyx" && (
        <>
          <path d="M0 0H940L270 270L0 110Z" fill="#242424" />
          <path d="M0 0H940L270 270L0 110Z" fill={`url(#${id}-texture)`} />
          <path
            d="M0 105L270 260L940 0H978L270 285L0 132Z"
            fill={`url(#${id}-gold)`}
          />
          <path d="M817 848L1110 740L1200 789V848Z" fill="#282828" />
          <path
            d="M817 848L1110 740L1200 789V848Z"
            fill={`url(#${id}-texture)`}
          />
          <path
            d="M795 848L1110 729L1200 778V791L1110 745L835 848Z"
            fill={`url(#${id}-gold)`}
          />
          <AwardSeal x={166} y={325} color="#b78f39" id={id} />
        </>
      )}
      {t.style === "regal" && (
        <>
          <path d="M0 0H1200V163C915 75 640 271 0 221Z" fill="#dfe4e8" />
          <path
            d="M0 0H1200V145C900 55 655 255 0 192Z"
            fill={`url(#${id}-navy)`}
          />
          <path
            d="M680 164Q1030 31 1200 113V166Q1030 90 680 164Z"
            fill={`url(#${id}-gold)`}
          />
          <path
            d="M128 178V786L169 757L210 786V178Z"
            fill="#173c58"
            stroke={`url(#${id}-gold)`}
            strokeWidth="5"
          />
          <AwardSeal x={169} y={476} color="#193f5a" id={id} />
          <path d="M300 790H1150" stroke={c} strokeWidth=".8" opacity=".4" />
        </>
      )}
      {t.style === "crimson" && (
        <>
          <path d="M0 0H392L80 364L0 288Z" fill="#ad001c" />
          <path d="M0 0H232L0 270Z" fill="#e40d2b" />
          <path d="M0 124L225 0H315L0 362Z" fill="#cf0526" />
          <path d="M0 321L343 848H244L0 462Z" fill="#d40a2c" />
          <path d="M0 365L310 848H295L0 389Z" fill={`url(#${id}-gold)`} />
          <path d="M858 848L1200 465V848Z" fill="#ba0024" />
          <path d="M961 848L1200 595V693L1058 848Z" fill="#ed1235" />
          <path d="M874 848L1200 482V495L889 848Z" fill={`url(#${id}-gold)`} />
          <AwardSeal x={143} y={145} color="#b78b30" id={id} />
        </>
      )}
      {t.style === "siyapatha" && (
        <>
          <rect
            x="10"
            y="10"
            width="828"
            height="1180"
            rx="12"
            fill="#161915"
          />
          <rect
            x="24"
            y="24"
            width="800"
            height="1152"
            rx="100"
            fill={t.background}
          />
          <path
            d="M24 179Q98 69 300 24H365Q116 79 24 333Z"
            fill={`url(#${id}-gold)`}
          />
          <path
            d="M24 1099Q305 1227 824 1082V1117Q325 1232 24 1133Z"
            fill={`url(#${id}-gold)`}
          />
          <path
            d="M34 1108Q350 1192 815 1099"
            stroke="#e5cf8a"
            strokeWidth="2"
            fill="none"
          />
        </>
      )}
      {t.style === "chancellor" && (
        <>
          <rect
            x="28"
            y="28"
            width="792"
            height="1144"
            fill="none"
            stroke="#d9cba8"
          />
          <rect
            x="37"
            y="37"
            width="774"
            height="1126"
            fill="none"
            stroke="#e4dbbe"
            strokeWidth=".7"
          />
          {[false, true].map((mirror) => (
            <g
              key={String(mirror)}
              transform={mirror ? "translate(848 1200) rotate(180)" : ""}
              stroke={c}
              fill="none"
              opacity=".5"
            >
              <path d="M55 115V55H115M65 95V65H95" />
              <path d="M55 80Q80 80 80 55" />
            </g>
          ))}
          <AwardSeal x={143} y={897} color={c} id={id} red />
        </>
      )}
    </>
  );
}
