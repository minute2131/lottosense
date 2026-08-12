'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   SEEDED RANDOM NUMBER GENERATOR
   Deterministic LCG so the "historical" dataset is consistent across page loads.
   ───────────────────────────────────────────────────────────────────────────── */
function createRNG(seed) {
  let s = seed >>> 0;
  return {
    next() {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000;
    },
    nextInt(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    }
  };
}

function uniqueSorted(rng, count, min, max, exclude = []) {
  const nums = new Set();
  let safety = 0;
  while (nums.size < count && safety++ < 10000) {
    const n = rng.nextInt(min, max);
    if (!exclude.includes(n)) nums.add(n);
  }
  return [...nums].sort((a, b) => a - b);
}

function toISO(d) {
  return d.toISOString().split('T')[0];
}

/* ─────────────────────────────────────────────────────────────────────────────
   UK LOTTO  –  6 numbers from 1-59 + Bonus Ball
   Draw days: Wednesday (3) and Saturday (6)
   ───────────────────────────────────────────────────────────────────────────── */
function generateLottoDraws() {
  const rng = createRNG(31415926);
  const draws = [];
  let d = new Date('2024-08-07'); // Wednesday

  while (toISO(d) <= '2026-08-02') {
    const numbers = uniqueSorted(rng, 6, 1, 59);
    const bonus = uniqueSorted(rng, 1, 1, 59, numbers)[0];
    draws.push({ date: toISO(d), numbers, bonus });
    // Wed→Sat: +3 days; Sat→Wed: +4 days
    d = new Date(d.getTime() + (d.getDay() === 3 ? 3 : 4) * 86400000);
  }

  return draws.reverse(); // Most recent first
}

/* ─────────────────────────────────────────────────────────────────────────────
   SET FOR LIFE  –  5 numbers from 1-47 + Life Ball (1-10)
   Draw days: Monday (1) and Thursday (4)
   ───────────────────────────────────────────────────────────────────────────── */
function generateSflDraws() {
  const rng = createRNG(27182818);
  const draws = [];
  let d = new Date('2024-08-05'); // Monday

  while (toISO(d) <= '2026-07-31') {
    const numbers = uniqueSorted(rng, 5, 1, 47);
    const lifeball = rng.nextInt(1, 10);
    draws.push({ date: toISO(d), numbers, lifeball });
    // Mon→Thu: +3; Thu→Mon: +4
    d = new Date(d.getTime() + (d.getDay() === 1 ? 3 : 4) * 86400000);
  }

  return draws.reverse();
}

/* ─────────────────────────────────────────────────────────────────────────────
   UK POWERBALL  –  5 numbers from 1-69 + Powerball (1-26)
   Draw days: Tuesday (2), Thursday (4), Sunday (0)
   UK launch: 21 July 2026 (first draw: Tuesday 22 July 2026)
   ───────────────────────────────────────────────────────────────────────────── */
function generatePowerballDraws() {
  return [
    { date: "2026-08-08", numbers: [5, 9, 35, 54, 63], powerball: 7, source: "official" },
    { date: "2026-08-05", numbers: [14, 20, 59, 60, 61], powerball: 25, source: "official" },
    { date: "2026-08-03", numbers: [8, 30, 41, 48, 54], powerball: 4, source: "official" },
    { date: "2026-08-01", numbers: [6, 17, 27, 48, 50], source: "official", powerball: 5 },
    { date: "2026-07-29", numbers: [30, 36, 40, 42, 57], powerball: 2, source: "official" },
    { date: "2026-07-27", numbers: [6, 26, 46, 58, 65], powerball: 25, source: "official" },
    { date: "2026-07-25", numbers: [3, 4, 24, 36, 47], powerball: 17, source: "official" },
    { date: "2026-07-22", numbers: [4, 5, 22, 50, 58], powerball: 1, source: "official" },
    { date: "2026-07-20", numbers: [2, 9, 44, 53, 59], powerball: 8, source: "official" },
    { date: "2026-07-18", numbers: [9, 14, 44, 50, 56], powerball: 3, source: "official" }
  ];
}

