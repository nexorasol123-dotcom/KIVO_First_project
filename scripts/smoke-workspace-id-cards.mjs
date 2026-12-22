import { _electron as electron } from "@playwright/test";
import { resolve, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
import { readFile, rm } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";

const app = await electron.launch({
  args: [resolve("apps/desktop")],
  env: { ...process.env, PRINTFLOW_SMOKE_TEST: "1" },
  timeout: 60000,
});
let directory;
try {
  directory = await app.evaluate(({ app }) => app.getPath("userData"));
  const page = await app.firstWindow();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const navigate = name => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name, exact: true }).click();
  await navigate("Customers");
  await page.getByRole("button", { name: "New customer" }).click();
  await page.getByLabel("Customer / business name").fill("Smoke Test Academy");
  await page.getByLabel("Phone", { exact: true }).fill("0110000000");
  await page.getByRole("button", { name: "Save customer" }).click();
  await page.getByText("Smoke Test Academy", { exact: true }).waitFor();
  await navigate("Orders");
  await page.getByRole("button", { name: "New order" }).click();
  await page.getByLabel("Saved customer").selectOption({ label: "Smoke Test Academy · 0110000000" });
  await page.getByLabel("Print service").fill("ID cards");
  await page.getByLabel("Quantity", { exact: true }).fill("15");
  await page.getByLabel("Total (LKR)").fill("1500");
  await page.getByRole("button", { name: "Save order" }).click();
  await page.getByLabel("Record payment (LKR)").fill("500");
  await page.getByRole("button", { name: "Record payment", exact: true }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await page.getByRole("button", { name: "Approve & queue" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Print queue" }).click();
  await page.getByRole("button", { name: "Start production" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start production" }).click();
  await page.getByRole("button", { name: "Mark completed" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark completed" }).click();
  await page.locator(".workspace-job .workspace-completed").waitFor();
  if (process.argv.includes("--screenshots")) {
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:"artifacts/workspace-print-queue-smoke.png",fullPage:true});
  }
  const snapshot=await page.evaluate(()=>window.printflow.readWorkspace());
  assert.equal(snapshot.orders[0].status,"Completed");
  assert.equal(snapshot.orders[0].paid,500);
  assert.equal(snapshot.jobs[0].status,"completed");
  await navigate("ID Card Studio");
  await page.getByLabel("Organization name").fill("Smoke Test Academy");
  const cardholder = "පරීක්ෂණ කාඩ්පත";
  await page.getByLabel("Full name").fill(cardholder);
  await page.getByLabel("ID number").fill("CARD-001");
  await page.getByLabel("Position / role").fill("Student");
  await page.getByLabel("Department", { exact: true }).fill("Grade 12");
  const photo = await page.evaluate(() => {
    const canvas=document.createElement("canvas"); canvas.width=150; canvas.height=150;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#d8e4ec"; ctx.fillRect(0,0,150,150);
    ctx.fillStyle="#6f85a1"; ctx.beginPath(); ctx.arc(75,49,25,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(75,130,53,44,0,0,Math.PI*2); ctx.fill();
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Upload Cardholder photo").setInputFiles({name:"test-photo.png",mimeType:"image/png",buffer:Buffer.from(photo,"base64")});
  await page.getByRole("img",{name:"Cardholder photo",exact:true}).waitFor();
  await page.getByRole("button", { name: "Save project" }).click();
  await page.getByText("Project saved locally.", { exact: true }).waitFor();
  if (process.argv.includes("--screenshots")) {
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:"artifacts/id-card-studio-smoke.png",fullPage:true});
  }
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("img", { name: /back ID card preview/ }).waitFor();
  async function capturePdf(name) {
    const download = app.evaluate(({ session, app }, filename) => new Promise((resolve, reject) => {
      const timeout=setTimeout(()=>reject(new Error("ID card PDF export timed out")),30000);
      session.defaultSession.once("will-download", (_event,item)=>{
        const path=app.getPath("userData")+"/"+filename;
        item.setSavePath(path);
        item.once("done",(_event,state)=>{
          clearTimeout(timeout);
          if(state==="completed") resolve(path); else reject(new Error("PDF "+state));
        });
      });
    }), name);
    await page.getByRole("button", { name: "Export PDF", exact: true }).click();
    return PDFDocument.load(await readFile(await download));
  }
  const pdf=await capturePdf("id-card-smoke.pdf");
  assert.equal(pdf.getPageCount(),2);
  assert(Math.abs(pdf.getPage(0).getWidth()-210*72/25.4)<.02);
  assert(Math.abs(pdf.getPage(0).getHeight()-297*72/25.4)<.02);
  await page.getByRole("button", { name: "Design", exact: true }).click();
  await page.getByLabel("Card orientation").selectOption("portrait");
  await page.getByRole("button", { name: "Print setup", exact: true }).click();
  await page.getByLabel("PDF layout").selectOption("individual");
  const portrait=await capturePdf("portrait-id-card-smoke.pdf");
  assert.equal(portrait.getPageCount(),2);
  assert(Math.abs(portrait.getPage(0).getWidth()-54*72/25.4)<.02);
  assert(Math.abs(portrait.getPage(0).getHeight()-85.6*72/25.4)<.02);
  await navigate("Dashboard");
  await navigate("ID Card Studio");
  await page.getByRole("button", { name: "Content", exact: true }).click();
  assert.equal(await page.getByLabel("Full name").inputValue(),cardholder);
  assert.equal(await page.evaluate(()=>typeof window.require),"undefined");
  assert.equal(errors.length,0,errors.join("\n"));
  console.log("PASS: Electron customer, order, payment, production queue, editable ID card project, front/back A4 and portrait PDF sizes, and retained draft.");
} finally {
  await app.close();
  if (directory && dirname(resolve(directory))===resolve(tmpdir()) && /^printflow-smoke-\d+$/.test(basename(directory))) await rm(directory,{recursive:true,force:true});
}
