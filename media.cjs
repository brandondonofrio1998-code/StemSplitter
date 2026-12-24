const fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process"),
  { pipeline } = require("node:stream/promises"),
  { createHash, randomUUID } = require("node:crypto");
async function verify(dest, m) {
  const h = createHash("sha256");
  for await (const chunk of fs.createReadStream(dest)) h.update(chunk);
  if (h.digest("hex") !== m.sha) throw Error("SHA-256 mismatch for " + m.name);
}
async function download(dir, m, signal, progress) {
  const dest = path.join(dir, m.file),
    tmp = dest + randomUUID();
  try {
    const r = await fetch(m.url, { signal });
    if (!r.ok) throw Error(r.statusText);
    let bytes = 0,
      last = 0;
    const stream = fs.createWriteStream(tmp);
    stream.on("drain", () => {
      bytes = stream.bytesWritten;
      if (bytes - last > 1e6) {
        last = bytes;
        progress(Math.min(0.99, bytes / m.mb / 1e6));
      }
    });
    await pipeline(r.body, stream, { signal });
    await verify(tmp, m);
    signal.throwIfAborted();
    fs.renameSync(tmp, dest);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
function execute(cmd, args, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      windowsHide: true,
      signal,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "",
      err = "";
    child.stdout.on("data", (b) => (out = (out + b).slice(-5000)));
    child.stderr.on("data", (b) => (err = (err + b).slice(-1500)));
    child.on("error", reject);
    child.on("close", (c) =>
      c ? reject(Error(cmd + " failed: " + err)) : resolve(out),
    );
  });
}
function ff(args, signal) {
  return execute(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-y",
      "-protocol_whitelist",
      "file,pipe",
      ...args,
    ],
    signal,
  );
}
const raw = ["-f", "f32le", "-ar", "44100", "-ac", "2"];
async function decode(file, dest, signal) {
  const tmp = dest + ".tmp",
    wav = dest + ".wav";
  try {
    if (/\.midi?$/i.test(file)) {
      if (!process.env.STEMSPLITTER_SF2)
        throw Error("MIDI needs FluidSynth and STEMSPLITTER_SF2");
      await execute(
        "fluidsynth",
        ["-ni", "-F", wav, process.env.STEMSPLITTER_SF2, file],
        signal,
      );
      file = wav;
    }
    await execute(
      "ffprobe",
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "file,pipe",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=codec_name",
        file,
      ],
      signal,
    );
    await ff(["-i", file, "-map", "0:a:0", ...raw, tmp], signal);
    if (!fs.statSync(tmp).size) throw Error("Empty audio");
    fs.renameSync(tmp, dest);
  } finally {
    for (const f of [tmp, wav]) fs.rmSync(f, { force: true });
  }
}
async function encode(input, dest, signal) {
  return ff(
    [
      ...raw,
      "-i",
      input,
      ...(dest.endsWith(".ogg") ? ["-c:a", "libvorbis"] : []),
      dest,
    ],
    signal,
  );
}
module.exports = { decode, encode, ff, raw, verify, download, execute };
