import {
  applyBusinessCommand,
  emptyBusiness,
  validateBusiness,
  type BusinessCommand,
  type BusinessState,
} from "../../../electron/business-domain.mjs";
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("printflow-business-preview", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("state");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function browser(command?: BusinessCommand): Promise<BusinessState> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("state", command ? "readwrite" : "readonly"),
        store = tx.objectStore("state"),
        r = store.get("current");
      let result: BusinessState;
      r.onsuccess = () => {
        try {
          const state = r.result ? validateBusiness(r.result) : emptyBusiness();
          result = command ? applyBusinessCommand(state, command) : state;
          if (command) store.put(result, "current");
        } catch (e) {
          tx.abort();
          reject(e);
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error || Error("Business transaction aborted"));
    });
  } finally {
    db.close();
  }
}
export async function readBusiness() {
  if (window.printflow) {
    if (!window.printflow.readBusiness)
      throw Error(
        "Restart the updated desktop app to enable business storage.",
      );
    return window.printflow.readBusiness();
  }
  return browser();
}
export async function businessCommand(command: BusinessCommand) {
  const result = window.printflow
    ? window.printflow.businessCommand
      ? await window.printflow.businessCommand(command)
      : await Promise.reject(Error("Restart the updated desktop app."))
    : await browser(command);
  window.dispatchEvent(new Event("printflow-business-updated"));
  return result;
}
export const lkr = (cents: number) =>
  `LKR ${(cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const today = () => new Date().toLocaleDateString("en-CA");
