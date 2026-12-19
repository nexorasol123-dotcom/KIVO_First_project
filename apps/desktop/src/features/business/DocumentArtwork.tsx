import {
  documentTotals,
  type BusinessDocument,
  type BusinessProfile,
} from "../../../electron/business-domain.mjs";
export function DocumentArtwork({
  doc,
  profile,
  page = 0,
  fontCss = "",
}: {
  doc: BusinessDocument;
  profile: BusinessProfile;
  page?: number;
  fontCss?: string;
}) {
  const totals = documentTotals(doc),
    pages = Math.ceil(doc.lines.length / 10),
    last = page === pages - 1;
  const wrap = (text: string, length: number) => {
    const result: string[] = [];
    let current = "";
    for (const word of text
      .split(/\s+/)
      .flatMap((w) => w.match(new RegExp(`.{1,${length}}`, "gu")) || [])) {
      if ((current + " " + word).length > length && current) {
        result.push(current);
        current = word;
      } else current = current ? current + " " + word : word;
    }
    if (current) result.push(current);
    return result;
  };
  const amount = (n: number) =>
    (n / 100).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 210 297"
      width="210mm"
      height="297mm"
      role="img"
      aria-label={`${doc.type} preview`}
    >
      <defs>
        <style>{fontCss}</style>
      </defs>
      <rect width="210" height="297" fill="white" />
      <g fontFamily="'Noto Sans Sinhala', Arial, sans-serif" fill="#24384a">
        <rect width="210" height="5" fill="#285b76" />
        <text
          x="16"
          y="23"
          fontSize="5"
          fontWeight="700"
          textLength={profile.studio.length > 35 ? 125 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {profile.studio || "Your print studio"}
        </text>
        {wrap(profile.address, 80)
          .slice(0, 4)
          .map((s, i) => (
            <text key={i} x="16" y={31 + i * 3} fontSize="3">
              {s}
            </text>
          ))}
        {wrap([profile.phone, profile.email].filter(Boolean).join(" / "), 100)
          .slice(0, 3)
          .map((s, i) => (
            <text key={i} x="16" y={44 + i * 3} fontSize="2.6">
              {s}
            </text>
          ))}
        <text x="194" y="23" fontSize="5" fontWeight="700" textAnchor="end">
          {doc.type.toUpperCase()}
        </text>
        <text x="194" y="31" fontSize="3.5" textAnchor="end">
          {doc.number}
        </text>
        <text x="194" y="38" fontSize="3" textAnchor="end">
          {doc.date} · {doc.status}
        </text>
        <line x1="16" x2="194" y1="51" y2="51" stroke="#dbe4eb" />
        <text x="16" y="61" fontSize="2.7" fill="#738595">
          PREPARED FOR
        </text>
        {wrap(doc.customer, 60)
          .slice(0, 5)
          .map((s, i) => (
            <text key={i} x="16" y={65 + i * 3} fontSize="3.3" fontWeight="700">
              {s}
            </text>
          ))}
        {wrap(doc.contact, 75)
          .slice(0, 4)
          .map((s, i) => (
            <text key={i} x="16" y={79 + i * 2.4} fontSize="2.6">
              {s}
            </text>
          ))}
        <text x="194" y="68" fontSize="3" textAnchor="end">
          {doc.type === "Quotation" ? "Valid until" : "Due date"}:{" "}
          {doc.validUntil}
        </text>
        <rect x="16" y="90" width="178" height="10" rx="2" fill="#edf3f7" />
        <text x="20" y="96.5" fontSize="2.8" fontWeight="700">
          ITEM / DESCRIPTION
        </text>
        <text x="133" y="96.5" fontSize="2.8" textAnchor="end">
          QTY
        </text>
        <text x="160" y="96.5" fontSize="2.8" textAnchor="end">
          UNIT · LKR
        </text>
        <text x="190" y="96.5" fontSize="2.8" textAnchor="end">
          TOTAL · LKR
        </text>
        {doc.lines.slice(page * 10, page * 10 + 10).map((l, i) => (
          <g key={i}>
            {wrap(l.description, 48)
              .slice(0, 4)
              .map((s, j) => (
                <text key={j} x="20" y={105 + i * 12 + j * 2.7} fontSize="2.6">
                  {s}
                </text>
              ))}
            <text x="133" y={109 + i * 12} fontSize="3" textAnchor="end">
              {l.quantity}
            </text>
            <text x="160" y={109 + i * 12} fontSize="3" textAnchor="end">
              {amount(l.unitCents)}
            </text>
            <text x="190" y={109 + i * 12} fontSize="3" textAnchor="end">
              {amount(l.quantity * l.unitCents)}
            </text>
            <line
              x1="16"
              x2="194"
              y1={114 + i * 12}
              y2={114 + i * 12}
              stroke="#e7edf2"
              strokeWidth=".2"
            />
          </g>
        ))}
        {last ? (
          <g>
            {[
              ["Subtotal", totals.subtotal],
              ["Discount", totals.subtotal - totals.total],
              ["Total · LKR", totals.total],
              ...(doc.type === "Invoice"
                ? [
                    ["Paid", totals.paid],
                    ["Balance · LKR", totals.balance],
                  ]
                : []),
            ].map(([label, value], i) => (
              <g key={String(label)}>
                <text
                  x="142"
                  y={231 + i * 6}
                  fontSize="3"
                  fontWeight={String(label).includes("LKR") ? 700 : 400}
                >
                  {label}
                </text>
                <text
                  x="191"
                  y={231 + i * 6}
                  fontSize="3.5"
                  textAnchor="end"
                  fontWeight={String(label).includes("LKR") ? 700 : 400}
                >
                  {amount(Number(value))}
                </text>
              </g>
            ))}
            {wrap(doc.notes, 60)
              .slice(0, 8)
              .map((s, i) => (
                <text key={i} x="16" y={234 + i * 4} fontSize="2.8">
                  {s}
                </text>
              ))}
          </g>
        ) : (
          <text x="16" y="239" fontSize="3">
            Continued on next page. Totals appear on the final page.
          </text>
        )}
        <line x1="16" x2="194" y1="277" y2="277" stroke="#dbe4eb" />
        <text x="16" y="285" fontSize="2.5">
          {doc.type === "Quotation"
            ? "Quotation · subject to the terms shown above"
            : "Invoice · payment records reflect entries recorded by the operator"}
        </text>
        <text x="194" y="285" textAnchor="end" fontSize="2.5">
          Page {page + 1} / {pages}
        </text>
      </g>
    </svg>
  );
}
export async function businessPdf(
  doc: BusinessDocument,
  profile: BusinessProfile,
) {
  const [{ PDFDocument }, { rasterize }, { certificateFontCss }] =
    await Promise.all([
      import("pdf-lib"),
      import("../design/export"),
      import("../certificates/fontAssets"),
    ]);
  const pdf = await PDFDocument.create();
  for (let i = 0; i < Math.ceil(doc.lines.length / 10); i++) {
    const data = await rasterize(
      <DocumentArtwork
        doc={doc}
        profile={profile}
        page={i}
        fontCss={certificateFontCss}
      />,
      1654,
      2339,
    );
    const image = await pdf.embedPng(data);
    const page = pdf.addPage([595.2756, 841.8898]);
    page.drawImage(image, { x: 0, y: 0, width: 595.2756, height: 841.8898 });
  }
  return pdf.save();
}
