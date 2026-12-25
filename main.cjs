process.env.ORT_DISABLE_TELEMETRY = "1";
const staged = new Map();
let update, updateState;
let job;
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  ipcMain,
  dialog,
  shell,
} = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  { randomUUID } = require("node:crypto");
const { formats, accept } = require("./shell.cjs"),
  models = require("./models.cjs");
const smoke = process.argv.includes("--smoke");
if (smoke)
  app.setPath(
    "userData",
    fs.mkdtempSync(path.join(require("node:os").tmpdir(), "split-")),
  );
if (!smoke && !app.requestSingleInstanceLock()) app.exit(0);
app.on("second-instance", () => {
  const w = windows.keys().next().value;
  if (w) {
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
  }
});
app.commandLine.appendSwitch("disable-background-networking");
const root = app.getPath("userData"),
  file = path.join(root, "library.json"),
  icon = path.join(__dirname, "icon.png");
fs.mkdirSync(root, { recursive: true });
let db = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file))
    : { songs: [], lists: [], prefs: {}, windows: {} },
  tray;
if (smoke) {
  const id = randomUUID();
  fs.mkdirSync(path.join(root, id));
  const raw = new Float32Array(88200);
  raw[24000] = raw[24001] = 0.5;
  fs.writeFileSync(path.join(root, id, "Original.pcm"), raw);
  db.songs = [{ id, name: "Smoke test", duration: 1 }];
}
function save() {
  fs.writeFileSync(file + ".tmp", JSON.stringify(db));
  fs.renameSync(file + ".tmp", file);
}
const windows = new Map();
function broadcast(...args) {
  for (let w of windows.keys()) w.webContents.send("event", ...args);
}
function create(id = randomUUID(), tabs) {
  const w = new BrowserWindow({
    width: 1260,
    height: 800,
    minWidth: 480,
    minHeight: 320,
    frame: false,
    backgroundColor: "#101213",
    icon,
    show: !smoke,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  windows.set(w, id);
  if (tabs) db.windows[id] = { tabs, index: 0 };
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.on("closed", () => {
    windows.delete(w);
    for (const [ticket, item] of staged)
      if (item.w === w) {
        fs.rmSync(item.tmp, { force: true });
        staged.delete(ticket);
      }
    if (!quitting && windows.size) {
      delete db.windows[id];
      save();
    }
  });
  w.loadFile("index.html");
  if (smoke) {
    w.webContents.on("console-message", (e) => console.log(e.message));
    setTimeout(() => app.exit(1), 25000);
  }
  return w;
}
let quitting = false;
app.on("before-quit", () => (quitting = true));
app.on("window-all-closed", () => app.quit());
function menu(w) {
  const item = (label, accelerator, key) => ({
    label,
    accelerator,
    click: () => w.webContents.send("event", key),
  });
  return Menu.buildFromTemplate([
    {
      label: "File",
      submenu: [
        item("Home", "Ctrl+T", "home"),
        item("New Window", "Ctrl+N", "new"),
        item("Open Audio", "Ctrl+O", "open"),
        item("Close Tab", "Ctrl+W", "close"),
        { role: "close" },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "togglefullscreen" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { role: "resetZoom" },
      ],
    },
    {
      label: "Tabs",
      submenu: [
        item("Duplicate", "Ctrl+Shift+D", "duplicate"),
        item("Close others", undefined, "others"),
        item("Detach", undefined, "detach"),
      ],
    },
  ]);
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const ids = Object.keys(db.windows);
  if (ids.length) ids.forEach((id) => create(id));
  else create();
  if (
    app.isPackaged &&
    !smoke &&
    (process.platform === "win32" || process.env.APPIMAGE)
  ) {
    update = require("./updater.cjs").setup(
      require("electron-updater").autoUpdater,
      db.prefs,
      save,
      (k, v) => {
        updateState = v;
        broadcast(k, v);
      },
    );
    update("startup").catch(() => {});
  }
  if (!smoke) {
    tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 24 }));
    const first = () => windows.keys().next().value;
    const toggle = () =>
      first().isVisible() ? first().hide() : first().show();
    tray.on("click", toggle);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Show / Hide", click: toggle },
        ...["New Project", "Desktop Settings"].map((label, i) => ({
          label,
          click: () => {
            first().show();
            first().webContents.send("event", i ? "settings" : "open");
          },
        })),
        { role: "quit" },
      ]),
    );
  }
});
function startup(on) {
  if (process.platform === "linux") {
    const dir = path.join(app.getPath("appData"), "autostart"),
      dest = path.join(dir, "stemsplitter.desktop");
    fs.mkdirSync(dir, { recursive: true });
    if (on)
      fs.writeFileSync(
        dest,
        '[Desktop Entry]\nType=Application\nName=StemSplitter\nExec="' +
          (process.env.APPIMAGE || process.execPath) +
          '"' +
          (app.isPackaged ? "" : ' "' + __dirname + '"') +
          "\n",
      );
    else fs.rmSync(dest, { force: true });
  } else
    app.setLoginItemSettings({
      openAtLogin: on,
      args: app.isPackaged ? [] : [__dirname],
    });
}
ipcMain.handle("studio", async (e, action, arg) => {
  const w = BrowserWindow.fromWebContents(e.sender),
    id = windows.get(w);
  if (!id) throw Error("Unknown window");
  const song = db.songs.find((s) => s.id === arg?.id);
  const stage = staged.get(arg?.ticket);
  if (stage && (stage.w !== w || stage.song !== song))
    throw Error("Invalid render");
  switch (action) {
    case "stage": {
      const ticket = randomUUID(),
        tmp = path.join(root, ticket + ".pcm");
      fs.writeFileSync(tmp, "", { flag: "wx" });
      staged.set(ticket, { w, tmp, song });
      return ticket;
    }
    case "append": {
      if (!stage || arg.part.byteLength > 2097152)
        throw Error("Invalid audio block");
      return fs.promises.appendFile(stage.tmp, new Uint8Array(arg.part));
    }
    case "unstage":
      if (stage) {
        fs.rmSync(stage.tmp, { force: true });
        staged.delete(arg.ticket);
      }
      return;
    case "take": {
      if (
        !stage ||
        fs.statSync(stage.tmp).size !== Math.round(song.duration * 44100) * 8
      )
        throw Error("Incomplete recording");
      song.takes ??= [];
      const name = "Take " + (song.takes.length + 1);
      fs.renameSync(stage.tmp, path.join(root, song.id, name + ".pcm"));
      song.takes.push(name);
      break;
    }

    case "state":
      return {
        ...db,
        updateState,
        windows: undefined,
        workspace: db.windows[id],
        models: Object.values(models).map((m) => ({
          ...m,
          installed: fs.existsSync(path.join(root, m.file)),
        })),
        smoke,
      };
    case "workspace":
      db.windows[id] = arg;
      save();
      return;
    case "window":
      create(undefined, arg);
      return;
    case "menu":
      menu(w).popup({ window: w });
      return;
    case "min":
      w.minimize();
      return;
    case "max":
      w.isMaximized() ? w.unmaximize() : w.maximize();
      return;
    case "quitWindow":
      w.close();
      return;
    case "appearance": {
      const value = require("./appearance.js").appearanceOptions(arg);
      db.prefs.appearance = value;
      save();
      for (const other of windows.keys())
        if (other !== w) other.webContents.send("event", "appearance", value);
      return;
    }
    case "prefs":
      if (arg.startup !== undefined) startup(arg.startup);
      Object.assign(db.prefs, arg);
      break;
    case "import": {
      const paths =
        arg ||
        (
          await dialog.showOpenDialog(w, {
            properties: ["openFile", "multiSelections"],
            filters: [{ name: "Audio and video", extensions: formats }],
          })
        ).filePaths;
      const added = paths.map((p) => {
        const stat = fs.statSync(p);
        if (!stat.isFile() || !accept(p, stat.size))
          throw Error(
            "Unsupported format or size (limit 1.5 GB): " + path.basename(p),
          );
        return {
          id: randomUUID(),
          name: path.parse(p).name,
          path: p,
          created: Date.now(),
        };
      });
      db.songs.unshift(...added);
      save();
      broadcast("refresh");
      return added;
    }
    case "smoke":
      if (smoke) app.exit(arg);
      return;
    // services
    case "releases":
      return shell.openExternal(require("./updater.cjs").releases);
    case "updater":
      if (!update)
        throw Error(
          "Updates require an installed Windows build or Linux AppImage",
        );
      return update(arg);
    case "export": {
      const { formats, chart, archive } = require("./exports.cjs"),
        { kind, ext } = arg;
      if (!formats.includes(ext)) throw Error("Unsupported format");
      let suffix = ["txt", "musicxml", "zip"].includes(kind) ? kind : ext;
      const { filePath } = await dialog.showSaveDialog(w, {
        defaultPath:
          song.name.replace(/[^a-zA-Z0-9 _-]/g, "_") +
          "-" +
          kind +
          "." +
          suffix,
        filters: [{ name: suffix, extensions: [suffix] }],
      });
      if (!filePath) return;
      return require("./exports.cjs").saveExport(
        filePath,
        suffix,
        db.songs.map((s) => s.path),
        async (dest) =>
          (
            await dialog.showMessageBox(w, {
              type: "warning",
              message: "Replace this file?",
              detail: dest,
              buttons: ["Cancel", "Replace"],
              defaultId: 0,
              cancelId: 0,
            })
          ).response === 1,
        async (dest) => {
          if (suffix === "txt" || suffix === "musicxml")
            return fs.promises.writeFile(
              dest,
              chart(arg.chords, suffix === "musicxml"),
            );
          if (kind === "zip") return archive(root, song, ext, dest);
          if (!["mix", "click"].includes(kind))
            return require("./media.cjs").encode(
              require("./jobs.cjs").pcm(root, song, kind),
              dest,
            );
          if (!stage) throw Error("Missing render");
          await require("./media.cjs").encode(stage.tmp, dest);
        },
      );
    }
    case "list": {
      let list = db.lists.find((l) => l.id === arg.list);
      if (arg.create) {
        list = { name: arg.create, id: randomUUID(), songs: [] };
        db.lists.push(list);
      }
      if (arg.remove) db.lists = db.lists.filter((l) => l !== list);
      else if (song && list) {
        if (list.songs.includes(song.id))
          list.songs = list.songs.filter((id) => id !== song.id);
        else list.songs.push(song.id);
      }
      break;
    }
    case "remove": {
      if (job) throw Error("Wait until processing finishes");
      fs.rmSync(path.join(root, song.id), { recursive: true, force: true });
      db.songs = db.songs.filter((s) => s !== song);
      db.lists.forEach(
        (l) => (l.songs = l.songs.filter((id) => id !== song.id)),
      );
      break;
    }
    case "sample": {
      let f = path.join(__dirname, "click.wav");
      if (arg || !fs.existsSync(f)) {
        if (!arg) return null;
        f = (
          await dialog.showOpenDialog(w, {
            filters: [
              { name: "Click sample", extensions: ["wav", "ogg", "mp3"] },
            ],
          })
        ).filePaths[0];
      }
      if (!f) return null;
      if (fs.statSync(f).size > 2000000)
        throw Error("Choose a short sample under 2 MB");
      return Uint8Array.from(fs.readFileSync(f)).buffer;
    }
    case "annotation":
      if (["analysis", "words", "name", "notes"].includes(arg.field))
        song[arg.field] = arg.value;
      save();
      return;
    case "read": {
      const file = require("./jobs.cjs").pcm(root, song, arg.name);
      const f = await fs.promises.open(file);
      try {
        const buf = Buffer.alloc(
          Math.min(2097152, Math.max(0, (await f.stat()).size - arg.offset)),
        );
        const { bytesRead } = await f.read(buf, 0, buf.length, arg.offset);
        return buf.buffer.slice(0, bytesRead);
      } finally {
        await f.close();
      }
    }
    case "cancel":
      job?.abort();
      return;
    case "job": {
      if (job) throw Error("Another job is running");
      job = new AbortController();
      try {
        await require("./jobs.cjs").run(root, song, arg, job.signal, (p) =>
          broadcast("progress", p),
        );
        save();
        broadcast("refresh");
      } finally {
        job = null;
        broadcast("finished");
      }
      return;
    }
  }
  save();
  broadcast("refresh");
});
