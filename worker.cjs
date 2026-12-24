const { parentPort, workerData: d } = require("node:worker_threads");
async function work() {
  if (d.task === "split") {
    const model = new (require("./separation.cjs").SeparationModel)(d.key);
    await model.load(d.model);
    return model.run(d.input, d.dir, (p) => parentPort.postMessage({ p }));
  }
  return require("./analysis.cjs").analyze(d.input);
}
work().then((result) => parentPort.postMessage({ result }));
