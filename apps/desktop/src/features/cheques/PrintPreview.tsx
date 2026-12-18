import { useState } from "react";
import type { ChequeLayout } from "./model";
import type { PrintedLine } from "./pdf";
import { ChequePaper } from "./ChequePaper";
export function PrintPreview({
  layout,
  lines,
}: {
  layout: ChequeLayout;
  lines: PrintedLine[];
}) {
  const [onLeaf, setOnLeaf] = useState(true);
  const a4 = !onLeaf && layout.paper === "a4",
    w = a4 ? 210 : layout.width,
    h = a4 ? 297 : layout.height;
  return (
    <div>
      <div className="cheque-preview-tabs">
        <button aria-pressed={onLeaf} onClick={() => setOnLeaf(true)}>
          Filled cheque
        </button>
        <button aria-pressed={!onLeaf} onClick={() => setOnLeaf(false)}>
          Print overlay · paper view
        </button>
      </div>
      <div className="cheque-native-preview">
        <svg
          role="img"
          aria-label="Cheque print layout preview"
          viewBox={`0 0 ${w} ${h}`}
        >
          <rect width={w} height={h} fill="white" />
          {onLeaf && <ChequePaper layout={layout} />}
          <g
            transform={`translate(${a4 ? layout.feedX : 0} ${a4 ? layout.feedY : 0})`}
          >
            <g
              transform={
                !onLeaf && layout.rotate
                  ? `rotate(180 ${layout.width / 2} ${layout.height / 2})`
                  : undefined
              }
            >
              {lines.map((l, i) => (
                <text
                  key={i}
                  x={l.x + layout.offsetX}
                  y={l.y + layout.offsetY}
                  fontFamily="Arial, Helvetica, sans-serif"
                  fontSize={l.size / 2.834645669}
                  textLength={l.width}
                  lengthAdjust="spacingAndGlyphs"
                  fill="black"
                >
                  {l.text}
                </text>
              ))}
            </g>
          </g>
        </svg>
      </div>
      <small>
        Same text, measured widths and baseline positions as the PDF. The
        filled-cheque background is for reference; only the overlay is printed.
      </small>
    </div>
  );
}
