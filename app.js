/* ------------------------------------------------ words_to_number parser */
const UNITS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};

const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const SCALES = {
  thousand: 1000n,
  million: 1000000n,
  billion: 1000000000n,
  trillion: 1000000000000n,
};

const ORDINALS = {
  first: 'one', second: 'two', third: 'three', fifth: 'five',
  eighth: 'eight', ninth: 'nine', twelfth: 'twelve',
};

const NEGATIVES = new Set(['negative', 'minus']);
const FILLER = new Set(['and', 'a']);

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

function normalize(token) {
  if (ORDINALS[token]) return ORDINALS[token];
  if (token.endsWith('ieth')) return token.slice(0, -4) + 'y';
  if (token.endsWith('th')) return token.slice(0, -2);
  return token;
}

const VALUE_WORDS = new Set([
  ...Object.keys(UNITS),
  ...Object.keys(TENS),
  'hundred',
  ...Object.keys(SCALES),
]);

function isValueWord(token) {
  return VALUE_WORDS.has(normalize(token));
}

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

function expand(tokens) {
  const words = [];
  for (const token of tokens) {
    if (/^\d+$/.test(token) || isValueWord(token) || NEGATIVES.has(token) || FILLER.has(token)) {
      words.push(token);
      continue;
    }
    const parts = splitRunTogether(token);
    if (parts === null) {
      throw new Error(`'${token}' is not a number word`);
    }
    words.push(...parts);
  }
  return words;
}

function formatBigInt(val) {
  const isNegative = val < 0n;
  const absStr = (isNegative ? -val : val).toString();
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return isNegative ? `-${formatted}` : formatted;
}

function wordsToNumber(text) {
  let negative = false;
  let total = 0n;
  let current = 0n;
  let seenValue = false;

  for (const token of expand(tokenize(text))) {
    const word = normalize(token);

    if (NEGATIVES.has(word)) {
      if (seenValue) {
        throw new Error(`unexpected '${token}' after a number`);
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
      throw new Error(`'${token}' is not a number word`);
    }
  }

  if (!seenValue) {
    throw new Error(`no number words found in '${text}'`);
  }

  const result = total + current;
  return negative ? -result : result;
}

/* ------------------------------------------------------------- UI & Audio */
const q = document.getElementById('q');
const result = document.getElementById('result');
const reaction = document.getElementById('reaction');
const card = document.getElementById('card');
const muteBtn = document.getElementById('mute');
const themeToggleBtn = document.getElementById('theme-toggle');

/* ---------------------------------------------------------------- theme */
let currentTheme = 'dark';
try {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') {
    currentTheme = saved;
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
    document.body.className = theme + '-mode';
  }
  document.documentElement.className = theme + '-mode';
  if (themeToggleBtn) {
    themeToggleBtn.innerHTML = theme === 'dark' ? '☀️ light mode' : '🌙 dark mode';
  }
}

if (themeToggleBtn) {
  themeToggleBtn.onclick = () => {
    const next = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    q.focus();
  };
}

const EXAMPLES = [
  'twentyfour', 'forty-two', 'twenty4',
  'twelve thousand three hundred forty-five',
  'negative one million three hundred thousand',
  'one trillion', 'twenty-first', '3 million 500 thousand',
];
for (const ex of EXAMPLES) {
  const b = document.createElement('button');
  b.className = 'chip';
  b.textContent = ex;
  b.onclick = () => { q.value = ex; q.focus(); run(); };
  document.getElementById('chips').append(b);
}

// Escalating commentary, picked by how many digits the answer has.
const TIERS = [
  { upto: 1,        say: ['ok.', 'sure', 'a number, technically', 'mhm'] },
  { upto: 2,        say: ['neat', 'not bad', 'respectable', 'fine'] },
  { upto: 3,        say: ['ooh', 'nice one', 'getting somewhere'] },
  { upto: 5,        say: ['WOAH', 'now we are talking', 'BIG', 'oh damn'] },
  { upto: 6,        say: ['OKAY WOW', 'HUGE', 'SIGNIFICANT NUMBER DETECTED'] },
  { upto: 9,        say: ['HOLY SHIT', 'ABSOLUTE UNIT',
                          'THAT IS A LOT OF NUMBER'] },
  { upto: 12,       say: ['HOLY FUCKING SHITBUCKET', 'GOOD LORD',
                          'MY GUY WHAT ARE YOU COUNTING'] },
  { upto: 18,       say: ['HOLY FUCKING SHITBUCKET', 'STOP. STOP IT.',
                          'THIS IS ASTRONOMICAL AND I AM SCARED'] },
  { upto: Infinity, say: ['I HAVE RUN OUT OF WORDS FOR THIS',
                          'UNHOLY SHITBUCKET OF THE ETERNAL VOID',
                          'THE NUMBER GOES BEYOND MY UNDERSTANDING'] },
];
const HOT = ['#7c8cff', '#6ee7a8', '#ffd166', '#ff9f6e', '#ff7a8a',
             '#c792ea', '#66d9ef'];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/* ---------------------------------------------------------------- sound */
