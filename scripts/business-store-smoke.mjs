import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  {
    openBusinessStore,
  } = require("../apps/desktop/electron/business-store.cjs");
const dir = mkdtempSync(path.join(tmpdir(), "printflow-business-qa-")),
  file = path.join(dir, "business-records.json");
try {
  const store = await openBusinessStore(dir);
  store.command({
    op: "profile",
    payload: {
      studio: "QA Studio",
      address: "QA address",
      phone: "0770000000",
      email: "qa@example.invalid",
      operator: "QA Operator",
    },
  });
  const before = readFileSync(file, "utf8");
  assert.throws(() =>
    store.command({
      op: "saveDocument",
      payload: { type: "Invoice", customer: "Bad" },
    }),
  );
  assert.equal(readFileSync(file, "utf8"), before);
  const reopened = await openBusinessStore(dir);
  assert.equal(reopened.read().profile.studio, "QA Studio");
  assert.throws(() => reopened.command({ op: "unknown", payload: {} }));
  writeFileSync(file, '{"broken":true}');
  await assert.rejects(() => openBusinessStore(dir));
  console.log(
    "PASS: desktop durable storage reload, rejected writes leave bytes unchanged, corrupt state is not silently reset.",
  );
} finally {
  if (
    !path.resolve(dir).startsWith(path.resolve(tmpdir()) + path.sep) ||
    !path.basename(dir).startsWith("printflow-business-qa-")
  )
    throw Error("Unexpected temporary QA path");
  for (const name of ["business-records.json", "business-records.json.tmp"]) {
    try {
      unlinkSync(path.join(dir, name));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  rmdirSync(dir);
}
