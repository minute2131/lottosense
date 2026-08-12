'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   ANALYSIS ENGINE
   All functions are pure: they take draws + game config, return plain objects.
   ───────────────────────────────────────────────────────────────────────────── */
const Analysis = (() => {

  /** Slice draws by range ('50', '100', or 'all') */
  function getRangeSlice(draws, range) {
    if (range === 'all') return draws;
    const n = parseInt(range, 10);
    return draws.slice(0, Math.min(n, draws.length));
  }

  /**
   * Count occurrences of every main number across the given draws.
   * Returns: Array<{ number, count, percentage }> sorted ascending by number.
   */
  function getFrequencies(draws, game) {
    const counts = {};
    for (let n = game.mainMin; n <= game.mainMax; n++) counts[n] = 0;
    for (const draw of draws) {
      for (const n of draw.numbers) counts[n]++;
    }
    return Object.entries(counts).map(([num, count]) => ({
      number: parseInt(num, 10),
      count,
      percentage: draws.length > 0 ? ((count / draws.length) * 100).toFixed(1) : '0.0'
    }));
  }

  /**
   * For each number: how many draws ago did it last appear?
   * Returns: Array<{ number, gap }> sorted ascending by number.
   * gap = 0 means it appeared in the most recent draw.
   * gap = draws.length means it never appeared.
   */
  function getGaps(draws, game) {
    const lastSeen = {};
    for (let n = game.mainMin; n <= game.mainMax; n++) lastSeen[n] = null;

    for (let i = 0; i < draws.length; i++) {
      for (const n of draws[i].numbers) {
        if (lastSeen[n] === null) lastSeen[n] = i; // i=0 is most recent
      }
    }

    return Object.entries(lastSeen).map(([num, gap]) => ({
      number: parseInt(num, 10),
      gap: gap === null ? draws.length : gap
    }));
  }

  /**
   * Find the most common co-occurring pairs.
   * Returns: Array<{ pair: '5-22', count }> sorted desc by count, top N.
   */
  function getTopPairs(draws, topN = 15) {
    const pairCounts = {};
    for (const draw of draws) {
      const nums = draw.numbers;
      for (let i = 0; i < nums.length; i++) {
        for (let j = i + 1; j < nums.length; j++) {
          const a = Math.min(nums[i], nums[j]);
          const b = Math.max(nums[i], nums[j]);
          const key = `${a}-${b}`;
          pairCounts[key] = (pairCounts[key] || 0) + 1;
        }
      }
    }
    return Object.entries(pairCounts)
      .map(([pair, count]) => ({ pair, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, topN);
  }

  /** Odd vs even ball counts across all draws */
  function getOddEvenDist(draws) {
    let odd = 0, even = 0;
    for (const draw of draws) {
      for (const n of draw.numbers) {
        n % 2 === 0 ? even++ : odd++;
      }
    }
    return { odd, even };
  }

  /**
   * High vs low ball counts.
   * Low: mainMin .. midpoint-1   |   High: midpoint .. mainMax
   */
  function getHighLowDist(draws, midpoint) {
    let high = 0, low = 0;
    for (const draw of draws) {
      for (const n of draw.numbers) {
        n >= midpoint ? high++ : low++;
      }
    }
    return { high, low };
  }

  /** Aggregated summary for the stat cards */
  function getSummaryStats(draws, game) {
    const freqs = getFrequencies(draws, game);
    const gaps  = getGaps(draws, game);

    const sorted    = [...freqs].sort((a, b) => b.count - a.count);
    const hottest   = sorted[0];
    const coldest   = sorted[sorted.length - 1];

    const overdues  = [...gaps].sort((a, b) => b.gap - a.gap);
    const mostOverdue = overdues[0];

    return { totalDraws: draws.length, hottest, coldest, mostOverdue };
  }

  return { getRangeSlice, getFrequencies, getGaps, getTopPairs, getOddEvenDist, getHighLowDist, getSummaryStats };
})();
