import { useState } from "react";
import type { ChequeLayout } from "./model";
import { correctPrinterAlignment, rulerLength } from "./calibration";
export function PrinterCalibration({
  layout,
  onChange,
}: {
  layout: ChequeLayout;
  onChange: (p: Partial<ChequeLayout>) => void;
}) {
  const [right, setRight] = useState("0"),
    [down, setDown] = useState("0"),
    [measured, setMeasured] = useState(""),
    [message, setMessage] = useState("");
  return (
    <div className="cheque-calibration-wizard">
      <strong>Match this printer & tray</strong>
      <p>
        1. Load a plain-paper test using the same tray and feed direction as
        your cheque. Download Alignment test PDF and print at Actual size /
        100%.
      </p>
      <p>
        2. Measure the {rulerLength(layout)} mm ruler. Compare the text with the
        cheque against a light. Measure drift from where the text should be.
      </p>
      <label>
        Printed ruler measures · mm
        <input
          aria-label="Printed ruler measurement"
          type="number"
          step=".1"
          placeholder={String(rulerLength(layout))}
          value={measured}
          onChange={(e) => setMeasured(e.target.value)}
        />
      </label>
      <div className="cheque-two">
        <label>
          Text too far right · mm
          <input
            aria-label="Observed right drift"
            type="number"
            step=".1"
            value={right}
            onChange={(e) => setRight(e.target.value)}
          />
        </label>
        <label>
          Text too far down · mm
          <input
            aria-label="Observed down drift"
            type="number"
            step=".1"
            value={down}
            onChange={(e) => setDown(e.target.value)}
          />
        </label>
      </div>
      <small>
        Use negative drift for text too far left/up. Measure in the paper’s
        physical top/left directions, including when feed rotation is enabled.
      </small>
      <button
        onClick={() => {
          try {
            if (!measured.trim() || !right.trim() || !down.trim())
              throw Error("Enter all three measurements.");
            const corrected = correctPrinterAlignment(
              layout,
              Number(right),
              Number(down),
              Number(measured),
            );
            onChange({
              offsetX: corrected.offsetX,
              offsetY: corrected.offsetY,
            });
            setRight("0");
            setDown("0");
            setMeasured("");
            setMessage(
              "Correction applied. Print a fresh test, verify it, then save your printer profile.",
            );
          } catch (e) {
            setMessage(String((e as Error).message));
          }
        }}
      >
        Apply measured alignment correction
      </button>
      {message && <p role="status">{message}</p>}
      <p>
        3. Re-test, confirm alignment and save. Reuse that profile only with the
        same printer, tray, driver settings and cheque stock.
      </p>
    </div>
  );
}
