# words → numbers (NumberThingy)

A fast, zero-dependency local web toy and CLI parser that converts English number phrases into exact integers — with escalating visual reactions, screen-shaking quakes, flying particles, and procedurally synthesized crowd audio.

## Features

- **Zero External Dependencies:** Built 100% on the Python standard library. No `pip install`, no Flask, no npm.
- **Robust English Parser:**
  - Standard words: `twenty-four`, `one million and one`
  - Ordinals: `twenty-first`, `hundredth`
  - Run-together tokens: `twentyfour`, `onehundred`
  - Mixed digits & words: `twenty4`, `4 hundred`
  - Arbitrary scale: `trillion`, `billion`, `million`, `thousand`
  - Exact precision: Values formatted server-side to prevent JavaScript 64-bit float precision loss past $2^{53}$.
- **Dynamic Visuals & Effects:**
  - Escalating tiers based on number length (subtle reactions for small numbers $\rightarrow$ page-wide quakes & flying words for massive numbers).
  - Procedural Web Audio: Synthesized vocal formants ("woo"), claps, and crowd whistles using Web Audio API oscillators and filters.
- **Clean Architecture:**
  - `words_to_numbers.py`: Standalone parser module & CLI.
  - `server.py`: Standard library HTTP server & API.
  - `index.html`, `style.css`, `app.js`: Cleanly separated frontend.

## Quick Start

### 1. Web Application

```bash
cd NumberThingy
py server.py
```
Open [http://127.0.0.1:8765](http://127.0.0.1:8765) in any modern browser.

*(To use an alternate port, run `py server.py 9000`)*

### 2. CLI Usage

```bash
py words_to_numbers.py twenty four
# Output: 24

py words_to_numbers.py one trillion
# Output: 1000000000000
```

## Project Structure

```
NumberThingy/
├── index.html          # Frontend HTML structure
├── style.css           # Styling, animations, and screen quake keyframes
├── app.js              # Client logic, particle engine, and Web Audio synthesis
├── server.py           # Local HTTP server and JSON API
├── words_to_numbers.py # English number parser algorithm
└── README.md
```
