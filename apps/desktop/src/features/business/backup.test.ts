import { describe, it, expect } from "vitest";
import {
  checksum,
  parseBackup,
  validatePayload,
  type BackupPayload,
} from "./backup";
import { emptyBusiness } from "../../../electron/business-domain.mjs";
import { blank } from "../design/model";
const payload = (): BackupPayload => ({
  designs: [blank("promotion")],
  settings: {},
  business: emptyBusiness(),
});
describe("portable backup validation", () => {
  it("verifies an entire backup checksum and rejects changed payloads", async () => {
    const p = payload(),
      b = {
        format: "printflow-workspace-backup",
        version: 1,
        createdAt: new Date().toISOString(),
        checksum: await checksum(p),
        payload: p,
      };
    expect((await parseBackup(JSON.stringify(b))).payload.designs).toHaveLength(
      1,
    );
    b.payload.business.payees.push("Changed");
    await expect(parseBackup(JSON.stringify(b))).rejects.toThrow(/checksum/);
  });
  it("rejects unknown keys, invalid cheque profiles and malformed designs before writes", () => {
    expect(() =>
      validatePayload({ ...payload(), settings: { secret: "{}" } }),
    ).toThrow();
    expect(() =>
      validatePayload({
        ...payload(),
        settings: { "printflow-cheque-layouts-v1": "[{}]" },
      }),
    ).toThrow();
    expect(() => validatePayload({ ...payload(), designs: [{}] })).toThrow();
  });
  it("rejects unsupported backup versions", async () => {
    await expect(
      parseBackup(
        JSON.stringify({
          format: "printflow-workspace-backup",
          version: 2,
          createdAt: new Date().toISOString(),
          checksum: "0".repeat(64),
          payload: payload(),
        }),
      ),
    ).rejects.toThrow(/version/);
  });
});
