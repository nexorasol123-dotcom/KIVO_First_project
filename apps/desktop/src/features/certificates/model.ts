import { validLayout, type CertificateLayout } from "./layout";
export type Category =
  | "Completion"
  | "Achievement"
  | "Participation"
  | "Appreciation"
  | "Academic"
  | "Sports"
  | "Employee"
  | "Training";
export interface CertificateTemplate {
  id: string;
  name: string;
  category: Category;
  description: string;
  style:
    | "classic"
    | "modern"
    | "botanical"
    | "minimal"
    | "onyx"
    | "regal"
    | "crimson"
    | "siyapatha"
    | "chancellor"
    | "nelum"
    | "sapphire"
    | "araliya"
    | "sandalwood"
    | "emerald";
  orientation?: "landscape" | "portrait";
  language?: "en" | "si";
  color: string;
  background: string;
  tag?: string;
}
export const templates: CertificateTemplate[] = [
  {
    id: "nelum-gold",
    name: "Nelum Gold · නෙළුම්",
    category: "Completion",
    description: "නෙළුම් මල් සහ රන් මායිම් සහිත අභිමානවත් සැලසුමක්.",
    style: "nelum",
    color: "#ab8739",
    background: "#fffdf7",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "sapphire-sinhala",
    name: "Neela Lekha · නීල ලේඛා",
    category: "Participation",
    description: "නිල් සහ රන් රේඛා සමඟ නවීන සිංහල සහතිකයක්.",
    style: "sapphire",
    color: "#ba9247",
    background: "#fff",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "araliya-merit",
    name: "Araliya Merit · අරලිය",
    category: "Achievement",
    description: "ලා පැහැති මල් රටා සහිත විශිෂ්ටත්ව ඇගයීමක්.",
    style: "araliya",
    color: "#9b5363",
    background: "#fffaf8",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "sandalwood-honour",
    name: "Sandun Honour · සඳුන්",
    category: "Appreciation",
    description: "සාම්ප්‍රදායික රතු සහ රන් පෝට්‍රේට් සහතිකයක්.",
    style: "sandalwood",
    color: "#a17332",
    background: "#fffdf6",
    orientation: "portrait",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "emerald-scholars",
    name: "Haritha Scholar · හරිත",
    category: "Training",
    description: "හරිත ජ්‍යාමිතික රාමුවක් සහිත පුහුණු සහතිකයක්.",
    style: "emerald",
    color: "#3a7460",
    background: "#fcfdf9",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "onyx-prestige",
    name: "Onyx Prestige",
    category: "Appreciation",
    description: "Black texture, metallic gold and elegant script.",
    style: "onyx",
    color: "#b68d35",
    background: "#fffefa",
    tag: "PREMIUM",
  },
  {
    id: "royal-azure",
    name: "Royal Azure",
    category: "Participation",
    description: "Sculpted navy waves with a gold award ribbon.",
    style: "regal",
    color: "#bd913d",
    background: "#fff",
    tag: "PREMIUM",
  },
  {
    id: "crimson-laureate",
    name: "Crimson Laureate",
    category: "Achievement",
    description: "Confident crimson geometry. Gold distinction.",
    style: "crimson",
    color: "#b68a2f",
    background: "#fff",
    tag: "PREMIUM",
  },
  {
    id: "siyapatha",
    name: "Siyapatha · සියපත",
    category: "Academic",
    description: "සිංහල සහතික සඳහා රන්වන් පෝට්‍රේට් සැලසුමක්.",
    style: "siyapatha",
    color: "#b49a4b",
    background: "#fffefb",
    orientation: "portrait",
    language: "si",
    tag: "සිංහල",
  },
  {
    id: "chancellor",
    name: "The Chancellor",
    category: "Academic",
    description: "Formal ivory portrait with a burgundy wax seal.",
    style: "chancellor",
    color: "#8e303d",
    background: "#fffef8",
    orientation: "portrait",
    tag: "PREMIUM",
  },
  {
    id: "heritage",
    name: "The Heritage",
    category: "Completion",
    description: "Timeless detail. A well-earned moment.",
    style: "classic",
    color: "#ae8745",
    background: "#fffdf7",
    tag: "FEATURED",
  },
  {
    id: "evergreen",
    name: "Evergreen",
    category: "Achievement",
    description: "A fresh perspective on achievement.",
    style: "botanical",
    color: "#2e6a59",
    background: "#fcfcf7",
    tag: "POPULAR",
  },
  {
    id: "perspective",
    name: "New Perspective",
    category: "Participation",
    description: "Bold geometry, beautifully balanced.",
    style: "modern",
    color: "#545ab5",
    background: "#fff",
  },
  {
    id: "gratitude",
    name: "A Little Gratitude",
    category: "Appreciation",
    description: "Make their contribution unforgettable.",
    style: "minimal",
    color: "#a46364",
    background: "#fffaf8",
  },
  {
    id: "scholar",
    name: "The Scholar",
    category: "Academic",
    description: "For milestones that deserve distinction.",
    style: "classic",
    color: "#334b78",
    background: "#fffef9",
  },
  {
    id: "victory",
    name: "Victory Edition",
    category: "Sports",
    description: "Celebrate the effort behind every win.",
    style: "modern",
    color: "#bd723c",
    background: "#fffdf9",
  },
  {
    id: "recognition",
    name: "Above & Beyond",
    category: "Employee",
    description: "Recognize the people who make it happen.",
    style: "minimal",
    color: "#326b76",
    background: "#f9fcfd",
  },
  {
    id: "growth",
    name: "Room to Grow",
    category: "Training",
    description: "A new skill. A new chapter.",
    style: "botanical",
    color: "#716491",
    background: "#fdfbff",
  },
];
export interface CertificateFields {
  language: "en" | "si";
  heading: string;
  presentation: string;
  dateLabel: string;
  footer: string;
  signatory2: string;
  role2: string;
  recipient: string;
  organization: string;
  course: string;
  title: string;
  message: string;
  date: string;
  signatory: string;
  role: string;
  serial: string;
  accent: string;
  font: "serif" | "sans" | "sinhala" | "script" | "abhaya";
  logo: string;
  signature: string;
  signature2: string;
  redSeal?: boolean;
  sealColor?: string;
  paperWidth?: number;
  paperHeight?: number;
  layout: CertificateLayout;
}
export interface SavedDesign {
  id: string;
  templateId: string;
  fields: CertificateFields;
  savedAt: string;
}
export interface Recipient {
  name: string;
  course: string;
}
export const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function formatCertificateDate(value: string, language: "en" | "si") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (language === "si")
    return `${year} ${["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"][month - 1] || ""} ${day}`;
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
export function localizedFields(language: "en" | "si", category: Category) {
  const subtitles: Record<Category, string> = {
    Completion: "පාඨමාලා සම්පූර්ණ කිරීම",
    Achievement: "විශිෂ්ට ජයග්‍රහණය",
    Participation: "සහභාගීත්වය",
    Appreciation: "සේවය ඇගයීම",
    Academic: "අධ්‍යාපනික විශිෂ්ටත්වය",
    Sports: "ක්‍රීඩා ජයග්‍රහණය",
    Employee: "සේවක ඇගයීම",
    Training: "පුහුණු පාඨමාලාව සම්පූර්ණ කිරීම",
  };
  return language === "si"
    ? {
        language,
        heading: "සහතික පත්‍රය",
        title: subtitles[category],
        presentation: "මෙම සහතිකය ගෞරවයෙන් පිරිනමනු ලබන්නේ",
        message:
          "දැක්වූ කැපවීම, දක්ෂතාව සහ විශිෂ්ට කුසලතා අගය කරමින් මෙම සහතිකය පිරිනමනු ලැබේ.",
        dateLabel: "නිකුත් කළ දිනය",
        role: "බලයලත් අත්සන",
        role2: "වැඩසටහන් සම්බන්ධීකාරක",
        font: "sinhala" as const,
      }
    : {
        language,
        heading: "CERTIFICATE",
        title: `OF ${category === "Academic" ? "EXCELLENCE" : category === "Employee" ? "RECOGNITION" : category === "Sports" ? "ACHIEVEMENT" : category.toUpperCase()}`,
        presentation: "THIS CERTIFICATE IS PROUDLY PRESENTED TO",
        message:
          "In recognition of dedication, commitment and outstanding accomplishment in",
        dateLabel: "DATE OF ISSUE",
        role: "Authorized signatory",
        role2: "Program coordinator",
        font: "serif" as const,
      };
}
export function initialFields(t: CertificateTemplate): CertificateFields {
  return {
    ...localizedFields(t.language || "en", t.category),
    footer: "",
    signatory2: "",
    recipient: "",
    organization: "",
    course: "",
    date: localDate(),
    signatory: "",
    serial: "CERT-0001",
    accent: t.color,
    font:
      t.language === "si"
        ? "abhaya"
        : ["onyx", "regal", "crimson"].includes(t.style)
          ? "script"
          : "serif",
    logo: "",
    signature: "",
    signature2: "",
    redSeal: false,
    sealColor: "#c9152c",
    layout: {},
  };
}
export function validFields(value: unknown): value is CertificateFields {
  if (!value || typeof value !== "object") return false;
  const fields = value as Record<string, unknown>;
  const date = new Date(`${fields.date}T12:00:00`);
  const dateParts = String(fields.date).split("-").map(Number);
  const limits: Record<string, number> = {
    language: 2,
    heading: 80,
    presentation: 160,
    dateLabel: 80,
    footer: 180,
    signatory2: 80,
    role2: 80,
    recipient: 100,
    organization: 100,
    course: 140,
    title: 100,
    message: 700,
    date: 10,
    signatory: 80,
    role: 80,
    serial: 40,
    accent: 7,
    font: 7,
    logo: 2800000,
    signature: 2800000,
    signature2: 2800000,
  };
  return (
    Object.entries(limits).every(
      ([key, max]) =>
        typeof fields[key] === "string" &&
        (fields[key] as string).length <= max,
    ) &&
    (fields.redSeal === undefined || typeof fields.redSeal === "boolean") &&
    (fields.sealColor === undefined ||
      /^#[0-9a-f]{6}$/i.test(String(fields.sealColor))) &&
    [fields.paperWidth, fields.paperHeight].every(
      (v) =>
        v === undefined ||
        (typeof v === "number" && Number.isFinite(v) && v >= 50 && v <= 1000),
    ) &&
    validLayout(fields.layout) &&
    [fields.signature, fields.signature2].every(
      (value) =>
        !value ||
        /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(String(value)),
    ) &&
    /^#[0-9a-f]{6}$/i.test(String(fields.accent)) &&
    ["en", "si"].includes(String(fields.language)) &&
    ["serif", "sans", "sinhala", "script", "abhaya"].includes(
      String(fields.font),
    ) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(fields.date)) &&
    date.getFullYear() === dateParts[0] &&
    date.getMonth() + 1 === dateParts[1] &&
    date.getDate() === dateParts[2] &&
    (!fields.logo ||
      /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(
        String(fields.logo),
      ))
  );
}
export function loadDesigns(): SavedDesign[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("printflow-certificates-v1") || "[]",
    );
    if (!Array.isArray(value)) return [];
    return value
      .map((d) => {
        if (!d || typeof d !== "object") return d;
        const template = templates.find((t) => t.id === d.templateId);
        return template && d.fields && typeof d.fields === "object"
          ? { ...d, fields: { ...initialFields(template), ...d.fields } }
          : d;
      })
      .filter(
        (d): d is SavedDesign =>
          !!d &&
          typeof d.id === "string" &&
          typeof d.savedAt === "string" &&
          templates.some((t) => t.id === d.templateId) &&
          validFields(d.fields),
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}
export function parseRecipients(csv: string): Recipient[] {
  if (csv.length > 1_000_000)
    throw new Error("CSV files must be smaller than 1 MB.");
  csv = csv.replace(/^\ufeff/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let quoteClosed = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (quoted) {
        quoted = false;
        quoteClosed = true;
      } else if (!cell.trim() && !quoteClosed) {
        cell = "";
        quoted = true;
      } else throw new Error("Invalid CSV quoting. Use the sample CSV format.");
    } else if (!quoted && (c === "," || c === "\n" || c === "\r")) {
      row.push(cell.trim());
      cell = "";
      quoteClosed = false;
      if (c !== ",") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (c === "\r" && csv[i + 1] === "\n") i++;
      }
    } else if (quoteClosed) {
      if (!/\s/.test(c))
        throw new Error("Invalid characters after a quoted CSV field.");
    } else cell += c;
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const header =
    rows.shift()?.map((s) => {
      const key = s.replace(/^\ufeff/, "").toLowerCase();
      return key === "නම" ? "name" : key === "පාඨමාලාව" ? "course" : key;
    }) || [];
  const nameIndex = header.indexOf("name");
  const courseIndex = header.indexOf("course");
  if (nameIndex < 0 || new Set(header).size !== header.length)
    throw new Error(
      "CSV needs a unique name header and an optional course header.",
    );
  if (!rows.length || rows.length > 100)
    throw new Error("Import between 1 and 100 recipients at a time.");
  const seen = new Set<string>();
  return rows.map((cells, index) => {
    const name = cells[nameIndex] || "";
    const course = courseIndex >= 0 ? cells[courseIndex] || "" : "";
    if (
      !name ||
      name.length > 100 ||
      course.length > 140 ||
      cells.length !== header.length
    )
      throw new Error(
        `Check row ${index + 2}: name is required (max 100 characters), course max 140 characters, and columns must match the header.`,
      );
    const key = `${name.toLowerCase()}\u0000${course.toLowerCase()}`;
    if (seen.has(key))
      throw new Error(`Duplicate recipient on row ${index + 2}.`);
    seen.add(key);
    return { name, course };
  });
}
export function exportError(fields: CertificateFields, bulk: boolean): string {
  if (!validFields(fields)) return "Check your certificate fields and date.";
  if (
    (!bulk && !fields.recipient.trim()) ||
    !fields.organization.trim() ||
    !fields.course.trim() ||
    !fields.title.trim() ||
    !fields.heading.trim() ||
    !fields.signatory.trim()
  )
    return "Add a recipient, institution, course, title and signatory before exporting. For bulk export, recipient names come from your CSV.";
  return "";
}
