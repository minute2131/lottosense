'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   PREDICTION TRACK RECORD & MATCHED LOG ENGINE
   1. Automatically records AI weekly predictions vs actual draw results.
   2. Backtests AI predictions across historical draw records.
   3. Computes hit rates, match counts, and detailed ball-by-ball comparisons.
   ───────────────────────────────────────────────────────────────────────────── */
const TrackRecord = (() => {

  const STORAGE_KEY = 'lottosense_prediction_records_v1';

  /** Load saved records from localStorage */
  function getSavedRecords() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  /** Save records to localStorage */
  function saveRecords(records) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (e) {
      console.warn('[TrackRecord] Failed to save to localStorage:', e);
    }
  }

  /**
   * Evaluate matches between a prediction object and an actual draw object
   */
  function compareLines(predicted, draw, game) {
    const pMain = predicted.main || [];
    const dMain = draw.numbers || [];

    const matchedMain = dMain.filter(n => pMain.includes(n));

    // Extra ball match evaluation
    const extraField = game.extraField;
    const pExtra = Array.isArray(predicted.extra) ? predicted.extra : [predicted.extra];
    const dExtraVal = draw[extraField];
    const dExtra = Array.isArray(dExtraVal) ? dExtraVal : (dExtraVal != null ? [dExtraVal] : []);

    const matchedExtra = dExtra.filter(x => pExtra.includes(x));

    const totalMatches = matchedMain.length + matchedExtra.length;

    let tierLabel = 'No Match';
    if (matchedMain.length === game.mainCount && matchedExtra.length === (game.extraCount || 1)) {
      tierLabel = '🏆 Jackpot Match!';
    } else if (matchedMain.length >= 4) {
      tierLabel = `🌟 High Match (${matchedMain.length} Main)`;
    } else if (matchedMain.length >= 2 || (matchedMain.length >= 1 && matchedExtra.length >= 1)) {
      tierLabel = `🎯 Matched (${matchedMain.length} Main${matchedExtra.length ? ' + Extra' : ''})`;
    } else if (totalMatches > 0) {
      tierLabel = `MATCH (${totalMatches})`;
    }

    return {
      matchedMain,
      matchedExtra,
      mainMatchCount: matchedMain.length,
      extraMatchCount: matchedExtra.length,
      totalMatches,
      tierLabel
    };
  }

  /**
   * Generate complete track record of matched predictions for a game
   * Uses saved records + historical backtest calculations
   */
  function getGameTrackRecord(gameId, draws, game) {
    if (!draws || draws.length < 2) return [];

    const saved = getSavedRecords()[gameId] || {};
    const records = [];

    // Evaluate each draw (except the newest upcoming one if not drawn yet)
    // We compare prediction generated from historical data PRIOR to draw i with actual draw i
    for (let i = 0; i < draws.length - 1; i++) {
      const targetDraw = draws[i];
      const date = targetDraw.date;

      // Slice historical draws up to draw i+1 (prior draws)
      const historicalDraws = draws.slice(i + 1);

      let prediction = saved[date];
      if (!prediction) {
        // Generate historical AI prediction for this draw date using AIEngine
        if (typeof AIEngine !== 'undefined' && AIEngine.getAIPrediction) {
          prediction = AIEngine.getAIPrediction(historicalDraws, game, true);
        } else if (typeof Generator !== 'undefined') {
          prediction = Generator.generateLines('elite', historicalDraws, game, 1)[0];
        }
      }

      if (prediction && targetDraw) {
        const matchResult = compareLines(prediction, targetDraw, game);
        records.push({
          date,
          prediction,
          draw: targetDraw,
          matchResult
        });
      }
    }

    return records;
  }

  /**
   * Aggregate statistics across all tracked prediction records
   */
  function getSummaryMetrics(records) {
    const totalDraws = records.length;
    if (totalDraws === 0) {
      return { totalDraws: 0, totalMatches: 0, hitRatePct: '0.0', bestMatch: 'None', matchDistribution: {} };
    }

    let totalMatches = 0;
    let drawsWithMatches = 0;
    let bestMatchCount = 0;
    let bestMatchLabel = 'None';
    const matchDistribution = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

    for (const rec of records) {
      const m = rec.matchResult;
      totalMatches += m.totalMatches;
      if (m.totalMatches > 0) drawsWithMatches++;

      matchDistribution[m.mainMatchCount] = (matchDistribution[m.mainMatchCount] || 0) + 1;

      if (m.totalMatches > bestMatchCount) {
        bestMatchCount = m.totalMatches;
        bestMatchLabel = `${m.mainMatchCount} Main${m.extraMatchCount ? ' + Extra' : ''}`;
      }
    }

    const hitRatePct = ((drawsWithMatches / totalDraws) * 100).toFixed(1);
    const avgMatchesPerDraw = (totalMatches / totalDraws).toFixed(2);

    return {
      totalDraws,
      totalMatches,
      drawsWithMatches,
      hitRatePct,
      avgMatchesPerDraw,
      bestMatchLabel,
      matchDistribution
    };
  }

  return { getGameTrackRecord, getSummaryMetrics, compareLines };
})();
