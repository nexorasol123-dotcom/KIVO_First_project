import { describe, it, expect } from "vitest";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  applyBusinessCommand as act,
  emptyBusiness,
  validateBusiness,
  documentTotals,
} from "../../../electron/business-domain.mjs";
import {
  jobDeadline,
  jobToken,
  parseJobToken,
  validArtifact,
} from "../../../electron/job-domain.mjs";
const jobPayload = () => ({
  title: "Wedding thanks cards",
  customer: "QA Customer",
  contact: "0770000000",
  dueDate: "2026-12-19",
  specs: {
    paper: "300 gsm matte",
    size: "A6",
    finishing: "Trim",
    notes: "Match the approved colours",
  },
  lines: [{ description: "Thanks cards", quantity: 100, unitCents: 5000 }],
  discountCents: 1000,
  operator: "QA Operator",
});
const artifact = {
  label: "Customer v1",
  filename: "proof.pdf",
  mime: "application/pdf",
  dataUrl: "data:application/pdf;base64,JVBERi0xLjcK",
};
function create() {
  return act(emptyBusiness(), { op: "saveJob", payload: jobPayload() });
}
describe("job workflow and artwork locks", () => {
  it("creates immutable job specs from a quotation snapshot without new payments or print jobs", () => {
    let s = act(emptyBusiness(), {
      op: "saveDocument",
      payload: {
        type: "Quotation",
        customer: "Quote customer",
        contact: "",
        date: "2026-12-19",
        validUntil: "2026-12-25",
        lines: [{ description: "Labels", quantity: 500, unitCents: 1200 }],
        discountCents: 0,
        notes: "",
      },
    });
    const doc = s.documents[0];
    s = act(s, {
      op: "saveJob",
      payload: { ...jobPayload(), sourceDocument: doc.id },
    });
    expect(s.jobs![0].customer).toBe("Quote customer");
    expect(s.jobs![0].lines).toEqual(doc.lines);
    const cloned = structuredClone(s.jobs![0].lines);
    s = act(s, {
      op: "saveDocument",
      payload: {
        ...doc,
        lines: [{ description: "Updated label", quantity: 1, unitCents: 1 }],
      },
    });
    expect(s.jobs![0].lines).toEqual(cloned);
    expect(s.cheques).toHaveLength(0);
  });
  it("blocks production until an exact existing artwork version is approved", () => {
    let s = create();
    const id = s.jobs![0].id;
    s = act(s, {
      op: "jobStatus",
      payload: { id, status: "Awaiting approval", operator: "QA" },
    });
    expect(() =>
      act(s, {
        op: "jobStatus",
        payload: { id, status: "Printing", operator: "QA" },
      }),
    ).toThrow(/Approve/);
    s = act(s, {
      op: "addJobArtwork",
      payload: { id, ...artifact, operator: "QA" },
    });
    const v = s.jobs![0].artworks[0];
    expect(() =>
      act(s, {
        op: "approveJobArtwork",
        payload: {
          id,
          versionId: "wrong",
          approvedBy: "Client",
          operator: "QA",
        },
      }),
    ).toThrow();
    s = act(s, {
      op: "approveJobArtwork",
      payload: {
        id,
        versionId: v.id,
        approvedBy: "Client",
        operator: "QA",
        note: "Confirmed by customer",
      },
    });
    expect(s.jobs![0].approval?.versionId).toBe(v.id);
    expect(() =>
      act(s, {
        op: "addJobArtwork",
        payload: { id, ...artifact, operator: "QA" },
      }),
    ).toThrow(/Unlock/);
    expect(() =>
      act(s, {
        op: "saveJob",
        payload: { ...jobPayload(), id, title: "Changed" },
      }),
    ).toThrow(/Unlock/);
    s = act(s, {
      op: "jobStatus",
      payload: { id, status: "Printing", operator: "QA" },
    });
    s = act(s, {
      op: "jobStatus",
      payload: { id, status: "Ready", operator: "QA" },
    });
    s = act(s, {
      op: "jobStatus",
      payload: { id, status: "Delivered", operator: "QA" },
    });
    expect(jobDeadline(s.jobs![0], "2027-01-01")).toBe("Closed");
    expect(() =>
      act(s, {
        op: "revokeJobApproval",
        payload: { id, operator: "QA", reason: "Change" },
      }),
    ).toThrow(/Closed/);
  });
  it("keeps prior bytes and approval history when replacing a version through explicit reapproval", () => {
    let s = create();
    const id = s.jobs![0].id;
    s = act(s, {
      op: "addJobArtwork",
      payload: { id, ...artifact, operator: "QA" },
    });
    const a = s.jobs![0].artworks[0];
    s = act(s, {
      op: "approveJobArtwork",
      payload: { id, versionId: a.id, approvedBy: "Client", operator: "QA" },
    });
    expect(() =>
      act(s, {
        op: "prepareJobArtwork",
        payload: { id, versionId: "other", operator: "QA" },
      }),
    ).toThrow(/not the current/);
    s = act(s, {
      op: "revokeJobApproval",
      payload: {
        id,
        reason: "Customer requests a colour change",
        operator: "QA",
      },
    });
    expect(s.jobs![0].status).toBe("Designing");
    s = act(s, {
      op: "addJobArtwork",
      payload: {
        id,
        ...artifact,
        label: "v2",
        dataUrl: "data:application/pdf;base64,JVBERi0xLjgK",
        operator: "QA",
      },
    });
    expect(s.jobs![0].artworks[0]).toEqual(a);
    expect(s.jobs![0].artworks[1].version).toBe(2);
    expect(s.jobs![0].approval).toBeNull();
    expect(
      s.jobs![0].events.some((e) => e.action === "Artwork approval revoked"),
    ).toBe(true);
  });
  it("repeats as a new quotation preserving complete specs and historical prices, without old approval/payments", () => {
    let s = create();
    const j = s.jobs![0];
    s = act(s, {
      op: "repeatJobQuotation",
      payload: { id: j.id, date: "2026-12-20" },
    });
    const q = s.documents[0];
    expect(q.type).toBe("Quotation");
    expect(q.status).toBe("Draft");
    expect(q.payments).toEqual([]);
    expect(q.lines).toEqual(j.lines);
    expect(q.jobSpecs).toEqual(j.specs);
    expect(q.sourceJob).toBe(j.id);
    expect(documentTotals(q).total).toBe(documentTotals(j).total);
    s = act(s, {
      op: "repeatJobQuotation",
      payload: { id: j.id, date: "2026-12-20" },
    });
    expect(s.documents[0].number).not.toBe(q.number);
    expect(s.jobs).toHaveLength(1);
  });
  it("computes overdue/today at date boundaries and excludes closed jobs", () => {
    const j = create().jobs![0];
    expect(jobDeadline(j, "2026-12-18")).toBe("Upcoming");
    expect(jobDeadline(j, "2026-12-19")).toBe("Due today");
    expect(jobDeadline(j, "2026-12-20")).toBe("Overdue");
    expect(jobDeadline({ ...j, status: "Cancelled" }, "2026-12-20")).toBe(
      "Closed",
    );
    expect(() =>
      act(create(), {
        op: "saveJob",
        payload: { ...jobPayload(), dueDate: "2026-02-30" },
      }),
    ).toThrow();
  });
  it("keeps old backups compatible and restores locked artifacts by job ID without replacing destination data", () => {
    const old = emptyBusiness();
    delete old.jobs;
    expect(validateBusiness(old)).toBe(old);
    let s = create();
    const id = s.jobs![0].id;
    s = act(s, {
      op: "addJobArtwork",
      payload: { id, ...artifact, operator: "QA" },
    });
    s = act(s, {
      op: "approveJobArtwork",
      payload: {
        id,
        versionId: s.jobs![0].artworks[0].id,
        approvedBy: "Client",
        operator: "QA",
      },
    });
    const restored = act(old, { op: "restoreMerge", payload: { state: s } });
    expect(restored.jobs![0]).toEqual(s.jobs![0]);
    const conflict = structuredClone(s);
    conflict.jobs![0].title = "Different import";
    expect(
      act(s, { op: "restoreMerge", payload: { state: conflict } }).jobs![0]
        .title,
    ).toBe(s.jobs![0].title);
    const invalid = structuredClone(s);
    invalid.jobs![0].approval!.versionId = "Missing";
    expect(() => validateBusiness(invalid)).toThrow();
  });
  it("rejects executable or malformed attachments and unknown/incomplete commands", () => {
    const s = create(),
      id = s.jobs![0].id;
    expect(() =>
      act(s, {
        op: "addJobArtwork",
        payload: { id, ...artifact, mime: "text/html", operator: "QA" },
      }),
    ).toThrow();
    expect(() =>
      act(s, {
        op: "addJobArtwork",
        payload: {
          id,
          ...artifact,
          dataUrl: "data:application/pdf;base64,abcd",
          operator: "QA",
        },
      }),
    ).toThrow();
    expect(
      validArtifact({
        ...artifact,
        id: "a",
        version: 1,
        createdAt: new Date().toISOString(),
      }),
    ).toBe(true);
    expect(() =>
      act(s, { op: "saveJob", payload: { ...jobPayload(), operator: "" } }),
    ).toThrow();
  });
});
describe("job QR interoperability", () => {
  it("round-trips a real QR image into a job-only token and rejects arbitrary links", () => {
    const token = jobToken("12345678-1234-1234-1234-123456789abc"),
      q = QRCode.create(token, { errorCorrectionLevel: "M" }),
      size = (q.modules.size + 8) * 6,
      pixels = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < q.modules.size; y++)
      for (let x = 0; x < q.modules.size; x++)
        if (q.modules.get(y, x))
          for (let dy = 0; dy < 6; dy++)
            for (let dx = 0; dx < 6; dx++) {
              const i = (((y + 4) * 6 + dy) * size + (x + 4) * 6 + dx) * 4;
              pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
            }
    const decoded = jsQR(pixels, size, size);
    expect(decoded?.data).toBe(token);
    expect(parseJobToken(decoded!.data)).toBe(
      "12345678-1234-1234-1234-123456789abc",
    );
    expect(parseJobToken("https://example.com/#jobs/12345678")).toBeNull();
    expect(parseJobToken("PRINTFLOW:JOB:../../private")).toBeNull();
  });
});
