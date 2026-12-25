const test = require("node:test"),
  assert = require("node:assert/strict"),
  { setup } = require("../updater.cjs");
test("no silent check, download or install, skip persists", async () => {
  let actions = [],
    p = {},
    u = Object.assign(new (require("events").EventEmitter)(), {
      checkForUpdates: () => actions.push("check"),
      downloadUpdate: () => actions.push("download"),
      quitAndInstall: () => actions.push("install"),
    });
  let run = setup(
    u,
    p,
    () => actions.push("saved"),
    () => {},
  );
  assert.equal(u.autoDownload, false);
  assert.equal(u.autoInstallOnAppQuit, false);
  await run("startup");
  await run("install");
  assert.deepEqual(actions, []);
  await run("check");
  u.emit("update-available", { version: "2" });
  assert.deepEqual(actions, ["check"]);
  await run("skip");
  assert.equal(p.skip, "2");
  await run("download");
  assert.deepEqual(actions, ["check", "saved"]);
  p.updates = true;
  await run("startup");
  u.emit("update-available", { version: "3" });
  await run("download");
  u.emit("update-downloaded", { version: "3" });
  assert.equal(actions.at(-1), "download");
  await run("install");
  assert.equal(actions.at(-1), "install");
});
test("skipping dismisses notices across windows and current status clears a stale offer", async () => {
  const u = new (require("events").EventEmitter)(),
    messages = [];
  u.downloadUpdate = () => assert.fail("stale update");
  const run = setup(
    u,
    {},
    () => {},
    (_, info) => messages.push(info),
  );
  u.emit("update-available", { version: "1.1.0" });
  await run("skip");
  assert.equal(messages.at(-1).status, "skipped");
  u.emit("update-available", { version: "1.2.0" });
  u.emit("update-not-available");
  await run("download");
  assert.equal(messages.at(-1).version, undefined);
});
