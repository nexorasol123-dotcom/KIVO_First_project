import { useId } from "react";
import {
  formatCertificateDate,
  type CertificateFields,
  type CertificateTemplate,
} from "./model";
import {
  AwardSeal,
  RedSeal,
  PremiumDecoration,
  decorationPart,
} from "./PremiumDecoration";
import { applyLayout } from "./applyLayout";
import { sinhalaFonts, sinhalaTracking } from "./sinhala";

const sinhalaFamily = sinhalaFonts.sans;
const segmenter = new Intl.Segmenter("si", { granularity: "grapheme" });
const count = (text: string) => [...segmenter.segment(text)].length;
let measuringContext: CanvasRenderingContext2D | null | undefined;
function measure(text: string, size: number, family: string) {
  if (typeof document !== "undefined") {
    measuringContext ??= document.createElement("canvas").getContext("2d");
    if (measuringContext) {
      measuringContext.font = `${size}px ${family}`;
      return measuringContext.measureText(text).width;
    }
  }
  return count(text) * size * 0.65;
}
function fit(text: string, size: number, width: number, family: string) {
  return Math.min(
    size,
    (size * width) / Math.max(1, measure(text, size, family)),
  );
}
function paragraph(
  text: string,
  size: number,
  width: number,
  maxLines: number,
  family: string,
  exact = false,
) {
  let lines: string[] = [];
  const minimum = exact ? size : 10;
  for (; size >= minimum; size--) {
    lines = [];
    for (const block of text.split("\n")) {
      let line = "";
      for (const word of block.split(/\s+/).filter(Boolean)) {
        if (measure(word, size, family) > width) {
          if (line) lines.push(line);
          line = "";
          for (const { segment } of segmenter.segment(word)) {
            if (measure(line + segment, size, family) > width) {
              lines.push(line);
              line = "";
            }
            line += segment;
          }
        } else if (line && measure(`${line} ${word}`, size, family) > width) {
          lines.push(line);
          line = word;
        } else line = line ? `${line} ${word}` : word;
      }
      if (line) lines.push(line);
    }
    if (exact || lines.length <= maxLines) break;
  }
  return { lines, size: Math.max(minimum, size) };
}
export function CertificateArtwork({
  template,
  fields,
  label = "Certificate preview",
  fontCss = "",
}: {
  template: CertificateTemplate;
  fields: CertificateFields;
  label?: string;
  fontCss?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const portrait = template.orientation === "portrait";
  const w = portrait ? 848 : 1200;
  const h = portrait ? 1200 : 848;
  const si = fields.language === "si";
  const c = fields.accent;
  const selectedSinhala =
    fields.font === "abhaya" || (si && fields.font === "serif")
      ? sinhalaFonts.serif
      : sinhalaFamily;
  const useSinhalaFamily =
    si || fields.font === "abhaya" || fields.font === "sinhala";
  const bodyFont = useSinhalaFamily ? selectedSinhala : sinhalaFamily;
  const sinhalaSerif =
    useSinhalaFamily && selectedSinhala === sinhalaFonts.serif;
  const nameFont =
    fields.font === "sinhala" || fields.font === "abhaya"
      ? selectedSinhala
      : fields.font === "script"
        ? `Great Vibes, ${sinhalaFamily}`
        : fields.font === "serif"
          ? `Georgia, ${sinhalaFamily}`
          : `Arial, ${sinhalaFamily}`;
  const name = fields.recipient || (si ? "සහතිකලාභියාගේ නම" : "Recipient name");
  const org =
    fields.organization || (si ? "ඔබේ ආයතනයේ නම" : "YOUR INSTITUTION");
  const course =
    fields.course || (si ? "පාඨමාලාව / ජයග්‍රහණය" : "Course or achievement");
  const x = portrait
    ? 424
    : template.style === "regal"
      ? 720
      : template.style === "crimson"
        ? 665
        : 600;
  const headX = template.style === "onyx" ? 770 : x;
  const usable = portrait
    ? 660
    : template.style === "regal"
      ? 790
      : template.style === "crimson"
        ? 850
        : 940;
  const date = formatCertificateDate(fields.date, fields.language);
  const body = paragraph(
    fields.message,
    fields.layout.message?.fontSize || (si ? (sinhalaSerif ? 26 : 20) : 17),
    usable,
    portrait ? 7 : 4,
    bodyFont,
    Boolean(fields.layout.message?.fontSize),
  );
  const nameY = portrait ? 470 : 440;
  const courseY = portrait ? 552 : 613;
  const bodyY = portrait ? 625 : 496;
  const sigY = portrait ? 991 : 687;
  const leftX = portrait ? 224 : template.style === "regal" ? 485 : 340;
  const rightX = portrait ? 624 : template.style === "regal" ? 990 : 890;
  const headingFont = useSinhalaFamily
    ? selectedSinhala
    : fields.font === "sans"
      ? `Arial, ${sinhalaFamily}`
      : `Georgia, ${sinhalaFamily}`;
  const hasSecond = Boolean(fields.signatory2 || fields.signature2);
  const primaryX = portrait && !hasSecond ? leftX : rightX;
  const logoY = portrait ? 68 : template.style === "regal" ? 40 : 67;
  const artwork = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width={
        fields.paperWidth ? (fields.paperWidth / (portrait ? 210 : 297)) * w : w
      }
      height={
        fields.paperHeight
          ? (fields.paperHeight / (portrait ? 297 : 210)) * h
          : h
      }
      role="img"
      aria-label={label}
      data-language={fields.language}
      lang={fields.language}
      xmlLang={fields.language}
    >
      {fontCss && (
        <defs>
          <style>{fontCss}</style>
        </defs>
      )}
      <rect width={w} height={h} fill={template.background} />
      <PremiumDecoration
        template={template}
        color={c}
        id={id}
        omitSeal={!!fields.redSeal}
        layout={
          fields.redSeal
            ? {
                ...fields.layout,
                seal: { ...fields.layout.seal, hidden: true },
              }
            : fields.layout
        }
      />
      {fields.redSeal &&
        decorationPart(
          "seal",
          w / 2,
          h - 150,
          <RedSeal
            x={w / 2}
            y={h - 150}
            color={fields.sealColor || "#c9152c"}
          />,
        )}
      {!fields.redSeal &&
        template.style === "siyapatha" &&
        decorationPart(
          "seal",
          424,
          866,
          <AwardSeal x={424} y={866} color={c} id={id} red />,
        )}
      {template.style === "classic" && (
        <g fill="none" stroke={c}>
          <g
            data-element="frame"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={424}
          >
            <rect x="32" y="32" width="1136" height="784" strokeWidth="2" />
            <rect x="43" y="43" width="1114" height="762" strokeWidth=".8" />
          </g>
          {[
            [55, 55, 0],
            [1145, 55, 90],
            [1145, 793, 180],
            [55, 793, 270],
          ].map(([px, py, r], i) => (
            <g
              key={i}
              data-element={
                (
                  [
                    "cornerTopLeft",
                    "cornerTopRight",
                    "cornerBottomRight",
                    "cornerBottomLeft",
                  ] as const
                )[i]
              }
              data-kind="design"
              data-anchor-x={px}
              data-anchor-y={py}
              transform={`translate(${px} ${py}) rotate(${r})`}
            >
              <path
                d="M0 85V0H85M10 65V10H65M0 25Q25 25 25 0M0 45Q45 45 45 0"
                strokeWidth="2"
              />
              <path d="M8 8L30 30M24 32L32 24M35 12L12 35" />
            </g>
          ))}
        </g>
      )}
      {template.style === "modern" && (
        <>
          <g
            data-element="topPanel"
            data-kind="design"
            data-anchor-x={170}
            data-anchor-y={170}
          >
            <path d="M0 0H340L0 340Z" fill={c} />
            <path
              d="M0 85L255 0H320L0 320Z"
              fill={template.background}
              opacity=".14"
            />
          </g>
          <g
            data-element="bottomPanel"
            data-kind="design"
            data-anchor-x={1030}
            data-anchor-y={678}
          >
            <path d="M1200 848H860L1200 508Z" fill={c} />
            <path
              d="M1200 760L945 848H880L1200 528Z"
              fill={template.background}
              opacity=".13"
            />
          </g>
          <path
            data-element="frame"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={424}
            d="M380 42H1158V456M42 392V806H820"
            stroke={c}
            strokeWidth="1"
            fill="none"
            opacity=".4"
          />
        </>
      )}
      {template.style === "botanical" && (
        <>
          <rect
            data-element="frame"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={424}
            x="36"
            y="36"
            width="1128"
            height="776"
            fill="none"
            stroke={c}
            strokeWidth="1"
            opacity=".45"
          />
          {[false, true].map((m) => (
            <g
              key={String(m)}
              data-element={m ? "ornamentRight" : "ornamentLeft"}
              data-kind="design"
              data-anchor-x={m ? 1050 : 150}
              data-anchor-y={m ? 648 : 200}
              transform={m ? "translate(1200 848) rotate(180)" : ""}
              stroke={c}
              fill={c}
              opacity=".78"
            >
              <path
                d="M35 220V40H260M45 180V50H220"
                fill="none"
                strokeWidth="2"
              />
              <path
                d="M60 110L110 60L160 110L110 160Z"
                fill="none"
                strokeWidth="1"
              />
              <path
                d="M70 110L110 70L150 110L110 150Z"
                fill="none"
                stroke="#bca167"
              />
              <circle cx="110" cy="110" r="12" fill="#bca167" stroke="none" />
              {[0, 1, 2, 3].map((i) => (
                <path
                  key={i}
                  d="M0 -7L4 0L0 7L-4 0Z"
                  transform={`translate(${180 + i * 20} 45)`}
                  fill="#bca167"
                  stroke="none"
                />
              ))}
            </g>
          ))}
        </>
      )}
      {template.style === "minimal" && (
        <>
          <rect
            data-element="topPanel"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={8}
            width="1200"
            height="17"
            fill={c}
          />
          <rect
            data-element="bottomPanel"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={840}
            y="831"
            width="1200"
            height="17"
            fill={c}
          />
          <g
            data-element="ornamentRight"
            data-kind="design"
            data-anchor-x={1120}
            data-anchor-y={80}
          >
            <circle cx="1120" cy="80" r="210" fill={c} opacity=".045" />
            <circle
              cx="1120"
              cy="80"
              r="158"
              fill="none"
              stroke={c}
              opacity=".13"
            />
          </g>
          <path
            data-element="frame"
            data-kind="design"
            data-anchor-x={600}
            data-anchor-y={424}
            d="M70 120V70H220M980 778H1130V728"
            fill="none"
            stroke={c}
            strokeWidth="2"
          />
        </>
      )}
      <g
        textAnchor="middle"
        fontFamily={bodyFont}
        fill="#30383d"
        style={{
          fontKerning: "normal",
          fontVariantLigatures: "normal",
          fontFeatureSettings: "normal",
        }}
      >
        {fields.logo ? (
          <image
            data-element="logo"
            data-kind="image"
            data-anchor-x={headX}
            data-anchor-y={logoY + 37.5}
            href={fields.logo}
            x={headX - 47}
            y={portrait ? 68 : template.style === "regal" ? 40 : 67}
            width="94"
            height="75"
            preserveAspectRatio="xMidYMid meet"
          />
        ) : (
          <g
            data-element="logo"
            data-kind="image"
            data-anchor-x={headX}
            data-anchor-y={
              portrait ? 112 : template.style === "regal" ? 79 : 106
            }
            transform={`translate(${headX} ${portrait ? 112 : template.style === "regal" ? 79 : 106})`}
            fill="none"
            stroke={c}
          >
            <path
              d="M-23 -13Q-9 -21 0 -13Q9 -21 23 -13V14Q9 6 0 14Q-9 6 -23 14ZM0 -13V14"
              strokeWidth="2.3"
            />
            <path
              d="M-34 -22Q-55 8 -26 34M34 -22Q55 8 26 34"
              strokeWidth="1.4"
            />
            {[-1, 1].map((side) => (
              <g key={side} transform={`scale(${side} 1)`}>
                {[-15, 0, 15].map((py) => (
                  <path
                    key={py}
                    d={`M37 ${py}q-12 -12 -8 -21q12 5 8 21`}
                    fill={c}
                    stroke="none"
                    opacity=".6"
                  />
                ))}
              </g>
            ))}
          </g>
        )}
        <text
          data-element="organization"
          x={headX}
          y={
            portrait
              ? template.style === "sandalwood"
                ? 230
                : 211
              : template.style === "regal"
                ? 139
                : 169
          }
          fontSize={fit(
            org.toUpperCase(),
            si ? (sinhalaSerif ? 28 : 23) : 15,
            portrait ? 620 : template.style === "onyx" ? 680 : usable,
            bodyFont,
          )}
          fill={c}
          letterSpacing={sinhalaTracking(org, 2)}
        >
          {org.toUpperCase()}
        </text>
        <text
          data-element="heading"
          x={headX}
          y={portrait ? 294 : 267}
          fontFamily={headingFont}
          fontSize={fit(
            fields.heading,
            portrait
              ? si
                ? sinhalaSerif
                  ? 56
                  : 43
                : 39
              : si
                ? sinhalaSerif
                  ? 64
                  : 51
                : 55,
            portrait ? 660 : template.style === "onyx" ? 760 : usable,
            headingFont,
          )}
          letterSpacing={sinhalaTracking(fields.heading, 2)}
          fill={template.style === "regal" ? "#173d58" : c}
        >
          {fields.heading}
        </text>
        <text
          data-element="title"
          x={headX}
          y={portrait ? 340 : 312}
          fontSize={fit(
            fields.title,
            si ? 22 : 16,
            portrait ? 650 : template.style === "onyx" ? 700 : usable,
            bodyFont,
          )}
          letterSpacing={sinhalaTracking(fields.title, 2)}
        >
          {fields.title}
        </text>
        <path
          data-element="headingDivider"
          data-kind="design"
          data-anchor-x={headX}
          data-anchor-y={portrait ? 366 : 340}
          d={`M${headX - 80} ${portrait ? 366 : 340}h60m40 0h60`}
          stroke={c}
          strokeWidth=".8"
          opacity=".6"
        />
        <text
          data-element="presentation"
          x={x}
          y={portrait ? 404 : 358}
          fontSize={fit(fields.presentation, si ? 19 : 13, usable, bodyFont)}
          letterSpacing={sinhalaTracking(fields.presentation, 1.4)}
          fill="#777b80"
        >
          {fields.presentation}
        </text>
        <text
          data-element="recipient"
          x={x}
          y={nameY}
          fontFamily={nameFont}
          fontSize={fit(
            name,
            portrait ? 54 : fields.font === "script" ? 79 : si ? 53 : 64,
            usable,
            nameFont,
          )}
        >
          {name}
        </text>
        <path
          data-follow="recipient"
          data-element="recipientLine"
          data-kind="design"
          data-anchor-x={x}
          data-anchor-y={nameY + 21}
          d={`M${x - usable * 0.3} ${nameY + 21}h${usable * 0.6}`}
          stroke={c}
          strokeWidth=".8"
          opacity=".3"
        />
        {!portrait && (
          <text
            data-element="course"
            x={x}
            y={courseY}
            fontFamily={
              useSinhalaFamily ? bodyFont : `Georgia, ${sinhalaFamily}`
            }
            fontSize={fit(
              course,
              si ? 25 : 27,
              usable,
              useSinhalaFamily ? bodyFont : `Georgia, ${sinhalaFamily}`,
            )}
            fill={c}
          >
            {course}
          </text>
        )}
        {portrait && (
          <text
            data-element="course"
            x={x}
            y={courseY}
            fontFamily={
              useSinhalaFamily ? bodyFont : `Georgia, ${sinhalaFamily}`
            }
            fontSize={fit(
              course,
              si ? 28 : 31,
              usable,
              useSinhalaFamily ? bodyFont : `Georgia, ${sinhalaFamily}`,
            )}
            fill={c}
          >
            {course}
          </text>
        )}
        <text
          data-element="message"
          x={x}
          y={bodyY}
          fontSize={body.size}
          fill="#777b80"
        >
          {body.lines.map((line, i) => (
            <tspan
              key={i}
              x={x}
              dy={i ? body.size * (portrait ? 1.65 : 1.35) : 0}
            >
              {line}
            </tspan>
          ))}
        </text>
        {fields.signature && (
          <image
            data-element="signature"
            data-kind="image"
            data-anchor-x={primaryX}
            data-anchor-y={sigY - 51}
            href={fields.signature}
            x={primaryX - 85}
            y={sigY - 78}
            width="170"
            height="54"
            preserveAspectRatio="xMidYMid meet"
          />
        )}
        {fields.signature2 && (
          <image
            data-element="signature2"
            data-kind="image"
            data-anchor-x={leftX}
            data-anchor-y={sigY - 51}
            href={fields.signature2}
            x={leftX - 85}
            y={sigY - 78}
            width="170"
            height="54"
            preserveAspectRatio="xMidYMid meet"
          />
        )}
        <text
          data-element={
            hasSecond ? "signatory2" : portrait ? "signatory" : "date"
          }
          x={leftX}
          y={sigY}
          fontSize={fit(
            hasSecond
              ? fields.signatory2
              : !portrait
                ? date
                : fields.signatory ||
                  (si ? "අත්සන්කරුගේ නම" : "Signatory name"),
            si ? 18 : 19,
            portrait ? 270 : 310,
            bodyFont,
          )}
        >
          {hasSecond
            ? fields.signatory2
            : !portrait
              ? date
              : fields.signatory || (si ? "අත්සන්කරුගේ නම" : "Signatory name")}
        </text>
        <path
          data-follow={
            hasSecond ? "signatory2" : portrait ? "signatory" : "date"
          }
          data-element="leftSignatureLine"
          data-kind="design"
          data-anchor-x={leftX}
          data-anchor-y={sigY + 19}
          d={`M${leftX - 110} ${sigY + 19}h220`}
          stroke={c}
          opacity=".5"
        />
        <text
          data-element={hasSecond ? "role2" : portrait ? "role" : "dateLabel"}
          x={leftX}
          y={sigY + 48}
          fontSize={fit(
            hasSecond
              ? fields.role2
              : portrait
                ? fields.role
                : fields.dateLabel,
            si ? 15 : 10,
            280,
            bodyFont,
          )}
          letterSpacing={si ? 0 : 1}
        >
          {hasSecond ? fields.role2 : portrait ? fields.role : fields.dateLabel}
        </text>
        <text
          data-element={portrait && !hasSecond ? "date" : "signatory"}
          x={rightX}
          y={sigY}
          fontSize={fit(
            portrait
              ? hasSecond
                ? fields.signatory
                : date
              : fields.signatory || (si ? "අත්සන්කරුගේ නම" : "Signatory name"),
            si ? 18 : 19,
            portrait ? 270 : 310,
            bodyFont,
          )}
        >
          {portrait
            ? hasSecond
              ? fields.signatory
              : date
            : fields.signatory || (si ? "අත්සන්කරුගේ නම" : "Signatory name")}
        </text>
        <path
          data-follow={portrait && !hasSecond ? "date" : "signatory"}
          data-element="rightSignatureLine"
          data-kind="design"
          data-anchor-x={rightX}
          data-anchor-y={sigY + 19}
          d={`M${rightX - 110} ${sigY + 19}h220`}
          stroke={c}
          opacity=".5"
        />
        <text
          data-element={portrait && !hasSecond ? "dateLabel" : "role"}
          x={rightX}
          y={sigY + 48}
          fontSize={fit(
            portrait && !hasSecond ? fields.dateLabel : fields.role,
            si ? 15 : 10,
            280,
            bodyFont,
          )}
          letterSpacing={si ? 0 : 1}
        >
          {portrait && !hasSecond ? fields.dateLabel : fields.role}
        </text>
        {hasSecond && (
          <text
            data-element="date"
            x={x}
            y={portrait ? 1080 : 760}
            fontSize={si ? 14 : 11}
            fill="#777b80"
          >
            {date}
          </text>
        )}
        {hasSecond && (
          <text
            data-element="dateLabel"
            x={x}
            y={portrait ? 1105 : 781}
            fontSize={fit(fields.dateLabel, si ? 13 : 10, usable, bodyFont)}
            fill="#777b80"
          >
            {fields.dateLabel}
          </text>
        )}
        {!portrait &&
          ![
            "regal",
            "onyx",
            "crimson",
            "nelum",
            "sapphire",
            "araliya",
            "emerald",
          ].includes(template.style) && (
            <g
              data-element="seal"
              data-kind="design"
              data-anchor-x={610}
              data-anchor-y={697}
              transform="translate(610 697)"
              fill="none"
              stroke={c}
            >
              <circle r="32" opacity=".4" />
              <circle r="25" strokeWidth=".7" />
              {Array.from({ length: 18 }, (_, i) => (
                <path
                  key={i}
                  d="M0 -36Q-9 -40 -3 -48Q4 -42 0 -36"
                  transform={`rotate(${i * 20})`}
                  fill={c}
                  stroke="none"
                  opacity=".7"
                />
              ))}
              <path d="M-12 0L-3 9L14 -11" strokeWidth="2.5" />
            </g>
          )}
        <text
          data-element="footer"
          x={portrait ? 424 : x}
          y={portrait ? 1140 : hasSecond ? 804 : 774}
          fontSize={fit(fields.footer, si ? 13 : 10, usable, bodyFont)}
          fill="#8b8c8d"
        >
          {fields.footer}
        </text>
        <text
          data-element="serial"
          x={portrait ? 424 : x}
          y={portrait ? 1163 : hasSecond ? 823 : 802}
          fontSize="10"
          letterSpacing="1"
          fill="#8b8c8d"
        >
          {fields.serial}
        </text>
      </g>
    </svg>
  );
  return applyLayout(artwork, fields.layout);
}
