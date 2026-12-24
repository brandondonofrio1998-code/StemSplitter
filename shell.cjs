const formats =
  "mp3 mp2 wav m4a aac aifc aiff flac ogg opus wma amr caf mid midi mp4 m4v mov mkv flv mpeg webm".split(
    " ",
  );
function accept(file, size) {
  return (
    formats.includes(file.split(".").pop().toLowerCase()) &&
    size > 0 &&
    size <= 1500000000
  );
}
module.exports = { formats, accept };
