process.env.ORT_DISABLE_TELEMETRY = "1";
const test = require("node:test"),
  assert = require("node:assert/strict");
test("immutable model URLs and hashes", () => {
  for (let m of Object.values(require("../models.cjs"))) {
    assert.match(m.sha, /^[a-f0-9]{64}$/);
    assert.match(m.url, /\/resolve\/[a-f0-9]{40}\//);
  }
});
test("native engine loads", () =>
  assert.ok(require("onnxruntime-node").InferenceSession));
