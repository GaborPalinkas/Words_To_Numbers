/**
 * ============================================================================
 * app.js - NumberThingy Frontend Engine
 * ============================================================================
 * Features:
 *   1. Zero-dependency English Number Word Parser (using BigInt)
 *   2. Procedural Web Audio API sound synthesis (human vocal formants, cheering)
 *   3. Dynamic visual reactions, particle effects, and screen shaking
 *   4. System-aware Light / Dark mode with local storage persistence
 *   5. Auto-fitting responsive typography
 */

/* ==========================================================================
   1. Number Word Parser Vocabulary & Rules
   ========================================================================== */

const UNITS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const SCALES = {
  thousand: 1000n,
  million: 1000000n,
  billion: 1000000000n,
  trillion: 1000000000000n,
};

const ORDINALS = {
  first: 'one',
  second: 'two',
  third: 'three',
  fifth: 'five',
  eighth: 'eight',
  ninth: 'nine',
  twelfth: 'twelve',
};

const NEGATIVES = new Set(['negative', 'minus']);
const FILLER = new Set(['and', 'a']);

const VALUE_WORDS = new Set([
  ...Object.keys(UNITS),
  ...Object.keys(TENS),
  'hundred',
  ...Object.keys(SCALES),
]);

/* ==========================================================================
   2. Tokenization, Segmentation & Normalization Engine
   ========================================================================== */

/**
 * Splits input text into discrete lowercase word and numeric tokens.
 * Letters and numbers never share a token (e.g. 'twenty4' -> ['twenty', '4']).
 */
function tokenize(text) {
  const tokens = [];
  let run = [];
  let runIsDigit = false;

  for (const char of text.toLowerCase()) {
    const isLetter = char >= 'a' && char <= 'z';
    const isDigit = char >= '0' && char <= '9';

    if ((isLetter || isDigit) && run.length > 0 && isDigit === runIsDigit) {
      run.push(char);
      continue;
    }

    if (run.length > 0) {
      tokens.push(run.join(''));
      run = [];
    }

    if (isLetter || isDigit) {
      run = [char];
      runIsDigit = isDigit;
    }
  }

  if (run.length > 0) {
    tokens.push(run.join(''));
  }

  return tokens;
}

/**
 * Normalizes ordinals into cardinals (e.g. 'twentieth' -> 'twenty').
 */
function normalize(token) {
  if (ORDINALS[token]) return ORDINALS[token];
  if (token.endsWith('ieth')) return token.slice(0, -4) + 'y';
  if (token.endsWith('th')) return token.slice(0, -2);
  return token;
}

function isValueWord(token) {
  return VALUE_WORDS.has(normalize(token));
}

/**
 * Recursively splits concatenated words using longest-prefix matching.
 * Returns null if the whole string cannot be partitioned into valid number words.
 */
function splitRunTogether(token) {
  if (!token) return [];
  for (let end = token.length; end > 0; end--) {
    const head = token.slice(0, end);
    if (isValueWord(head)) {
      const tail = splitRunTogether(token.slice(end));
      if (tail !== null) {
        return [head, ...tail];
      }
    }
  }
  return null;
}

/**
 * Expands all tokens into verified components, raising errors for invalid words.
 */
function expand(tokens) {
  const words = [];
  for (const token of tokens) {
    if (/^\d+$/.test(token) || isValueWord(token) || NEGATIVES.has(token) || FILLER.has(token)) {
      words.push(token);
      continue;
    }
    const parts = splitRunTogether(token);
    if (parts === null) {
      throw new Error(`'${token}' is not a valid number word`);
    }
    words.push(...parts);
  }
  return words;
}

/**
 * Formats arbitrary precision BigInt numbers with standard comma separators.
 */
