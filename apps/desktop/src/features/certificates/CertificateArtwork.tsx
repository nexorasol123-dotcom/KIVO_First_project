import type { CertificateFields, CertificateTemplate } from "./model";
export function CertificateArtwork({
  template,
  fields,
  label = "Certificate preview",
}: {
  template: CertificateTemplate;
  fields: CertificateFields;
  label?: string;
}) {
  const c = fields.accent;
  const name = fields.recipient || "Recipient name";
  const font =
    fields.font === "serif"
      ? "Georgia, Times New Roman, serif"
      : "Arial, sans-serif";
  const nameSize = Math.min(
    65,
    (850 / Math.max(1, Array.from(name).length)) * 1.7,
  );
  const organization = fields.organization || "YOUR INSTITUTION";
  const date = new Date(`${fields.date}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1200 848"
      width="1200"
      height="848"
      role="img"
      aria-label={label}
    >
      <rect width="1200" height="848" fill={template.background} />
      {template.style === "classic" && (
        <g fill="none" stroke={c}>
          <rect x="32" y="32" width="1136" height="784" strokeWidth="2" />
          <rect x="43" y="43" width="1114" height="762" strokeWidth=".8" />
          {[
            [55, 55, 0],
            [1145, 55, 90],
            [1145, 793, 180],
            [55, 793, 270],
          ].map(([x, y, r], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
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
          <path d="M0 0H340L0 340Z" fill={c} />
          <path
            d="M0 85L255 0H320L0 320Z"
            fill={template.background}
            opacity=".14"
          />
          <path d="M1200 848H860L1200 508Z" fill={c} />
          <path
            d="M1200 760L945 848H880L1200 528Z"
            fill={template.background}
            opacity=".13"
          />
          <path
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
            x="36"
            y="36"
            width="1128"
            height="776"
            fill="none"
            stroke={c}
            strokeWidth="1"
            opacity=".45"
          />
          {[false, true].map((mirror) => (
            <g
              key={String(mirror)}
              transform={mirror ? "translate(1200 848) rotate(180)" : ""}
              stroke={c}
              fill={c}
              opacity=".78"
            >
              <path d="M35 410Q150 200 300 45" fill="none" strokeWidth="2" />
              {Array.from({ length: 10 }, (_, i) => (
                <g
                  key={i}
                  transform={`translate(${53 + i * 23},${350 - i * 31}) rotate(-30)`}
                >
                  <path d="M0 0Q-65 -15 -36 -61Q-7 -48 0 0" opacity=".34" />
                  <path d="M0 0Q35 -58 62 -37Q49 -3 0 0" opacity=".57" />
                </g>
              ))}
            </g>
          ))}
        </>
      )}
      {template.style === "minimal" && (
        <>
          <rect x="0" width="1200" height="17" fill={c} />
          <rect x="0" y="831" width="1200" height="17" fill={c} />
          <circle cx="1120" cy="80" r="210" fill={c} opacity=".045" />
          <circle
            cx="1120"
            cy="80"
            r="158"
            fill="none"
            stroke={c}
            opacity=".13"
          />
          <path
            d="M70 120V70H220M980 778H1130V728"
            fill="none"
            stroke={c}
            strokeWidth="2"
          />
        </>
      )}
      <g textAnchor="middle" fontFamily="Arial, sans-serif" fill="#313b43">
        {fields.logo ? (
          <image
            href={fields.logo}
            x="551"
            y="75"
            width="98"
            height="70"
            preserveAspectRatio="xMidYMid meet"
          />
        ) : (
          <g transform="translate(600 108)" stroke={c} fill="none">
            <path
              d="M-20 -11L0 -23L20 -11L0 1ZM-20 -1L0 11L20 -1M-20 9L0 21L20 9"
              strokeWidth="3"
            />
            <circle r="37" strokeWidth=".8" opacity=".45" />
          </g>
        )}
        <text
          x="600"
          y="176"
          fontSize="15"
          letterSpacing="4"
          fill={c}
          textLength={organization.length > 45 ? 720 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {organization.toUpperCase()}
        </text>
        <text
          x="600"
          y="265"
          fontFamily={font}
          fontSize="58"
          letterSpacing={fields.font === "serif" ? "7" : "4"}
          fill={c}
        >
          CERTIFICATE
        </text>
        <text
          x="600"
          y="305"
          fontSize={fields.title.length > 30 ? "13" : "17"}
          letterSpacing="5"
        >
          {fields.title}
        </text>
        <path
          d="M480 337H565M635 337H720"
          stroke={c}
          strokeWidth=".8"
          opacity=".5"
        />
        <path d="M600 331L606 337L600 343L594 337Z" fill={c} />
        <text x="600" y="382" fontSize="14" letterSpacing="2" fill="#7a7e83">
          THIS CERTIFICATE IS PROUDLY PRESENTED TO
        </text>
        <text
          x="600"
          y="460"
          fontFamily={font}
          fontSize={nameSize}
          fill={template.style === "modern" ? c : "#30383e"}
          textLength={name.length > 45 ? 820 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {name}
        </text>
        <path d="M320 485H880" stroke={c} opacity=".25" />
        <text
          x="600"
          y="526"
          fontSize="15"
          fill="#7a7e83"
          textLength={fields.message.length > 95 ? 865 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {fields.message}
        </text>
        <text
          x="600"
          y="567"
          fontFamily={font}
          fontSize="26"
          fill={c}
          textLength={fields.course.length > 55 ? 825 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {fields.course || "Course or achievement"}
        </text>
        <text x="315" y="668" fontFamily={font} fontSize="21">
          {date}
        </text>
        <path d="M200 688H430" stroke={c} opacity=".45" />
        <text x="315" y="715" fontSize="10" letterSpacing="3" fill="#8b8c8d">
          DATE OF ISSUE
        </text>
        <text
          x="885"
          y="668"
          fontFamily={font}
          fontSize={fields.signatory.length > 25 ? 15 : 21}
        >
          {fields.signatory || "Signatory name"}
        </text>
        <path d="M770 688H1000" stroke={c} opacity=".45" />
        <text x="885" y="715" fontSize="10" letterSpacing="2" fill="#8b8c8d">
          {fields.role.toUpperCase()}
        </text>
        <g transform="translate(600 687)" fill="none" stroke={c}>
          <circle r="40" opacity=".3" />
          <circle r="33" strokeWidth=".7" />
          {Array.from({ length: 20 }, (_, i) => (
            <path
              key={i}
              d="M0 -43Q-12 -49 -4 -58Q5 -51 0 -43"
              transform={`rotate(${i * 18})`}
              fill={c}
              stroke="none"
              opacity=".75"
            />
          ))}
          <path d="M-15 0L-4 11L17 -13" strokeWidth="3" />
        </g>
        <text x="600" y="778" fontSize="10" letterSpacing="2" fill="#8b8c8d">
          {fields.serial}
        </text>
      </g>
    </svg>
  );
}
