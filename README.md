# PrintFlow AI

**Design once. Print thousands.** · Nextora Sol

Offline-first printing desktop app with a local SQLite dashboard and a Numbering Studio. The dashboard includes order search and details, date/status filters, CSV export, revenue and inquiries.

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

Open **Numbering Studio** from the sidebar or dashboard. Enter the start number, quantity, increment and minimum digits, then add a prefix or suffix if needed. Choose the paper size and orientation. You can upload PNG or JPEG artwork and click the preview to place the serial, or enter exact offsets in millimeters. **Download PDF** creates one numbered page per serial. Artwork is fitted to the page without stretching, and the draft stays in memory while the app is open.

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