function formatBigInt(val) {
  const isNegative = val < 0n;
  const absStr = (isNegative ? -val : val).toString();
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Parses an English number phrase into an arbitrary precision BigInt.
 */
function wordsToNumber(text) {
  let negative = false;
  let total = 0n;
  let current = 0n;
  let seenValue = false;

  for (const token of expand(tokenize(text))) {
    const word = normalize(token);

    if (NEGATIVES.has(word)) {
      if (seenValue) {
        throw new Error(`Unexpected negative '${token}' after number values`);
      }
      negative = true;
    } else if (/^\d+$/.test(word)) {
      current += BigInt(word);
      seenValue = true;
    } else if (word in UNITS) {
      current += BigInt(UNITS[word]);
      seenValue = true;
    } else if (word in TENS) {
      current += BigInt(TENS[word]);
      seenValue = true;
    } else if (word === 'hundred') {
      current = (current === 0n ? 1n : current) * 100n;
      seenValue = true;
    } else if (word in SCALES) {
      total += (current === 0n ? 1n : current) * SCALES[word];
      current = 0n;
      seenValue = true;
    } else if (FILLER.has(word)) {
      continue;
    } else {
      throw new Error(`'${token}' is not a valid number word`);
    }
  }

  if (!seenValue) {
    throw new Error(`No number words found in '${text}'`);
  }

  const result = total + current;
  return negative ? -result : result;
}

/* ==========================================================================
   3. DOM Elements & State
   ========================================================================== */

const q = document.getElementById('q');
const result = document.getElementById('result');
const reaction = document.getElementById('reaction');
const card = document.getElementById('card');
const muteBtn = document.getElementById('mute');
const themeToggleBtn = document.getElementById('theme-toggle');

const EXAMPLES = [
  'twentyfour',
  'forty-two',
  'twenty4',
  'twelve thousand three hundred forty-five',
  'negative one million three hundred thousand',
  'one trillion',
  'twenty-first',
  '3 million 500 thousand',
];

for (const ex of EXAMPLES) {
  const btn = document.createElement('button');
  btn.className = 'chip';
  btn.textContent = ex;
  btn.onclick = () => {
    q.value = ex;
    q.focus();
    run();
  };
  document.getElementById('chips').append(btn);
}

// Escalating reactions based on number of digits
const TIERS = [
  { upto: 1, say: ['ok.', 'sure', 'a number, technically', 'mhm'] },
  { upto: 2, say: ['neat', 'not bad', 'respectable', 'fine'] },
  { upto: 3, say: ['ooh', 'nice one', 'getting somewhere'] },
  { upto: 5, say: ['WOAH', 'now we are talking', 'BIG', 'oh damn'] },
  { upto: 6, say: ['OKAY WOW', 'HUGE', 'SIGNIFICANT NUMBER DETECTED'] },
  { upto: 9, say: ['HOLY SHIT', 'ABSOLUTE UNIT', 'THAT IS A LOT OF NUMBER'] },
  { upto: 12, say: ['HOLY FUCKING SHITBUCKET', 'GOOD LORD', 'MY GUY WHAT ARE YOU COUNTING'] },
  { upto: 18, say: ['HOLY FUCKING SHITBUCKET', 'STOP. STOP IT.', 'THIS IS ASTRONOMICAL AND I AM SCARED'] },
  {
    upto: Infinity,
    say: [
      'I HAVE RUN OUT OF WORDS FOR THIS',
      'UNHOLY SHITBUCKET OF THE ETERNAL VOID',
      'THE NUMBER GOES BEYOND MY UNDERSTANDING',
    ],
  },
];

const HOT_COLORS = ['#7c8cff', '#6ee7a8', '#ffd166', '#ff9f6e', '#ff7a8a', '#c792ea', '#66d9ef'];
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ==========================================================================
   4. Theme Management (Light / Dark)
   ========================================================================== */

let currentTheme = 'dark';
try {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    currentTheme = savedTheme;
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    currentTheme = 'light';
  }
} catch (e) {}

applyTheme(currentTheme);

function applyTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  if (document.body) {
    document.body.setAttribute('data-theme', theme);
    document.body.className = `${theme}-mode`;
  }
  document.documentElement.className = `${theme}-mode`;
  if (themeToggleBtn) {
    themeToggleBtn.innerHTML = theme === 'dark' ? '☀️ light mode' : '🌙 dark mode';
  }
}

if (themeToggleBtn) {
  themeToggleBtn.onclick = () => {
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    try {
      localStorage.setItem('theme', nextTheme);
    } catch (e) {}
    q.focus();
  };
}

/* ==========================================================================
   5. Procedural Web Audio API Sound Synthesis
   ========================================================================== */

let actx = null;
let muted = false;

try {
  muted = localStorage.getItem('muted') === '1';
} catch (e) {}
paintMute();

function paintMute() {
  muteBtn.innerHTML = muted ? '🔇 sound off' : '🔊 sound on';
}

muteBtn.onclick = () => {
  muted = !muted;
  try {
    localStorage.setItem('muted', muted ? '1' : '0');
  } catch (e) {}
  paintMute();
  q.focus();
};

function audio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!actx) actx = new AudioContextClass();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

let noiseBuf = null;
function noise(ctx) {
  if (!noiseBuf) {
    const frames = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function createAudioBus(ctx, at, dur, vol, pan) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.09, dur * 0.2));
  gain.gain.setValueAtTime(vol, at + dur * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  if (ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner).connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }
  return gain;
}

