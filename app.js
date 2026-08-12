'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   APP.JS — Main application controller
   Manages state, rendering, events, countdown timer, and all UI interactions.
   ───────────────────────────────────────────────────────────────────────────── */

/* ══ STATE ══════════════════════════════════════════════════════════════════ */
const State = {
  game:      'lotto',      // 'lotto' | 'setforlife'
  section:   'stats',     // 'stats' | 'generator' | 'history' | 'checker'
  range:     '100',       // '50' | '100' | 'all'
  strategy:  'elite',     // 'hot' | 'cold' | 'balanced' | 'smart' | 'elite'
  lines:     5,           // number of generated lines
  histPage:  1,
  histSearch: '',
  histPageSize: 20,
};

/* ══ HELPERS ════════════════════════════════════════════════════════════════ */

function currentGame()  { return GAMES[State.game]; }
function currentDraws() { return Analysis.getRangeSlice(currentGame().data, State.range); }

/** Return CSS class for a ball number */
function ballClass(num, type = 'main', game = null) {
  if (type === 'bonus') return 'ball bonus-ball ball-bonus';
  if (type === 'life')  return 'ball bonus-ball ball-life';
  if (type === 'star')  return 'ball bonus-ball ball-star';
  if (num <= 10) return 'ball ball-r1';
  if (num <= 20) return 'ball ball-r2';
  if (num <= 30) return 'ball ball-r3';
  if (num <= 40) return 'ball ball-r4';
  if (num <= 50) return 'ball ball-r5';
  return 'ball ball-r6';
}

function getExtraType(game) {
  if (game.extraField === 'stars') return 'star';
  if (game.extraField === 'bonus') return 'bonus';
  return 'life';
}

function renderExtraBalls(val, type = 'bonus', size = '') {
  if (Array.isArray(val)) {
    return val.map(n => makeBall(n, type, size)).join('');
  }
  return makeBall(val, type, size);
}

function makeBall(num, type = 'main', size = '') {
  const cls = ballClass(num, type);
  return `<span class="${cls} ${size}" title="Ball ${num}">${num}</span>`;
}

function formatDate(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function drawRow(draw, game) {
  const balls = draw.numbers.map(n => makeBall(n, 'main', 'ball-sm')).join('');
  const type  = getExtraType(game);
  const extra = renderExtraBalls(draw[game.extraField], type, 'ball-sm');
  return `
    <tr>
      <td class="date-cell">${formatDate(draw.date)}</td>
      <td><div class="balls-cell">${balls}</div></td>
      <td><div class="balls-cell">${extra}</div></td>
    </tr>`;
}

/* ══ COUNTDOWN TIMER ════════════════════════════════════════════════════════ */

let countdownInterval = null;

function getNextDrawDate(game) {
  const now = new Date();
  // Work in UTC+1 (BST) for UK draw time — rough approximation
  const ukNow = new Date(now.getTime() + (now.getTimezoneOffset() + 60) * 60000);
  const days  = game.drawDays; // e.g. [3, 6] for Wed/Sat
  const { h, m } = game.drawTime;

  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(ukNow);
    candidate.setDate(ukNow.getDate() + offset);
    candidate.setHours(h, m, 0, 0);
    if (days.includes(candidate.getDay())) {
      if (candidate.getTime() > ukNow.getTime()) {
        return candidate;
      }
    }
  }
  return null;
}

function updateCountdown() {
  const game    = currentGame();
  const nextDraw = getNextDrawDate(game);
  if (!nextDraw) return;

  const infoEl  = document.getElementById('nextDrawInfo');
  const now     = new Date();
  const ukNow   = new Date(now.getTime() + (now.getTimezoneOffset() + 60) * 60000);
  const diff    = nextDraw - ukNow;

  if (diff <= 0) {
    if (infoEl) infoEl.textContent = 'Draw is happening now!';
    return;
  }

  const days  = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins  = Math.floor((diff % 3600000)  / 60000);
  const secs  = Math.floor((diff % 60000)    / 1000);

  const pad = n => String(n).padStart(2, '0');

  if (document.getElementById('cdDays')) {
    document.getElementById('cdDays').textContent = pad(days);
    document.getElementById('cdHours').textContent = pad(hours);
    document.getElementById('cdMins').textContent  = pad(mins);
    document.getElementById('cdSecs').textContent  = pad(secs);
  }

  const dayName = nextDraw.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const timeStr = `${pad(game.drawTime.h)}:${pad(game.drawTime.m)}`;
  if (infoEl) infoEl.textContent = `${dayName} at ${timeStr} UK Time`;
}

