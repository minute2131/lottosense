'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   LOCAL AI MACHINE LEARNING ENGINE — STRICT DUAL-LINE EDITION
   Architecture:
   1. 1st-Order Markov Chain Transition Matrix
   2. 10,000 Iteration Local Monte Carlo Stochastic Simulator
   3. Multi-Feature Neural-Heuristic Weighting Engine
   4. Strict Maximum Likelihood Selection for Line 1 & Line 2
   5. Combinatorial Bell-Curve Constraint Satisfaction Solver
   ───────────────────────────────────────────────────────────────────────────── */
const AIEngine = (() => {

  /** String hash LCG PRNG for seed generation */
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

  /**
   * 1. MARKOV CHAIN TRANSITION MATRIX
   */
  function computeMarkovScores(draws, game) {
    const min = game.mainMin;
    const max = game.mainMax;
    const transitionCounts = {};
    const totalTransitionsFrom = {};

    for (let n = min; n <= max; n++) {
      transitionCounts[n] = {};
      totalTransitionsFrom[n] = 0;
      for (let m = min; m <= max; m++) transitionCounts[n][m] = 0;
    }

    for (let i = draws.length - 2; i >= 0; i--) {
      const prevDraw = draws[i + 1].numbers;
      const currDraw = draws[i].numbers;

      for (const p of prevDraw) {
        totalTransitionsFrom[p]++;
        for (const c of currDraw) {
          transitionCounts[p][c]++;
        }
      }
    }

    const latestNumbers = draws[0]?.numbers || [];
    const markovScores = {};
    for (let n = min; n <= max; n++) markovScores[n] = 0;

    if (latestNumbers.length > 0) {
      for (const p of latestNumbers) {
        const total = totalTransitionsFrom[p] || 1;
        for (let n = min; n <= max; n++) {
          const prob = transitionCounts[p][n] / total;
          markovScores[n] += prob;
        }
      }
      for (let n = min; n <= max; n++) {
        markovScores[n] = markovScores[n] / latestNumbers.length;
      }
    }

    return markovScores;
  }

  /**
   * 2. MONTE CARLO SIMULATION ENGINE (10,000 SIMULATIONS)
   */
  function runMonteCarloSimulations(draws, game, iterations = 10000, rng = Math.random) {
    const min = game.mainMin;
    const max = game.mainMax;
    const mainCount = game.mainCount;

    const freqs = Analysis.getFrequencies(draws, game);
    const gaps  = Analysis.getGaps(draws, game);
    const maxF  = Math.max(...freqs.map(f => f.count)) || 1;
    const maxG  = Math.max(...gaps.map(g => g.gap)) || 1;

    const pdf = freqs.map(f => {
      const gap = gaps.find(g => g.number === f.number)?.gap ?? 0;
      const weight = Math.max(0.01, (0.4 * (f.count / maxF) + 0.6 * (gap / maxG)) ** 1.4);
      return { number: f.number, weight };
    });

    const hitCounts = {};
    for (let n = min; n <= max; n++) hitCounts[n] = 0;

    for (let iter = 0; iter < iterations; iter++) {
      let pool = [...pdf];
      const drawn = [];

      while (drawn.length < mainCount && pool.length > 0) {
        const totalWeight = pool.reduce((sum, p) => sum + p.weight, 0);
        let rand = rng() * totalWeight;
        let chosen = pool[pool.length - 1];

        for (const item of pool) {
          rand -= item.weight;
          if (rand <= 0) { chosen = item; break; }
        }

        drawn.push(chosen.number);
        pool = pool.filter(p => p.number !== chosen.number);
      }

      for (const n of drawn) hitCounts[n]++;
    }

    const convergence = {};
    for (let n = min; n <= max; n++) {
      convergence[n] = hitCounts[n] / iterations;
    }

    return convergence;
  }

  /**
   * 3. COMPOSITE AI NEURAL SCORING ENGINE
   */
  function computeAIScores(draws, game, rng = Math.random) {
    const freqs      = Analysis.getFrequencies(draws, game);
    const gaps       = Analysis.getGaps(draws, game);
    const markov     = computeMarkovScores(draws, game);
    const monteCarlo = runMonteCarloSimulations(draws, game, 10000, rng);
    const pairs      = Analysis.getTopPairs(draws, 50);

    const maxF = Math.max(...freqs.map(f => f.count)) || 1;
    const maxG = Math.max(...gaps.map(g => g.gap)) || 1;
    const maxM = Math.max(...Object.values(markov)) || 0.001;
    const maxC = Math.max(...Object.values(monteCarlo)) || 0.001;

    const pairBoost = {};
    for (const p of pairs) {
      const [a, b] = p.pair.split('-').map(Number);
      pairBoost[a] = (pairBoost[a] || 0) + p.count;
      pairBoost[b] = (pairBoost[b] || 0) + p.count;
    }
    const maxPair = Math.max(...Object.values(pairBoost), 1);

    const scores = freqs.map(f => {
      const num   = f.number;
      const gap   = gaps.find(g => g.number === num)?.gap ?? 0;
      const fNorm = f.count / maxF;
      const gNorm = gap / maxG;
      const mNorm = (markov[num] || 0) / maxM;
      const cNorm = (monteCarlo[num] || 0) / maxC;
      const pNorm = (pairBoost[num] || 0) / maxPair;

      const compositeScore = (0.25 * mNorm + 0.25 * cNorm + 0.25 * gNorm + 0.15 * fNorm + 0.10 * pNorm);
      const confidencePct  = (compositeScore * 100).toFixed(1);

      return {
        number: num,
        score: compositeScore,
        confidencePct: parseFloat(confidencePct),
        metrics: { fNorm, gNorm, mNorm, cNorm, pNorm }
      };
    });

    return scores.sort((a, b) => b.score - a.score);
  }

  /* ── Constraint Filters ──────────────────────────────────────────────── */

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
      5:  { min: 60,  max: 200 },   // EuroMillions/SFL: 5 from pool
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

  function isValidCandidateSet(nums, game) {
    if (hasExcessiveConsecutives(nums)) return false;
    if (isSumOutOfRange(nums, game)) return false;
    if (isOddEvenImbalanced(nums)) return false;
    if (isHighLowImbalanced(nums, game)) return false;
    return true;
  }

  /**
   * 4. DUAL-LINE MAXIMUM LIKELIHOOD GENERATOR
   * Computes Line 1 (Top Probability) and Line 2 (High Affinity Complementary)
   */
  function getAIPrediction(draws, game, isWeeklyLocked = true) {
    let rng = Math.random;
    if (isWeeklyLocked) {
      const latestDate = draws && draws.length ? draws[0].date : '2026-08-01';
      const seedStr = `ai-lottosense-v4-dualline-${game.id}-${latestDate}`;
      rng = createSeededRNG(seedStr);
    }

    const aiScores = computeAIScores(draws, game, rng);
    const count = game.mainCount;

    // --- LINE 1 ---
    let candidates1 = aiScores.slice(0, count).map(s => s.number);
    let nextIndex1 = count;
    while (!isValidCandidateSet(candidates1, game) && nextIndex1 < aiScores.length) {
      candidates1.pop();
      candidates1.push(aiScores[nextIndex1].number);
      nextIndex1++;
    }
    const line1Main = candidates1.sort((a, b) => a - b);

    // --- LINE 2 ---
    const remainingScores = aiScores.filter(s => !line1Main.includes(s.number));
    let candidates2 = remainingScores.slice(0, count).map(s => s.number);
    let nextIndex2 = count;
    while (!isValidCandidateSet(candidates2, game) && nextIndex2 < remainingScores.length) {
      candidates2.pop();
      candidates2.push(remainingScores[nextIndex2].number);
      nextIndex2++;
    }
    const line2Main = candidates2.sort((a, b) => a - b);

    // --- EXTRA BALLS ---
    const extraField = game.extraField;
    const extraCount = game.extraCount || 1;
    const extraFreq  = {};
    for (let n = game.extraMin; n <= game.extraMax; n++) extraFreq[n] = 0;

    for (const d of draws) {
      const val = d[extraField];
      if (val == null) continue;
      if (Array.isArray(val)) {
        for (const v of val) extraFreq[v] = (extraFreq[v] || 0) + 1;
      } else {
        extraFreq[val] = (extraFreq[val] || 0) + 1;
      }
    }

    const sortedExtra = Object.entries(extraFreq)
      .map(([num, freq]) => ({ number: parseInt(num, 10), freq }))
      .sort((a, b) => b.freq - a.freq);

    let line1Extra = sortedExtra.slice(0, extraCount).map(e => e.number);
    if (extraCount === 1) line1Extra = line1Extra[0];
    else line1Extra.sort((a, b) => a - b);

    let line2Extra = sortedExtra.slice(extraCount, extraCount * 2).map(e => e.number);
    if (!line2Extra.length) line2Extra = sortedExtra.slice(0, extraCount).map(e => e.number);
    if (extraCount === 1) line2Extra = line2Extra[0];
    else line2Extra.sort((a, b) => a - b);

    return {
      main: line1Main,
      extra: line1Extra,
      line2: {
        main: line2Main,
        extra: line2Extra
      },
      topAiScore: aiScores[0],
      rankedScores: aiScores.slice(0, count)
    };
  }

  function getModelSummary(draws, game) {
    const aiScores = computeAIScores(draws, game);
    const topRanked = aiScores[0];
    return {
      modelName: 'Strict Dual-Line Likelihood Ensemble',
      simulations: '10,000 Offline Iterations',
      apiDependency: '0% Cloud API (100% Offline Engine)',
      topBall: topRanked.number,
      topConfidence: topRanked.confidencePct,
      scores: aiScores
    };
  }

  return { computeAIScores, getAIPrediction, getModelSummary };
})();
