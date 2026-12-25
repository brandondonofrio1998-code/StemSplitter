# Install StemSplitter 0.1.0 on Linux

Use the [x86-64 AppImage](https://github.com/brandondonofrio1998-code/StemSplitter/releases/download/v0.1.0/StemSplitter-0.1.0.AppImage) on a graphical Linux desktop. Run `uname -m` to check for `x86_64`. ARM, 32-bit and musl-only installations are outside this build. One portable file covers the distributions below. No DEB, RPM or Flatpak is required.

## 1. Install local dependencies

Choose the row that matches your distribution. Run the command in a terminal. Keep FUSE 3 installed. The compatibility library for FUSE 2 can coexist with it.

| Distribution | Command |
| --- | --- |
| Ubuntu 24.04 and 26.04, Linux Mint 22, Debian 13 | `sudo apt update && sudo apt install ffmpeg libfuse2t64 curl` |
| Ubuntu 22.04, Linux Mint 21, Debian 12, Pop!_OS 22.04 | `sudo apt update && sudo apt install ffmpeg libfuse2 curl` |
| Fedora Workstation | `sudo dnf install ffmpeg-free fuse-libs curl` |
| Arch, EndeavourOS, CachyOS, Manjaro | `sudo pacman -S --needed ffmpeg fuse2 curl` |
| openSUSE Tumbleweed or Leap | `sudo zypper install libfuse2 curl` then `zypper search -s ffmpeg` and install the listed FFmpeg command-line package with `sudo zypper install PACKAGE_NAME`. The package version varies by release. |

If FFmpeg is already installed, keep your build if it provides both programs. Fedora's free build and some openSUSE packages have a limited codec selection. Test WAV first. Minimal desktops may also need GTK 3, NSS, ALSA and a working audio service. These are setup instructions. Automated Linux packaging runs on Ubuntu 24.04. Other distributions have not each been tested.

Check both commands before continuing.

```bash
ffmpeg -version
ffprobe -version
```

See the [AppImage FUSE guide](https://docs.appimage.org/user-guide/troubleshooting/fuse.html), [Ubuntu package index](https://packages.ubuntu.com/noble/libfuse2t64), [Debian package index](https://packages.debian.org/trixie/libfuse2t64) and [Fedora FUSE libraries](https://packages.fedoraproject.org/pkgs/fuse/fuse-libs/).

## 2. Download and verify

Use the commands below or download the AppImage and [checksum file](https://github.com/brandondonofrio1998-code/StemSplitter/releases/download/v0.1.0/SHA256SUMS.txt) from the release page. The checksums detect corruption. The application is unsigned.

```bash
mkdir -p "$HOME/Applications/StemSplitter"
cd "$HOME/Applications/StemSplitter" || exit
base=https://github.com/brandondonofrio1998-code/StemSplitter/releases/download/v0.1.0
curl -fLO "$base/StemSplitter-0.1.0.AppImage" &&
curl -fLO "$base/SHA256SUMS.txt" &&
grep '  StemSplitter-0.1.0.AppImage$' SHA256SUMS.txt | sha256sum -c -
```

Continue only if you see `StemSplitter-0.1.0.AppImage: OK`. If a download fails or the digest differs, delete the failed download and get both files from the same official release.

## 3. Launch as your normal user

```bash
chmod +x StemSplitter-0.1.0.AppImage
./StemSplitter-0.1.0.AppImage
```

Keep the file in a writable, executable location for in-place updates. After the first run you can double-click it in a file manager that supports executable files. If FUSE is unavailable, try `./StemSplitter-0.1.0.AppImage --appimage-extract-and-run` for a temporary run. If the desktop reports a sandbox or user namespace policy error, follow your distribution's AppArmor or administrator guidance. Keep the sandbox enabled.

## 4. First use and removal

Import a local file with Ctrl+O. Download a model once under Settings → Model Manager and verify it before going offline. Audio stays on your computer. For optional transcription and MIDI dependencies see the [project guide](https://github.com/brandondonofrio1998-code/StemSplitter/blob/v0.1.0/README.md). Update checks default to manual.

To remove the application, disable Launch on startup, close StemSplitter and remove the AppImage. This leaves project files and model caches intact. Back up the application data directory under your XDG configuration folder before removing any cached data.