function startCountdown() {
  clearInterval(countdownInterval);
  updateCountdown();
  countdownInterval = setInterval(updateCountdown, 1000);
}

/* ══ HERO BALLS ═════════════════════════════════════════════════════════════ */

function renderHeroBalls() {
  const game  = currentGame();
  const draws = game.data;
  if (!draws || !draws.length) return;

  const type = getExtraType(game);
  const isLotto = game.id === 'lotto';

  // 1. Render Line 1 & Line 2 Weekly Predictions
  const predicted = Generator.getWeeklyPrediction(draws, game);

  const elPred1 = document.getElementById('heroBalls');
  if (elPred1 && predicted && predicted.main) {
    const extraPart = isLotto ? '' : `<span class="line-separator"></span>${renderExtraBalls(predicted.extra, type, 'ball-lg')}`;
    elPred1.innerHTML = predicted.main.map(n => makeBall(n, 'main', 'ball-lg')).join('') + extraPart;
  }

  // Ensure Line 2 main and extra are populated unconditionally
  let l2Main = (predicted && predicted.line2 && predicted.line2.main && predicted.line2.main.length)
    ? predicted.line2.main
    : null;
  let l2Extra = (predicted && predicted.line2) ? predicted.line2.extra : null;

  if (!l2Main) {
    const freqs = Analysis.getFrequencies(draws, game);
    const sorted = [...freqs].sort((a, b) => b.count - a.count);
    const l1Main = (predicted && predicted.main) ? predicted.main : [];
    l2Main = sorted.filter(f => !l1Main.includes(f.number)).slice(0, game.mainCount).map(f => f.number).sort((a, b) => a - b);
    if (game.extraCount === 2) l2Extra = [1, 2];
    else l2Extra = (game.extraMin || 1);
  }

  const elPred2 = document.getElementById('heroBallsLine2');
  if (elPred2) {
    const extraPart = isLotto ? '' : `<span class="line-separator"></span>${renderExtraBalls(l2Extra, type, 'ball-lg')}`;
    elPred2.innerHTML = l2Main.map(n => makeBall(n, 'main', 'ball-lg')).join('') + extraPart;
  }

  // 2. Render Latest Official Winning Result
  const latestDraw = draws[0];
  const elLatest = document.getElementById('latestBalls');
  const elDate   = document.getElementById('latestDrawDateLabel');

  if (latestDraw && elLatest) {
    const extraVal = latestDraw[game.extraField];
    elLatest.innerHTML = latestDraw.numbers.map(n => makeBall(n, 'main', 'ball-lg')).join('') +
      `<span class="line-separator"></span>` +
      renderExtraBalls(extraVal, type, 'ball-lg');
  }

  if (latestDraw && elDate) {
    const d = new Date(latestDraw.date);
    const dateStr = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    elDate.textContent = `Draw on ${dateStr}`;
  }

  // 3. Compute & display match notice comparison vs prediction
  if (latestDraw && predicted && predicted.main) {
    const mainMatches = latestDraw.numbers.filter(n => predicted.main.includes(n)).length;
    let extraMatches = 0;
    const lExtra = Array.isArray(latestDraw[game.extraField]) ? latestDraw[game.extraField] : [latestDraw[game.extraField]];
    const pExtra = Array.isArray(predicted.extra) ? predicted.extra : [predicted.extra];
    extraMatches = lExtra.filter(x => pExtra.includes(x)).length;

    const matchNotice = document.getElementById('latestMatchNotice');
    if (matchNotice) {
      if (mainMatches > 0 || extraMatches > 0) {
        matchNotice.textContent = `🎯 Match vs Prediction: ${mainMatches} Main${extraMatches > 0 ? ` + ${extraMatches} Extra` : ''}`;
        matchNotice.style.display = 'inline-block';
      } else {
        matchNotice.style.display = 'none';
      }
    }
  }
}

/* ══ STATS SECTION ══════════════════════════════════════════════════════════ */