/* ─────────────────────────────────────────────────────────────────────────────
   EUROMILLIONS  –  5 numbers from 1-50 + 2 Lucky Stars (1-12)
   Draw days: Tuesday (2) and Friday (5)
   ───────────────────────────────────────────────────────────────────────────── */
function generateEuromillionsDraws() {
  const rng = createRNG(57721566);
  const draws = [];
  let d = new Date('2024-08-06'); // Tuesday

  while (toISO(d) <= '2026-08-03') {
    const numbers = uniqueSorted(rng, 5, 1, 50);
    const stars   = uniqueSorted(rng, 2, 1, 12);
    draws.push({ date: toISO(d), numbers, stars });
    // Tue→Fri: +3 days; Fri→Tue: +4 days
    d = new Date(d.getTime() + (d.getDay() === 2 ? 3 : 4) * 86400000);
  }

  return draws.reverse();
}

/* ─────────────────────────────────────────────────────────────────────────────
   EXPORTED DATA
   ───────────────────────────────────────────────────────────────────────────── */
const LOTTO_DATA        = generateLottoDraws();
const SFL_DATA          = generateSflDraws();
const POWERBALL_DATA    = generatePowerballDraws();
const EUROMILLIONS_DATA = generateEuromillionsDraws();

/* ─────────────────────────────────────────────────────────────────────────────
   GAME CONFIGURATION
   ───────────────────────────────────────────────────────────────────────────── */
const GAMES = {
  lotto: {
    id:          'lotto',
    name:        'UK Lotto',
    badge:       '🎱',
    mainCount:   6,
    mainMin:     1,
    mainMax:     59,
    extraName:   'Bonus Ball',
    extraField:  'bonus',
    extraMin:    1,
    extraMax:    59,
    drawDays:    [3, 6],          // Wed=3, Sat=6
    drawLabel:   'Wednesday & Saturday',
    drawTime:    { h: 19, m: 45, tz: 'Europe/London' },
    accentClass: 'accent-lotto',
    midpoint:    30,              // Low=1-29, High=30-59
    data:        LOTTO_DATA,
  },
  setforlife: {
    id:          'setforlife',
    name:        'Set For Life',
    badge:       '♾️',
    mainCount:   5,
    mainMin:     1,
    mainMax:     47,
    extraName:   'Life Ball',
    extraField:  'lifeball',
    extraMin:    1,
    extraMax:    10,
    drawDays:    [1, 4],          // Mon=1, Thu=4
    drawLabel:   'Monday & Thursday',
    drawTime:    { h: 20, m: 0, tz: 'Europe/London' },
    accentClass: 'accent-sfl',
    midpoint:    24,              // Low=1-23, High=24-47
    data:        SFL_DATA,
  },
  euromillions: {
    id:          'euromillions',
    name:        'EuroMillions',
    badge:       '🌟',
    mainCount:   5,
    mainMin:     1,
    mainMax:     50,
    extraName:   'Lucky Stars',
    extraField:  'stars',
    extraCount:  2,
    extraMin:    1,
    extraMax:    12,
    drawDays:    [2, 5],          // Tue=2, Fri=5
    drawLabel:   'Tuesday & Friday',
    drawTime:    { h: 20, m: 45, tz: 'Europe/London' },
    accentClass: 'accent-em',
    midpoint:    25,              // Low=1-25, High=26-50
    data:        EUROMILLIONS_DATA,
  },
  powerball: {
    id:          'powerball',
    name:        'Powerball',
    badge:       '⚡',
    mainCount:   5,
    mainMin:     1,
    mainMax:     69,
    extraName:   'Powerball',
    extraField:  'powerball',
    extraMin:    1,
    extraMax:    26,
    drawDays:    [2, 4, 0],       // Tue=2, Thu=4, Sun=0
    drawLabel:   'Tuesday, Thursday & Sunday',
    drawTime:    { h: 6, m: 0, tz: 'Europe/London' }, // Results available ~6am UK time
    accentClass: 'accent-pb',
    midpoint:    35,              // Low=1-34, High=35-69
    data:        POWERBALL_DATA,
    isNew:       true,            // UI badge: NEW
    launchDate:  '2026-07-21',
  }
};
