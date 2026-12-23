# PrintFlow AI

**Design once. Print thousands.** · Built by Kivo Technologies

An offline-first printing desktop app with a local SQLite dashboard and six studios: Numbering, Label, Ticket, Certificate, Promotion & Discount, and Calendar Design. The studios cover numbered tickets, labels, editable designs, local projects and print-ready exports.

## Promotion & Calendar studios

Open the new studios from the sidebar (`#promotions` / `#calendars`). Each has ten original editable templates and a shared editor with layers, drag/resize/rotate, undo/redo, autosave, JSON backups, custom paper/social sizes and PNG/JPG/multipage PDF. Products use bundled local U²-Net background removal with erase/restore correction. Caption generation uses optional desktop Ollama or a bilingual offline fallback. Calendars support English/Sinhala/Tamil, exact physical dimensions, verified event imports, bleed/crop marks and approved desktop PDF print preview. See [studio guide and limits](docs/design-studios.md).

Certificate Studio also adds geometric ornaments, a configurable optional red seal, undo/redo, recovery autosave, custom sheets, PNG/JPG and approved desktop PDF preview. Existing saved designs remain compatible.

## Certificate Studio

Select **Certificate Studio** in the sidebar, or open `/#certificates` in browser preview. Browse 18 original templates by occasion, language, search or favorites. Six Sinhala-first designs include Siyapatha, Nelum Gold, Neela Lekha, Araliya Merit, Sandun Honour and Haritha Scholar. Premium black/gold, navy/gold, crimson and formal portrait designs are also available. All designs support Sinhala personalization. Institutional logos and official credentials from the reference images are not built into these original templates.

Select a template to edit every certificate heading, presentation line, recipient, institution, course, message, date caption, two signatories, footer, certificate number, colors and typography. Upload an optional PNG/JPEG logo, then save your design on this device or export an A4 portrait/landscape PDF according to the template.

Choose **Certificate language → සිංහල — Sinhala** for Sinhala wording and localized editor labels, or start with any Sinhala template. Switching language applies default headings/labels while preserving entered names and details. **Design → Typography** offers Abhaya Libre for formal Sinhala serif lettering and updated Noto Sans Sinhala v2.006 for a modern appearance. Great Vibes supplies English script lettering. All three fonts work offline and their OFL notices ship under public/legal. Saved designs from earlier releases migrate automatically.

Use Helakuru or the Windows Sinhala Wijesekara keyboard in **Unicode** mode, or paste Unicode Sinhala text. These are input methods; the certificate font is selected separately. Conjunct joiners and vowel marks are preserved, and Sinhala letter spacing stays zero even when entered in an English-mode certificate. Legacy FM/DL-encoded text needs conversion to Unicode before pasting; the app does not guess legacy encodings.

For bulk creation, open the **Bulk create / සමූහ නිර්මාණ** tab, download the sample CSV, and import up to 100 recipients with `name` and optional `course` columns, or Sinhala headers `නම` and `පාඨමාලාව`. Preview recipients and export one combined PDF. Export requires institution, course, heading, subtitle and signatory details; individual exports also require a recipient name. PDF pages use 300 DPI raster artwork; text is not searchable or editable in the exported PDF. Review PDFs before production printing.

Saved designs and favorites stay in local browser storage. They do not synchronize to the SQLite business database or other teammates. See [Certificate Studio details](docs/certificate-studio.md) for import limits and implementation scope.

### Position, size and signatures

Click certificate text or an image in the live preview, or select it from **Element** above the canvas. Drag it to reposition it; arrow keys nudge the selected element and Shift + arrows moves faster. Font sizes use real PDF points. Logo/signature sizes use percentages, preserving image proportions. **Reset selected** restores one item; **Reset layout** restores all sizes/positions without changing entered text or uploaded images.

Ribbons, seals, panels, frames, corner ornaments and divider/underline lines are individually editable too. Select a design part, drag to move, use its corner handles or **Size (%)** to resize, and adjust **Rotation** or **Show element** as needed. Decorative parts can cross the page edge for bleed; the selection UI stays clipped to the paper. The Element selector lists only parts present in the current design, including hidden parts that can be restored. All changes persist and appear in the PDF.

In **Design / සැලසුම**, use **Logo size** and upload primary/secondary signature images. **Extract signature — remove paper and shadows** is enabled by default for PNG/JPG paper photos. It isolates dark/colored handwriting, removes uneven gray/warm paper and gradual shadows, excludes distant specks and automatically crops empty margins. Already-transparent PNG signatures retain their ink/alpha and have transparent margins trimmed. **Download PNG** saves the processed result separately. Turn extraction off before uploading to retain an image background. Existing saved images are not modified automatically.

Signature photos are processed at up to 1600 pixels per side before cropping, preserving handwriting detail from portrait photos. The final PNG fits within 1200 × 400; uploads are limited to 2 MB / 20 megapixels. Processing stays on this device. If no clear ink is found, the app reports an error and retains the previous signature. Use a sharper/closer paper photo for faint ink or complex backgrounds. Move/resize the extracted signature on the certificate as before; saved layouts and PDF exports include the cleaned PNG. Manually moved elements can overlap, so review the preview before printing.

## Run

Install Node.js 22.13+ and Git. From the repository root:

