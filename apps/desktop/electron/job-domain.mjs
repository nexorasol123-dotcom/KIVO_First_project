export const jobStages = [
  "Designing",
  "Awaiting approval",
  "Printing",
  "Ready",
  "Delivered",
  "Cancelled",
];
export function validJobSpecs(specs) {
  return (
    !!specs &&
    ["paper", "size", "finishing"].every((k) => str(specs[k], 100)) &&
    str(specs.notes, 260)
  );
}
const str = (v, max, required = false) =>
  typeof v === "string" &&
  v.length <= max &&
  (!required || !!v.trim()) &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v);
const iso = (v) => str(v, 40, true) && Number.isFinite(Date.parse(v));
export function jobDate(v) {
  return (
    str(v, 10, true) &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v + "T12:00:00Z")) &&
    new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v
  );
}
const fail = (m) => {
  throw Error(m);
};
export function validArtifact(a) {
  if (
    !a ||
    !str(a.id, 80, true) ||
    !Number.isInteger(a.version) ||
    a.version < 1 ||
    a.version > 100 ||
    !str(a.label, 100, true) ||
    !str(a.filename, 180, true) ||
    !iso(a.createdAt) ||
    !["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(
      a.mime,
    ) ||
    typeof a.dataUrl !== "string" ||
    a.dataUrl.length > 4200000
  )
    return false;
  const prefix = `data:${a.mime};base64,`;
  if (!a.dataUrl.startsWith(prefix)) return false;
  const bytes = a.dataUrl.slice(prefix.length);
  if (
    !bytes.length ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(bytes) ||
    bytes.length % 4 !== 0
  )
    return false;
  return a.mime === "application/pdf"
    ? bytes.startsWith("JVBERi0")
    : a.mime === "image/png"
      ? bytes.startsWith("iVBORw0KGgo")
      : a.mime === "image/jpeg"
        ? bytes.startsWith("/9j/")
        : bytes.startsWith("UklGR");
}
export function validateJobs(jobs, totals) {
  if (jobs === undefined) return;
  if (!Array.isArray(jobs) || jobs.length > 1000)
    fail("Invalid job workspace records.");
  const ids = new Set(),
    numbers = new Set();
  for (const j of jobs) {
    if (
      !j ||
      !str(j.id, 80, true) ||
      !/^[-a-zA-Z0-9]{8,80}$/.test(j.id) ||
      ids.has(j.id) ||
      !str(j.number, 40, true) ||
      numbers.has(j.number) ||
      !str(j.title, 120, true) ||
      !str(j.customer, 160, true) ||
      !str(j.contact, 180) ||
      !jobDate(j.dueDate) ||
      !jobStages.includes(j.status) ||
      !iso(j.createdAt) ||
      !iso(j.updatedAt) ||
      !j.specs ||
      !["paper", "size", "finishing"].every((k) => str(j.specs[k], 100)) ||
      !str(j.specs.notes, 260) ||
      !Array.isArray(j.artworks) ||
      j.artworks.length > 100 ||
      !j.artworks.every(validArtifact) ||
      !Array.isArray(j.events) ||
      !j.events.length ||
      j.events.length > 1000 ||
      j.events.some(
        (e) =>
          !str(e.id, 80, true) ||
          !str(e.action, 80, true) ||
          !str(e.note, 400) ||
          !str(e.operator, 100, true) ||
          !iso(e.at),
      ) ||
      (j.sourceDocument !== undefined && !str(j.sourceDocument, 80, true))
    )
      fail("Invalid job or artwork snapshot.");
    totals({ lines: j.lines, discountCents: j.discountCents });
    const versions = new Set(),
      artifactIds = new Set();
    for (const a of j.artworks) {
      if (versions.has(a.version) || artifactIds.has(a.id))
        fail("Duplicate artwork version.");
      versions.add(a.version);
      artifactIds.add(a.id);
    }
    if (
      j.approval &&
      (!j.artworks.some((a) => a.id === j.approval.versionId) ||
        !str(j.approval.approvedBy, 100, true) ||
        !str(j.approval.recordedBy, 100, true) ||
        !str(j.approval.note, 400) ||
        !iso(j.approval.at))
    )
      fail("Invalid artwork approval.");
    if (["Printing", "Ready", "Delivered"].includes(j.status) && !j.approval)
      fail("Production jobs require a locked approved artwork version.");
    ids.add(j.id);
    numbers.add(j.number);
  }
}
export function jobDeadline(job, today) {
  if (!jobDate(today)) throw Error("Invalid deadline date.");
  if (["Delivered", "Cancelled"].includes(job.status)) return "Closed";
  return job.dueDate < today
    ? "Overdue"
    : job.dueDate === today
      ? "Due today"
      : "Upcoming";
}
export function jobToken(id) {
  if (!/^[-a-zA-Z0-9]{8,80}$/.test(id)) fail("Invalid job ID.");
  return `PRINTFLOW:JOB:${id}`;
}
export function parseJobToken(value) {
  const text = String(value).trim();
  const m =
    /^PRINTFLOW:JOB:([-a-zA-Z0-9]{8,80})$/.exec(text) ||
    /^#jobs\/([-a-zA-Z0-9]{8,80})$/.exec(text);
  return m?.[1] || null;
}
export function applyJobCommand(s, command, totals) {
  const p = command.payload,
    now = new Date().toISOString(),
    uuid = () => crypto.randomUUID();
  s.jobs = s.jobs || [];
  if (command.op === "saveJob") {
    const old = s.jobs.find((j) => j.id === p.id);
    if (p.id && !old) fail("Job no longer exists.");
    if (
      old &&
      (!["Designing", "Awaiting approval"].includes(old.status) || old.approval)
    )
      fail(
        "Unlock artwork approval before editing job specifications. Production/closed jobs cannot be edited.",
      );
    if (!str(p.operator, 100, true)) fail("Enter the operator name.");
    const source = p.sourceDocument
      ? s.documents.find(
          (d) => d.id === p.sourceDocument && d.status !== "Cancelled",
        )
      : null;
    if (p.sourceDocument && !source && !old)
      fail("Choose an available quotation/invoice.");
    let n = 1;
    while (s.jobs.some((j) => j.number === `JOB-${String(n).padStart(5, "0")}`))
      n++;
    const j = {
      id: old?.id || uuid(),
      number: old?.number || `JOB-${String(n).padStart(5, "0")}`,
      title: p.title,
      customer: old ? p.customer : source?.customer || p.customer,
      contact: old ? p.contact : source?.contact || p.contact,
      dueDate: p.dueDate,
      specs: p.specs,
      lines: old ? p.lines : structuredClone(source?.lines || p.lines),
      discountCents: old
        ? p.discountCents
        : (source?.discountCents ?? p.discountCents),
      status: old?.status || "Designing",
      artworks: old?.artworks || [],
      approval: null,
      events: old?.events || [],
      createdAt: old?.createdAt || now,
      updatedAt: now,
      ...(old?.sourceDocument || source?.id
        ? { sourceDocument: old?.sourceDocument || source.id }
        : {}),
    };
    j.events.push({
      id: uuid(),
      at: now,
      action: old ? "Job updated" : "Job created",
      operator: p.operator,
      note: "Specifications and pricing captured as a job snapshot",
    });
    s.jobs = [j, ...s.jobs.filter((v) => v.id !== j.id)];
    return;
  }
  const j = s.jobs.find((j) => j.id === p.id);
  if (!j) fail("Job not found in this local workspace.");
  if (!str(p.operator, 100, true))
    fail("Enter the operator name for job history.");
  const event = (action, note) => {
    j.events.push({ id: uuid(), at: now, action, note, operator: p.operator });
    j.updatedAt = now;
  };
  if (command.op === "addJobArtwork") {
    if (j.approval || !["Designing", "Awaiting approval"].includes(j.status))
      fail("Unlock approval before adding another artwork version.");
    const a = {
      id: uuid(),
      version: Math.max(0, ...j.artworks.map((a) => a.version)) + 1,
      label: p.label,
      filename: p.filename,
      mime: p.mime,
      dataUrl: p.dataUrl,
      createdAt: now,
    };
    if (!validArtifact(a))
      fail("Upload a valid PDF/PNG/JPEG/WebP artwork snapshot, at most 3 MB.");
    j.artworks.push(a);
    j.status = "Awaiting approval";
    event("Artwork version added", `Version ${a.version} · ${a.label}`);
  } else if (command.op === "prepareJobArtwork") {
    if (
      !j.approval ||
      j.approval.versionId !== p.versionId ||
      j.status === "Cancelled"
    )
      fail(
        "The requested version is not the current approved artwork. Review the job again.",
      );
    event(
      "Approved artwork prepared",
      `Version ${j.artworks.find((a) => a.id === p.versionId).version} downloaded for manual production`,
    );
  } else if (command.op === "approveJobArtwork") {
    if (j.approval || !["Designing", "Awaiting approval"].includes(j.status))
      fail("This job already has locked artwork or has entered production.");
    const a = j.artworks.find((a) => a.id === p.versionId);
    if (!a || !str(p.approvedBy, 100, true) || !str(p.note || "", 400))
      fail("Choose an artwork version and record who approved it.");
    j.approval = {
      versionId: a.id,
      approvedBy: p.approvedBy,
      recordedBy: p.operator,
      at: now,
      note: p.note || "",
    };
    event(
      "Artwork approval locked",
      `Version ${a.version} · approved by ${p.approvedBy}`,
    );
    j.status = "Awaiting approval";
  } else if (command.op === "revokeJobApproval") {
    if (
      !j.approval ||
      ["Delivered", "Cancelled"].includes(j.status) ||
      !str(p.reason, 400, true)
    )
      fail(
        "Enter a reason to unlock this approval. Closed jobs cannot be unlocked.",
      );
    event("Artwork approval revoked", p.reason);
    j.approval = null;
    j.status = "Designing";
  } else if (command.op === "jobStatus") {
    const allowed = {
      Designing: ["Awaiting approval", "Cancelled"],
      "Awaiting approval": ["Designing", "Printing", "Cancelled"],
      Printing: ["Ready", "Cancelled"],
      Ready: ["Delivered", "Cancelled"],
      Delivered: [],
      Cancelled: [],
    };
    if (!allowed[j.status]?.includes(p.status))
      fail("Invalid job stage transition.");
    if (p.status === "Designing" && j.approval)
      fail(
        "Revoke the recorded approval explicitly before returning to design.",
      );
    if (["Printing", "Ready", "Delivered"].includes(p.status) && !j.approval)
      fail("Approve and lock the exact artwork version before production.");
    if (p.status === "Cancelled" && !str(p.reason, 400, true))
      fail("Enter a cancellation reason.");
    event(
      "Stage changed",
      `${j.status} → ${p.status}${p.reason ? " · " + p.reason : ""}`,
    );
    j.status = p.status;
  } else fail("Unsupported job command.");
}