let actx = null, muted = false;
try { muted = localStorage.getItem('muted') === '1'; } catch (e) {}
paintMute();

function paintMute() {
  muteBtn.innerHTML = muted ? '🔇 sound off' : '🔊 sound on';
}
muteBtn.onclick = () => {
  muted = !muted;
  try { localStorage.setItem('muted', muted ? '1' : '0'); } catch (e) {}
  paintMute();
  q.focus();
};

function audio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!actx) actx = new Ctx();
  if (actx.state === 'suspended') actx.resume();   // typing is the gesture
  return actx;
}

let noiseBuf = null;
function noise(ctx) {
  // One second of white noise, reused by every clap and cheer-hiss.
  if (!noiseBuf) {
    const frames = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < frames; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function out(ctx, at, dur, vol, pan) {
  // Shared amp envelope + stereo placement for one sound.
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.09, dur * 0.2));
  gain.gain.setValueAtTime(vol, at + dur * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    gain.connect(p).connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }
  return gain;
}

// One person going "woo": a buzzing glottal source shaped by the three
// formants of a /w/ gliding into /u/, with a whoop up in pitch.
function wooVoice(ctx, at, f0, dur, vol, pan) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * 0.68, at);
  osc.frequency.exponentialRampToValueAtTime(f0 * 1.22, at + dur * 0.38);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, at + dur);

  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = rand(4.5, 6.5);         // vibrato, keeps it human
  depth.gain.value = f0 * 0.025;
  lfo.connect(depth).connect(osc.frequency);

  const bus = out(ctx, at, dur, vol, pan);

  // [start Hz, end Hz, relative level] for F1, F2, F3 of /w/ -> /u/
  const formants = [[300, 380, 1.0], [620, 900, 0.45], [2300, 2500, 0.12]];
  for (const [f, fEnd, amp] of formants) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 7;
    bp.frequency.setValueAtTime(f, at);
    bp.frequency.linearRampToValueAtTime(fEnd, at + dur * 0.45);
    const g = ctx.createGain();
    g.gain.value = amp;
    osc.connect(bp).connect(g).connect(bus);
  }

  // A little breath over the top so it isn't a pure synth tone.
  const br = ctx.createBufferSource(); br.buffer = noise(ctx); br.loop = true;
  const brf = ctx.createBiquadFilter();
  brf.type = 'bandpass'; brf.Q.value = 1.2; brf.frequency.value = 1100;
  const brg = ctx.createGain(); brg.gain.value = 0.05;
  br.connect(brf).connect(brg).connect(bus);

  osc.start(at); osc.stop(at + dur + 0.05);
  lfo.start(at); lfo.stop(at + dur + 0.05);
  br.start(at); br.stop(at + dur + 0.05);
}

function clap(ctx, at, vol, pan) {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.playbackRate.value = rand(0.85, 1.2);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = 1.1;
  bp.frequency.value = rand(1200, 2200);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    src.connect(bp).connect(g).connect(p).connect(ctx.destination);
  } else {
    src.connect(bp).connect(g).connect(ctx.destination);
  }
  src.start(at, rand(0, 0.8)); src.stop(at + 0.12);
}

function whistle(ctx, at, dur, vol, pan) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1500, at);
  osc.frequency.exponentialRampToValueAtTime(2700, at + dur * 0.25);
  osc.frequency.exponentialRampToValueAtTime(2100, at + dur);
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 11; depth.gain.value = 90;   // that piercing warble
  lfo.connect(depth).connect(osc.frequency);
  osc.connect(out(ctx, at, dur, vol, pan));
  osc.start(at); osc.stop(at + dur + 0.05);
  lfo.start(at); lfo.stop(at + dur + 0.05);
}

function playFor(level) {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;

  // A crowd: more people, arriving more raggedly, the bigger the number.
  const people = [1, 1, 2, 3, 5, 8, 12, 16, 22][level];
  const spread = level < 3 ? 0.12 : 0.1 + level * 0.05;
  const vol = Math.min(0.22, 0.16 / Math.sqrt(people)) * (level < 2 ? 0.7 : 1);

  for (let i = 0; i < people; i++) {
    // Mixed voices: some low, some high, nobody exactly in tune.
    const f0 = Math.random() < 0.45 ? rand(115, 165) : rand(195, 275);
    wooVoice(ctx, now + Math.random() * spread, f0,
             rand(0.45, 0.55 + level * 0.09), vol * rand(0.7, 1.3),
             rand(-0.9, 0.9));
  }

  if (level >= 4) {                       // applause builds behind the woos
    const claps = level * 9;
    for (let i = 0; i < claps; i++) {
      clap(ctx, now + rand(0.05, 0.5 + level * 0.14),
           rand(0.03, 0.09), rand(-1, 1));
    }
  }
  if (level >= 6) whistle(ctx, now + rand(0.15, 0.4), rand(0.4, 0.7),
                          0.07, rand(-0.6, 0.6));
  if (level >= 7) {                       // a second wave, the crowd losing it
    for (let i = 0; i < people * 0.6; i++) {
      wooVoice(ctx, now + rand(0.5, 1.1), rand(120, 290),
               rand(0.5, 1.0), vol * rand(0.6, 1.1), rand(-1, 1));
    }
    whistle(ctx, now + rand(0.7, 1.2), 0.5, 0.06, rand(-0.8, 0.8));
  }
}

