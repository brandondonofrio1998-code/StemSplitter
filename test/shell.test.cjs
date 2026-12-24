const { accept } = require("../shell.cjs"),
  assert = require("node:assert"),
  test = require("node:test");
test("media input limits", () => {
  assert(accept("a.MOV", 1500000000));
  assert(!accept("a.exe", 9));
  assert(!accept("b.mid", 1500000001));
});
