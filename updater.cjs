const releases =
  "https://github.com/brandondonofrio1998-code/StemSplitter/releases";
function setup(updater, prefs, save, send) {
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.allowPrerelease = false;
  let version,
    ready = false,
    offered = false,
    checking = false;
  const message = (status, detail) =>
    send("update", { status, version, detail });
  updater.on("error", (e) => {
    checking = false;
    message("error", e.message);
  });
  updater.on("update-available", (info) => {
    version = info.version;
    offered = prefs.skip !== version;
    checking = false;
    message(offered ? "available" : "skipped");
  });
  updater.on("update-not-available", () => {
    checking = false;
    offered = false;
    version = undefined;
    message("current");
  });
  updater.on("update-downloaded", (info) => {
    version = info.version;
    ready = true;
    message("ready");
  });
  return async (action) => {
    switch (action) {
      case "startup":
        if (!prefs.updates) return;
      case "check":
        if (!checking && !ready) {
          checking = true;
          try {
            await updater.checkForUpdates();
          } finally {
            checking = false;
          }
        } else if (ready) message("ready");
        break;
      case "download":
        if (offered && !ready) {
          message("downloading");
          await updater.downloadUpdate();
        }
        break;
      case "skip":
        if (version) {
          prefs.skip = version;
          offered = false;
          save();
          message("skipped");
        }
        break;
      case "install":
        if (ready) updater.quitAndInstall(false, true);
        break;
    }
  };
}
module.exports = { setup, releases };
