import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Download,
  Printer,
  Save,
  Settings2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  banks,
  sampleBanks,
  fieldNames,
  starter,
  validLayout,
  type ChequeDetails,
  type ChequeLayout,
  type Field,
  type Placement,
} from "./model";
import { chequePdf, compose, type PrintedLine } from "./pdf";
import { downloadFile } from "../design/files";
import "./cheques.css";
import { ChequePaper, bankColours } from "./ChequePaper";
import { PrintPreview } from "./PrintPreview";
import { PrinterCalibration } from "./PrinterCalibration";
import { ScanAlign } from "./ScanAlign";
import {SavedChequeDrafts} from "./SavedChequeDrafts";
import {
  ChequeTracking,
  type ChequeTrackingDetails,
} from "../business/ChequeTracking";
import { businessCommand, readBusiness } from "../business/storage";
import { amountCents } from "./model";

const profileKey = "printflow-cheque-layouts-v1";
function profiles(): ChequeLayout[] {
  try {
    const v = JSON.parse(localStorage.getItem(profileKey) || "[]");
    return Array.isArray(v) ? v.filter(validLayout) : [];
  } catch {
    return [];
  }
}
export default function ChequeStudio({
  notify,
}: {
  notify: (message: string) => void;
}) {
  const [layout, setLayout] = useState<ChequeLayout>(() => starter());
  const [saved, setSaved] = useState<ChequeLayout[]>(profiles);
  useEffect(() => {
    const id = sessionStorage.getItem("printflow-reprint-id");
    if (!id) return;
    sessionStorage.removeItem("printflow-reprint-id");
    void readBusiness()
      .then((s) => {
        const c = s.cheques.find(
          (c) => c.id === id && c.status !== "Cancelled",
        );
        if (!c) throw Error("Cheque is unavailable or cancelled.");
        setLayout(saved.find((p) => p.bank === c.bank) || starter(c.bank));
        setDetails({
          payee: c.payee,
          amount: (c.cents / 100).toFixed(2),
          date: c.date,
          crossing: c.crossing !== false,
          reference: "",
        });
        setTracking({
          number: c.number,
          account: c.account,
          operator: s.profile.operator,
          reason: "",
        });
        setTested(false);
        setReviewedKey("");
      })
      .catch((e) => notify(String(e.message)));
  }, [saved, notify]);
  const [tracking, setTracking] = useState<ChequeTrackingDetails>({
    number: "",
    account: "",
    operator: "",
    reason: "",
  });
  const [saveWithPrint,setSaveWithPrint]=useState(false);
  const [details, setDetails] = useState<ChequeDetails>({
    payee: "",
    amount: "",
    date: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    crossing: true,
    reference: "",
  });
  const [field, setField] = useState<Field>("payee"),
    [lines, setLines] = useState<PrintedLine[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [tested, setTested] = useState(false),
    [background, setBackground] = useState(""),
    [showGuide, setShowGuide] = useState(false);
  const [advanced, setAdvanced] = useState(false),
    [reviewedKey, setReviewedKey] = useState(""),
    [preview, setPreview] = useState<{
      layout: ChequeLayout;
      lines: PrintedLine[];
      key: string;
    } | null>(null);
  const currentKey = JSON.stringify({ layout, details });
  const reviewed = reviewedKey === currentKey;
  async function review() {
    setBusy(true);
    try {
      const key = currentKey;
      await chequePdf(layout, details);
      const result = await compose(layout, details);
      setPreview({
        layout: structuredClone(layout),
        lines: result.lines,
        key,
      });
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<{ x: number; y: number; start: Placement } | null>(null),
    importer = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let cancelled = false;
    void compose(layout, details)
      .then((r) => {
        if (!cancelled) {
          setLines(r.lines);
          setError("");
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setLines([]);
          setError(String(e.message));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [layout, details]);
  function change(p: Partial<ChequeLayout>) {
    setLayout((d) => ({ ...d, ...p }));
    setTested(false);
  }
  function patch(p: Partial<Placement>) {
    change({
      fields: { ...layout.fields, [field]: { ...layout.fields[field], ...p } },
    });
  }
  function choose(bank: string, useSample = false) {
    setLayout(
      (!useSample && saved.find((p) => p.bank === bank)) || starter(bank),
    );
    setTested(false);
    setBackground("");
  }
  function save() {
    try {
      if (!validLayout(layout)) throw Error("Check the layout measurements.");
      const next = [
        ...saved.filter(
          (p) =>
            !(
              p.bank === layout.bank &&
              p.name === layout.name &&
              (p.printerName || "") === (layout.printerName || "") &&
              (p.trayName || "") === (layout.trayName || "") &&
              p.paper === layout.paper &&
              p.rotate === layout.rotate
            ),
        ),
        structuredClone(layout),
      ];
      localStorage.setItem(profileKey, JSON.stringify(next));
      setSaved(next);
      notify(
        "Bank/printer layout saved on this device. Cheque details were not stored.",
      );
    } catch (e) {
      notify(String(e));
    }
  }
  async function output(test: boolean, print = false) {
    setBusy(true);
    try {
      if (!test && (!tested || !reviewed))
        throw Error(
          "Review the print layout and confirm a plain-paper alignment test before preparing cheque output.",
        );
      const bytes = await chequePdf(layout, details, test);
      if (!test) {
        if (
          !tracking.number.trim() ||
          !tracking.account.trim() ||
          !tracking.operator.trim()
        )
          throw Error(
            "Enter cheque number, account label and operator in Cheque register before preparing final output.",
          );
        await businessCommand({
          op: "prepareCheque",
          payload: {
            bank: layout.bank,
            account: tracking.account.trim(),
            number: tracking.number.trim(),
            payee: details.payee.trim(),
            cents: amountCents(details.amount),
            crossing: details.crossing,
            date: details.date,
            operator: tracking.operator.trim(),
            reason: tracking.reason,
            kind: print ? "Print preview prepared" : "PDF prepared",
          },
        });
      }
      if (print && window.printflow?.printPdf) {
        if(saveWithPrint){
          if(!window.printflow.saveChequePdf)throw Error("Restart the updated desktop app to enable local cheque saving.");
          const result=await window.printflow.saveChequePdf({bytes:Array.from(bytes),name:`cheque-${tracking.number.replace(/[^a-zA-Z0-9_-]/g,"_")||"output"}.pdf`});
          if(!result.saved){notify("Save cancelled. Print preview was not opened.");return;}
        }
        await window.printflow.printPdf(Array.from(bytes));
        notify(
          "Print preview opened. Select the correct paper size and Actual size / 100%.",
        );
      } else {
        if(!test&&window.printflow?.saveChequePdf){const result=await window.printflow.saveChequePdf({bytes:Array.from(bytes),name:`cheque-${tracking.number.replace(/[^a-zA-Z0-9_-]/g,"_")||"output"}.pdf`});notify(result.saved?"Cheque PDF saved on this computer.":"Save cancelled. No PDF file was saved.");return;}
        downloadFile(
          new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
          test ? "cheque-alignment-test.pdf" : "cheque-text-overlay.pdf",
        );
      }
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function importLayout(file?: File) {
    if (!file) return;
    try {
      if (file.size > 100000) throw Error("Layout file is too large.");
      const v = JSON.parse(await file.text());
      if (!validLayout(v)) throw Error("Invalid layout JSON.");
      setLayout(v);
      setTested(false);
      setBackground("");
    } catch (e) {
      notify(String(e));
    }
  }
  async function reference(file?: File) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10000000
    ) {
      notify("Choose a PNG, JPEG or WebP below 10 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setBackground(String(reader.result));
    reader.readAsDataURL(file);
  }
  const numeric = (
    label: string,
    value: number,
    onChange: (n: number) => void,
    min: number,
    max: number,
    step = 0.1,
  ) => (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = +e.target.value;
          if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
        }}
      />
    </label>
  );
  return (
    <div className="cheque-studio">
      <header className="cheque-top">
        <a href="#dashboard">
          <ArrowLeft size={16} /> Workspace
        </a>
        <span>PRINTFLOW / BUSINESS TOOLS</span>
        <button onClick={save}>
          <Save size={16} /> Save layout
        </button>
      </header>
      <section className="cheque-hero">
        <div>
          <div className="cheque-eyebrow">
            <Wallet size={16} /> SRI LANKA · LKR
          </div>
          <h1>
            Every cheque.
            <br />
            <em>Precisely placed.</em>
          </h1>
          <p>
            Fill once. Align with confidence. Print neatly on your bank-issued
            cheque.
          </p>
          <div className="cheque-pills">
            <span>Automatic amount in words</span>
            <span>Millimetre alignment</span>
            <span>Local & private</span>
          </div>
        </div>
        <div className="cheque-hero-note">
          <ShieldCheck size={28} />
          <strong>Your cheque. Your signature.</strong>
          <p>
            Prints entered details only. Keep your bank-issued stock, signature
            and MICR information intact.
          </p>
          <small>
            Bank presets are adjustable starters. Check your own cheque leaf
            before use.
          </small>
        </div>
      </section>
      <section className="cheque-template-library">
        <div>
          <span>CHOOSE YOUR CHEQUE STYLE</span>
          <h2>Start with a familiar bank layout</h2>
          <p>ඔබේ බැංකුව තෝරන්න → විස්තර පුරවන්න → Preview බලන්න</p>
        </div>
        <div className="cheque-bank-cards">
          {sampleBanks.map((bank) => (
            <button
              aria-pressed={layout.bank === bank}
              className={layout.bank === bank ? "selected" : ""}
              key={bank}
              onClick={() => choose(bank, true)}
            >
              <svg viewBox="0 0 177.8 88.9" aria-hidden="true">
                <ChequePaper layout={starter(bank)} />
              </svg>
              <strong style={{ color: bankColours[bank] || "#827738" }}>
                {bank}
              </strong>
              <small>Sample-inspired · adjustable</small>
            </button>
          ))}
        </div>
        <small>
          Approximate placements based on your supplied examples. BOC uses the
          cheque leaf only, excluding the left counterfoil. Match to your actual
          leaf before printing.
        </small>
      </section>
      <div className="cheque-workflow">
        <span className={!details.payee ? "active" : ""}>
          1 · Enter cheque details
        </span>
        <span className={details.payee && !reviewed ? "active" : ""}>
          2 · Check the preview
        </span>
        <span className={reviewed ? "active" : ""}>
          3 · Test alignment & print
        </span>
        <button onClick={() => setAdvanced((v) => !v)} aria-expanded={advanced}>
          Printer & alignment settings
        </button>
      </div>
      <div className={`cheque-workspace ${advanced ? "has-advanced" : ""}`}>
        <aside className="cheque-panel">
          <SavedChequeDrafts layout={layout} details={details} tracking={tracking} notify={notify} onLoad={d=>{setLayout(d.layout);setDetails(d.details);setTracking({...d.tracking,reason:""});setBackground("");setTested(false);setReviewedKey("");setPreview(null);setShowGuide(false);}}/>
          <ScanAlign
            key={`${layout.bank}-${layout.width}-${layout.height}`}
            layout={layout}
            onApply={(candidate, reference) => {
              setLayout(candidate);
              setBackground(reference);
              setTested(false);
              setReviewedKey("");
              setShowGuide(true);
              notify(
                "Scan suggestions applied. Review every field and re-test printer alignment.",
              );
            }}
          />
          <h2>
            <span>01</span> Prepare cheque
          </h2>
          <label>
            Bank template
            <select
              aria-label="Bank template"
              value={layout.bank}
              onChange={(e) => choose(e.target.value)}
            >
              {[...new Set([...banks, ...saved.map((p) => p.bank)])].map(
                (bank) => (
                  <option key={bank}>{bank}</option>
                ),
              )}
            </select>
          </label>
          <small>
            {saved.some((p) => p.bank === layout.bank)
              ? "Saved local profile loaded. Recheck if printer or cheque stock changes."
              : "Uncalibrated starter · field positions are not bank-verified."}
          </small>
          <label>
            Who receives this payment? · Payee
            <input
              aria-label="Cheque payee"
              maxLength={150}
              placeholder="Payee name in English"
              value={details.payee}
              onChange={(e) =>
                setDetails({ ...details, payee: e.target.value })
              }
            />
          </label>
          <small>මුදල ලබන පුද්ගලයාගේ හෝ ආයතනයේ නම English වලින් ලියන්න.</small>
          <div className="cheque-two">
            <label>
              Amount to pay · LKR
              <input
                aria-label="Cheque amount"
                inputMode="decimal"
                placeholder="12500.50"
                value={details.amount}
                onChange={(e) =>
                  setDetails({ ...details, amount: e.target.value })
                }
              />
            </label>
            <label>
              Payment date
              <input
                aria-label="Cheque date"
                type="date"
                value={details.date}
                onChange={(e) =>
                  setDetails({ ...details, date: e.target.value })
                }
              />
            </label>
          </div>
          <small>
            Enter the amount without commas, e.g. 12500.50. Words are filled
            automatically. Date prints as DDMMYYYY.
          </small>
          <label>
            Internal reference · not printed
            <input
              maxLength={100}
              value={details.reference}
              onChange={(e) =>
                setDetails({ ...details, reference: e.target.value })
              }
            />
          </label>
          <label className="cheque-check">
            <input
              type="checkbox"
              checked={details.crossing}
              onChange={(e) =>
                setDetails({ ...details, crossing: e.target.checked })
              }
            />{" "}
            Add A/C PAYEE ONLY text
          </label>
          <small>
            Use the original cheque’s crossing arrangement; this option adds
            text, without altering bank preprinting.
          </small>
          <div className="cheque-words">
            <span>AMOUNT IN WORDS</span>
            <p>
              {lines
                .filter((l) => l.field === "words")
                .map((l) => l.text)
                .join(" ") ||
                "Enter a payee, date and amount to prepare your cheque."}
            </p>
          </div>
          <ChequeTracking
            bank={layout.bank}
            payee={details.payee}
            onPayee={(payee) => setDetails({ ...details, payee })}
            value={tracking}
            onChange={setTracking}
          />
          <details>
            <summary>Reference image · preview only</summary>
            <p>
              Upload a straight, tightly cropped photo of your cheque leaf to
              align fields. It stays in this session and never enters the PDF.
            </p>
            <input
              aria-label="Cheque reference image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void reference(e.target.files?.[0])}
            />
            {background && (
              <button onClick={() => setBackground("")}>
                Remove reference image
              </button>
            )}
          </details>
        </aside>
        <section className="cheque-preview-panel">
          <div className="cheque-preview-heading">
            <div>
              <span>LIVE OVERLAY</span>
              <h2>{layout.bank}</h2>
            </div>
            <label className="cheque-check">
              <input
                type="checkbox"
                checked={showGuide}
                onChange={(e) => setShowGuide(e.target.checked)}
              />{" "}
              Alignment guides
            </label>
          </div>
          <div className="cheque-preview-wrap">
            <svg
              ref={svg}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="img"
              aria-label="Cheque text placement preview"
              onPointerMove={(e) => {
                if (!drag.current || !svg.current) return;
                const r = svg.current.getBoundingClientRect(),
                  p = drag.current;
                patch({
                  x:
                    Math.round(
                      Math.max(
                        0,
                        Math.min(
                          layout.width - layout.fields[field].width,
                          p.start.x +
                            ((e.clientX - p.x) * layout.width) / r.width,
                        ),
                      ) * 10,
                    ) / 10,
                  y:
                    Math.round(
                      Math.max(
                        8,
                        Math.min(
                          layout.height - 17,
                          p.start.y +
                            ((e.clientY - p.y) * layout.height) / r.height,
                        ),
                      ) * 10,
                    ) / 10,
                });
              }}
              onPointerUp={() => {
                drag.current = null;
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
            >
              <rect
                width={layout.width}
                height={layout.height}
                fill="#fffdf5"
              />
              {!background && <ChequePaper layout={layout} />}
              {background && (
                <image
                  href={background}
                  width={layout.width}
                  height={layout.height}
                  opacity=".5"
                  preserveAspectRatio="none"
                />
              )}
              {showGuide && (
                <g fill="#89978e" fontSize="2.4">
                  <text x="5" y="6">
                    {layout.bank} · ALIGNMENT PREVIEW — NOT BANK ARTWORK
                  </text>
                  <rect
                    x="0"
                    y={layout.height - 16}
                    width={layout.width}
                    height="16"
                    fill="#edf0eb"
                  />
                  <text x="5" y={layout.height - 7}>
                    RESERVED BOTTOM BAND · NO PRINTING
                  </text>
                  <text x={layout.width - 45} y={layout.height - 22}>
                    Original signature area
                  </text>
                  {fieldNames.map((k) => (
                    <g key={k}>
                      <rect
                        x={layout.fields[k].x + layout.offsetX}
                        y={
                          layout.fields[k].y +
                          layout.offsetY -
                          layout.fields[k].size / 2.8346
                        }
                        width={layout.fields[k].width}
                        height={k === "words" ? 12 : 6}
                        fill={field === k ? "#e5eee7" : "none"}
                        fillOpacity=".5"
                        stroke={field === k ? "#167759" : "#c8d0c9"}
                        strokeWidth=".25"
                        strokeDasharray="1 1"
                      />
                      <text x={layout.fields[k].x} y={layout.fields[k].y - 5}>
                        {k.toUpperCase()}
                      </text>
                    </g>
                  ))}
                </g>
              )}
              {!lines.length && (
                <g fill="#98a69c" fontSize="3" pointerEvents="none">
                  <text x={layout.fields.payee.x} y={layout.fields.payee.y}>
                    Your payee name appears here
                  </text>
                  <text x={layout.fields.words.x} y={layout.fields.words.y}>
                    Amount in words fills automatically
                  </text>
                  <text x={layout.fields.amount.x} y={layout.fields.amount.y}>
                    0.00
                  </text>
                </g>
              )}
              {lines.map((l, i) => (
                <text
                  key={i}
                  x={l.x + layout.offsetX}
                  y={l.y + layout.offsetY}
                  fontSize={l.size / 2.834645669}
                  fontFamily="Arial, sans-serif"
                  textLength={l.width}
                  lengthAdjust="spacingAndGlyphs"
                  fill="#131c18"
                  style={{ cursor: "grab", touchAction: "none" }}
                  onPointerDown={(e) => {
                    const f = l.field as Field;
                    setField(f);
                    drag.current = {
                      x: e.clientX,
                      y: e.clientY,
                      start: { ...layout.fields[f] },
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                >
                  {l.text}
                </text>
              ))}
            </svg>
          </div>
          <div className="cheque-preview-footer">
            <span>
              {layout.width} × {layout.height} mm · DDMMYYYY
            </span>
            <span>Illustrated preview only · bank artwork is not printed</span>
          </div>
          {error && (
            <p role="alert" className="cheque-alert">
              {error}
            </p>
          )}
          <div className="cheque-print-card">
            <p>
              <strong>Printer profile: </strong>
              {layout.printerName || "Not named yet"}
              {layout.trayName ? ` · ${layout.trayName}` : ""}
              <br />
              Select that same printer and tray in the final system print
              dialog. This profile adjusts placement; it does not select a
              device automatically.
            </p>
            <div>
              <h3>
                <Printer size={19} /> Test. Align. Print.
              </h3>
              <p>
                First compare a plain-paper test against the cheque. Use Actual
                size / 100%, with Fit to page and headers disabled.
              </p>
            </div>
            <div className="cheque-actions">
              <button
                className="cheque-primary"
                disabled={!!error || busy}
                onClick={() => void review()}
              >
                Preview before printing
              </button>
              <small>
                {reviewed
                  ? "✓ Preview checked. Complete the alignment check to export or print."
                  : "Check the payee, date and amount in the print preview before continuing."}
              </small>
              <button
                disabled={!!error || busy}
                onClick={() => void output(true)}
              >
                <Download size={15} /> Alignment test PDF
              </button>
              <label className="cheque-check">
                <input
                  aria-label="Alignment verified"
                  type="checkbox"
                  checked={tested}
                  onChange={(e) => setTested(e.target.checked)}
                />{" "}
                I verified the alignment on plain paper
              </label>
              <button
                className="cheque-primary"
                disabled={!!error || busy || !tested || !reviewed}
                onClick={() => void output(false)}
              >
                <Download size={16} /> Export cheque overlay
              </button>
              <small>Export cheque overlay saves the printable PDF locally. Desktop: choose the folder and filename. Browser: use your browser’s download folder. The cheque image/background is excluded.</small>
              {window.printflow?.printPdf&&<label className="cheque-check"><input aria-label="Save local cheque PDF before printing" type="checkbox" checked={saveWithPrint} onChange={e=>setSaveWithPrint(e.target.checked)}/> Save a local PDF copy before opening print preview</label>}
              <button
                disabled={!!error || busy || !tested || !reviewed}
                onClick={() => void output(false, true)}
              >
                <Printer size={16} />{" "}
                {window.printflow?.printPdf
                  ? "Open print preview"
                  : "Download for printing"}
              </button>
            </div>
          </div>
          <p className="cheque-printer-note">
            Works through your printer’s normal PDF workflow. Direct cheque
            feeding requires a printer and driver that support this paper size,
            thickness and feed path. Otherwise use a manufacturer-approved
            carrier and the A4 placement mode. No automatic cheque-feed
            detection.
          </p>
        </section>
        <aside className="cheque-panel" hidden={!advanced}>
          <h2>
            <span>02</span> Precision setup
          </h2>
          {saved.length > 0 && (
            <label>
              Saved bank / printer profile
              <select
                aria-label="Saved cheque profile"
                value=""
                onChange={(e) => {
                  const p = saved[Number(e.target.value)];
                  if (p) {
                    setLayout(structuredClone(p));
                    setTested(false);
                    setBackground("");
                  }
                }}
              >
                <option value="" disabled>
                  Load a saved profile?
                </option>
                {saved.map((p, i) => (
                  <option key={i} value={i}>
                    {p.name}
                    {p.printerName ? ` · ${p.printerName}` : ""}
                    {p.trayName ? ` / ${p.trayName}` : ""} · {p.paper}
                    {p.rotate ? " / reversed" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Profile name
            <input
              maxLength={120}
              value={layout.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <label>
            Printer name · match the system print dialog
            <input
              aria-label="Cheque printer name"
              maxLength={100}
              placeholder="e.g. Epson L3250"
              value={layout.printerName || ""}
              onChange={(e) => change({ printerName: e.target.value })}
            />
          </label>
          <label>
            Tray / feed path
            <input
              aria-label="Cheque printer tray"
              maxLength={100}
              placeholder="e.g. Rear feed · centre guide"
              value={layout.trayName || ""}
              onChange={(e) => change({ trayName: e.target.value })}
            />
          </label>
          <label>
            Position field
            <select
              aria-label="Position field"
              value={field}
              onChange={(e) => setField(e.target.value as Field)}
            >
              {fieldNames.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <div className="cheque-two">
            {numeric(
              "Field X · mm",
              layout.fields[field].x,
              (n) => patch({ x: n }),
              0,
              layout.width - 10,
            )}
            {numeric(
              "Field Y · mm",
              layout.fields[field].y,
              (n) => patch({ y: n }),
              8,
              layout.height - 17,
            )}
            {numeric(
              "Field width · mm",
              layout.fields[field].width,
              (n) => patch({ width: n }),
              10,
              layout.width,
            )}
            {numeric(
              "Font size · pt",
              layout.fields[field].size,
              (n) => patch({ size: n }),
              6,
              18,
            )}
          </div>
          {field === "date" &&
            numeric(
              "Date digit spacing · mm",
              layout.dateSpacing,
              (n) => change({ dateSpacing: n }),
              2,
              8,
            )}
          {field === "words" &&
            numeric(
              "Words line gap · mm",
              layout.fields.words.lineGap ??
                (layout.fields.words.size * 1.35) / 2.834645669,
              (n) => patch({ lineGap: n }),
              3,
              12,
            )}
          <h3>
            <Settings2 size={16} /> Printer calibration
          </h3>
          <PrinterCalibration layout={layout} onChange={change} />
          <div className="cheque-two">
            {numeric(
              "Shift right · mm",
              layout.offsetX,
              (n) => change({ offsetX: n }),
              -30,
              30,
            )}
            {numeric(
              "Shift down · mm",
              layout.offsetY,
              (n) => change({ offsetY: n }),
              -30,
              30,
            )}
          </div>
          <small>
            Negative values move left/up. Each printer and paper tray may need
            its own alignment.
          </small>
          <label>
            Output paper
            <select
              aria-label="Output paper"
              value={layout.paper}
              onChange={(e) =>
                change({ paper: e.target.value as "cheque" | "a4" })
              }
            >
              <option value="cheque">Cheque · custom paper size</option>
              <option value="a4">A4 · carrier / test placement</option>
            </select>
          </label>
          {layout.paper === "a4" && (
            <div className="cheque-two">
              {numeric(
                "A4 left · mm",
                layout.feedX,
                (n) => change({ feedX: n }),
                0,
                200,
              )}
              {numeric(
                "A4 top · mm",
                layout.feedY,
                (n) => change({ feedY: n }),
                0,
                200,
              )}
            </div>
          )}
          <label className="cheque-check">
            <input
              type="checkbox"
              checked={layout.rotate}
              onChange={(e) => change({ rotate: e.target.checked })}
            />{" "}
            Rotate printed overlay 180°
          </label>
          {layout.rotate && (
            <small>
              Preview shows readable cheque coordinates; the exported overlay
              rotates to match the feed direction.
            </small>
          )}
          <details>
            <summary>Cheque size & layout backup</summary>
            <div className="cheque-two">
              {numeric(
                "Cheque width · mm",
                layout.width,
                (n) => change({ width: n }),
                100,
                210,
              )}
              {numeric(
                "Cheque height · mm",
                layout.height,
                (n) => change({ height: n }),
                60,
                150,
              )}
            </div>
            <button
              onClick={() =>
                downloadFile(
                  new Blob([JSON.stringify(layout, null, 2)], {
                    type: "application/json",
                  }),
                  "cheque-layout.json",
                )
              }
            >
              Export layout JSON
            </button>
            <button onClick={() => importer.current?.click()}>
              Import layout JSON
            </button>
            <input
              ref={importer}
              hidden
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                void importLayout(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => {
                setLayout(starter(layout.bank));
                setTested(false);
              }}
            >
              Restore bank starter
            </button>
          </details>
          <button className="cheque-primary" onClick={save}>
            <Check size={16} /> Save bank / printer profile
          </button>
          <small>
            Saved locally: layout settings only. Payee, amount, date, reference
            image and reference are not saved.
          </small>
        </aside>
      </div>
      {preview && (
        <div className="cheque-modal-backdrop">
          <section
            className="cheque-review-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Review cheque before printing"
          >
            <header>
              <div>
                <span>PRE-PRINT REVIEW</span>
                <h2>Review before you print</h2>
              </div>
              <button autoFocus onClick={() => setPreview(null)}>
                Close preview
              </button>
            </header>
            <div className="cheque-review-summary">
              <div>
                <small>PAY TO</small>
                <strong>{details.payee}</strong>
              </div>
              <div>
                <small>AMOUNT</small>
                <strong>LKR {details.amount}</strong>
              </div>
              <div>
                <small>DATE (YYYY-MM-DD)</small>
                <strong>{details.date}</strong>
              </div>
            </div>
            <p>
              The white PDF contains only the text that will be printed onto
              your existing cheque. Reference images and illustrated bank
              backgrounds are excluded.
            </p>
            <PrintPreview layout={preview.layout} lines={preview.lines} />
            <footer>
              <small>
                විස්තර නිවැරදිද බලලා Confirm කරන්න. Confirming does not send a print
                job.
              </small>
              <button
                className="cheque-primary"
                disabled={preview.key !== currentKey}
                onClick={() => {
                  setReviewedKey(preview.key);
                  setPreview(null);
                }}
              >
                Confirm cheque preview
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
