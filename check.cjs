const { execFileSync } = require("node:child_process");
for (let f of require("node:fs")
  .readdirSync(".")
  .filter((n) => /\.c?js$/.test(n)))
  execFileSync(process.execPath, ["--check", f]);