function renderStats() {
  const game  = currentGame();
  const draws = currentDraws();

  // Summary cards
  const stats = Analysis.getSummaryStats(draws, game);
  document.getElementById('statTotalDraws').textContent = stats.totalDraws;
  document.getElementById('statHottestNum').textContent = stats.hottest?.number ?? '—';
  document.getElementById('statColdestNum').textContent = stats.coldest?.number ?? '—';
  document.getElementById('statMostOverdue').textContent = `#${stats.mostOverdue?.number ?? '—'}`;

  const aiStat = document.getElementById('statAiStatus');
  if (aiStat && typeof AIEngine !== 'undefined') {
    const summary = AIEngine.getModelSummary(draws, game);
    aiStat.textContent = `#${summary.topBall} (${summary.topConfidence}%)`;
    aiStat.title = `${summary.modelName} · Top Ball Probability`;
  }

  // Frequency chart
  const freqs = Analysis.getFrequencies(draws, game);
  Charts.renderFrequencyChart(freqs);

  // Hot / Cold lists
  const sorted = [...freqs].sort((a, b) => b.count - a.count);
  const maxCount = sorted[0]?.count || 1;
  renderNumberList('hotNumbers', sorted.slice(0, 10), maxCount, 'hot');
  renderNumberList('coldNumbers', [...sorted].reverse().slice(0, 10), maxCount, 'cold');

  // Gap grid
  const gaps = Analysis.getGaps(draws, game);
  renderGapGrid(gaps, draws.length);

  // Odd/Even + High/Low
  const oddEven  = Analysis.getOddEvenDist(draws);
  const highLow  = Analysis.getHighLowDist(draws, game.midpoint);
  renderSplitFigures(oddEven, highLow, game);
  Charts.renderOddEvenChart(oddEven);
  Charts.renderHighLowChart(highLow);

  // Pairs
  const pairs = Analysis.getTopPairs(draws, 20);
  renderPairs(pairs);
}

function renderSplitFigures(oddEven, highLow, game) {
  // Odd / Even
  const oddTotal = oddEven.odd + oddEven.even || 1;
  const oddPct   = ((oddEven.odd / oddTotal) * 100).toFixed(1);
  const evenPct  = ((oddEven.even / oddTotal) * 100).toFixed(1);

  const elOddCount = document.getElementById('valOddCount');
  const elOddPct   = document.getElementById('valOddPct');
  const elEvenCount= document.getElementById('valEvenCount');
  const elEvenPct  = document.getElementById('valEvenPct');
  const elOddBadge = document.getElementById('oddEvenSummaryBadge');

  if (elOddCount)  elOddCount.textContent  = `${oddEven.odd} Balls`;
  if (elOddPct)    elOddPct.textContent    = `${oddPct}%`;
  if (elEvenCount) elEvenCount.textContent = `${oddEven.even} Balls`;
  if (elEvenPct)   elEvenPct.textContent   = `${evenPct}%`;
  if (elOddBadge)  elOddBadge.textContent  = `Ratio ${oddPct}% / ${evenPct}%`;

  // High / Low
  const hlTotal   = highLow.high + highLow.low || 1;
  const lowPct    = ((highLow.low / hlTotal) * 100).toFixed(1);
  const highPct   = ((highLow.high / hlTotal) * 100).toFixed(1);
  const mid       = game.midpoint;

  const elLowCount  = document.getElementById('valLowCount');
  const elLowPct    = document.getElementById('valLowPct');
  const elHighCount = document.getElementById('valHighCount');
  const elHighPct   = document.getElementById('valHighPct');
  const elHLBadge   = document.getElementById('highLowSummaryBadge');
  const elLowLabel  = document.getElementById('labelLowRange');
  const elHighLabel = document.getElementById('labelHighRange');

  if (elLowCount)  elLowCount.textContent  = `${highLow.low} Balls`;
  if (elLowPct)    elLowPct.textContent    = `${lowPct}%`;
  if (elHighCount) elHighCount.textContent = `${highLow.high} Balls`;
  if (elHighPct)   elHighPct.textContent   = `${highPct}%`;
  if (elHLBadge)   elHLBadge.textContent   = `Midpoint: ${mid}`;
  if (elLowLabel)  elLowLabel.textContent  = `Low (${game.mainMin}–${mid - 1})`;
  if (elHighLabel) elHighLabel.textContent = `High (${mid}–${game.mainMax})`;
}

function renderNumberList(elId, nums, maxCount, type) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = nums.map((f, i) => `
    <div class="num-row">
      <span class="num-label">${i + 1}.</span>
      ${makeBall(f.number, 'main', 'ball-sm')}
      <div class="freq-bar-wrap">
        <div class="freq-bar ${type}-bar" style="width:${(f.count / maxCount * 100).toFixed(1)}%"></div>
      </div>
      <span class="freq-count">${f.count}×</span>
    </div>`).join('');
}

