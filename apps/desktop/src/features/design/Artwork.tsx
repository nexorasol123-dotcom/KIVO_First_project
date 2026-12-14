import { useId } from "react";
import { dateKey, months, monthCells, weekdays } from "./calendar";
import type { DesignDocument, DesignNode } from "./model";
const family = (n: DesignNode) =>
  `"${n.font}", "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif`;
function Month({ doc, n }: { doc: DesignDocument; n: DesignNode }) {
  const cells = monthCells(doc.year, n.month || 0, doc.monday),
    labels = weekdays[doc.language];
  const names = doc.monday ? [...labels.slice(1), labels[0]] : labels;
  const gap = n.gap || 0,
    cw = n.width / 7,
    ch = (n.height - n.fontSize * 2) / 7;
  return (
    <g fontFamily={family(n)} fontWeight={n.bold ? 700 : 400}>
      <text
        x={n.width / 2}
        y={n.fontSize}
        textAnchor="middle"
        fontSize={n.fontSize}
        fill={n.fill}
      >
        {n.text || months[doc.language][n.month || 0]}
      </text>
      {names.map((v, i) => (
        <text
          key={i}
          x={(i + 0.5) * cw}
          y={n.fontSize * 2}
          textAnchor="middle"
          fontSize={(n.dateSize || 16) * 0.85}
          fill={
            (i + (doc.monday ? 1 : 0)) % 7 === 0 ||
            (i + (doc.monday ? 1 : 0)) % 7 === 6
              ? doc.weekend
              : n.dateColor || "#293b49"
          }
        >
          {v}
        </text>
      ))}
      {cells.map((day, i) => {
        if (day === null) return null;
        const h = doc.holidays.find(
            (h) => h.date === dateKey(doc.year, n.month || 0, day),
          ),
          weekend =
            (i + (doc.monday ? 1 : 0)) % 7 === 0 ||
            (i + (doc.monday ? 1 : 0)) % 7 === 6;
        const x = ((i % 7) + 0.5) * cw,
          y = n.fontSize * 2 + ch * (Math.floor(i / 7) + 1);
        return (
          <g key={i}>
            <title>{h?.name || dateKey(doc.year, n.month || 0, day)}</title>
            {h && (
              <rect
                x={x - cw / 2 + gap}
                y={y - ch * 0.72}
                width={cw - 2 * gap}
                height={ch - gap}
                rx="3"
                fill={doc.holidayColor}
                opacity=".13"
              />
            )}
            <text
              x={x}
              y={y}
              textAnchor="middle"
              fontSize={n.dateSize || 16}
              fill={
                h
                  ? doc.holidayColor
                  : weekend
                    ? doc.weekend
                    : n.dateColor || "#293b49"
              }
            >
              {day}
              {h?.type === "poya" ? " ◦" : ""}
            </text>
          </g>
        );
      })}
    </g>
  );
}
export function DesignArtwork({
  doc,
  page = 0,
  fontCss = "",
  guides = false,
  grid = false,
}: {
  doc: DesignDocument;
  page?: number;
  fontCss?: string;
  guides?: boolean;
  grid?: boolean;
}) {
  const prefix = useId().replace(/:/g, "");
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={doc.width}
      height={doc.height}
      viewBox={`0 0 ${doc.width} ${doc.height}`}
      role="img"
      aria-label={doc.name}
    >
      <defs>
        {fontCss && <style>{fontCss}</style>}
        <linearGradient id={`${prefix}bg`} x2="1" y2="1">
          <stop stopColor={doc.background} />
          <stop offset="1" stopColor={doc.gradient || doc.background} />
        </linearGradient>
        <pattern
          id={`${prefix}grid`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M20 0H0V20"
            fill="none"
            stroke="#8075bd"
            strokeWidth=".8"
            opacity=".35"
          />
        </pattern>
        <filter
          id={`${prefix}shadow`}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
        >
          <feDropShadow
            dx="0"
            dy="14"
            stdDeviation="16"
            floodColor="#000000"
            floodOpacity=".4"
          />
        </filter>
        <filter
          id={`${prefix}glow`}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
        >
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width={doc.width} height={doc.height} fill={`url(#${prefix}bg)`} />
      {doc.pages[page]?.nodes.map((n) => {
        const p = `${prefix}-${n.id}`,
          cx = n.width / 2,
          cy = n.height / 2;
        return (
          <g
            key={n.id}
            data-edit-id={n.id}
            data-edit-kind="design"
            data-edit-anchor-x={cx}
            data-edit-anchor-y={cy}
            data-edit-locked={n.locked ? "true" : undefined}
            data-edit-hidden={n.hidden ? "true" : undefined}
            visibility={n.hidden ? "hidden" : undefined}
            opacity={n.opacity}
            transform={`translate(${n.x} ${n.y}) rotate(${n.rotation} ${cx} ${cy})`}
            filter={
              n.glow
                ? `url(#${prefix}glow)`
                : n.shadow
                  ? `url(#${prefix}shadow)`
                  : undefined
            }
          >
            <defs>
              <clipPath id={`${p}-crop`}>
                <rect width={n.width} height={n.height} rx={n.radius} />
              </clipPath>
              <filter id={`${p}-photo`} colorInterpolationFilters="sRGB">
                <feComponentTransfer>
                  {["R", "G", "B"].map((channel) => {
                    const C = `feFunc${channel}` as "feFuncR";
                    return (
                      <C
                        key={channel}
                        type="linear"
                        slope={(n.brightness ?? 1) * (n.contrast ?? 1)}
                        intercept={
                          (0.5 - 0.5 * (n.contrast ?? 1)) * (n.brightness ?? 1)
                        }
                      />
                    );
                  })}
                </feComponentTransfer>
                <feColorMatrix
                  type="saturate"
                  values={String(n.saturation ?? 1)}
                />
              </filter>
              <linearGradient id={p} x2="0.8" y2="1">
                <stop stopColor={n.fill} />
                <stop offset="1" stopColor={n.gradient || n.fill} />
              </linearGradient>
            </defs>
            {n.type === "text" ? (
              <text
                fill={n.fill}
                fontFamily={family(n)}
                fontSize={n.fontSize}
                fontWeight={n.bold ? 700 : 400}
                stroke={n.stroke}
                strokeWidth={n.strokeWidth}
                textAnchor={
                  n.textAlign === "center"
                    ? "middle"
                    : n.textAlign === "right"
                      ? "end"
                      : "start"
                }
                textDecoration={n.underline ? "underline" : undefined}
                style={{
                  letterSpacing: /[\u0d80-\u0dff\u0b80-\u0bff]/.test(
                    n.text || "",
                  )
                    ? 0
                    : n.tracking || 0,
                }}
              >
                {(n.text || "").split("\n").map((line, i) => (
                  <tspan
                    key={i}
                    x={
                      n.textAlign === "center"
                        ? n.width / 2
                        : n.textAlign === "right"
                          ? n.width
                          : 0
                    }
                    y={n.fontSize * (i * (n.lineHeight ?? 1.18) + 0.85)}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            ) : n.type === "month" ? (
              <Month doc={doc} n={n} />
            ) : n.type === "image" ? (
              n.src ? (
                <g clipPath={`url(#${p}-crop)`}>
                  <image
                    href={n.src}
                    width={n.width}
                    height={n.height}
                    preserveAspectRatio={
                      n.imageFit === "cover"
                        ? "xMidYMid slice"
                        : "xMidYMid meet"
                    }
                    transform={`translate(${n.flipX ? n.width : 0} ${n.flipY ? n.height : 0}) scale(${n.flipX ? -1 : 1} ${n.flipY ? -1 : 1})`}
                    filter={`url(#${p}-photo)`}
                  />
                </g>
              ) : (
                <g>
                  <rect
                    width={n.width}
                    height={n.height}
                    rx="20"
                    fill={n.fill}
                    opacity=".1"
                    stroke={n.stroke}
                    strokeDasharray="8 8"
                    strokeWidth="2"
                  />
                  <path
                    d={`M${cx - 30} ${cy}h60M${cx} ${cy - 30}v60`}
                    stroke={n.fill}
                    strokeWidth="3"
                  />
                  <text
                    x={cx}
                    y={cy + 65}
                    textAnchor="middle"
                    fontFamily={family(n)}
                    fontSize="20"
                    fill={n.fill}
                  >
                    Add photo / product
                  </text>
                </g>
              )
            ) : n.type === "ellipse" ? (
              <ellipse
                cx={cx}
                cy={cy}
                rx={cx}
                ry={cy}
                fill={`url(#${p})`}
                stroke={n.stroke}
                strokeWidth={n.strokeWidth}
              />
            ) : n.type === "badge" ? (
              <polygon
                points={Array.from({ length: 48 }, (_, i) => {
                  const a = (i * Math.PI) / 24,
                    r = i % 2 ? 0.86 : 1;
                  return `${cx + Math.cos(a) * cx * r},${cy + Math.sin(a) * cy * r}`;
                }).join(" ")}
                fill={`url(#${p})`}
                stroke={n.stroke}
                strokeWidth={n.strokeWidth}
              />
            ) : (
              <rect
                width={n.width}
                height={n.height}
                rx={n.radius}
                fill={`url(#${p})`}
                stroke={n.stroke}
                strokeWidth={n.strokeWidth}
              />
            )}
          </g>
        );
      })}
      {grid && (
        <rect
          width={doc.width}
          height={doc.height}
          fill={`url(#${prefix}grid)`}
          pointerEvents="none"
        />
      )}
      {guides && (
        <g
          fill="none"
          stroke="#d35090"
          strokeWidth="1.5"
          strokeDasharray="8 5"
          pointerEvents="none"
        >
          <rect
            x={(doc.margin * 96) / 25.4}
            y={((doc.margin + doc.binding) * 96) / 25.4}
            width={Math.max(1, doc.width - (2 * doc.margin * 96) / 25.4)}
            height={Math.max(
              1,
              doc.height - ((2 * doc.margin + doc.binding) * 96) / 25.4,
            )}
          />
          <path
            d={`M${doc.width / 2} 0V${doc.height}M0 ${doc.height / 2}H${doc.width}`}
          />
        </g>
      )}
    </svg>
  );
}
