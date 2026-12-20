import { validDocument, type DesignDocument } from "../design/model";
import { validFields, templates } from "../certificates/model";
import { validLayout } from "../cheques/model";
import {
  validateBusiness,
  type BusinessState,
} from "../../../electron/business-domain.mjs";
import { readBusiness, businessCommand } from "./storage";
export const settingKeys = [
  "printflow-preferences",
  "printflow-cheque-layouts-v1",
  "printflow-brand-kit-v1",
  "printflow-certificates-v1",
  "printflow-certificate-favorites",
  "printflow-certificate-autosave",
] as const;
export interface BackupPayload {
  designs: DesignDocument[];
  settings: Record<string, string>;
  business: BusinessState;
}
export interface WorkspaceBackup {
  format: "printflow-workspace-backup";
  version: 1;
  createdAt: string;
  checksum: string;
  payload: BackupPayload;
}
async function readAllProjects() {
  return new Promise<DesignDocument[]>((resolve, reject) => {
    const r = indexedDB.open("printflow-designs", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("projects", { keyPath: "id" });
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const db = r.result,
        tx = db.transaction("projects"),
        q = tx.objectStore("projects").getAll();
      q.onsuccess = () => {
        db.close();
        resolve(q.result);
      };
      q.onerror = () => {
        db.close();
        reject(q.error);
      };
    };
  });
}
function validCertificate(d: unknown) {
  if (!d || typeof d !== "object") return false;
  const r = d as { id?: string; templateId?: string; fields?: unknown };
  return (
    typeof r.id === "string" &&
    r.id.length < 100 &&
    templates.some((t) => t.id === r.templateId) &&
    validFields(r.fields)
  );
}
export function validatePayload(value: unknown): BackupPayload {
  if (!value || typeof value !== "object")
    throw Error("Invalid backup payload.");
  const p = value as BackupPayload;
  if (
    !Array.isArray(p.designs) ||
    p.designs.length > 300 ||
    !p.designs.every(validDocument) ||
    new Set(p.designs.map((d) => d.id)).size !== p.designs.length ||
    !p.settings ||
    typeof p.settings !== "object" ||
    Array.isArray(p.settings)
  )
    throw Error("Invalid design backup.");
  validateBusiness(p.business);
  for (const [k, raw] of Object.entries(p.settings)) {
    if (
      !(settingKeys as readonly string[]).includes(k) ||
      typeof raw !== "string"
    )
      throw Error("Unexpected backup setting.");
    const v = JSON.parse(raw);
    if (
      k === "printflow-cheque-layouts-v1" &&
      (!Array.isArray(v) || !v.every(validLayout))
    )
      throw Error("Invalid cheque profiles.");
    if (
      k === "printflow-certificates-v1" &&
      (!Array.isArray(v) || v.length > 30 || !v.every(validCertificate))
    )
      throw Error("Invalid certificate designs.");
    if (
      k === "printflow-certificate-favorites" &&
      (!Array.isArray(v) ||
        v.length > 200 ||
        !v.every((id) => typeof id === "string" && id.length < 100))
    )
      throw Error("Invalid favourites.");
    if (
      k === "printflow-certificate-autosave" &&
      v !== null &&
      !validCertificate({ ...v, id: "autosave" })
    )
      throw Error("Invalid certificate autosave.");
    if (k === "printflow-preferences") {
      if (
        !v ||
        !v.state ||
        typeof v.state.dark !== "boolean" ||
        typeof v.state.collapsed !== "boolean" ||
        (v.state.palette !== undefined &&
          !["violet", "ocean", "emerald", "rose", "amber", "graphite"].includes(
            v.state.palette,
          )) ||
        [v.state.readable, v.state.motion].some(
          (a) => a !== undefined && typeof a !== "boolean",
        )
      )
        throw Error("Invalid appearance preferences.");
    }
    if (
      k === "printflow-brand-kit-v1" &&
      (!v ||
        ![v.background, v.primary, v.text].every((c) =>
          /^#[a-f0-9]{6}$/i.test(c),
        ) ||
        ![v.name, v.business, v.contact, v.font].every(
          (s) => typeof s === "string" && s.length <= 180,
        ))
    )
      throw Error("Invalid brand kit.");
  }
  return p;
}
export async function checksum(payload: BackupPayload) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function captureBackup(): Promise<WorkspaceBackup> {
  const settings: Record<string, string> = {};
  for (const key of settingKeys) {
    const raw = localStorage.getItem(key);
    if (raw !== null) settings[key] = raw;
  }
  const payload = validatePayload({
    designs: await readAllProjects(),
    settings,
    business: await readBusiness(),
  });
  const serialized = JSON.stringify(payload);
  if (serialized.length > 100000000)
    throw Error(
      "Workspace backup exceeds 100 MB. Export large design projects individually first.",
    );
  return {
    format: "printflow-workspace-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    checksum: await checksum(payload),
    payload,
  };
}
export async function parseBackup(raw: string): Promise<WorkspaceBackup> {
  if (raw.length > 100000000) throw Error("Backup exceeds 100 MB.");
  const v = JSON.parse(raw) as WorkspaceBackup;
  if (
    v.format !== "printflow-workspace-backup" ||
    v.version !== 1 ||
    !Number.isFinite(Date.parse(v.createdAt)) ||
    !/^[a-f0-9]{64}$/.test(v.checksum)
  )
    throw Error("Unsupported backup format/version.");
  validatePayload(v.payload);
  if ((await checksum(v.payload)) !== v.checksum)
    throw Error("Backup checksum mismatch. The file is incomplete or changed.");
  return v;
}
function putProjects(projects: DesignDocument[], remove: string[] = []) {
  return new Promise<void>((resolve, reject) => {
    const r = indexedDB.open("printflow-designs", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("projects", { keyPath: "id" });
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const db = r.result,
        tx = db.transaction("projects", "readwrite"),
        store = tx.objectStore("projects");
      for (const id of remove) store.delete(id);
      for (const d of projects) store.put(d);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
function mergedSettings(key: string, incoming: string, current: string | null) {
  if (!current) return incoming;
  const a = JSON.parse(current),
    b = JSON.parse(incoming);
  if (key === "printflow-certificates-v1") {
    const merged = [
      ...a,
      ...b.filter(
        (v: { id: string }) =>
          !a.some((old: { id: string }) => old.id === v.id),
      ),
    ];
    if (merged.length > 30)
      throw Error(
        "Certificate merge exceeds the current 30-design library limit. Export individual projects first.",
      );
    return JSON.stringify(merged);
  }
  if (key === "printflow-cheque-layouts-v1") {
    const id = (v: {
      bank: string;
      name: string;
      printerName?: string;
      trayName?: string;
      paper?: string;
      rotate?: boolean;
    }) =>
      JSON.stringify([
        v.bank,
        v.name,
        v.printerName,
        v.trayName,
        v.paper,
        v.rotate,
      ]);
    return JSON.stringify([
      ...a,
      ...b.filter(
        (v: Parameters<typeof id>[0]) =>
          !a.some((old: Parameters<typeof id>[0]) => id(old) === id(v)),
      ),
    ]);
  }
  if (key === "printflow-certificate-favorites")
    return JSON.stringify([...new Set([...a, ...b])]);
  return current;
}
export async function restoreBackup(
  backup: WorkspaceBackup,
  recoveryChecksum: string,
  replacePreferences: boolean,
) {
  const checked = await parseBackup(JSON.stringify(backup)),
    before = await captureBackup();
  if (before.checksum !== recoveryChecksum)
    throw Error(
      "Workspace changed since the recovery copy. Create a fresh recovery backup first.",
    );
  const existing = new Set(before.payload.designs.map((d) => d.id)),
    add = checked.payload.designs.filter((d) => !existing.has(d.id));
  const changes: Record<string, string> = {};
  for (const [key, value] of Object.entries(checked.payload.settings))
    changes[key] =
      key === "printflow-preferences" && replacePreferences
        ? value
        : mergedSettings(key, value, localStorage.getItem(key));
  validatePayload({
    ...before.payload,
    designs: [...before.payload.designs, ...add],
    settings: { ...before.payload.settings, ...changes },
  });
  try {
    await putProjects(add);
    for (const [key, value] of Object.entries(changes))
      localStorage.setItem(key, value);
    await businessCommand({
      op: "restoreMerge",
      payload: { state: checked.payload.business },
    });
  } catch (e) {
    try {
      await putProjects(
        before.payload.designs,
        add.map((d) => d.id),
      );
      for (const key of settingKeys) {
        const previous = before.payload.settings[key];
        if (previous === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, previous);
      }
    } catch {
      throw Error(
        "Restore failed and automatic rollback was incomplete. Use your downloaded recovery backup.",
      );
    }
    throw e;
  }
  return {
    added: add.length,
    skipped: checked.payload.designs.length - add.length,
  };
}
