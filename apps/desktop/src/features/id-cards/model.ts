import { pageSizes, sheetLayout } from "../../print-sheet";

export const templates = [
  { id: "corporate", name: "Corporate classic", description: "Staff & office", accent: "#243a73", background: "#f5f7fa" },
  { id: "campus", name: "Campus identity", description: "School & university", accent: "#167c69", background: "#f1fbf6" },
  { id: "event", name: "Event access", description: "Exhibitor & visitor", accent: "#923cba", background: "#201b38" },
  { id: "minimal", name: "Modern minimal", description: "Membership & clubs", accent: "#b46c33", background: "#fff9ed" },
  { id: "medical", name: "Healthcare", description: "Hospital & clinic", accent: "#147eb5", background: "#eef8ff" },
] as const;
export type TemplateId = (typeof templates)[number]["id"];
export type Orientation = "landscape" | "portrait";
export type CardSide = "front" | "back";
export type CardPerson = {
  id: string;
  name: string;
  role: string;
  number: string;
  department: string;
  validUntil: string;
  photo: string;
};
export type CardProject = {
  id: string;
  title: string;
  template: TemplateId;
  orientation: Orientation;
  organization: string;
  subtitle: string;
  accent: string;
  background: string;
  logo: string;
  photoShape: "rounded" | "circle" | "square";
  contact: string;
  backText: string;
  doubleSided: boolean;
  cutGuides: boolean;
  copies: number;
  people: CardPerson[];
  savedAt: string;
};
export const maxPeople = 100;
export const maxCards = 200;
export function newPerson(): CardPerson {
  return { id: crypto.randomUUID(), name: "", role: "", number: "", department: "", validUntil: "", photo: "" };
}
export function newProject(): CardProject {
  return {
    id: crypto.randomUUID(), title: "Untitled ID cards", template: "corporate", orientation: "landscape",
    organization: "", subtitle: "IDENTIFICATION CARD", accent: templates[0].accent, background: templates[0].background,
    logo: "", photoShape: "rounded", contact: "", backText: "If found, please return this card to the issuing organization.",
    doubleSided: true, cutGuides: true, copies: 1, people: [newPerson()], savedAt: "",
  };
}
export function size(orientation: Orientation) {
  return orientation === "landscape" ? { width: 85.6, height: 54 } : { width: 54, height: 85.6 };
}
export function cardSheet(orientation: Orientation) {
  const { width: itemWidth, height: itemHeight } = size(orientation);
  const [width, height] = pageSizes.A4;
  const margin = 10, gap = 3;
  return sheetLayout({
    width, height, margin, gap, itemWidth, itemHeight,
    columns: Math.floor((width - 2 * margin + gap) / (itemWidth + gap)),
    rows: Math.floor((height - 2 * margin + gap) / (itemHeight + gap)),
  })!;
}
const bounded = (value: unknown, length: number) => typeof value === "string" && value.length <= length;
const image = (value: unknown) => bounded(value, 2500000) && (value === "" || /^data:image\/(?:png|jpeg);base64,[a-z0-9+/=]+$/i.test(value as string));
export function validProject(value: unknown): value is CardProject {
  if (!value || typeof value !== "object") return false;
  const p = value as CardProject;
  return bounded(p.id, 40) && bounded(p.title, 120) && templates.some(template => template.id === p.template) &&
    ["landscape","portrait"].includes(p.orientation) && bounded(p.organization, 100) && bounded(p.subtitle, 70) &&
    /^#[0-9a-f]{6}$/i.test(p.accent) && /^#[0-9a-f]{6}$/i.test(p.background) && image(p.logo) &&
    ["rounded","circle","square"].includes(p.photoShape) && bounded(p.contact, 120) && bounded(p.backText, 240) &&
    typeof p.doubleSided === "boolean" && typeof p.cutGuides === "boolean" &&
    Number.isInteger(p.copies) && p.copies >= 1 && p.copies <= maxCards &&
    bounded(p.savedAt, 50) && Array.isArray(p.people) && p.people.length >= 1 && p.people.length <= maxPeople &&
    new Set(p.people.map(person => person?.id)).size === p.people.length &&
    p.people.every(person => person && bounded(person.id, 40) && bounded(person.name, 100) &&
      bounded(person.role, 80) && bounded(person.number, 50) && bounded(person.department, 80) &&
      bounded(person.validUntil, 30) && image(person.photo));
}
export function exportError(project: CardProject) {
  if (!validProject(project)) return "Check the card project fields.";
  if (!project.organization.trim()) return "Enter the organization name.";
  if (project.people.some(person => !person.name.trim() || !person.number.trim())) return "Every person needs a name and ID number.";
  if (new Set(project.people.map(person => person.number.trim().toLowerCase())).size !== project.people.length) return "Each person must have a unique ID number.";
  if (project.people.length * project.copies > maxCards) return "A print run can contain up to 200 cards.";
  return "";
}
