const fs = require("node:fs");
const path = require("node:path");
exports.openBusinessStore = async function (directory) {
  const { emptyBusiness, validateBusiness, applyBusinessCommand } =
    await import("./business-domain.mjs");
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, "business-records.json");
  let current = fs.existsSync(file)
    ? validateBusiness(JSON.parse(fs.readFileSync(file, "utf8")))
    : emptyBusiness();
  return {
    read: () => structuredClone(current),
    command(command) {
      const next = applyBusinessCommand(current, command),
        temporary = file + ".tmp";
      fs.writeFileSync(temporary, JSON.stringify(next));
      fs.renameSync(temporary, file);
      current = next;
      return structuredClone(current);
    },
  };
};
