# Hit the Note

A note plays. You sing it back. A face on screen shows live how close you are.

Five notes, one score in percent, and a challenge link that gives a friend the
same five notes. Works on phones, opens instantly, no download.

## How it works

- **Pitch detection** is the YIN method written in C++ (`src/pitch.cpp`) and
  compiled to WebAssembly with plain clang, no Emscripten. One 2048-sample
  frame takes under a millisecond, so it runs on every animation frame.
- **Scoring:** each sung frame is turned into cents off the target. Singing an
  octave higher or lower still counts as the note. The best 0.9 seconds of the
  take counts, so finding the note late is not punished; holding it is what
  matters. A round scores `100 / (1 + (cents / 35)²)`: 10 cents off is about
  92%, 35 cents is 50%.
- **Privacy:** the microphone starts only when you tap, and the audio is read
  inside the page and never sent anywhere.
- **No mic?** "Watch a demo" plays a full game with a synthetic voice.

## Build and test

```sh
bash build.sh          # src/pitch.cpp -> web/pitch.wasm
node test/check.mjs    # pitch detection and scoring on synthetic signals
node test/game.mjs     # full games in Node with a stubbed DOM and fake mic
```

The site is the static `web/` folder; any static host works.

## License

MIT