/**
 * Synthesizes a human vocal formant glide ("woo" sound) using biquad bandpass filters.
 */
function wooVoice(ctx, at, f0, dur, vol, pan) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * 0.68, at);
  osc.frequency.exponentialRampToValueAtTime(f0 * 1.22, at + dur * 0.38);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, at + dur);

  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = rand(4.5, 6.5);
  depth.gain.value = f0 * 0.025;
  lfo.connect(depth).connect(osc.frequency);

  const bus = createAudioBus(ctx, at, dur, vol, pan);

  // Formants [F1, F2, F3] modeling /w/ gliding into /u/
  const formants = [
    [300, 380, 1.0],
    [620, 900, 0.45],
    [2300, 2500, 0.12],
  ];

  for (const [fStart, fEnd, amp] of formants) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 7;
    bp.frequency.setValueAtTime(fStart, at);
    bp.frequency.linearRampToValueAtTime(fEnd, at + dur * 0.45);

    const g = ctx.createGain();
    g.gain.value = amp;
    osc.connect(bp).connect(g).connect(bus);
  }

  // Breath noise component
  const breath = ctx.createBufferSource();
  breath.buffer = noise(ctx);
  breath.loop = true;

  const breathFilter = ctx.createBiquadFilter();
  breathFilter.type = 'bandpass';
  breathFilter.Q.value = 1.2;
  breathFilter.frequency.value = 1100;

  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.05;
  breath.connect(breathFilter).connect(breathGain).connect(bus);

  osc.start(at);
  osc.stop(at + dur + 0.05);
  lfo.start(at);
  lfo.stop(at + dur + 0.05);
  breath.start(at);
  breath.stop(at + dur + 0.05);
}

function playClap(ctx, at, vol, pan) {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.playbackRate.value = rand(0.85, 1.2);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.1;
  bp.frequency.value = rand(1200, 2200);

  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);

  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(bp).connect(g).connect(p).connect(ctx.destination);
  } else {
    src.connect(bp).connect(g).connect(ctx.destination);
  }

  src.start(at, rand(0, 0.8));
  src.stop(at + 0.12);
}

function playWhistle(ctx, at, dur, vol, pan) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1500, at);
  osc.frequency.exponentialRampToValueAtTime(2700, at + dur * 0.25);
  osc.frequency.exponentialRampToValueAtTime(2100, at + dur);

  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = 11;
  depth.gain.value = 90;
  lfo.connect(depth).connect(osc.frequency);

  osc.connect(createAudioBus(ctx, at, dur, vol, pan));
  osc.start(at);
  osc.stop(at + dur + 0.05);
  lfo.start(at);
  lfo.stop(at + dur + 0.05);
}

function playEscalatingSound(level) {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;

  const people = [1, 1, 2, 3, 5, 8, 12, 16, 22][level] || 22;
  const spread = level < 3 ? 0.12 : 0.1 + level * 0.05;
  const vol = Math.min(0.22, 0.16 / Math.sqrt(people)) * (level < 2 ? 0.7 : 1);

  for (let i = 0; i < people; i++) {
    const f0 = Math.random() < 0.45 ? rand(115, 165) : rand(195, 275);
    wooVoice(
      ctx,
      now + Math.random() * spread,
      f0,
      rand(0.45, 0.55 + level * 0.09),
      vol * rand(0.7, 1.3),
      rand(-0.9, 0.9)
    );
  }

  if (level >= 4) {
    const claps = level * 9;
    for (let i = 0; i < claps; i++) {
      playClap(ctx, now + rand(0.05, 0.5 + level * 0.14), rand(0.03, 0.09), rand(-1, 1));
    }
  }

  if (level >= 6) {
    playWhistle(ctx, now + rand(0.15, 0.4), rand(0.4, 0.7), 0.07, rand(-0.6, 0.6));
  }

  if (level >= 7) {
    for (let i = 0; i < people * 0.6; i++) {
      wooVoice(ctx, now + rand(0.5, 1.1), rand(120, 290), rand(0.5, 1.0), vol * rand(0.6, 1.1), rand(-1, 1));
    }
    playWhistle(ctx, now + rand(0.7, 1.2), 0.5, 0.06, rand(-0.8, 0.8));
  }
}

/* ==========================================================================
   6. Visual Animations & Dynamic Quakes
   ========================================================================== */

function triggerQuake(el, level) {
  el.classList.remove('quake');
  void el.offsetWidth; // Force layout reflow
  el.style.setProperty('--amp', `${(1 + level * 1.9).toFixed(1)}px`);
  el.style.setProperty('--rot', `${(level * 0.28).toFixed(2)}deg`);
  el.style.setProperty('--qdur', `${Math.max(0.16, 0.42 - level * 0.03)}s`);
  el.style.setProperty('--qreps', Math.max(1, level - 2));
  el.classList.add('quake');
}

