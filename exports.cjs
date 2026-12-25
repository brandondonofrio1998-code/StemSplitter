const fs = require("node:fs"),
  path = require("node:path"),
  { pipeline } = require("node:stream/promises"),
  { encode } = require("./media.cjs"),
  { pcm } = require("./jobs.cjs");
const formats = ["wav", "mp3", "m4a", "flac", "ogg"];
function chart(chords, xml) {
  if (!xml)
    return (
      chords.map((x) => x.at.toFixed(2) + "s\t" + x.label).join("\n") + "\n"
    );
  const escape = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return (
    '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Chords</part-name></score-part></part-list><part id="P1">' +
    chords
      .map(({ label, at }, i) => {
        const m = label.match(/^([A-G])(#?)(m(?!aj))?/);
        return (
          '<measure number="' +
          (i + 1) +
          '">' +
          (i
            ? ""
            : "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>") +
          "<direction><direction-type><words>" +
          at.toFixed(2) +
          "s " +
          escape(label) +
          "</words></direction-type></direction>" +
          (m
            ? "<harmony><root><root-step>" +
              m[1] +
              "</root-step>" +
              (m[2] ? "<root-alter>1</root-alter>" : "") +
              "</root><kind>" +
              (m[3] ? "minor" : "major") +
              "</kind></harmony>"
            : "") +
          '<note><rest measure="yes"/><duration>4</duration></note></measure>'
        );
      })
      .join("") +
    "</part></score-partwise>"
  );
}
async function archive(root, s, ext, dest) {
  if (!formats.includes(ext)) throw Error("Unsupported format");
  const dir = fs.mkdtempSync(path.join(root, "zip-")),
    zip = new (require("yazl").ZipFile)();
  try {
    for (let name of s.stems || ["Original"]) {
      let f = path.join(dir, name + "." + ext);
      await encode(pcm(root, s, name), f);
      zip.addFile(f, path.basename(f));
    }
    const done = pipeline(zip.outputStream, fs.createWriteStream(dest));
    zip.end();
    await done;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
module.exports = { formats, chart, archive };

// Use a sibling staging file to preserve an existing export if encoding fails.
async function saveExport(file, suffix, sources, confirm, write) {
  const dest = file.toLowerCase().endsWith("." + suffix)
    ? file
    : file + "." + suffix;
  const exists = fs.existsSync(dest);
  if (exists) {
    const stat = fs.statSync(dest);
    if (
      sources.some((p) => {
        if (!p || !fs.existsSync(p)) return false;
        const source = fs.statSync(p);
        return stat.dev === source.dev && stat.ino === source.ino;
      })
    )
      throw Error("Choose a different file to keep the imported audio intact.");
    if (dest !== file && !(await confirm(dest))) return false;
  }
  const temp = path.join(
    path.dirname(dest),
    ".stemsplitter-" + require("node:crypto").randomUUID() + "." + suffix,
  );
  try {
    await write(temp);
    if (!exists && fs.existsSync(dest))
      throw Error(
        "A file appeared at the export path. Choose a different name.",
      );
    fs.renameSync(temp, dest);
    return true;
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
module.exports.saveExport = saveExport;
