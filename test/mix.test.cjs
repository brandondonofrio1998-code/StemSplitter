const { audible, position } = require("../mix.js"),
  test = require("node:test"),
  assert = require("node:assert/strict");
test("mute overrides solo and multiple solos coexist", () => {
  let a = { gain: 0.75 },
    b = { solo: true, gain: 1 };
  assert.equal(audible(a, [a, b]), 0);
  a.solo = true;
  assert.equal(audible(a, [a, b]), 0.75);
  a.mute = true;
  assert.equal(audible(a, [a, b]), 0);
});
test("transport scales elapsed output time", () =>
  assert.equal(position(1, 2, 5, 0.5), 2.5));
