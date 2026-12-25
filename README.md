# StemSplitter

An experimental offline desktop practice studio for x64 Linux and Windows. Import local audio or video, isolate instruments, practice a section, edit lyrics and chords, then export a mix. No account, hosted application, embedded model weights or remote inference. Independent project, unaffiliated with Moises.

[Download v0.1.0](https://github.com/brandondonofrio1998-code/StemSplitter/releases/tag/v0.1.0) · [Linux installation by distribution](INSTALL-LINUX.md)

## Appearance in 0.1.1

The published 0.1.0 installers retain the original Studio interface. In the 0.1.1 source build, open **Settings → Appearance**. Studio, Dusk, Ember and Paper each supply a palette and default accent. Choose a custom accent after selecting the theme. Low-contrast text and waveforms use the theme's readable accent. Choose a full sidebar, narrow icon rail or top navigation, then set spacing, text size and corner shape.

Changes are stored locally and applied across open windows. **Reset appearance** restores Studio without changing models, projects or update preferences.

## Run from source

Install Git, Node.js 24 with npm, and system FFmpeg with ffprobe on PATH. The Linux build needs a graphical desktop. On Ubuntu install FFmpeg with `sudo apt install ffmpeg`. On Windows use `winget install --id Gyan.FFmpeg -e` and reopen the terminal. Use the commands below in Bash or PowerShell.

```sh
git clone https://github.com/brandondonofrio1998-code/StemSplitter.git
cd StemSplitter
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run check
npm run smoke
npm start
```

The explicit install fetches Electron while avoiding the optional ONNX GPU installer. Run the following from the project root on the target OS.

| Platform | Build |
| --- | --- |
| Linux | `npm run build -- --linux AppImage --x64 --publish never` |
| Windows | `npm run build -- --win nsis --x64 --publish never` |

Find the package in `dist/`. Make the AppImage executable with `chmod +x dist/*.AppImage`. Use a writable folder for updates. These builds are unsigned. Windows may require the Microsoft Visual C++ x64 redistributable for ONNX.

## First project

1. Open Settings and download one separation model. The download contacts Hugging Face and its file storage providers. Desktop Settings shows credits, size, verification and removal controls. See [architecture and exact checksums](ARCHITECTURE.md). No source audio is sent. Updates contact GitHub only on request or with startup checks enabled. The application disables ONNX telemetry and has no analytics or crash upload service.
2. Drop files on the library or use Ctrl+O. Batch imports register all files and open the first. Files are decoded on first open. Select a downloaded preset and choose Separate. Kim and MDX make vocal and backing pairs. HTDemucs adds drums, bass and other, with optional guitar and piano in the six-source version. Check weight terms before distributing models.
3. Press Space to play or pause, use Left and Right for ten seconds, Up and Down for volume, and 0 to restart. Use M and S to mute or solo. Click a waveform to seek. Pitch and playback rate are independent. Ctrl+T opens Home, Ctrl+N opens a window and Ctrl+W closes a tab. Right-click a tab for the application menu.
4. Analyze estimates tempo, key, bar phase, chords and sections. Select a section twice to start and stop looping. Use the pencil to edit a cue by time and label. Enter a single hyphen to delete it. Select a chord for guitar fret positions. Capo changes chart shapes. Use Click and a count-in for practice. The folder beside Click accepts a custom sample.
5. Transcribe needs Whisper base in Settings and [whisper-cli](https://github.com/ggml-org/whisper.cpp) on PATH. It prefers separated vocals. To build the CLI, clone whisper.cpp v1.8.2 and run `cmake -S . -B build -DBUILD_SHARED_LIBS=OFF` and `cmake --build build --config Release --target whisper-cli` there. Add the folder containing the executable to PATH before opening StemSplitter.
6. The song menu manages names and setlist membership. Expand Mastering for bass, treble, compression, limiting and RMS. Export Mix renders the full song with mixer and mastering settings. Click is a separate export. Stem exports preserve the raw separation. Choose text or MusicXML for the edited chart.

### Media and storage

Audio extensions include mp3, mp2, wav, m4a, aac, aifc, aiff, flac, ogg, opus, wma, amr and caf. For mid and midi, install FluidSynth and set STEMSPLITTER_SF2 to the path of your own SoundFont. The first audio stream is taken from mp4, m4v, mov, mkv, flv, mpeg or webm. Codec availability depends on your FFmpeg build. Export supports WAV, MP3, FLAC, M4A, OGG and ZIP.

Project metadata, local source paths, decoded audio, models and tabs live under Electron userData. Back up that directory with the app closed. Deleting a project removes its cache and annotations and leaves the original file alone. One minute of decoded stereo takes about 21 MB per track. The file picker accepts up to 1,500,000,000 bytes per input. Playback buffers tracks in RAM and offline rendering allocates another mix. Long recordings can exceed memory limits. Start with short tracks.

### Verification and limitations

`npm run check` checks syntax and runs automated tests including real FFmpeg round trips. `npm run smoke` uses a temporary profile and tests Electron, Signalsmith, rendering and tab state. To test downloaded weights separately, run `node test/inference.cjs MODEL_DIRECTORY mdx` and repeat with kim, four and six. These checks exercise tensor shapes, finite output and sample lengths. They do not grade separation quality.

Tempo is a single estimate with an assumed four-beat bar. Sections use energy and chroma novelty. Automatic chords are major/minor triads at one-second resolution. Difficulty filters simplify manually entered extensions. MusicXML represents one cue per measure with timestamps. Check estimates by ear. Whisper word timing is approximate. The limiter uses Web Audio dynamics compression and the meter reports RMS, not integrated LUFS. Mixer state is session-only. Record adds a local microphone take at normal speed and pitch. Use headphones and Stop & save before navigating away. Input latency depends on hardware. Check alignment before exporting. No voice cloning, AI generation, assistant or cloud collaboration.

## Release and update test

Version 0.1.0 is published. For the next release, verify that the Desktop workflow passed on main and package.json says 0.1.1. From a clean checkout use the following commands.

```sh
git tag -a v0.1.1 -m "StemSplitter 0.1.1"
git push origin v0.1.1
```

The tag must match package.json. GitHub Actions builds both targets, checks the version and creates a draft using the workflow token. Review both installers, block maps, latest.yml and latest-linux.yml in [Releases](https://github.com/brandondonofrio1998-code/StemSplitter/releases). Verify SHA256SUMS.txt and the installer hashes in each update manifest, then publish as a regular release. With 0.1.0 installed, test Settings → Check for updates. Verify Later, then check again, choose Download, quit normally and confirm the old version still runs. Check again and explicitly select Restart & install. Test Skip this version on a separate profile. Startup checks default to off. Builds from source do not self-update. Configure signing before wider distribution.

## Credits

MIT for the project code. Lucide icons carry [their own license](icons/LICENSE). Signalsmith Stretch, ONNX Runtime, Electron, electron-updater, fft.js and yazl have their respective upstream licenses. The bundled metronome sample was prepared with OpenAI Sound. FFmpeg, FluidSynth, whisper.cpp and model files are external. See [model sources](ARCHITECTURE.md).
