const test = require("node:test"),
  assert = require("node:assert/strict");
const { placeTake } = require("../recording.js");
test("overdub aligns the playback clock, trims count-in and clips the tail", () => {
  const dest = new Float32Array(6);
  placeTake(dest, { frame: 98, data: [9, 8, 1, 2, 3, 4] }, 100);
  assert.deepEqual([...dest], [1, 1, 2, 2, 3, 3]);
});