function spawnFlyingWords(word, level) {
  const count = Math.min(18, level * 2);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'flyword';
    el.textContent = word;
    el.style.left = `${rand(8, 92)}vw`;
    el.style.top = `${rand(8, 92)}vh`;
    el.style.color = pick(HOT_COLORS);
    el.style.fontSize = `${rand(14, 20 + level * 5)}px`;
    el.style.setProperty('--r0', `${rand(-90, 90)}deg`);
    el.style.setProperty('--r1', `${rand(-14, 14)}deg`);
    el.style.setProperty('--r2', `${rand(-200, 200)}deg`);
    el.style.setProperty('--dx', `${rand(-160, 160)}px`);
    el.style.setProperty('--dy', `${rand(-220, -40)}px`);
    el.style.setProperty('--s', rand(0.5, 1.8).toFixed(2));
    el.style.setProperty('--life', `${rand(0.9, 1.7).toFixed(2)}s`);
    el.style.animationDelay = `${(i * rand(0.02, 0.07)).toFixed(2)}s`;
    document.body.append(el);
    setTimeout(() => el.remove(), 2600);
  }
}

function spawnEmojiBurst(digits, level) {
  const glyphs = ['✨', '🎉', '🥳', '⭐', '💫', '💥', '🔥'];
  const count = Math.min(44, 6 + digits * 3);
  const rect = result.getBoundingClientRect();

  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'woo';
    span.textContent = glyphs[i % glyphs.length];
    span.style.left = `${rect.left + rect.width / 2}px`;
    span.style.top = `${rect.top + rect.height / 2}px`;
    span.style.fontSize = `${rand(16, 22 + level * 3)}px`;

    const angle = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * (200 + level * 60);
    span.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    span.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    span.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    document.body.append(span);
    setTimeout(() => span.remove(), 1200);
  }
}

function triggerReaction(digits, isNegative) {
  const level = TIERS.findIndex((t) => digits <= t.upto);
  let word = pick(TIERS[level].say);
  if (isNegative && Math.random() < 0.4) {
    word = `${word}, but backwards`;
  }

  reaction.className = `reaction t${Math.min(6, Math.max(0, level - 2))}`;
  reaction.textContent = word;
  void reaction.offsetWidth;
  reaction.classList.add('slam');

  triggerQuake(card, level);
  if (level >= 6) triggerQuake(document.body, level - 3);
  if (level >= 3) spawnFlyingWords(word, level);
  playEscalatingSound(level);
  return level;
}

/* ==========================================================================
   7. Typography Auto-Fit & App Execution Flow
   ========================================================================== */

function autoFitText(el) {
  const containerWidth = el.parentElement.clientWidth;
  el.classList.remove('wrap');
  let size = 76;
  el.style.fontSize = `${size}px`;

  while (el.scrollWidth > containerWidth && size > 13) {
    size -= 2;
    el.style.fontSize = `${size}px`;
  }

  if (el.scrollWidth > containerWidth) {
    el.classList.add('wrap');
  }
}

let lastOutput = null;
let sequenceId = 0;

function clearOutput(className, message) {
  lastOutput = null;
  result.className = className;
  result.style.fontSize = '';
  result.textContent = message;
  reaction.className = 'reaction';
  reaction.textContent = '';
}

function run() {
  const text = q.value;
  const currentSeq = ++sequenceId;

  if (!text.trim()) {
    clearOutput('hint', 'waiting for words…');
    return;
  }

  let data;
  try {
    const value = wordsToNumber(text);
    const display = formatBigInt(value);
    const absStr = (value < 0n ? -value : value).toString();
    data = {
      ok: true,
      value: value,
      display: display,
      digits: absStr.length,
      isNegative: value < 0n,
    };
  } catch (err) {
    data = {
      ok: false,
      error: err.message,
    };
  }

  if (currentSeq !== sequenceId) return;

  if (data.ok) {
    const isNewValue = data.display !== lastOutput;
    result.className = 'num';
    result.textContent = data.display;
    autoFitText(result);

    if (isNewValue) {
      void result.offsetWidth;
      result.classList.add('pop');
      const level = triggerReaction(data.digits, data.isNegative);
      spawnEmojiBurst(data.digits, level);
    }
    lastOutput = data.display;
  } else {
    clearOutput('err', data.error);
  }
}

// Event Listeners
q.addEventListener('input', run);
addEventListener('resize', () => {
  if (result.classList.contains('num')) autoFitText(result);
});
