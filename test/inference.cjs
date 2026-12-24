const { SeparationModel } = require("../separation.cjs"),
  fs = require("fs"),
  path = require("path"),
  assert = require("assert");
async function check(id) {
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "graph-")),
    file = path.join(dir, "input.pcm");
  const x = new Float32Array(88200);
  x[1024] = 0.5;
  x[1025] = 0.25;
  fs.writeFileSync(file, x);
  const model = new SeparationModel(id);
  await model.load(
    path.join(process.argv[2], require("../models.cjs")[id].file),
  );
  const names = await model.run(file, dir, () => {});
  for (let name of names)
    assert.equal(fs.statSync(path.join(dir, name + ".pcm")).size, x.byteLength);
  console.log(id, names);
  fs.rmSync(dir, { recursive: true });
}
check(process.argv[3]);
