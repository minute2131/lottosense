'use strict';

/* ─────────────────────────────────────────────────────────────────────────────
   CHART MANAGER — Apple Titanium & Traffic Light Edition
   Wraps Chart.js — Traffic Light Red (Hot/Overdue), Amber (Warning/Avg), Green (Success), Apple Blue (Normal)
   ───────────────────────────────────────────────────────────────────────────── */
const Charts = (() => {
  const instances = {};

  function destroy(id) {
    if (instances[id]) { instances[id].destroy(); delete instances[id]; }
  }
  function destroyAll() {
    Object.keys(instances).forEach(destroy);
  }

  const tooltipDefaults = {
    backgroundColor: 'rgba(22, 22, 23, 0.95)',
    titleColor: '#f5f5f7',
    bodyColor: '#a1a1a6',
    borderColor: 'rgba(41, 151, 255, 0.4)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 10,
  };

  const gridColor = 'rgba(255, 255, 255, 0.06)';
  const tickColor = '#86868b';
  const fontFamily = '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';

  /* ── Frequency Bar Chart ─────────────────────────────────────────────── */
  function renderFrequencyChart(frequencies) {
    if (typeof Chart === 'undefined') return;
    destroy('freq');
    const canvas = document.getElementById('frequencyChart');
    if (!canvas) return;

    const avg = frequencies.reduce((s, f) => s + f.count, 0) / (frequencies.length || 1);
    const bgColors = frequencies.map(f => {
      if (f.count >= avg * 1.25) return 'rgba(255, 159, 10, 0.85)';   // Hot: Amber Gold
      if (f.count <= avg * 0.75) return 'rgba(255, 59, 48, 0.85)';   // Cold: Traffic Light Red
      return 'rgba(41, 151, 255, 0.75)';                              // Normal: Apple Sapphire Blue
    });

    instances['freq'] = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: frequencies.map(f => f.number),
        datasets: [{
          label: 'Times Drawn',
          data: frequencies.map(f => f.count),
          backgroundColor: bgColors,
          borderColor: bgColors.map(c => c.replace(/[\d.]+\)$/, '1)')),
          borderWidth: 1,
          borderRadius: 4,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipDefaults,
            callbacks: {
              title: items => `Ball Number: ${items[0].label}`,
              label: item => ` Drawn ${item.raw}× — ${frequencies[item.dataIndex].percentage}% of draws`
            }
          }
        },
        scales: {
          x: {
            ticks: { color: tickColor, font: { family: fontFamily, size: 10 }, maxRotation: 0 },
            grid: { color: gridColor },
            title: { display: true, text: 'Ball Number', color: '#86868b', font: { family: fontFamily } }
          },
          y: {
            ticks: { color: tickColor, font: { family: fontFamily, size: 11 } },
            grid: { color: gridColor },
            title: { display: true, text: 'Frequency', color: '#86868b', font: { family: fontFamily } }
          }
        }
      }
    });
  }

  /* ── Odd vs Even Donut Chart ─────────────────────────────────────────── */
  function renderOddEvenChart(oddEven) {
    if (typeof Chart === 'undefined') return;
    destroy('oddEven');
    const canvas = document.getElementById('oddEvenChart');
    if (!canvas) return;

    instances['oddEven'] = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Odd Numbers', 'Even Numbers'],
        datasets: [{
          data: [oddEven.oddCount, oddEven.evenCount],
          backgroundColor: ['rgba(41, 151, 255, 0.85)', 'rgba(48, 209, 88, 0.85)'],
          borderColor: ['#2997ff', '#30d158'],
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#f5f5f7', font: { family: fontFamily, size: 12 }, padding: 16 }
          },
          tooltip: {
            ...tooltipDefaults,
            callbacks: {
              label: item => ` ${item.label}: ${item.raw} balls (${item.dataIndex === 0 ? oddEven.oddPct : oddEven.evenPct}%)`
            }
          }
        },
        cutout: '65%'
      }
    });
  }

  /* ── High vs Low Donut Chart ─────────────────────────────────────────── */
  function renderHighLowChart(highLow) {
    if (typeof Chart === 'undefined') return;
    destroy('highLow');
    const canvas = document.getElementById('highLowChart');
    if (!canvas) return;

    instances['highLow'] = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: [`Low (1–${highLow.midpoint - 1})`, `High (${highLow.midpoint}+)`],
        datasets: [{
          data: [highLow.lowCount, highLow.highCount],
          backgroundColor: ['rgba(255, 159, 10, 0.85)', 'rgba(41, 151, 255, 0.85)'],
          borderColor: ['#ff9f0a', '#2997ff'],
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#f5f5f7', font: { family: fontFamily, size: 12 }, padding: 16 }
          },
          tooltip: {
            ...tooltipDefaults,
            callbacks: {
              label: item => ` ${item.label}: ${item.raw} balls (${item.dataIndex === 0 ? highLow.lowPct : highLow.highPct}%)`
            }
          }
        },
        cutout: '65%'
      }
    });
  }

  return { renderFrequencyChart, renderOddEvenChart, renderHighLowChart, destroyAll };
})();
