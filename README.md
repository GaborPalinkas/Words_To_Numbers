# words → numbers (NumberThingy)

A zero-dependency, arbitrary-precision English number phrase parser and interactive web application featuring dynamic screen quakes, escalating reactions, particle bursts, and procedurally synthesized Web Audio effects.

🌐 **Live Demo:** [https://gaborpalinkas.github.io/Words_To_Numbers/](https://gaborpalinkas.github.io/Words_To_Numbers/)

---

## Features

- **Arbitrary Precision:** Uses JavaScript `BigInt` on the frontend and Python `int` on the backend to avoid 64-bit float rounding errors past $2^{53}$.
- **Zero External Dependencies:** Built entirely with the Python standard library and vanilla HTML5 / CSS3 / JavaScript.
- **Smart English Grammar Parser:**
  - Standard words: `twenty-four`, `one million and one`
  - Ordinals: `twenty-first`, `hundredth`, `twelfth`
  - Run-together compound words: `twentyfour`, `onehundred`
  - Mixed digits and words: `twenty4`, `4 hundred`
  - Arbitrary scales: `trillion`, `billion`, `million`, `thousand`
- **Procedural Web Audio API:** Real-time synthesis of human vocal formants (`woo`), claps, and crowd whistles without any audio files.
- **Light & Dark Theme:** System-aware automatic theme selection with manual toggle and `localStorage` persistence.
- **Automated E2E Test Suite:** Full Python Playwright test suite covering parser accuracy, UI interactions, theme toggling, and mobile responsiveness.

---

## Quick Start

### 1. Run the Local Web Server

```powershell
cd NumberThingy
py server.py
```
Open **[http://127.0.0.1:8765](http://127.0.0.1:8765)** in your browser.

*(To specify a custom port, run `py server.py 9000`)*

### 2. Run the CLI Parser

```powershell
py words_to_numbers.py twenty four
# Output: 24

py words_to_numbers.py one trillion
# Output: 1000000000000
```

### 3. Run Automated Playwright Tests

```powershell
py -m pytest tests/test_web_app.py -v
```

---

## Project Structure

```
NumberThingy/
├── index.html            # Semantic HTML5 frontend
├── style.css             # Light/dark theme variables, animations & layout
├── app.js                # Parser engine, Web Audio synthesis & DOM controller
├── server.py             # Python HTTP server & /api/parse JSON API
├── words_to_numbers.py   # Python parser module & CLI tool
├── DOCUMENTATION.md      # In-depth technical architecture and algorithms guide
├── README.md             # Project overview and quickstart
└── tests/
    └── test_web_app.py   # Automated Playwright test suite
```

For in-depth explanations of the recursive parsing algorithms, formant frequencies, and dynamic CSS math, see **[`DOCUMENTATION.md`](./DOCUMENTATION.md)**.
