const fs = require("node:fs"),
  path = require("node:path"),
  { Worker } = require("node:worker_threads");
const media = require("./media.cjs"),
  models = require("./models.cjs");
function worker(d, signal, progress) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const job = new Worker(path.join(__dirname, "worker.cjs"), {
      workerData: d,
    });
    signal.addEventListener("abort", () => job.terminate(), { once: true });
    job.on("error", reject);
    job.on("message", (msg) =>
      msg.result ? resolve(msg.result) : progress(msg.p),
    );
    job.on("exit", () => reject(Error("Job stopped")));
  });
}
function pcm(root, s, name = "Original") {
  if (s.takes?.includes(name)) return path.join(root, s.id, name + ".pcm");
  if (name !== "Original" && !s.stems?.includes(name))
    throw Error("Unknown track");
  return path.join(
    root,
    s.id,
    name === "Original" ? "" : s.group,
    name + ".pcm",
  );
}
async function run(root, s, { key, task }, signal, progress) {
  const m = Object.hasOwn(models, key) ? models[key] : null,
    model = m && path.join(root, m.file);
  if (task === "download") return media.download(root, m, signal, progress);
  if (task === "delete") return fs.rmSync(model, { force: true });
  if (task === "verify") return media.verify(model, m);
  const input = pcm(root, s),
    base = path.dirname(input);
  fs.mkdirSync(base, { recursive: true });
  if (!fs.existsSync(input)) await media.decode(s.path, input, signal);
  s.duration = fs.statSync(input).size / 352800;
  if (task === "split") {
    if (!m || !fs.existsSync(model))
      throw Error("Download the selected model in Desktop Settings first");
    await media.verify(model, m);
    const group = require("node:crypto").randomUUID(),
      dir = path.join(base, group);
    fs.mkdirSync(dir);
    try {
      const stems = await worker(
        { task, input, dir, key, model },
        signal,
        progress,
      );
      if (s.group)
        fs.rmSync(path.join(base, s.group), { recursive: true, force: true });
      Object.assign(s, { stems, group, key });
    } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true });
      throw e;
    }
  }
  if (task === "analyze")
    s.analysis = await worker({ task, input }, signal, progress);
  if (task === "lyrics")
    s.words = await require("./lyrics.cjs").transcribe(
      s.stems?.includes("Vocals") ? pcm(root, s, "Vocals") : input,
      model,
      signal,
    );
}
module.exports = { run, worker, pcm };