function renderGapGrid(gaps, totalDraws) {
  const el = document.getElementById('gapGrid');
  if (!el) return;
  const sorted = [...gaps].sort((a, b) => b.gap - a.gap);
  const maxGap = sorted[0]?.gap || 1;

  el.innerHTML = sorted.map(g => {
    const pct = g.gap / maxGap;
    const cls = pct > 0.65 ? 'gap-hot' : pct < 0.25 ? 'gap-cold' : 'gap-mid';
    const label = g.gap === 0 ? 'Last draw' : g.gap === totalDraws ? 'Never' : `${g.gap} ago`;
    return `<div class="gap-cell ${cls}">
      <span class="gap-num">${g.number}</span>
      <span class="gap-val">${label}</span>
    </div>`;
  }).join('');
}

function renderPairs(pairs) {
  const el = document.getElementById('pairsList');
  if (!el) return;
  const [n1, n2] = pairs[0] ? pairs[0].pair.split('-') : ['0', '0'];
  const maxCount = pairs[0]?.count || 1;
  el.innerHTML = pairs.map(p => {
    const [a, b] = p.pair.split('-').map(Number);
    return `<div class="pair-badge">
      ${makeBall(a, 'main', 'ball-sm')} ${makeBall(b, 'main', 'ball-sm')}
      <span class="pair-count">${p.count}×</span>
    </div>`;
  }).join('');
}

/* ══ GENERATOR SECTION ══════════════════════════════════════════════════════ */

function renderGeneratedLines() {
  const game  = currentGame();
  const draws = currentDraws();
  const lines = Generator.generateLines(State.strategy, draws, game, State.lines);
  const el    = document.getElementById('generatedLines');
  if (!el) return;

  const type = getExtraType(game);
  const isLotto = game.id === 'lotto';

  el.innerHTML = lines.map((line, i) => {
    const balls = line.main.map(n => makeBall(n, 'main', 'ball-lg')).join('');
    const extraPart = isLotto ? '' : `<div class="line-separator"></div><div class="line-balls">${renderExtraBalls(line.extra, type, 'ball-lg')}</div>`;
    return `<div class="generated-line" style="animation-delay:${i * 60}ms">
      <span class="line-number">Line ${i + 1}</span>
      <div class="line-balls">${balls}</div>
      ${extraPart}
    </div>`;
  }).join('');
}

/* ══ HISTORY SECTION ════════════════════════════════════════════════════════ */

function renderHistory() {
  const game  = currentGame();
  const query = State.histSearch.toLowerCase();
  const all   = game.data.filter(d => d.date.includes(query) ||
    d.numbers.some(n => String(n).includes(query)));

  const total   = all.length;
  const perPage = State.histPageSize;
  const pages   = Math.ceil(total / perPage);
  const page    = Math.max(1, Math.min(State.histPage, pages));
  const slice   = all.slice((page - 1) * perPage, page * perPage);

  // Update column header
  const extraHeader = document.getElementById('extraBallHeader');
  if (extraHeader) extraHeader.textContent = game.extraName;

  const countEl = document.getElementById('historyCount');
  if (countEl) countEl.textContent = `${total} draws`;

  const tbody = document.getElementById('historyBody');
  if (tbody) tbody.innerHTML = slice.map(d => drawRow(d, game)).join('');

  // Pagination
  const pagEl = document.getElementById('pagination');
  if (pagEl) {
    let html = `<button class="page-btn" ${page <= 1 ? 'disabled' : ''} data-page="${page - 1}">‹ Prev</button>`;
    for (let p = 1; p <= pages; p++) {
      if (p === 1 || p === pages || Math.abs(p - page) <= 2) {
        html += `<button class="page-btn ${p === page ? 'active' : ''}" data-page="${p}">${p}</button>`;
      } else if (Math.abs(p - page) === 3) {
        html += `<span style="color:var(--text-muted);padding:0 0.3rem">…</span>`;
      }
    }
    html += `<button class="page-btn" ${page >= pages ? 'disabled' : ''} data-page="${page + 1}">Next ›</button>`;
    pagEl.innerHTML = html;

    pagEl.querySelectorAll('.page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        State.histPage = parseInt(btn.dataset.page);
        renderHistory();
      });
    });
  }
}

/* ══ CHECKER SECTION ════════════════════════════════════════════════════════ */

