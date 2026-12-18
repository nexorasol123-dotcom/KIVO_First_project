import type { ChequeLayout } from "./model";

export const bankColours: Record<string, string> = {
  "Sampath Bank": "#c67e36",
  "Bank of Ceylon": "#227c63",
  "Commercial Bank": "#2577a8",
  "NDB Bank": "#b75b63",
  "Seylan Bank": "#678ca5",
};
export function ChequePaper({ layout }: { layout: ChequeLayout }) {
  const c = bankColours[layout.bank] || "#9d914d",
    f = layout.fields;
  return (
    <g pointerEvents="none" aria-hidden="true">
      <rect width={layout.width} height={layout.height} fill="#fffef9" />
      <rect
        y="18"
        width={layout.width}
        height={layout.height - 34}
        fill={c}
        fillOpacity=".07"
      />
      <rect x="4" y="5" width="2" height="9" rx="1" fill={c} />
      <text x="9" y="9" fontSize="4" fontWeight="bold" fill={c}>
        {layout.bank}
      </text>
      <text x="9" y="13" fontSize="1.9" fill="#777">
        ILLUSTRATED LAYOUT · PREVIEW ONLY
      </text>
      <text x={f.date.x - 8} y={f.date.y} fontSize="2" fill="#777">
        Date
      </text>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <rect
            x={f.date.x + i * layout.dateSpacing - 0.7}
            y={f.date.y - 4.4}
            width={layout.dateSpacing}
            height="6"
            fill="none"
            stroke="#a2afa4"
            strokeWidth=".16"
          />
          <text
            x={f.date.x + i * layout.dateSpacing}
            y={f.date.y + 4}
            fontSize="1.8"
            fill="#819184"
          >
            {"DDMMYYYY"[i]}
          </text>
        </g>
      ))}
      <text x="3" y={f.payee.y} fontSize="2" fill="#7c897e">
        Pay
      </text>
      <line
        x1={f.payee.x}
        x2={layout.width - 7}
        y1={f.payee.y + 1.5}
        y2={f.payee.y + 1.5}
        stroke="#a3afa4"
        strokeWidth=".2"
      />
      <text x="3" y={f.words.y - 4} fontSize="2" fill="#7c897e">
        Rupees
      </text>
      {[0, f.words.lineGap ?? (f.words.size * 1.35) / 2.834645669].map((d) => (
        <line
          key={d}
          x1={f.words.x}
          x2={f.words.x + f.words.width}
          y1={f.words.y + 1.5 + d}
          y2={f.words.y + 1.5 + d}
          stroke="#a3afa4"
          strokeWidth=".2"
        />
      ))}
      <text x={f.amount.x - 5} y={f.amount.y} fontSize="2" fill="#7c897e">
        Rs.
      </text>
      <rect
        x={f.amount.x - 2}
        y={f.amount.y - 6}
        width={f.amount.width + 3}
        height="11"
        fill="#fff"
        fillOpacity=".4"
        stroke="#a3afa4"
        strokeWidth=".2"
      />
      <line
        x1={layout.width - 55}
        x2={layout.width - 8}
        y1={layout.height - 23}
        y2={layout.height - 23}
        stroke="#b8c1b8"
        strokeWidth=".2"
      />
      <text
        x={layout.width - 54}
        y={layout.height - 20}
        fontSize="1.9"
        fill="#819184"
      >
        Original signature area · sign on your cheque
      </text>
      <line
        x1="4"
        x2={layout.width - 4}
        y1={layout.height - 16}
        y2={layout.height - 16}
        stroke="#b8c1b8"
        strokeWidth=".2"
      />
      <text x="5" y={layout.height - 11} fontSize="1.8" fill="#839082">
        BANK-ISSUED STOCK ONLY · KEEP THE BOTTOM BAND CLEAR
      </text>
      <text
        x={layout.width / 2}
        y={layout.height - 5}
        textAnchor="middle"
        fontSize="2.1"
        letterSpacing="1"
        fill="#b7bfb6"
      >
        PREVIEW · NOT A CHEQUE
      </text>
    </g>
  );
}
