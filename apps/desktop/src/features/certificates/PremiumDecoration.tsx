import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import type { CertificateTemplate } from "./model";
import type { CertificateLayout, ElementId } from "./layout";
import { applyLayout } from "./applyLayout";
export function decorationPart(
  name: ElementId,
  x: number,
  y: number,
  children: ReactNode,
) {
  return (
    <g
      key={name}
      data-element={name}
      data-kind="design"
      data-anchor-x={x}
      data-anchor-y={y}
    >
      {children}
    </g>
  );
}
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
    const a = (i * Math.PI) / 48,
      r = i % 2 ? 52 : 59;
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
      <circle r="39" fill="none" stroke={red ? "#e18991" : "#f7e5ab"} />
      <path
        d="M0 -26L7 -9L26 -8L12 5L17 24L0 14L-17 24L-12 5L-26 -8L-7 -9Z"
        fill={red ? "#f4cdcf" : "#886622"}
      />
    </g>
  );
}
function Lotus({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      fill="none"
      stroke={color}
      strokeWidth="1.6"
    >
      {[-65, -40, -20, 0, 20, 40, 65].map((a) => (
        <path
          key={a}
          d="M0 28Q-30 -5 0 -55Q30 -5 0 28Z"
          transform={`rotate(${a})`}
          fill={color}
          fillOpacity=".045"
        />
      ))}
      <path d="M-63 30Q0 65 63 30M-53 40Q0 68 53 40" />
    </g>
  );
}
export function PremiumDecoration({
  template: t,
  color: c,
  id,
  layout = {},
  omitSeal = false,
}: {
  template: CertificateTemplate;
  color: string;
  id: string;
  layout?: CertificateLayout;
  omitSeal?: boolean;
}) {
  const art = (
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
          {decorationPart(
            "topPanel",
            489,
            142,
            <>
              <path d="M0 0H940L270 270L0 110Z" fill="#242424" />
              <path d="M0 0H940L270 270L0 110Z" fill={`url(#${id}-texture)`} />
              <path
                d="M0 105L270 260L940 0H978L270 285L0 132Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "bottomPanel",
            998,
            788,
            <>
              <path d="M817 848L1110 740L1200 789V848Z" fill="#282828" />
              <path
                d="M817 848L1110 740L1200 789V848Z"
                fill={`url(#${id}-texture)`}
              />
              <path
                d="M795 848L1110 729L1200 778V791L1110 745L835 848Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "seal",
            166,
            325,
            <AwardSeal x={166} y={325} color="#b78f39" id={id} />,
          )}
        </>
      )}
      {t.style === "regal" && (
        <>
          {decorationPart(
            "topPanel",
            600,
            110,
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
            </>,
          )}
          {decorationPart(
            "ribbon",
            169,
            482,
            <path
              d="M128 178V786L169 757L210 786V178Z"
              fill="#173c58"
              stroke={`url(#${id}-gold)`}
              strokeWidth="5"
            />,
          )}
          {decorationPart(
            "seal",
            169,
            476,
            <AwardSeal x={169} y={476} color="#193f5a" id={id} />,
          )}
          {decorationPart(
            "divider",
            725,
            790,
            <path d="M300 790H1150" stroke={c} strokeWidth=".8" opacity=".4" />,
          )}
        </>
      )}
      {t.style === "crimson" && (
        <>
          {decorationPart(
            "topPanel",
            196,
            182,
            <>
              <path d="M0 0H392L80 364L0 288Z" fill="#ad001c" />
              <path d="M0 0H232L0 270Z" fill="#e40d2b" />
              <path d="M0 124L225 0H315L0 362Z" fill="#cf0526" />
            </>,
          )}
          {decorationPart(
            "ornamentLeft",
            171,
            584,
            <>
              <path d="M0 321L343 848H244L0 462Z" fill="#d40a2c" />
              <path d="M0 365L310 848H295L0 389Z" fill={`url(#${id}-gold)`} />
            </>,
          )}
          {decorationPart(
            "bottomPanel",
            1029,
            657,
            <>
              <path d="M858 848L1200 465V848Z" fill="#ba0024" />
              <path d="M961 848L1200 595V693L1058 848Z" fill="#ed1235" />
              <path
                d="M874 848L1200 482V495L889 848Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "seal",
            143,
            145,
            <AwardSeal x={143} y={145} color="#b78b30" id={id} />,
          )}
        </>
      )}
      {t.style === "siyapatha" && (
        <>
          {decorationPart(
            "frame",
            424,
            600,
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
            </>,
          )}
          {decorationPart(
            "topPanel",
            194,
            178,
            <path
              d="M24 179Q98 69 300 24H365Q116 79 24 333Z"
              fill={`url(#${id}-gold)`}
            />,
          )}
          {decorationPart(
            "bottomPanel",
            424,
            1157,
            <>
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
            </>,
          )}
        </>
      )}
      {t.style === "chancellor" && (
        <>
          {decorationPart(
            "frame",
            424,
            600,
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
            </>,
          )}
          {[false, true].map((m) =>
            decorationPart(
              m ? "cornerBottomRight" : "cornerTopLeft",
              m ? 763 : 85,
              m ? 1115 : 85,
              <g
                transform={m ? "translate(848 1200) rotate(180)" : ""}
                stroke={c}
                fill="none"
                opacity=".5"
              >
                <path d="M55 115V55H115M65 95V65H95" />
                <path d="M55 80Q80 80 80 55" />
              </g>,
            ),
          )}
          {decorationPart(
            "seal",
            143,
            897,
            <AwardSeal x={143} y={897} color={c} id={id} red />,
          )}
        </>
      )}
      {t.style === "nelum" && (
        <>
          {decorationPart(
            "frame",
            600,
            424,
            <g fill="none" stroke={c}>
              <rect x="32" y="32" width="1136" height="784" strokeWidth="2" />
              <rect x="44" y="44" width="1112" height="760" strokeWidth=".6" />
              <path d="M65 135V65H225M975 783H1135V713" strokeWidth="2" />
            </g>,
          )}
          {decorationPart(
            "ornamentLeft",
            142,
            146,
            <Lotus x={142} y={146} color={c} />,
          )}
          {decorationPart(
            "ornamentRight",
            1058,
            702,
            <g transform="rotate(180 1058 702)">
              <Lotus x={1058} y={702} color={c} />
            </g>,
          )}
          {decorationPart(
            "divider",
            600,
            758,
            <g stroke={c} opacity=".4">
              <path d="M410 758H540M660 758H790" />
              <circle cx="600" cy="758" r="4" fill={c} />
            </g>,
          )}
        </>
      )}
      {t.style === "sapphire" && (
        <>
          {decorationPart(
            "topPanel",
            600,
            65,
            <>
              <path d="M0 0H1200V72L330 112L0 65Z" fill="#18344d" />
              <path
                d="M0 64L330 111L1200 71V82L330 124L0 77Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "bottomPanel",
            600,
            827,
            <>
              <path d="M0 842L850 816L1200 838V848H0Z" fill="#18344d" />
              <path
                d="M0 834L850 808L1200 830V838L850 816L0 842Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "frame",
            600,
            428,
            <rect
              x="35"
              y="144"
              width="1130"
              height="567"
              rx="2"
              fill="none"
              stroke={c}
              strokeWidth=".7"
              opacity=".5"
            />,
          )}
          {decorationPart(
            "seal",
            110,
            600,
            <AwardSeal x={110} y={600} color="#18344d" id={id} />,
          )}
        </>
      )}
      {t.style === "araliya" && (
        <>
          {decorationPart(
            "topPanel",
            600,
            8,
            <rect width="1200" height="16" fill={c} />,
          )}
          {decorationPart(
            "bottomPanel",
            600,
            840,
            <rect y="832" width="1200" height="16" fill={c} />,
          )}
          {decorationPart(
            "ornamentLeft",
            120,
            140,
            <g opacity=".55">
              <Lotus x={120} y={140} color={c} />
              <circle
                cx="120"
                cy="140"
                r="108"
                stroke={c}
                strokeWidth=".5"
                fill="none"
                opacity=".3"
              />
            </g>,
          )}
          {decorationPart(
            "ornamentRight",
            1080,
            708,
            <g opacity=".55">
              <Lotus x={1080} y={708} color={c} />
              <circle
                cx="1080"
                cy="708"
                r="108"
                stroke={c}
                strokeWidth=".5"
                fill="none"
                opacity=".3"
              />
            </g>,
          )}
          {decorationPart(
            "frame",
            600,
            424,
            <path
              d="M48 220V48H300M900 800H1152V628M1080 48H1152V120M48 728V800H120"
              fill="none"
              stroke={c}
              strokeWidth="1.3"
            />,
          )}
        </>
      )}
      {t.style === "sandalwood" && (
        <>
          {decorationPart(
            "topPanel",
            424,
            85,
            <>
              <path d="M0 0H848V142Q424 225 0 142Z" fill="#702c39" />
              <path
                d="M0 142Q424 225 848 142V155Q424 238 0 155Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "bottomPanel",
            424,
            1188,
            <rect y="1182" width="848" height="18" fill="#702c39" />,
          )}
          {decorationPart(
            "frame",
            424,
            600,
            <g stroke={c} fill="none">
              <rect x="28" y="28" width="792" height="1144" strokeWidth="1.2" />
              <rect x="38" y="38" width="772" height="1124" strokeWidth=".5" />
            </g>,
          )}
          {decorationPart(
            "seal",
            424,
            866,
            <AwardSeal x={424} y={866} color="#702c39" id={id} />,
          )}
        </>
      )}
      {t.style === "emerald" && (
        <>
          {decorationPart(
            "frame",
            600,
            424,
            <g fill="none" stroke={c}>
              <rect x="38" y="38" width="1124" height="772" strokeWidth="2" />
              <rect x="49" y="49" width="1102" height="750" strokeWidth=".6" />
            </g>,
          )}
          {decorationPart(
            "topPanel",
            90,
            90,
            <>
              <path d="M0 0H190L0 190Z" fill="#224c3f" />
              <path d="M0 190L190 0H205L0 205Z" fill={`url(#${id}-gold)`} />
            </>,
          )}
          {decorationPart(
            "bottomPanel",
            1110,
            758,
            <>
              <path d="M1200 848H1010L1200 658Z" fill="#224c3f" />
              <path
                d="M1200 658L1010 848H995L1200 643Z"
                fill={`url(#${id}-gold)`}
              />
            </>,
          )}
          {decorationPart(
            "ornamentLeft",
            120,
            300,
            <g stroke={c} fill={c} opacity=".16">
              <path d="M85 400Q130 300 100 210" fill="none" strokeWidth="2" />
              {[0, 1, 2, 3].map((i) => (
                <path
                  key={i}
                  d={`M${100 + i * 2} ${250 + i * 32}q-50 -30 -48 -65q49 15 48 65q37 -46 62 -30q-7 34 -62 30`}
                />
              ))}
            </g>,
          )}
        </>
      )}
    </>
  );
  function omit(node: ReactNode): ReactNode {
    if (
      !isValidElement<{ children?: ReactNode; "data-element"?: string }>(node)
    )
      return node;
    if (node.props["data-element"] === "seal") return null;
    return cloneElement(node, {}, Children.map(node.props.children, omit));
  }
  return applyLayout(omitSeal ? omit(art) : art, layout);
}

export function RedSeal({
  x,
  y,
  color,
}: {
  x: number;
  y: number;
  color: string;
}) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const a = (i * Math.PI) / 48,
      r = i % 2 ? 53 : 61;
    return `${Math.cos(a) * r},${Math.sin(a) * r}`;
  }).join(" ");
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={points} fill={color} />
      <circle r="48" fill="none" stroke="#bfa15c" strokeWidth="3" />
      <circle r="36" fill="none" stroke="#bfa15c" strokeWidth="1.5" />
      {Array.from({ length: 24 }, (_, i) => (
        <path
          key={i}
          d="M0 -3L1 -1L3 -1L1 1L2 3L0 2L-2 3L-1 1L-3 -1L-1 -1Z"
          fill="#d6bd79"
          transform={`rotate(${i * 15}) translate(0 -42)`}
        />
      ))}
    </g>
  );
}
