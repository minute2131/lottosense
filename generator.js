'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   NUMBER GENERATOR — EXPERT EDITION
   Five strategies: hot, cold, balanced, smart mix, and elite.
   Supports deterministic seeding for stable weekly predictions.
   ───────────────────────────────────────────────────────────────────────────── */
const Generator = (() => {

  /** Simple LCG PRNG from a string seed */
  function createSeededRNG(seedStr) {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (Math.imul(31, hash) + seedStr.charCodeAt(i)) | 0;
    }
    let s = hash >>> 0;
    return function() {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  }

  /** Pick `count` unique items by weight (higher weight = more likely) */
  function weightedSample(pool, count, rng = Math.random) {
    const result = [];
    let remaining = pool.map(p => ({ ...p }));

    while (result.length < count && remaining.length > 0) {
      const total = remaining.reduce((s, r) => s + r.weight, 0);
      let rand = rng() * total;
      let chosen = remaining[remaining.length - 1];
      for (const item of remaining) {
        rand -= item.weight;
        if (rand <= 0) { chosen = item; break; }
      }
      result.push(chosen.number);
      remaining = remaining.filter(r => r.number !== chosen.number);
    }

    return result.sort((a, b) => a - b);
  }

  /** Uniform random pick of `count` unique numbers from array */
  function uniformSample(numbers, count, rng = Math.random) {
    const shuffled = [...numbers].sort(() => rng() - 0.5);
    return shuffled.slice(0, count).sort((a, b) => a - b);
  }

  /** Smart extra ball(s) — weighted by historical frequency */
  function smartExtra(draws, game, rng = Math.random) {
    const count = game.extraCount || 1;
    const field = game.extraField;

    const freq = {};
    for (let n = game.extraMin; n <= game.extraMax; n++) freq[n] = 0;

    for (const draw of draws) {
      const val = draw[field];
      if (val == null) continue;
      if (Array.isArray(val)) {
        for (const v of val) freq[v] = (freq[v] || 0) + 1;
      } else {
        freq[val] = (freq[val] || 0) + 1;
      }
    }

    const maxF = Math.max(...Object.values(freq)) || 1;
    const pool = Object.entries(freq).map(([num, c]) => ({
      number: parseInt(num, 10),
      weight: Math.max(0.1, (c / maxF)) + 0.3
    }));

    if (count === 1) {
      return weightedSample(pool, 1, rng)[0];
    }
    return weightedSample(pool, count, rng);
  }

  /** Pure random extra ball(s) — fallback */
  function randomExtra(game, rng = Math.random) {
    const count = game.extraCount || 1;
    if (count === 1) {
      return Math.floor(rng() * (game.extraMax - game.extraMin + 1)) + game.extraMin;
    }
    const set = new Set();
    while (set.size < count) {
      set.add(Math.floor(rng() * (game.extraMax - game.extraMin + 1)) + game.extraMin);
    }
    return [...set].sort((a, b) => a - b);
  }

  /* ── Validation filters ───────────────────────────────────────────────── */

  function hasExcessiveConsecutives(nums) {
    const sorted = [...nums].sort((a, b) => a - b);
    let streak = 1;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === sorted[i - 1] + 1) {
        streak++;
        if (streak >= 3) return true;
      } else {
        streak = 1;
      }
    }
    return false;
  }

  function isSumOutOfRange(nums, game) {
    const sum = nums.reduce((a, b) => a + b, 0);
    const ranges = {
      6:  { min: 90,  max: 250 },   // UK Lotto: 6 from 1-59
      5:  { min: 60,  max: 200 },   // EuroMillions/SFL/PB: 5 from pool
    };
    const r = ranges[game.mainCount] || { min: 50, max: 300 };
    return sum < r.min || sum > r.max;
  }

  function isOddEvenImbalanced(nums) {
    const oddCount = nums.filter(n => n % 2 !== 0).length;
    const evenCount = nums.length - oddCount;
    const maxSkew = nums.length <= 5 ? 2 : 2;
    return Math.abs(oddCount - evenCount) > maxSkew + 1;
  }

  function isHighLowImbalanced(nums, game) {
    const mid = game.midpoint;
    const low  = nums.filter(n => n < mid).length;
    const high = nums.length - low;
    const maxSkew = nums.length <= 5 ? 2 : 2;
    return Math.abs(low - high) > maxSkew + 1;
  }

  function isValidPick(nums, game) {
    if (hasExcessiveConsecutives(nums)) return false;
    if (isSumOutOfRange(nums, game)) return false;
    if (isOddEvenImbalanced(nums)) return false;
    if (isHighLowImbalanced(nums, game)) return false;
    return true;
  }

  function generateWithValidation(pickFn, draws, game, rng = Math.random, maxAttempts = 50) {
    for (let i = 0; i < maxAttempts; i++) {
      const result = pickFn(draws, game, rng);
      if (isValidPick(result.main, game)) return result;
    }
    return pickFn(draws, game, rng);
  }

  /* ── Strategies ────────────────────────────────────────────────────────── */

  function hot(draws, game, rng = Math.random) {
    const freqs = Analysis.getFrequencies(draws, game);
    const pool  = freqs.map(f => ({ number: f.number, weight: Math.max(1, f.count) ** 2 }));
    return { main: weightedSample(pool, game.mainCount, rng), extra: smartExtra(draws, game, rng) };
  }

  function cold(draws, game, rng = Math.random) {
    const freqs   = Analysis.getFrequencies(draws, game);
    const maxFreq = Math.max(...freqs.map(f => f.count)) + 1;
    const pool    = freqs.map(f => ({ number: f.number, weight: (maxFreq - f.count) ** 2 }));
    return { main: weightedSample(pool, game.mainCount, rng), extra: smartExtra(draws, game, rng) };
  }

  function balanced(draws, game, rng = Math.random) {
    const { mainMin, mainMax, mainCount } = game;
    const all  = Array.from({ length: mainMax - mainMin + 1 }, (_, i) => i + mainMin);
    const odds = all.filter(n => n % 2 !== 0);
    const evens = all.filter(n => n % 2 === 0);

    const oddCount  = Math.round(mainCount / 2 + (rng() < 0.5 ? 0.5 : -0.5) * (mainCount % 2));
    const evenCount = mainCount - oddCount;

    let picked = [
      ...uniformSample(odds,  Math.min(oddCount,  odds.length), rng),
      ...uniformSample(evens, Math.min(evenCount, evens.length), rng)
    ];

    const pickedSet = new Set(picked);
    const remaining = all.filter(n => !pickedSet.has(n)).sort(() => rng() - 0.5);
    while (picked.length < mainCount && remaining.length > 0) {
      picked.push(remaining.pop());
    }

    return { main: picked.slice(0, mainCount).sort((a, b) => a - b), extra: smartExtra(draws, game, rng) };
  }

  function smart(draws, game, rng = Math.random) {
    const freqs   = Analysis.getFrequencies(draws, game);
    const gaps    = Analysis.getGaps(draws, game);
    const maxFreq = Math.max(...freqs.map(f => f.count)) || 1;
    const maxGap  = Math.max(...gaps.map(g => g.gap))   || 1;

    const pool = freqs.map(f => {
      const gap      = gaps.find(g => g.number === f.number)?.gap ?? 0;
      const freqNorm = f.count / maxFreq;
      const gapNorm  = gap     / maxGap;
      const weight   = Math.max(0.001, (0.4 * freqNorm + 0.6 * gapNorm) ** 1.5);
      return { number: f.number, weight };
    });

    return { main: weightedSample(pool, game.mainCount, rng), extra: smartExtra(draws, game, rng) };
  }

  function elite(draws, game, rng = Math.random) {
    const freqs   = Analysis.getFrequencies(draws, game);
    const gaps    = Analysis.getGaps(draws, game);
    const pairs   = Analysis.getTopPairs(draws, 50);
    const maxFreq = Math.max(...freqs.map(f => f.count)) || 1;
    const maxGap  = Math.max(...gaps.map(g => g.gap))   || 1;

    const pairBoost = {};
    for (const p of pairs) {
      const [a, b] = p.pair.split('-').map(Number);
      pairBoost[a] = (pairBoost[a] || 0) + p.count;
      pairBoost[b] = (pairBoost[b] || 0) + p.count;
    }
    const maxPair = Math.max(...Object.values(pairBoost), 1);

    const pool = freqs.map(f => {
      const gap       = gaps.find(g => g.number === f.number)?.gap ?? 0;
      const freqNorm  = f.count / maxFreq;
      const gapNorm   = gap / maxGap;
      const pairNorm  = (pairBoost[f.number] || 0) / maxPair;

      const raw = 0.25 * freqNorm + 0.30 * gapNorm + 0.15 * pairNorm + 0.30;
      const weight = Math.max(0.01, raw ** 1.3);
      return { number: f.number, weight };
    });

    const main = weightedSample(pool, game.mainCount, rng);
    return { main, extra: smartExtra(draws, game, rng) };
  }

  /* ── Public API ────────────────────────────────────────────────────────── */

  function generateLines(strategy, draws, game, count) {
    const strategies = { hot, cold, balanced, smart, elite };
    const fn = strategies[strategy] ?? smart;

    return Array.from({ length: count }, () =>
      generateWithValidation(fn, draws, game)
    );
  }

  /**
   * GET WEEKLY PREDICTION — Guaranteed Dual Line (Line 1 + Line 2)
   */
  function getWeeklyPrediction(draws, game) {
    if (typeof AIEngine !== 'undefined' && AIEngine.getAIPrediction) {
      const aiRes = AIEngine.getAIPrediction(draws, game, true);
      if (aiRes && aiRes.line2 && aiRes.line2.main && aiRes.line2.main.length) {
        return aiRes;
      }
    }

    const latestDate = draws && draws.length ? draws[0].date : '2026-08-01';
    const seedStr = `lottosense-weekly-${game.id}-${latestDate}`;
    const rng = createSeededRNG(seedStr);
    const line1 = generateWithValidation(elite, draws, game, rng);

    // Compute line 2 fallback guaranteed
    const freqs = Analysis.getFrequencies(draws, game);
    const pool2 = freqs.filter(f => !line1.main.includes(f.number)).map(f => f.number);
    const line2Main = pool2.slice(0, game.mainCount).sort((a, b) => a - b);
    const e1 = Array.isArray(line1.extra) ? line1.extra[0] : line1.extra;
    const line2Extra = game.extraCount === 2 ? [1, 2] : (((e1 % game.extraMax) || 1) + 1);

    return {
      main: line1.main,
      extra: line1.extra,
      line2: {
        main: line2Main,
        extra: line2Extra
      }
    };
  }

  return { generateLines, getWeeklyPrediction };
})();