```powershell
npm ci
npm run dev
```

Open the URL shown by Vite for browser preview. Select **Explore demo data** for sample records. These exist only in preview memory and never populate the desktop database.

```powershell
npm run desktop
```

Builds and launches Electron. A new desktop database starts empty. No printer, Ollama service, account, paid API or internet connection is needed after installation. Data is stored in Electron's OS userData directory as printflow.sqlite. The renderer reads every 30 seconds and has no arbitrary SQL or file access. Future order/payment modules must own writes; this dashboard release is read-only.

## Validate

```powershell
npm run check
npm test
npm run build
```

Optional UI smoke checks (run browser check while `npm run dev` is running):

```powershell
npx playwright install chromium
npm run test:browser
npm run test:desktop
npm run test:certificates
npm run test:sinhala
npm run test:editing
npm run test:designs
npm run test:signature-photo
```

The desktop smoke check uses a hidden window and an isolated temporary database. Screenshots are saved in the ignored artifacts directory.

## Numbering Studio

Open **Numbering Studio** from the sidebar or dashboard. Enter the start number, total items, increment and minimum digits, then add a prefix or suffix if needed. Select a paper size and choose 1, 6 or 10 items per sheet, or set your own rows and columns. Set the margin, gap and item dimensions in millimeters. Leave the dimensions blank to use the available space.

Upload PNG or JPEG artwork and adjust its scale inside each item. Artwork fits without stretching. Click any item in the sheet preview to place the serial, or enter its offsets in millimeters. The draft stays in memory while the app is open.

Use **Number appearance** to change the font, weight, size and color. Turn on **Border around number** to add a rectangle with its own color and thickness. Turn off **Show serial numbers** to export the artwork by itself.

For raffle tickets, upload the artwork for one complete ticket, including the tear-off section. In **Paper layout**, select **Use 6-up raffle ticket layout** for two columns and three rows on an A4 landscape sheet. The preset adds a horizontal main number, a matching vertical stub number and dashed cut guides. Use **Place on preview** to choose which number to move, then click inside a ticket. Adjust the stub position, rotation, size, color and border under **Tear-off stub**. Turn off **Print cut guides** to export without the dashed lines.

Choose a **Numbering order** before downloading the PDF.

- **Sheet by sheet** fills each row left to right before going to the next sheet.
- **Cut & stack** continues numbering in the same position on each successive sheet. For 400 items on 100 four-up sheets, the top-left pile contains 1–100, the top-right pile 101–200, the bottom-left pile 201–300, and the bottom-right pile 301–400. Keep sheets in PDF order through cutting, then collect the piles left to right, starting at the top row. Unused positions stay blank.

## Ticket Studio

Open **Ticket Studio** from the sidebar or `/#tickets`. Search 36 editable templates, including 12 Sinhala designs, or filter by category and language. Personalize the event details and colors, choose exact ticket dimensions, and enable a matching tear-off stub. Type Sinhala using a Unicode keyboard such as Helakuru or Windows Sinhala Wijesekara, then choose the bundled Noto Sans Sinhala or Abhaya Libre font in **Design**. **Save draft** stores one draft on this device. Older ticket drafts receive English and Noto Sans Sinhala defaults when reopened.

In **Print setup**, choose the paper, grid, margins, quantity and serial sequence. Use **Print sheet** to inspect each sheet. **Download PDF** exports 300 DPI ticket artwork with vector serial digits, optional cut guides and either sheet-by-sheet or cut-and-stack numbering. Sinhala serial prefixes are rendered as part of the artwork to preserve their letter shaping. The default A4 landscape layout fits six tickets per sheet.

## Label Studio

Open **Label Studio** from the sidebar or dashboard. Upload PNG or JPEG artwork, enter the label title and details, or use both. Adjust the text position, size and colors, and set the artwork scale. Enter the exact label dimensions in millimeters, then set the paper size, rows, columns, margin, gap and total labels.

The sheet preview repeats the same design and shows the partial final sheet. **Download PDF** produces a print sheet with the label design rasterized at 300 DPI. The draft stays in memory while the app is open.

## Three-person Git workflow

Each teammate clones the repository into their own folder. Do not share a working directory.

```powershell
git clone https://github.com/nexorasol123-dotcom/KIVO_First_project.git
cd KIVO_First_project
npm ci
git switch main
git pull --ff-only
git switch -c feature/your-module
# Make changes, then run the validation commands above.
git add <files-you-changed>
git commit -m "feat: describe your module change"
git push -u origin feature/your-module
```

Open a pull request into main and have a teammate review it. Merge after CI passes, then everyone pulls main before new work. Coordinate edits to package-lock.json and the dashboard data contract. Invite the other two developers in GitHub **Settings → Collaborators**. Recommended branches: feature/dashboard, feature/order-management, feature/printing-studios. Do not force push main. Branch protection and collaborator invitations require repository-owner setup and are not claimed as configured.

## Scope and handoff

See [architecture](docs/architecture.md), [database schema](docs/database-schema.md), [implementation plan](docs/implementation-plan.md) and [tasks](TASKS.md). Authentication, order creation, native print job submission and installer distribution are future work. Dependencies use permissive licenses as described in the [dependency notes](docs/dependencies.md).