function buildCheckerInputs() {
  const game = currentGame();
  const ballInputsEl = document.getElementById('ballInputs');
  const checkerLabel = document.getElementById('checkerLabel');
  const checkerExtra = document.getElementById('checkerExtra');
  const bonusInput   = document.getElementById('bonusInput');

  if (!ballInputsEl) return;

  if (checkerLabel) {
    checkerLabel.textContent = `Enter ${game.mainCount} numbers (${game.mainMin}–${game.mainMax}):`;
  }

  // Update extra ball label
  const extraBallNameEl = document.getElementById('extraBallName');
  if (extraBallNameEl) extraBallNameEl.textContent = game.extraName;

  ballInputsEl.innerHTML = Array.from({ length: game.mainCount }, (_, i) =>
    `<input type="number" class="ball-input" id="ballIn_${i}"
       min="${game.mainMin}" max="${game.mainMax}"
       placeholder="${i + 1}" aria-label="Ball ${i + 1}">`
  ).join('');

  ballInputsEl.querySelectorAll('.ball-input').forEach(inp => {
    inp.addEventListener('input', () => {
      inp.classList.toggle('filled', inp.value !== '');
    });
  });

  if (bonusInput) {
    bonusInput.placeholder = game.extraName;
    bonusInput.min = game.extraMin;
    bonusInput.max = game.extraMax;
  }

  // Show/hide bonus input
  const includeCheck = document.getElementById('includeBonusCheck');
  if (includeCheck && bonusInput) {
    includeCheck.addEventListener('change', () => {
      bonusInput.style.display = includeCheck.checked ? 'inline-block' : 'none';
    });
  }

  // Hide results
  const results = document.getElementById('checkerResults');
  if (results) results.style.display = 'none';
}

function runChecker() {
  const game = currentGame();
  const inputs = Array.from(document.querySelectorAll('.ball-input'))
    .map(i => parseInt(i.value));

  if (inputs.some(isNaN) || inputs.length !== game.mainCount) {
    alert(`Please enter all ${game.mainCount} numbers.`);
    return;
  }

  const outOfRange = inputs.find(n => n < game.mainMin || n > game.mainMax);
  if (outOfRange != null) {
    alert(`All numbers must be between ${game.mainMin} and ${game.mainMax}.`);
    return;
  }

  const unique = new Set(inputs);
  if (unique.size !== inputs.length) {
    alert('Numbers must all be different.');
    return;
  }

  const includeBonus = document.getElementById('includeBonusCheck')?.checked;
  const bonusVal     = includeBonus ? parseInt(document.getElementById('bonusInput')?.value) : null;

  const results = game.data.map(draw => {
    const matched = inputs.filter(n => draw.numbers.includes(n));
    const extraField = game.extraField;
    const drawExtra  = draw[extraField];
    const bonusMatch = includeBonus && bonusVal != null && (
      Array.isArray(drawExtra) ? drawExtra.includes(bonusVal) : drawExtra === bonusVal
    );
    return { draw, matched: matched.length, bonusMatch, date: draw.date };
  }).filter(r => r.matched > 0).sort((a, b) => {
    if (b.matched !== a.matched) return b.matched - a.matched;
    return b.date.localeCompare(a.date);
  });

  const resultsEl = document.getElementById('checkerResults');
  const summaryEl = document.getElementById('checkerSummary');
  const bestEl    = document.getElementById('checkerBestMatch');
  const listEl    = document.getElementById('checkerMatchList');

  if (!resultsEl) return;

  resultsEl.style.display = 'block';

  if (summaryEl) {
    summaryEl.innerHTML = `Found <strong>${results.length}</strong> draws from ${game.data.length} where at least 1 of your numbers appeared.`;
  }

  if (bestEl) {
    const best = results[0];
    if (best) {
      const balls = inputs.map(n => {
        const hit = best.draw.numbers.includes(n);
        return `<span class="${ballClass(n)} ball-sm" style="${hit ? '' : 'opacity:0.35'}">${n}</span>`;
      }).join('');
      bestEl.innerHTML = `
        <div style="font-size:0.8rem;font-weight:700;color:var(--sfl);text-transform:uppercase;letter-spacing:.07em;margin-bottom:.5rem">🏆 Best Match</div>
        <div style="display:flex;align-items:center;gap:.75rem;flex-wrap:wrap">
          <span style="font-size:.85rem;color:var(--text-muted)">${formatDate(best.date)}</span>
          <div style="display:flex;gap:.4rem">${balls}</div>
          <span style="font-size:1rem;font-weight:700;color:var(--text-primary)">${best.matched} / ${game.mainCount} matched</span>
        </div>`;
    } else {
      bestEl.innerHTML = '<p style="color:var(--text-muted)">No matches found in historical data.</p>';
    }
  }

  if (listEl) {
    const top = results.slice(0, 30);
    listEl.innerHTML = top.map(r => {
      const lbl = r.matched === game.mainCount ? '🎉 Jackpot!' :
                  r.matched >= 5 ? '⭐ Great match!' :
                  r.matched >= 3 ? '✅ Good match' : '';
      return `<div class="match-row">
        <span class="match-count">${r.matched}/${game.mainCount}</span>
        <div style="display:flex;gap:.3rem">${r.draw.numbers.map(n =>
          `<span class="${ballClass(n)} ball-sm" style="${inputs.includes(n)?'':'opacity:0.3'}">${n}</span>`
        ).join('')}</div>
        <span class="match-date">${formatDate(r.date)}</span>
        ${lbl ? `<span class="match-badge">${lbl}</span>` : ''}
      </div>`;
    }).join('');
  }
}

