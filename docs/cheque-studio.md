# Sri Lanka Cheque Studio

Route: `#cheques`, Design & Create > Cheque Studio. This module prints text onto genuine bank-issued cheque leaves. It does not reproduce bank artwork, MICR, account numbers, security features or signatures. It never submits or silently prints a payment.

## Bank starter profiles and verification

Included bank selectors: BOC, People's, Commercial, HNB, Sampath, Seylan, DFCC, Nations Trust, NDB, Pan Asia, Union, Amana, HSBC, Standard Chartered and Custom. Six illustrated cards (BOC, People's, Commercial, Sampath, NDB, Seylan) now have distinct approximate leaf-only placements derived from the user's supplied examples. BOC excludes the counterfoil at the left. These are sample-inspired calibratable layouts, not bank-certified dimensions, official bank templates, or copies of the supplied image files. Other banks retain generic starters. The original screenshots have not been bundled as printable bank artwork. Existing saved profiles are preserved; choosing a sample card loads its new layout explicitly. Use the saved-profile selector for earlier calibrations. Match the leaf and printer with a plain-paper alignment test before use.

LankaPay's official CITS FAQ gives a standard length of 7 inches and width of 3.5 inches (177.8 × 88.9 mm): https://www.lankapay.net/en/for-financial/cheque-clearing-(cits). Reviewed 17 December 2026. The dimensions are a default, not proof of the coordinates on any particular bank leaf. Measure your stock before use.

## Printing workflow

1. Select a bank. Enter payee in English, amount in LKR and date. Exact integer-cent conversion generates amount in words, ending Only. DDMMYYYY date characters have adjustable spacing. Account-payee text is optional. The internal reference is never printed.
2. Optionally upload a straight, tightly cropped cheque photo for alignment. This reference is session-only and excluded from output. Guides, signature-area hints and reserved-band shading are preview-only.
3. Select a field, drag its text or set X/Y in mm, width and font size in points. Values refer to text baselines from the top-left of the cheque. Words can wrap to two lines; other fields cannot wrap. Overflows, invalid dates/amounts and printing into the last 16 mm are rejected. Confirm the rest of the leaf, including its signature area, visually; the reserved band is a conservative application guard, not a bank-certified MICR specification.
4. Set custom cheque paper or A4 carrier/test placement, shift X/Y and optional 180-degree feed rotation. Preview remains readable in cheque coordinates; the PDF applies rotation. Compare the exported alignment test at Actual size / 100% on plain paper with the actual cheque. Recheck after changing alignment, stock, driver, tray or printer. Disable Fit to page, browser headers/footers and other scaling. The A4 offsets position the cheque's top-left on the carrier sheet.
5. Confirm alignment and download the final overlay PDF, or open the existing Electron PDF preview. Desktop printing remains an explicit user action in the PDF viewer/system dialog. A browser downloads the PDF. Sign the original cheque through your normal banking procedure.

**Hardware limit:** no software can guarantee direct feeding on every printer. Check the manufacturer's supported custom paper size, thickness, margins, orientation and tray/feeding path. Use a manufacturer-approved carrier only when supported. This implementation has not been physically calibrated on bank stock or tested on all printer models. Real printer alignment and bank acceptance remain operator checks. No physical print jobs were sent in automated tests.

## Data contract and privacy

`ChequeLayout.version=1` contains bank/name, width/height in mm, global offsets, A4 feed placement, paper mode, rotation, date spacing, and five field placements (X/Y/width mm, font size points). Imported JSON is size limited and validated for finite bounded values. Profiles live locally under `printflow-cheque-layouts-v1`; export/import JSON includes layout settings only. Renderer handles no Node API; PDF preview uses the existing narrow validated IPC. Payee, amount, date, reference and cheque photos are not persisted by this module. Generated/downloaded PDFs naturally contain the entered details and must be managed by the user.

Amounts support positive values through LKR 100 million, at most two decimal places. Input is ungrouped decimal notation. This conservative supported range is not an assertion that every account or bank accepts that amount. Payee text is English/printable ASCII in the first version; amount words are English. No AI or remote service handles cheque details.

PDF uses embedded standard Helvetica and true physical dimensions, with no raster scaling or reference image. Shared composition places preview and PDF baselines from the same generated line list; preview uses Arial as the browser approximation of Helvetica, so the exported PDF/test is authoritative for exact font metrics.

## Verification

Unit checks cover exact cents and English wording, invalid monetary input, real calendar dates, imported layout validation, exact PDF/A4 dimensions, field wrapping, reserved-band guards, overlapping fields, optional crossing text and 180-degree output. The full suite passed 60 tests. `npm run test:cheques` exercises the real browser UI, exports PDFs, verifies dimensions, checks calibration confirmation resets after edits, and confirms layout persistence excludes payee data. Plain-paper and final PDFs were rendered with PyMuPDF and visually inspected; extracted content matched the entered fixture. Desktop/mobile browser screenshots are generated under ignored artifacts. Physical printer calibration and bank acceptance have not been tested.


## Clearer filling and mandatory pre-print review

The form separates cheque entry from optional Printer & alignment settings, which are collapsed by default. Bank cards, a three-step guide, bilingual helper text and an illustrated live preview explain where each value goes. Date spacing can be adjusted from 2 to 8 mm. Words placement optionally accepts `lineGap` (3?12 mm); older saved profiles without it retain the original automatic spacing. Both PDF and preview use the same line composition and font-measured widths.

Preview before printing opens an in-app review dialog with Filled cheque and Print overlay / paper view tabs. The latter shows A4 placement and feed rotation where selected; the former is an upright illustrated leaf for readability. This uses native SVG rendering rather than an embedded PDF plugin, so a browser without a PDF viewer still shows the preview. The bank illustration is always excluded from the exported PDF. Browser glyph shapes may differ slightly from PDF Helvetica; the final calibration PDF is authoritative.

Confirming the review records the exact layout/details snapshot for this session. Final export and desktop print preview require both this review and alignment confirmation. Changing any details invalidates that review automatically; layout changes also reset the alignment confirmation. Tests verify a visible native preview with entered text, toggling to an overlay without the illustrated background, and all six sample-inspired layouts with the supplied large-amount example.


## Per-printer / tray calibration

Optional `printerName` and `trayName` fields describe the intended system printer and feed path. They are labels, not hardware discovery or automatic printer selection. Existing layouts without those fields remain valid. Profile identity now includes bank, profile name, printer, tray, paper mode and feed rotation, so saving another printer/tray does not overwrite the first calibration. Select the matching printer and tray explicitly in the OS print dialog.

The alignment test contains a physically specified ruler (normally 100 mm; shorter for a narrow custom leaf). Measure it before offset correction. The wizard rejects scale drift beyond 0.5 mm and asks for Actual size / 100%, with Fit to page disabled. Enter how many millimetres text is too far right/down in physical paper coordinates; left/up is negative. The wizard applies the opposite offset for normal feeding and reverses that sign for the 180-degree feed transform. It bounds the correction to the supported offset range, clears approval/alignment verification, and requires another test before final output. These are measured corrections, not sensor-based paper detection.

The ruler and alignment graphics appear only in the plain-paper test, never on the final cheque overlay. Native unit checks cover ordinary/reversed-feed correction, accumulation, scaling rejection, bounds and metadata compatibility. Browser tests cover an incorrect ruler measurement without offset changes, a successful measured correction, and two independently saved printer profiles. A real printer or bank cheque has not been used for validation.