/* ---------------------------------------------------------------- shake */
function quake(el, level) {
  el.classList.remove('quake');
  void el.offsetWidth;
  el.style.setProperty('--amp', (1 + level * 1.9).toFixed(1) + 'px');
  el.style.setProperty('--rot', (level * 0.28).toFixed(2) + 'deg');
  el.style.setProperty('--qdur', Math.max(0.16, 0.42 - level * 0.03) + 's');
  el.style.setProperty('--qreps', Math.max(1, level - 2));
  el.classList.add('quake');
}

/* ------------------------------------------------------ words everywhere */
function spatter(word, level) {
  const count = Math.min(18, level * 2);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'flyword';
    el.textContent = word;
    el.style.left = rand(8, 92) + 'vw';
    el.style.top = rand(8, 92) + 'vh';
    el.style.color = pick(HOT);
    el.style.fontSize = rand(14, 20 + level * 5) + 'px';
    el.style.setProperty('--r0', rand(-90, 90) + 'deg');
    el.style.setProperty('--r1', rand(-14, 14) + 'deg');
    el.style.setProperty('--r2', rand(-200, 200) + 'deg');
    el.style.setProperty('--dx', rand(-160, 160) + 'px');
    el.style.setProperty('--dy', rand(-220, -40) + 'px');
    el.style.setProperty('--s', rand(0.5, 1.8).toFixed(2));
    el.style.setProperty('--life', rand(0.9, 1.7).toFixed(2) + 's');
    el.style.animationDelay = (i * rand(0.02, 0.07)).toFixed(2) + 's';
    document.body.append(el);
    setTimeout(() => el.remove(), 2600);
  }
}

function wooo(digits, level) {
  // A few emoji per digit, capped, flung from the middle of the card.
  const glyphs = ['✨', '🎉', '🥳', '⭐', '💫', '💥', '🔥'];
  const count = Math.min(44, 6 + digits * 3);
  const r = result.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'woo';
    s.textContent = glyphs[i % glyphs.length];
    s.style.left = (r.left + r.width / 2) + 'px';
    s.style.top = (r.top + r.height / 2) + 'px';
    s.style.fontSize = rand(16, 22 + level * 3) + 'px';
    const angle = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * (200 + level * 60);
    s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    s.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
    document.body.append(s);
    setTimeout(() => s.remove(), 1200);
  }
}

function react(digits, negative) {
  const level = TIERS.findIndex(t => digits <= t.upto);
  let word = pick(TIERS[level].say);
  if (negative && Math.random() < 0.4) word = word + ', but backwards';

  reaction.className = 'reaction t' + Math.min(6, Math.max(0, level - 2));
  reaction.textContent = word;
  void reaction.offsetWidth;              // restart the animation
  reaction.classList.add('slam');

  quake(card, level);
  if (level >= 6) quake(document.body, level - 3);   // the room joins in
  if (level >= 3) spatter(word, level);
  playFor(level);
  return level;
}

/* ---------------------------------------------------------------- fit */
function fit(el) {
  // Shrink until it fits the card, then wrap if even the floor is too wide.
  const room = el.parentElement.clientWidth;
  el.classList.remove('wrap');
  let size = 76;
  el.style.fontSize = size + 'px';
  while (el.scrollWidth > room && size > 13) {
    size -= 2;
    el.style.fontSize = size + 'px';
  }
  if (el.scrollWidth > room) el.classList.add('wrap');
}

/* ---------------------------------------------------------------- main */
let last = null, seq = 0;

function clear(cls, text) {
  last = null;
  result.className = cls;
  result.style.fontSize = '';
  result.textContent = text;
  reaction.className = 'reaction';
  reaction.textContent = '';
}

function run() {
  const text = q.value;
  const mine = ++seq;
  if (!text.trim()) {
    clear('hint', 'waiting for words…');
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

  if (mine !== seq) return;            // a newer keystroke already won
  if (data.ok) {
    const fresh = data.display !== last;
    result.className = 'num';
    result.textContent = data.display;
    fit(result);
    if (fresh) {
      void result.offsetWidth;         // restart the CSS animation
      result.classList.add('pop');
      const level = react(data.digits, data.isNegative);
      wooo(data.digits, level);
    }
    last = data.display;
  } else {
    clear('err', data.error);
  }
}

q.addEventListener('input', run);
addEventListener('resize', () => {
  if (result.classList.contains('num')) fit(result);
});
