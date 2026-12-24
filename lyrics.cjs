const fs = require("node:fs"),
  { ff, raw, execute, verify } = require("./media.cjs");
function parse(json) {
  return json.transcription
    .map((x) => ({
      at: x.offsets.from / 1000,
      end: x.offsets.to / 1000,
      label: x.text.trim(),
    }))
    .filter((w) => w.label);
}
async function transcribe(input, model, signal) {
  await verify(model, require("./models.cjs").words);
  const tmp = input + ".speech";
  try {
    await ff(
      [...raw, "-i", input, "-ar", "16000", "-ac", "1", tmp + ".wav"],
      signal,
    );
    await execute(
      "whisper-cli",
      [
        "-m",
        model,
        "-l",
        "auto",
        "-f",
        tmp + ".wav",
        "-oj",
        "-of",
        tmp,
        "-ml",
        "1",
        "-sow",
      ],
      signal,
    );
    return parse(JSON.parse(fs.readFileSync(tmp + ".json", "utf8")));
  } finally {
    for (let ext of [".wav", ".json"]) fs.rmSync(tmp + ext, { force: true });
  }
}
module.exports = { parse, transcribe };
