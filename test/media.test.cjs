const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path");
const { decode, encode, verify } = require("../media.cjs");
test("roundtrip through ffprobe and ffmpeg", async (t) => {
  let dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "audio-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  let file = path.join(dir, "sample");
  fs.writeFileSync(file, Buffer.alloc(352800));
  await encode(file, file + ".wav");
  await decode(file + ".wav", file + ".out");
  assert.equal(fs.statSync(file + ".out").size, 352800);
  await assert.rejects(verify(file, { sha: "bad" }));
  const c = new AbortController();
  c.abort();
  await assert.rejects(decode(file + ".wav", file + ".out", c.signal));
});
test("MDX non-power-of-two FFT roundtrip", () => {
  const f = require("../separation.cjs").transform(5120),
    a = new Float64Array(10240),
    b = a.slice(),
    c = a.slice();
  a[72] = 1;
  f(b, a);
  f(c, b, true);
  assert(Math.abs(c[72] - 1) < 1e-7);
});