/* ══ GAME SWITCHING ═════════════════════════════════════════════════════════ */

function switchGame(gameId) {
  State.game    = gameId;
  State.histPage = 1;

  // Update body accent class
  document.body.classList.remove('sfl-active', 'pb-active', 'em-active');
  if (gameId === 'setforlife')   document.body.classList.add('sfl-active');
  if (gameId === 'powerball')    document.body.classList.add('pb-active');
  if (gameId === 'euromillions') document.body.classList.add('em-active');

  // Hero theme class (only sfl gets special hero bg via CSS class; pb handled via body.pb-active)
  document.getElementById('hero')?.classList.toggle('sfl-theme', gameId === 'setforlife');

  // Header tabs
  document.querySelectorAll('.game-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.game === gameId);
  });

  // Hero label
  const label = document.getElementById('heroGameLabel');
  if (label) label.textContent = currentGame().name;

  // Show/hide new-game notice
  renderNewGameNotice();

  // Restart countdown
  startCountdown();

  // Re-render current section
  renderHeroBalls();
  renderCurrentSection();
  if (State.section === 'checker') buildCheckerInputs();
}

/** Show a notice banner when a newly launched game has limited data */
function renderNewGameNotice() {
  const game = currentGame();
  let notice = document.getElementById('newGameNotice');

  if (game.isNew) {
    const draws = game.data.length;
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'newGameNotice';
      notice.style.cssText = [
        'background:rgba(239,68,68,0.08)',
        'border:1px solid rgba(239,68,68,0.25)',
        'border-radius:14px',
        'padding:.9rem 1.25rem',
        'margin-bottom:1.25rem',
        'font-size:.87rem',
        'color:#fca5a5',
        'display:flex',
        'align-items:center',
        'gap:.75rem',
      ].join(';');
      // Insert before the stat-cards
      const statsSection = document.getElementById('sectionStats');
      if (statsSection) statsSection.prepend(notice);
    }
    notice.innerHTML = `<span style="font-size:1.2rem">⚡</span>
      <div><strong style="color:#f87171">Powerball is brand new in the UK!</strong>
      Launched 21 July 2026. The app currently has <strong>${draws} draw${draws !== 1 ? 's' : ''}</strong>
      of real data — statistics will improve dramatically over time as more draws take place.
      Numbers 1–69 · Powerball 1–26 · Draws: Tue, Thu &amp; Sun.</div>`;
    notice.style.display = 'flex';
  } else {
    if (notice) notice.style.display = 'none';
  }
}

/* ══ SECTION SWITCHING ══════════════════════════════════════════════════════ */

function switchSection(section) {
  if (!section) return;
  State.section = section;

  // Deactivate all sections and buttons
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.section-btn').forEach(b => {
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });

  // Find target section element (try ID first, then dataset/lowercase)
  const cap = capitalize(section);
  let secEl = document.getElementById(`section${cap}`) ||
              document.getElementById(`section${section}`) ||
              document.querySelector(`.content-section[id*="${section}"]`);

  // Find target button element
  let btnEl = document.getElementById(`btn${cap}`) ||
              document.getElementById(`btn${section}`) ||
              document.querySelector(`.section-btn[data-section="${section}"]`);

  if (secEl) secEl.classList.add('active');
  if (btnEl) {
    btnEl.classList.add('active');
    btnEl.setAttribute('aria-selected', 'true');
  }

  renderCurrentSection();
}

function renderCurrentSection() {
  switch (State.section) {
    case 'stats':       renderStats(); break;
    case 'generator':   renderGeneratedLines(); break;
    case 'history':     renderHistory(); break;
    case 'checker':     buildCheckerInputs(); break;
    case 'trackrecord': renderTrackRecord(); break;
  }
}

function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

/* ══ EVENT LISTENERS ════════════════════════════════════════════════════════ */

