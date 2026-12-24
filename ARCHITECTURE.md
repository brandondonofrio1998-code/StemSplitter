# StemSplitter architecture

Electron loads only packaged HTML. A sandboxed renderer owns tabs, transport and a Web Audio graph with a Signalsmith worklet per track. A narrow preload bridge delegates native operations to the main process. Main owns dialogs, an ID-indexed file library, per-user JSON, tray, opt-in downloads and updates. Project audio stays in userData. No remote renderer or listening socket.

System FFmpeg and ffprobe convert the first audio stream to stereo f32le at 44100 Hz. MIDI needs a synthesizer and soundfont. Workers read disk blocks, process overlapping windows, and write raw channels. ONNX Runtime Node ships N-API binaries for Linux and Windows x64. CPU is the baseline. Analysis consumes the same PCM. Whisper CLI receives a temporary mono WAV. Renderer playback is memory-bound. A compressed file's size cannot predict decoded RAM.

## Model provenance
Pinned URLs and LFS SHA-256 values follow. Download into staging and verify before activation. Weights are external to the repository license. Publisher declarations are evidence, not independent chain-of-title certification. See the UVR mirror NOTICE.md for attribution. Kim and MDX each predict one source and subtraction provides the complement. Four and six sources require different graphs.

* [Kim Mel-Band RoFormer · 2](https://huggingface.co/phuongnse/mel-roformer-kim-onnx/resolve/9151f81ee8e4f7dd96598dbeeb1b186b939911be/mel-roformer.fp16.onnx) MIT · Kimberley Jensen / audiojs  
  adcbbb826f12453fbb86652b503242d565a9c81cdef1bca2fe0e54752eba91ef

* [UVR MDX-Net Inst HQ 4 · 2](https://huggingface.co/aaatmy/uvr-mdx-net-onnx/resolve/1d1cf7c799e578a6ba1167c6ecbb010fe4c92649/UVR-MDX-NET-Inst_HQ_4.onnx) UVR MIT attribution · Anjok07, aufr33, kuielab · no separate weight license  
  3c4b5b9b05090fdf238f38ba5046813982d50e2a652e9cb3324ea79720c3c9c8

* [HTDemucs · 4](https://huggingface.co/StemSplitio/htdemucs-onnx/resolve/d54ed9eb60e258ea82131c6ee14578628816456a/htdemucs.onnx) MIT per StemSplitio · Meta  
  68d0bf16428ef66e692cdff8a9ccf28f1ef3f69440d57e58605a4cc55fcc5e74

* [HTDemucs · 6](https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/49df9b6989cf2150840ea65b0bef77a2e471b678/htdemucs_6s.onnx) Research weights · publisher lists MIT · check upstream terms before redistribution · Meta / StemSplitio  
  48f8e84945579f8ab340e083339e9221e03785dbe733a52c388200b6d3ca779a

* [Whisper base](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.bin) MIT · OpenAI / Georgi Gerganov  
  60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe
