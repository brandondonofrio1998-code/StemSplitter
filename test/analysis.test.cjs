const test = require("node:test"),
  assert = require("node:assert/strict"),
  { tempo, chord } = require("../analysis.cjs"),
  { transpose, shape } = require("../practice.js");
test("beat phase and chroma", () => {
  let a = tempo(Array.from({ length: 500 }, (_, i) => (i % 50 === 4 ? 1 : 0)));
  assert.equal(a.bpm, 120);
  assert.equal(a.offset, 0.04);
  assert.equal(chord([1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0]), "C");
});
test("capo and pitch preserve quality", () => {
  assert.equal(transpose("Cm7", -1), "Bm7");
  assert.equal(shape("E"), "0 · 2 · 2 · 1 · 0 · 0");
});
test("Whisper offsets are in milliseconds", () =>
  assert.deepEqual(
    require("../lyrics.cjs").parse({
      transcription: [{ offsets: { from: 500, to: 900 }, text: " word" }],
    }),
    [{ at: 0.5, end: 0.9, label: "word" }],
  ));
