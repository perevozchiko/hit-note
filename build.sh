#!/usr/bin/env bash
# Builds web/pitch.wasm from src/pitch.cpp with plain clang (no Emscripten).
set -euo pipefail
cd "$(dirname "$0")"
clang++ --target=wasm32 -std=c++17 -O3 -flto -nostdlib -ffreestanding \
  -fno-exceptions -fno-rtti -mbulk-memory -Wall -Wextra \
  -Wl,--no-entry -Wl,--lto-O3 -Wl,--strip-all \
  -o web/pitch.wasm src/pitch.cpp
ls -l web/pitch.wasm
