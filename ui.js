const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  call = studio.call;
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const icon = (n) => '<i style="mask-image:url(icons/' + n + '.svg)"></i>';
const btn = (key, n, label = "", cls = "", tip = "") =>
  '<button class="' +
  cls +
  '" data-do="' +
  esc(key) +
  '" title="' +
  esc(tip || label || key) +
  '">' +
  (n ? icon(n) : "") +
  esc(label) +
  "</button>";
let data, tabs, index, drag, timer;
const current = () => tabs[index],
  song = () => data.songs.find((s) => s.id === current());
const pages = {
  home: "Track Separation",
  settings: "Desktop Settings",
  master: "Mastering",
  writer: "Lyric Writer",
  lists: "Setlists",
};
function notify(msg) {
  clearTimeout(timer);
  $("aside").hidden = false;
  $("aside").textContent = msg;
  timer = setTimeout(() => ($("aside").hidden = true), 6000);
}
window.onunhandledrejection = (e) => notify(e.reason.message);
function draw() {
  call("workspace", { tabs, index });
  $("header").innerHTML =
    btn("menu", "menu") +
    "<nav>" +
    tabs
      .map(
        (t, i) =>
          '<div draggable="true" data-tab="' +
          i +
          '" class="' +
          (i === index ? "selected" : "") +
          '">' +
          icon(pages[t] ? "library" : "audio-lines") +
          "<span>" +
          esc(
            pages[t] || data.songs.find((s) => s.id === t)?.name || "Library",
          ) +
          "</span>" +
          btn("close:" + i, "x") +
          "</div>",
      )
      .join("") +
    "</nav>" +
    btn("home", "plus") +
    "<b></b>" +
    btn("min", "minus") +
    btn("max", "square") +
    btn("quitWindow", "x", "", "danger");
  const s = song();
  if (s) {
    player(s);
    return;
  }
  dispose();
  $("#app").innerHTML =
    '<div class="side"><strong><img src="logo.svg">StemSplitter</strong>' +
    btn("open", "plus", "New", "primary") +
    Object.keys(pages)
      .filter((k) => k !== "settings")
      .map((k, i) =>
        btn(
          "page:" + k,
          ["audio-lines", "sliders-horizontal", "notebook-pen", "list-music"][
            i
          ],
          pages[k],
          current() === k ? "active" : "",
        ),
      )
      .join("") +
    "<b></b>" +
    btn(
      "page:settings",
      "settings",
      "Settings",
      current() === "settings" ? "active" : "",
    ) +
    "</div><main><small>YOUR WORKSPACE</small><h1>" +
    esc(pages[current()] || "Library") +
    "</h1><section></section></main>";
  $("section").innerHTML =
    current() === "settings"
      ? settings()
      : current() === "lists"
        ? playlists()
        : current() === "writer"
          ? writer()
          : library();
}
function library() {
  if (current() === "master")
    return (
      "<p>Open a track and adjust the mastering chain below its mixer.</p>" +
      data.songs
        .map((s) => btn("song:" + s.id, "music", s.name, "row"))
        .join("")
    );
  return (
    '<div class="drop" data-do="open">' +
    icon("upload") +
    "<h2>Drop audio or video here</h2><p>Choose one or more files · Up to 1.5 GB each</p>" +
    btn("open", "folder-open", "Browse files", "primary") +
    "</div><h2>Library <small>" +
    data.songs.length +
    "</small></h2>" +
    data.songs
      .map((s) => btn("song:" + s.id, "audio-lines", s.name, "row"))
      .join("")
  );
}
function settings() {
  return (
    appearancePanel() +
    '<article><h2>Desktop</h2><label><input type="checkbox" data-pref="startup" ' +
    (data.prefs.startup ? "checked" : "") +
    "> Launch on startup</label></article><article><h2>Model Manager</h2>" +
    data.models
      .map(
        (m) =>
          '<div class="line"><div><strong>' +
          esc(m.name) +
          "</strong><p>" +
          esc(m.license) +
          " · " +
          m.mb +
          " MB</p></div><b></b>" +
          (m.installed
            ? btn("verify:" + m.id, null, "Verify") +
              btn("delete:" + m.id, null, "Delete", "danger")
            : btn("download:" + m.id, "download", "Download")) +
          "</div>",
      )
      .join("") +
    '</article><article id="updates">' +
    updateSettings() +
    "</article>"
  );
}
function add(t) {
  tabs.push(t);
  index = tabs.length - 1;
  draw();
}
async function refresh() {
  data = await call("state");
  draw();
}
async function action(a) {
  const [k, v] = a.split(":");
  switch (k) {
    case "finished":
      $("#job")?.remove();
      return;
    case "record":
      return record(deck);
    case "theme":
      return changeLook("theme", v);
    case "restoreLook":
      return changeLook("reset");
    case "later":
      $("#notice")?.remove();
      return;
    case "updater":
      if (v === "skip") $("#notice")?.remove();
      return call("updater", v);
    case "export":
    case "options":
    case "rename":
    case "saveExport":
    case "remove":
    case "addList":
    case "list":
    case "createList":
    case "removeList":
    case "dismiss":
    case "newNote":
      return finish(k, v);
    case "sample":
    case "click":
    case "toggle":
    case "insert":
    case "edit":
    case "cue":
    case "analyze":
    case "lyrics":
      return practiceAction(a);
    case "play":
    case "volume":
    case "restart":
    case "move":
    case "pitch":
    case "reset":
    case "solo":
    case "mute":
    case "repeat":
      return transport(k, v);
    case "split":
      return runJob(k, $("#preset").value);
    case "download":
    case "verify":
    case "delete":
      return runJob(k, v);
    case "page":
      tabs[index] = v;
      break;
    case "settings":
    case "home":
      add(k);
      return;
    case "song":
      add(v);
      return;
    case "open":
      return importing();
    case "duplicate":
      add(current());
      return;
    case "others":
      tabs = [current()];
      index = 0;
      break;
    case "new":
      return call("window", ["home"]);
    case "detach":
      await call("window", [current()]);
      if (tabs.length === 1) {
        tabs = ["home"];
        break;
      }
    case "close": {
      const i = v === undefined ? index : +v;
      tabs.splice(i, 1);
      if (!tabs.length) return call("quitWindow");
      index = Math.min(index - (i < index ? 1 : 0), tabs.length - 1);
      break;
    }
    case "refresh":
      return refresh();
    default:
      return call(k, v);
  }
  draw();
}
async function importing(paths) {
  const added = await call("import", paths);
  if (added.length) {
    data = await call("state");
    add(added[0].id);
  }
}
document.onclick = (e) => {
  const b = e.target.closest("[data-do]"),
    t = e.target.closest("[data-tab]");
  if (b) action(b.dataset.do);
  else if (t) {
    index = +t.dataset.tab;
    draw();
  }
};
document.oncontextmenu = (e) => {
  let t = e.target.closest("[data-tab]");
  if (t) {
    index = +t.dataset.tab;
    draw();
    call("menu");
  }
};
document.onchange = (e) => {
  if (e.target.dataset.pref)
    call("prefs", { [e.target.dataset.pref]: e.target.checked });
};
document.ondragstart = (e) => {
  drag = e.target.closest("[data-tab]")?.dataset.tab;
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length)
    return importing([...e.dataTransfer.files].map((f) => studio.path(f)));
  let t = e.target.closest("[data-tab]");
  if (t && drag != null) {
    index = +t.dataset.tab;
    tabs.splice(index, 0, ...tabs.splice(+drag, 1));
    draw();
  }
};
document.onkeydown = (e) => {
  if (e.ctrlKey) {
    let a = { t: "home", w: "close", n: "new", o: "open", D: "duplicate" }[
      e.key
    ];
    if (a) {
      e.preventDefault();
      action(a);
    }
  }
};
studio.listen((k, v) =>
  k === "appearance"
    ? receiveAppearance(v)
    : k === "update"
      ? notice(v)
      : k === "progress"
        ? progress(Math.round(v * 100) + "%")
        : action(k),
);
async function init() {
  data = await call("state");
  applyAppearance(data.prefs.appearance);
  ({ tabs, index } = data.workspace || { tabs: ["home"], index: 0 });
  draw();
  notice(data.updateState);
  if (data.smoke) {
    add("settings");
    await action("theme:Dusk");
    await changeLook("layout", "Top bar");
    await changeLook("accent", "#5533dd");
    const prefs = (await call("state")).prefs;
    if (
      prefs.appearance.accent !== "#5533dd" ||
      document.body.dataset.theme !== "Dusk" ||
      document.body.dataset.layout !== "Top bar"
    )
      return call("smoke", 1);
    await action("restoreLook");
    if (
      document.body.dataset.theme !== "Studio" ||
      document.body.dataset.layout !== "Sidebar"
    )
      return call("smoke", 1);
    await action("duplicate");
    await action("close");
    if (!$("#updates") || tabs.length !== 2) return call("smoke", 1);
    const c = new AudioContext({ sampleRate: 44100 });
    const n = await SignalsmithStretch(c);
    n.connect(c.destination);
    await n.addBuffers([new Float32Array(44100), new Float32Array(44100)]);
    await n.schedule({ active: true, input: 0, rate: 0.8, semitones: 1 });
    await c.close();
    add(data.songs[0].id);
    while (!deck?.ready) await new Promise((r) => setTimeout(r, 50));
    await deck.ctx.audioWorklet.addModule("recorder-worklet.js");
    const id = deck.s.id;
    await call("job", { task: "analyze", id });
    await call("list", { id, create: "Rehearsal" });
    if ((await call("state")).lists[0].songs[0] !== id) return call("smoke", 1);
    transport("pitch", 1);
    transport("play");
    if (!deck.playing || deck.pitch !== 1) return call("smoke", 1);
    const mix = new Float32Array(await render(deck, false));
    const click = new Float32Array(await render(deck, true));
    console.log(
      "Rendered peaks",
      mix.reduce((a, b) => Math.max(a, b), 0),
      click.reduce((a, b) => Math.max(a, b), 0),
    );
    await uploadPcm(id, mix.buffer, { take: true });
    if ((await call("state")).songs[0].takes[0] !== "Take 1")
      return call("smoke", 1);
    await call(
      "smoke",
      mix.some((v) => v !== 0) &&
        click.some((v) => v !== 0) &&
        mix.every(Number.isFinite)
        ? 0
        : 1,
    );
  }
}
init();
function player(s) {
  if (
    deck?.s.id === s.id &&
    deck.s.group === s.group &&
    deck.s.takes?.length === s.takes?.length &&
    $("#play")
  )
    return;
  dispose();
  $("#app").innerHTML =
    '<main class="studio"><div class="songTitle">' +
    btn("page:home", "arrow-left", "Library") +
    "<h1>" +
    esc(s.name) +
    '</h1></div><div class="line"><select id="preset">' +
    data.models
      .filter((m) => m.id !== "words")
      .map(
        (m) =>
          '<option value="' +
          m.id +
          '" ' +
          (m.id === s.key ? "selected" : "") +
          ">" +
          esc(m.name) +
          (m.installed ? "" : " · download first") +
          "</option>",
      )
      .join("") +
    "</select>" +
    btn("split", "audio-lines", "Separate", "primary") +
    btn("settings", "settings", "Models") +
    "<b></b>" +
    btn("export", "download", "Export") +
    '<button id="record" data-do="record">' +
    icon("mic") +
    "Record</button>" +
    btn("options", "ellipsis") +
    '</div><section id="mixer"></section></main>';
  if (!s.duration) runJob("decode");
  else mixer(s);
}
let busy = false;
async function runJob(task, key) {
  if (busy) return;
  if (
    task === "download" &&
    key === "six" &&
    !confirm(
      "Research weights. The ONNX publisher lists MIT. Verify original terms for your intended use. Download 258 MB?",
    )
  )
    return;
  if (task === "delete" && !confirm("Delete this model from disk?")) return;
  busy = true;
  progress(task + "…");
  try {
    await call("job", { task, key, id: song()?.id });
    if (deck && ["lyrics", "analyze"].includes(task)) {
      deck.s = (await call("state")).songs.find((x) => x.id === deck.s.id);
      practice(deck);
    }
    notify("Completed · " + task);
    await refresh();
  } catch (e) {
    notify(e.message);
  } finally {
    busy = false;
    $("#job")?.remove();
  }
}
function progress(text) {
  if (!$("#job"))
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="job"><span></span>' + btn("cancel", null, "Cancel") + "</div>",
    );
  $("#job span").textContent = text;
}
