function updateSettings() {
  return (
    '<h2>Updates</h2><label><input type="checkbox" data-pref="updates" ' +
    (data.prefs.updates ? "checked" : "") +
    '> Check for updates on startup</label><div class="line">' +
    btn("updater:check", null, "Check for updates") +
    btn("releases", null, "GitHub Releases") +
    '</div><p id="status"></p>'
  );
}
function notice(info) {
  if (!info) return;
  const { version, status, detail } = info;
  const labels = {
    ready: "Ready to install",
    available: "Update available",
    skipped: "Skipped",
    downloading: "Downloading…",
    current: "Up to date",
    error: "Check failed",
  };
  const text =
    (labels[status] || "") + " " + (version || "") + " " + (detail || "");
  if ($("#status")) $("#status").textContent = text;
  if (!["ready", "available"].includes(status)) {
    $("#notice")?.remove();
    return;
  }
  $("#notice")?.remove();
  document.body.insertAdjacentHTML(
    "beforeend",
    '<div class="line" id="notice">' +
      esc(text) +
      (status === "ready"
        ? btn("updater:install", null, "Restart & install", "primary")
        : btn("updater:download", null, "Download", "primary") +
          btn("updater:skip", null, "Skip this version")) +
      btn("later", null, "Later") +
      "</div>",
  );
}