function attachEvents() {
  // Global Event Delegation for Section, Game Tabs, and Strategy Cards (100% fail-safe)
  document.addEventListener('click', (e) => {
    // Section tabs
    const secBtn = e.target.closest('.section-btn');
    if (secBtn && secBtn.dataset.section) {
      e.preventDefault();
      switchSection(secBtn.dataset.section);
      return;
    }

    // Game tabs
    const gameTab = e.target.closest('.game-tab');
    if (gameTab && gameTab.dataset.game) {
      e.preventDefault();
      switchGame(gameTab.dataset.game);
      return;
    }

    // Strategy cards (Hot, Cold, Balanced, Smart Mix, Elite Pick)
    const strategyCard = e.target.closest('.strategy-card');
    if (strategyCard && strategyCard.dataset.strategy) {
      e.preventDefault();
      document.querySelectorAll('.strategy-card').forEach(c => c.classList.remove('active'));
      strategyCard.classList.add('active');
      State.strategy = strategyCard.dataset.strategy;
      renderGeneratedLines(); // <--- INSTANT RE-GENERATION OF NUMBERS!
      return;
    }

    // Range buttons (50, 100, All Draws)
    const rangeBtn = e.target.closest('.range-btn');
    if (rangeBtn && rangeBtn.dataset.range) {
      e.preventDefault();
      document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
      rangeBtn.classList.add('active');
      State.range = rangeBtn.dataset.range;
      if (State.section === 'stats') renderStats();
      return;
    }
  });

  // Lines control (auto-regenerate lines when count changes)
  document.getElementById('linesDown')?.addEventListener('click', () => {
    if (State.lines > 1) {
      State.lines--;
      const el = document.getElementById('linesCount');
      if (el) el.textContent = State.lines;
      renderGeneratedLines();
    }
  });

  document.getElementById('linesUp')?.addEventListener('click', () => {
    if (State.lines < 10) {
      State.lines++;
      const el = document.getElementById('linesCount');
      if (el) el.textContent = State.lines;
      renderGeneratedLines();
    }
  });

  // Generate button
  document.getElementById('generateBtn')?.addEventListener('click', renderGeneratedLines);

  // History search
  document.getElementById('historySearch')?.addEventListener('input', e => {
    State.histSearch = e.target.value;
    State.histPage   = 1;
    renderHistory();
  });

  // Checker button
  document.getElementById('checkBtn')?.addEventListener('click', runChecker);
}

/* ══ LIVE DATA ══════════════════════════════════════════════════════════════ */

const SERVER_BASE = 'http://localhost:8765';
const LIVE_GAMES  = ['lotto', 'setforlife', 'euromillions', 'powerball'];

/** Merge live API results into a game's data array (live results win on same date) */
function mergeLiveResults(gameId, liveResults) {
  if (!liveResults || !liveResults.length) return;
  const game = GAMES[gameId];
  const existingDates = new Set(game.data.map(d => d.date));
  const newDraws = liveResults.filter(r => !existingDates.has(r.date));
  // Prepend new draws and re-sort newest-first
  game.data = [...newDraws, ...game.data].sort((a, b) => b.date.localeCompare(a.date));
  console.log(`[Live] ${gameId}: merged ${newDraws.length} new draw(s). Total: ${game.data.length}`);
}

/** Show a persistent data-source badge in the header */
function setDataStatusBadge(isLive, lastFetched) {
  let badge = document.getElementById('dataStatusBadge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'dataStatusBadge';
    badge.style.cssText = [
      'font-size:0.7rem', 'font-weight:700', 'padding:0.25rem 0.65rem',
      'border-radius:99px', 'border:1px solid', 'white-space:nowrap',
      'cursor:default', 'transition:all 0.3s',
    ].join(';');
    // Insert after disclaimer badge
    const disclaimerBadge = document.querySelector('.disclaimer-badge');
    if (disclaimerBadge) disclaimerBadge.insertAdjacentElement('afterend', badge);
  }
  if (isLive) {
    const dateStr = lastFetched
      ? new Date(lastFetched).toLocaleDateString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })
      : 'just now';
    badge.textContent = `🟢 Live Data · Updated ${dateStr}`;
    badge.style.color = '#6ee7b7';
    badge.style.background = 'rgba(16,185,129,0.1)';
    badge.style.borderColor = 'rgba(16,185,129,0.3)';
    badge.title = 'Real results fetched from The National Lottery website';
  } else {
    badge.textContent = '🟡 Simulated Data · Start server for live results';
    badge.style.color = '#fde68a';
    badge.style.background = 'rgba(245,158,11,0.08)';
    badge.style.borderColor = 'rgba(245,158,11,0.2)';
    badge.title = 'Server not running — open "Start LottoSense UK.command" for live data';
  }
}

