const test = require("node:test"),
  assert = require("node:assert/strict"),
  { formats, chart, archive } = require("../exports.cjs"),
  fs = require("node:fs"),
  path = require("node:path"),
  { decode, encode } = require("../media.cjs");
test("all codecs and ZIP", async (t) => {
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "export-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.mkdirSync(path.join(dir, "song"));
  let file = path.join(dir, "song", "Original.pcm");
  await decode(path.join(__dirname, "..", "click.wav"), file);
  for (let ext of formats) {
    await encode(file, file + "." + ext);
    await decode(file + "." + ext, file + ".decoded");
    assert(fs.statSync(file + ".decoded").size > 0);
  }
  await archive(dir, { id: "song" }, "wav", file + ".zip");
  assert.equal(fs.readFileSync(file + ".zip").toString("ascii", 0, 2), "PK");
});
test("escaped chart", () =>
  assert.match(chart([{ at: 0, label: "Am<&" }], true), /Am&lt;&amp;/));
