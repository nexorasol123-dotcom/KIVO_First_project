# PrintFlow AI

**Design once. Print thousands.** · Nextora Sol

Offline-first printing desktop app with a local SQLite dashboard, Numbering Studio and Label Studio. The dashboard includes order search and details, date/status filters, CSV export, revenue and inquiries.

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

See [architecture](docs/architecture.md), [database schema](docs/database-schema.md), [implementation plan](docs/implementation-plan.md) and [tasks](TASKS.md). Authentication, order creation, other studios, direct printing, AI integration and installer distribution are future work. UI primitives are local. Dependencies use permissive licenses, as described in the [dependency notes](docs/dependencies.md).