/** Try to fetch live results from the local server; silently fall back on failure */
async function fetchLiveData() {
  try {
    // Quick health check first (500ms timeout)
    const ctrl = new AbortController();
    const tid   = setTimeout(() => ctrl.abort(), 1500);
    const check = await fetch(`${SERVER_BASE}/api/status`, { signal: ctrl.signal });
    clearTimeout(tid);
    if (!check.ok) throw new Error('Server not ok');

    // Fetch each supported game
    let anyLive = false;
    let lastFetched = null;

    for (const gameId of LIVE_GAMES) {
      try {
        const resp = await fetch(`${SERVER_BASE}/api/results/${gameId}`);
        if (!resp.ok) continue;
        const data = await resp.json();
        if (data.results && data.results.length) {
          mergeLiveResults(gameId, data.results);
          anyLive = true;
          lastFetched = data.last_fetched || lastFetched;
        }
      } catch (e) {
        console.warn(`[Live] Failed to fetch ${gameId}:`, e.message);
      }
    }

    setDataStatusBadge(anyLive, lastFetched);
    if (anyLive) {
      // Re-render current view with fresh data
      renderHeroBalls();
      renderCurrentSection();
    }
  } catch {
    // Server not running — use simulated data silently
    setDataStatusBadge(false, null);
  }
}

/* ══ TRACK RECORD SECTION ═══════════════════════════════════════════════════ */

function renderTrackRecord() {
  const game  = currentGame();
  const draws = game.data;
  if (!draws || draws.length < 2) return;

  if (typeof TrackRecord === 'undefined') return;

  const records = TrackRecord.getGameTrackRecord(game.id, draws, game);
  const metrics = TrackRecord.getSummaryMetrics(records);

  // Update summary metric cards
  document.getElementById('trackTotalDraws').textContent   = metrics.totalDraws;
  document.getElementById('trackTotalMatches').textContent = metrics.totalMatches;
  document.getElementById('trackHitRate').textContent      = `${metrics.hitRatePct}%`;
  document.getElementById('trackBestMatch').textContent    = metrics.bestMatchLabel;

  const elList = document.getElementById('trackRecordList');
  if (!elList) return;

  if (!records || records.length === 0) {
    elList.innerHTML = `<div style="text-align:center;padding:2rem;color:var(--text-muted)">No prediction records available yet.</div>`;
    return;
  }

  const type = getExtraType(game);

  let html = `<div class="track-records-container">`;
  records.slice(0, 35).forEach(rec => {
    const { date, prediction, draw, matchResult } = rec;
    const { matchedMain, matchedExtra, totalMatches, tierLabel } = matchResult;

    // Render prediction balls
    const predMainHtml = prediction.main.map(n => {
      const isMatched = matchedMain.includes(n);
      const cls = ballClass(n, 'main');
      return `<span class="${cls} ball-sm ${isMatched ? 'ball-matched-highlight' : ''}" title="Predicted ${n}">${n}</span>`;
    }).join('');

    const predExtraHtml = renderExtraBalls(prediction.extra, type, 'ball-sm');

    // Render winning draw balls
    const drawMainHtml = draw.numbers.map(n => {
      const isMatched = matchedMain.includes(n);
      const cls = ballClass(n, 'main');
      return `<span class="${cls} ball-sm ${isMatched ? 'ball-matched-highlight' : ''}" title="Drawn ${n}">${n}</span>`;
    }).join('');

    const drawExtraVal = draw[game.extraField];
    const drawExtraHtml = renderExtraBalls(drawExtraVal, type, 'ball-sm');

    const dateStr = formatDate(date);

    html += `
      <div class="track-record-card ${totalMatches > 0 ? 'has-match' : ''}">
        <div class="track-card-header">
          <div class="track-card-date">📅 Draw: <strong>${dateStr}</strong></div>
          <div class="track-card-tier-badge ${totalMatches > 0 ? 'badge-hit' : 'badge-miss'}">${tierLabel}</div>
        </div>
        <div class="track-card-body">
          <div class="track-line-group">
            <span class="track-line-label">🤖 AI Prediction:</span>
            <div class="balls-cell">${predMainHtml}<span class="line-separator"></span>${predExtraHtml}</div>
          </div>
          <div class="track-line-group">
            <span class="track-line-label">🏆 Winning Result:</span>
            <div class="balls-cell">${drawMainHtml}<span class="line-separator"></span>${drawExtraHtml}</div>
          </div>
        </div>
      </div>`;
  });
  html += `</div>`;

  elList.innerHTML = html;
}

/* ══ INIT ═══════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  attachEvents();
  renderHeroBalls();
  startCountdown();
  renderStats();          // render immediately with simulated data
  fetchLiveData();        // then try to upgrade to live data in background
});

