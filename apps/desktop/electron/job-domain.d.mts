import type {
  BusinessState,
  BusinessCommand,
  BusinessLine,
} from "./business-domain.mjs";
export interface JobArtwork {
  id: string;
  version: number;
  label: string;
  filename: string;
  mime: string;
  dataUrl: string;
  createdAt: string;
}
export interface PrintJobRecord {
  id: string;
  number: string;
  title: string;
  customer: string;
  contact: string;
  dueDate: string;
  status: string;
  specs: { paper: string; size: string; finishing: string; notes: string };
  lines: BusinessLine[];
  discountCents: number;
  sourceDocument?: string;
  artworks: JobArtwork[];
  approval: {
    versionId: string;
    approvedBy: string;
    recordedBy: string;
    at: string;
    note: string;
  } | null;
  events: {
    id: string;
    at: string;
    action: string;
    note: string;
    operator: string;
  }[];
  createdAt: string;
  updatedAt: string;
}
export const jobStages: string[];
export function validJobSpecs(v: unknown): boolean;
export function jobDate(v: unknown): boolean;
export function validArtifact(v: unknown): boolean;
export function validateJobs(
  jobs: unknown,
  totals: (doc: { lines: BusinessLine[]; discountCents: number }) => unknown,
): void;
export function jobDeadline(
  job: PrintJobRecord,
  today: string,
): "Closed" | "Overdue" | "Due today" | "Upcoming";
export function jobToken(id: string): string;
export function parseJobToken(value: unknown): string | null;
export function applyJobCommand(
  state: BusinessState,
  command: BusinessCommand,
  totals: (doc: { lines: BusinessLine[]; discountCents: number }) => unknown,
): void;
