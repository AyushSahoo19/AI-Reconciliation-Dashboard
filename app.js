// ============================================================================
// TATA STEEL | KIM EQUIPMENT MAINTENANCE — CAP RECONCILIATION DASHBOARD v5.0
// Clean Segregated Views • Unified Controls • Interactive Visualizations
// ============================================================================

(function () {
  const DATA = window.RECON_DATA || {
    yearwiseCapValue: [],
    capConsumption: [],
    slab5AllDumper: [],
    capConsumptionSlab5: []
  };

  if (window.Chart) {
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    Chart.defaults.color = '#64748b';
  }

  const state = {
    currencyMode: 'M',
    darkMode: false,
    activeView: 'overview',
    searchQuery: '',
    division: 'ALL',
    department: 'ALL',
    section: 'ALL',
    equipment: 'ALL',
    mc: 'N10706',
    year: 'ALL',
    slab: 'ALL',
    category: 'ALL',
    trendMode: 'year',
    slabCompMode: 'combo',
    slabChartType: 'vs_cap',
    areaMetric: 'cap_value',
    yearTableMode: 'summary',
    slabSubViz: 'bar',
    selectedSlabForUmc: 'ALL',
    tree1SelectedYear: 'YEAR 7',
    tree1SelectedRate: null,
    tree2Mode: 'year',
    tree2SelectedL1: null,
    tree2SelectedL2: null,
    decompSearch: '',
    fleetSubView: 'both',
    vmiStatusFilter: 'ALL',
    vmiSearch: '',
    vmiPage: 1,
    vmiPageSize: 50,
    slab5Dumper: 'ALL'
  };

  const charts = {};

  // ==================== FORMATTERS ====================
  function fmtCurrency(val, forceExact = false) {
    const num = Number(val) || 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    if (forceExact) {
      return sign + '₹' + abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (state.currencyMode === 'M') {
      if (abs >= 1e6) return sign + '₹' + (abs / 1e6).toFixed(2) + 'M';
      if (abs >= 1e3) return sign + '₹' + (abs / 1e3).toFixed(1) + 'K';
      return sign + '₹' + abs.toFixed(0);
    }
    if (abs >= 1e7) return sign + '₹' + (abs / 1e7).toFixed(2) + ' Cr';
    if (abs >= 1e5) return sign + '₹' + (abs / 1e5).toFixed(2) + ' L';
    return sign + '₹' + abs.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function fmtIndianExact(val) {
    const num = Number(val) || 0;
    const sign = num < 0 ? '-' : '';
    return sign + Math.abs(num).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtNumber(val, decimals = 0) {
    return (Number(val) || 0).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function yearSortKey(y) {
    const m = String(y || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 999;
  }

  function slabSortKey(s) {
    const m = String(s || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 999;
  }

  function gridColor() {
    return state.darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  }

  function surfaceColor() {
    return state.darkMode ? '#131d31' : '#ffffff';
  }

  // ==================== VIEW NAVIGATION ====================
  function switchView(viewId) {
    state.activeView = viewId;

    document.querySelectorAll('#workspaceNav .tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewId);
    });

    document.querySelectorAll('.view-panel').forEach(panel => {
      const panelId = panel.getAttribute('data-view-panel');
      const shouldShow = viewId === 'all' || panelId === viewId;
      panel.classList.toggle('active', shouldShow);
    });

    // Ensure Chart.js canvases resize cleanly after becoming visible
    requestAnimationFrame(() => {
      Object.values(charts).forEach(ch => {
        if (ch && typeof ch.resize === 'function') ch.resize();
      });
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  window.__switchView = switchView;

  // ==================== SLICER INITIALIZATION ====================
  function initSlicers() {
    const divisions = [...new Set(DATA.yearwiseCapValue.map(r => r.division).filter(Boolean))];
    const depts = [...new Set(DATA.yearwiseCapValue.map(r => r.department).filter(Boolean))];
    const sections = [...new Set(DATA.yearwiseCapValue.map(r => r.section).filter(Boolean))];
    const equips = [...new Set(DATA.yearwiseCapValue.map(r => r.equipment).filter(Boolean))];
    const years = [...new Set([
      ...DATA.yearwiseCapValue.map(r => r.year).filter(Boolean),
      ...DATA.capConsumption.map(r => r.year).filter(Boolean)
    ])].sort((a, b) => yearSortKey(a) - yearSortKey(b));
    const slabs = [...new Set(DATA.capConsumption.map(r => r.slab).filter(Boolean))]
      .sort((a, b) => slabSortKey(a) - slabSortKey(b));

    const fillSelect = (id, items, allLabel) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `<option value="ALL">${allLabel}</option>` +
        items.map(i => `<option value="${i}">${i}</option>`).join('');
    };

    fillSelect('slicerDivision', divisions, 'All (Raw Material)');
    fillSelect('slicerDepartment', depts, 'All (OMQ)');
    fillSelect('slicerSection', sections, 'All Sections');
    fillSelect('slicerEquipment', equips, 'All Equipments');
    fillSelect('slicerYear', years, 'All Years (YEAR 1–10)');
    fillSelect('slicerSlab', slabs, 'All Slabs (SLAB 1–7)');
  }

  function getFilteredData() {
    const q = state.searchQuery.trim().toLowerCase();

    const yw = DATA.yearwiseCapValue.filter(r => {
      if (!r.year && !r.cap_value) return false;
      if (state.division !== 'ALL' && r.division !== state.division) return false;
      if (state.department !== 'ALL' && r.department !== state.department) return false;
      if (state.section !== 'ALL' && r.section !== state.section) return false;
      if (state.equipment !== 'ALL' && r.equipment !== state.equipment) return false;
      if (state.mc === 'ALL_DUMPERS') {
        if (!['N10706', 'N10710', 'N10711', 'N10712'].includes(r.mc)) return false;
      } else if (state.mc !== 'ALL' && r.mc !== state.mc) {
        return false;
      }
      if (state.year !== 'ALL' && r.year !== state.year) return false;
      if (q) {
        const hay = `${r.mc} ${r.year} ${r.equipment} ${r.section} ${r.cost_hr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cc = DATA.capConsumption.filter(r => {
      if (state.mc !== 'ALL' && state.mc !== 'ALL_DUMPERS' && state.mc !== 'N10706') {
        if (r.mc !== state.mc) return false;
      }
      if (state.year !== 'ALL' && r.year !== state.year) return false;
      if (state.slab !== 'ALL' && r.slab !== state.slab) return false;
      if (state.category !== 'ALL' && r.category !== state.category) return false;
      if (q) {
        const hay = `${r.material} ${r.description} ${r.slab} ${r.year} ${r.po_no} ${r.inv_no} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return { yw, cc };
  }

  // ==================== MASTER RENDER ====================
  function renderDashboard() {
    const { yw, cc } = getFilteredData();

    const totalCapValue = yw.reduce((s, r) => s + (r.cap_value || 0), 0);
    const totalRunHrs = yw.reduce((s, r) => s + (r.run_hrs || 0), 0);
    const totalEndSmr = yw.reduce((s, r) => s + (r.end_smr || 0), 0);
    const maxEndSmr = yw.reduce((m, r) => Math.max(m, r.end_smr || 0), 0);
    const totalParity = yw.reduce((s, r) => s + (r.parity || 0), 0);

    const capOnlyRows = cc.filter(r => r.category === 'Cap Consumption');
    const nonCapRows = cc.filter(r => r.category !== 'Cap Consumption');
    const totalCapCons = capOnlyRows.reduce((s, r) => s + (r.total_consumption || 0), 0);
    const totalNonCapCons = nonCapRows.reduce((s, r) => s + (r.total_consumption || 0), 0);
    const totalAllCons = cc.reduce((s, r) => s + (r.total_consumption || 0), 0);

    const netVariance = totalCapValue - totalCapCons;
    const capSharePct = totalAllCons > 0 ? (totalCapCons / totalAllCons) * 100 : 0;
    const nonCapSharePct = totalAllCons > 0 ? (totalNonCapCons / totalAllCons) * 100 : 0;
    const utilizationPct = totalCapValue > 0 ? (totalCapCons / totalCapValue) * 100 : 0;

    // Header Status Chip
    const mcText = state.mc === 'ALL_DUMPERS' ? 'All 4 Dumpers' : `${state.mc} (HD785-7)`;
    const yrText = state.year === 'ALL' ? 'All Years' : state.year;
    const slText = state.slab === 'ALL' ? '' : ` • ${state.slab}`;
    document.getElementById('activeFilterSummary').textContent = `${mcText} • ${yrText}${slText}`;
    document.getElementById('recordCountBadge').textContent = `${yw.length} SMR Logs • ${cc.length} PO Lines`;

    // Row 1 Top 4 KPI Cards
    document.getElementById('kpiCapValue').textContent = fmtCurrency(totalCapValue);
    document.getElementById('kpiCapValueSub').textContent = `Parity Σ ${totalParity.toFixed(2)} • ₹${fmtIndianExact(totalCapValue)}`;

    document.getElementById('kpiCapConsumption').textContent = fmtCurrency(totalCapCons);
    document.getElementById('kpiCapConsSub').textContent = `${capSharePct.toFixed(1)}% of Total Spend`;

    document.getElementById('kpiTotalConsumption').textContent = fmtCurrency(totalAllCons);
    document.getElementById('kpiNonCapSub').textContent = `Non-Cap: ${fmtCurrency(totalNonCapCons)} (${nonCapSharePct.toFixed(1)}%)`;

    document.getElementById('kpiRunHours').textContent = `${fmtNumber(totalRunHrs)} Hrs`;
    document.getElementById('kpiEndSmrSub').textContent = `Max SMR: ${fmtNumber(maxEndSmr)} • Σ ${(totalEndSmr / 1e6).toFixed(2)}M`;

    // Row 2 Stacked Mini Cards
    const activeYears = [...new Set(cc.map(r => r.year).concat(yw.map(r => r.year)).filter(Boolean))].sort((a, b) => yearSortKey(a) - yearSortKey(b));
    const activeSlabs = [...new Set(cc.map(r => r.slab).filter(Boolean))].sort((a, b) => slabSortKey(a) - slabSortKey(b));

    document.getElementById('miniFirstYearSlab').textContent = `${activeYears[0] || 'YEAR 1'} • ${activeSlabs[0] || 'SLAB 1'}`;
    document.getElementById('miniSpanText').textContent = `${activeYears.length} Operating Years • ${activeSlabs.length} HMR Slabs`;

    document.getElementById('miniNetVariance').textContent = fmtCurrency(netVariance);
    document.getElementById('miniVariancePct').textContent =
      `${utilizationPct.toFixed(1)}% Budget Utilization (${netVariance >= 0 ? 'Surplus' : 'Overrun'})`;

    const deficitLines = cc.filter(r => r.vmi_status < 0).length;
    const healthyLines = cc.length - deficitLines;
    const healthyPct = cc.length > 0 ? Math.round((healthyLines / cc.length) * 100) : 100;

    document.getElementById('miniPoCount').textContent = `${fmtNumber(cc.length)} PO Lines`;
    document.getElementById('miniVmiDeficit').textContent = `${deficitLines} Deficit Lines (VMI < 0)`;
    document.getElementById('miniProgressBar').style.width = `${healthyPct}%`;

    // Fleet & VMI Tab KPI Strip
    document.getElementById('fleetKpiTotalPos').textContent = fmtNumber(cc.length);
    document.getElementById('fleetKpiDeficits').textContent = fmtNumber(deficitLines);
    document.getElementById('fleetKpiHealthy').textContent = fmtNumber(healthyLines);

    // Blue Banner
    document.getElementById('bannerCapVal').textContent = fmtCurrency(totalCapValue);
    document.getElementById('bannerCapDelta').textContent = `${fmtNumber(totalRunHrs)} Run Hrs • Σ Parity ${totalParity.toFixed(2)}`;
    document.getElementById('bannerCapCons').textContent = fmtCurrency(totalCapCons);
    document.getElementById('bannerConsDelta').textContent = `Total ${fmtCurrency(totalAllCons)} • Gap ${fmtCurrency(netVariance)}`;

    renderBannerSparkBars(yw, cc);
    renderCategoryDonut(totalCapCons, totalNonCapCons, totalCapValue);
    renderReconciliationSpline(yw, cc);
    renderSlabCapComparison(yw, cc);
    renderSlabColumns(yw, cc);
    renderSmrArea(yw);
    renderYearwiseTable(yw, cc);
    renderSlabHorizontalAndDonut(cc);
    renderSlabHmrTableAndUmc(cc);
    renderSidebarAndDecompTrees(yw, cc);
    renderVmiExplorer(cc);
    renderSlab5FleetSection();
    runPredictionCalculator();
  }

  // ==================== VISUALIZATIONS ====================
  function renderBannerSparkBars(yw, cc) {
    const byYearVal = {};
    yw.forEach(r => { byYearVal[r.year] = (byYearVal[r.year] || 0) + (r.cap_value || 0); });
    const years = Object.keys(byYearVal).sort((a, b) => yearSortKey(a) - yearSortKey(b));
    const maxY = Math.max(...Object.values(byYearVal), 1);

    document.getElementById('sparkBarsCapValue').innerHTML = years.map(y => {
      const val = byYearVal[y] || 0;
      const h = Math.max(10, Math.round((val / maxY) * 60));
      return `<div class="spark-col" title="${y}: ${fmtCurrency(val)}">
        <div class="spark-bar" style="height:${h}px;"></div>
        <span class="spark-lbl">${y.replace('YEAR ', 'Y')}</span>
      </div>`;
    }).join('');

    const bySlabCons = {};
    cc.forEach(r => { bySlabCons[r.slab] = (bySlabCons[r.slab] || 0) + (r.total_consumption || 0); });
    const slabs = Object.keys(bySlabCons).sort((a, b) => slabSortKey(a) - slabSortKey(b));
    const maxS = Math.max(...Object.values(bySlabCons), 1);

    document.getElementById('sparkBarsCapCons').innerHTML = slabs.map(s => {
      const val = bySlabCons[s] || 0;
      const h = Math.max(10, Math.round((val / maxS) * 60));
      return `<div class="spark-col" title="${s}: ${fmtCurrency(val)}">
        <div class="spark-bar" style="height:${h}px;"></div>
        <span class="spark-lbl">${s.replace('SLAB ', 'S')}</span>
      </div>`;
    }).join('');
  }

  // Clean Single-Ring Donut Chart with Centered Total
  function renderCategoryDonut(capCons, nonCapCons, capValue) {
    const ctx = document.getElementById('chartCategoryDonut');
    if (!ctx) return;
    if (charts.categoryDonut) charts.categoryDonut.destroy();

    const total = capCons + nonCapCons;
    const capPct = total > 0 ? ((capCons / total) * 100).toFixed(1) : '0.0';
    const nonCapPct = total > 0 ? ((nonCapCons / total) * 100).toFixed(1) : '0.0';

    document.getElementById('donutCenterTotal').textContent = fmtCurrency(total);

    charts.categoryDonut = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Cap Consumption', 'NON-Cap Consumption'],
        datasets: [{
          data: [capCons, nonCapCons],
          backgroundColor: ['#1d6ff2', '#ef5350'],
          borderWidth: 4,
          borderColor: surfaceColor(),
          hoverOffset: 5,
          cutout: '73%'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => `${item.label}: ${fmtCurrency(item.raw)} (₹${fmtIndianExact(item.raw)})`
            }
          }
        }
      }
    });

    document.getElementById('categoryLegendBox').innerHTML = `
      <div class="legend-row">
        <span class="legend-left"><span class="legend-dot" style="background:#1d6ff2;"></span> Cap Consumption</span>
        <span class="legend-val">${fmtCurrency(capCons)} (${capPct}%)</span>
      </div>
      <div class="legend-row">
        <span class="legend-left"><span class="legend-dot" style="background:#ef5350;"></span> Non-Cap Spend</span>
        <span class="legend-val">${fmtCurrency(nonCapCons)} (${nonCapPct}%)</span>
      </div>
      <div class="legend-row">
        <span class="legend-left"><span class="legend-dot" style="background:#10b981;"></span> Allocated CAP Value</span>
        <span class="legend-val">${fmtCurrency(capValue)}</span>
      </div>
    `;
  }

  // Smooth Reconciliation Spline Chart
  function renderReconciliationSpline(yw, cc) {
    const ctx = document.getElementById('chartReconciliationSpline');
    if (!ctx) return;
    if (charts.spline) charts.spline.destroy();

    let labels = [];
    let seriesCapVal = [];
    let seriesCapCons = [];
    let seriesNonCap = [];

    if (state.trendMode === 'slab') {
      const slabs = ['SLAB 1', 'SLAB 2', 'SLAB 3', 'SLAB 4', 'SLAB 5', 'SLAB 6', 'SLAB 7'];
      labels = slabs;
      slabs.forEach(s => {
        seriesCapCons.push(cc.filter(r => r.slab === s && r.category === 'Cap Consumption').reduce((sum, r) => sum + r.total_consumption, 0));
        seriesNonCap.push(cc.filter(r => r.slab === s && r.category !== 'Cap Consumption').reduce((sum, r) => sum + r.total_consumption, 0));
      });
      const slabRanges = [
        [0, 5000], [5000, 10000], [10000, 15000],
        [15000, 20000], [20000, 25000], [25000, 30000], [30000, 40000]
      ];
      slabRanges.forEach(([lo, hi]) => {
        seriesCapVal.push(yw.filter(r => r.end_smr > lo && r.end_smr <= hi).reduce((sum, r) => sum + r.cap_value, 0));
      });
    } else {
      const allYears = ['YEAR 1', 'YEAR 2', 'YEAR 3', 'YEAR 4', 'YEAR 5', 'YEAR 6', 'YEAR 7', 'YEAR 8', 'YEAR 9', 'YEAR 10'];
      labels = allYears;
      let cumVal = 0, cumCap = 0, cumNon = 0;
      allYears.forEach(y => {
        const v = yw.filter(r => r.year === y).reduce((s, r) => s + r.cap_value, 0);
        const c = cc.filter(r => r.year === y && r.category === 'Cap Consumption').reduce((s, r) => s + r.total_consumption, 0);
        const n = cc.filter(r => r.year === y && r.category !== 'Cap Consumption').reduce((s, r) => s + r.total_consumption, 0);
        if (state.trendMode === 'cumulative') {
          cumVal += v; cumCap += c; cumNon += n;
          seriesCapVal.push(cumVal);
          seriesCapCons.push(cumCap);
          seriesNonCap.push(cumNon);
        } else {
          seriesCapVal.push(v);
          seriesCapCons.push(c);
          seriesNonCap.push(n);
        }
      });
    }

    charts.spline = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'CAP Value (Budget)',
            data: seriesCapVal,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            tension: 0.38,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointHoverRadius: 5,
            pointBackgroundColor: surfaceColor(),
            pointBorderColor: '#10b981',
            pointBorderWidth: 2
          },
          {
            label: 'CAP Consumption (Actual)',
            data: seriesCapCons,
            borderColor: '#ef5350',
            backgroundColor: 'rgba(239, 83, 80, 0.08)',
            tension: 0.38,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointHoverRadius: 5,
            pointBackgroundColor: surfaceColor(),
            pointBorderColor: '#ef5350',
            pointBorderWidth: 2
          },
          {
            label: 'Non-Cap Spend',
            data: seriesNonCap,
            borderColor: '#1d6ff2',
            borderDash: [4, 4],
            tension: 0.38,
            borderWidth: 1.8,
            pointRadius: 2.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11.5 } } },
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
            }
          }
        },
        scales: {
          y: {
            border: { display: false },
            ticks: { callback: (v) => fmtCurrency(v), font: { size: 11 } },
            grid: { color: gridColor() }
          },
          x: {
            border: { display: false },
            ticks: { font: { size: 11 } },
            grid: { display: false }
          }
        }
      }
    });
  }

  // Shared Slab Reconciliation Helper (SLAB 1–7 aligned by 5,000 HMR SMR intervals)
  function computeSlabReconciliation(yw, cc) {
    const slabs = [
      { key: 'SLAB 1', label: 'SLAB 1 (0–5k)', lo: 0, hi: 5000 },
      { key: 'SLAB 2', label: 'SLAB 2 (5k–10k)', lo: 5000, hi: 10000 },
      { key: 'SLAB 3', label: 'SLAB 3 (10k–15k)', lo: 10000, hi: 15000 },
      { key: 'SLAB 4', label: 'SLAB 4 (15k–20k)', lo: 15000, hi: 20000 },
      { key: 'SLAB 5', label: 'SLAB 5 (20k–25k)', lo: 20000, hi: 25000 },
      { key: 'SLAB 6', label: 'SLAB 6 (25k–30k)', lo: 25000, hi: 30000 },
      { key: 'SLAB 7', label: 'SLAB 7 (30k+)', lo: 30000, hi: Infinity }
    ];

    return slabs.map(s => {
      const capValue = yw
        .filter(r => r.end_smr > s.lo && r.end_smr <= s.hi)
        .reduce((sum, r) => sum + (r.cap_value || 0), 0);
      const capCons = cc
        .filter(r => r.slab === s.key && r.category === 'Cap Consumption')
        .reduce((sum, r) => sum + (r.total_consumption || 0), 0);
      const nonCap = cc
        .filter(r => r.slab === s.key && r.category !== 'Cap Consumption')
        .reduce((sum, r) => sum + (r.total_consumption || 0), 0);
      return {
        key: s.key,
        label: s.label,
        capValue,
        capCons,
        nonCap,
        totalCons: capCons + nonCap,
        variance: capValue - capCons
      };
    });
  }

  // Overview Bar Graph Comparison: Slab-wise CAP Value vs. CAP Consumption & Trend
  function renderSlabCapComparison(yw, cc) {
    const ctx = document.getElementById('chartSlabCapComparison');
    if (!ctx) return;
    if (charts.slabCapComp) charts.slabCapComp.destroy();

    const rows = computeSlabReconciliation(yw, cc);
    const labels = rows.map(r => r.label);
    const capVals = rows.map(r => r.capValue);
    const capCons = rows.map(r => r.capCons);
    const variances = rows.map(r => r.variance);

    // Highlight peak overrun slab
    const worst = [...rows].sort((a, b) => a.variance - b.variance)[0];
    const badgeEl = document.getElementById('slabCompHighlight');
    if (badgeEl && worst) {
      badgeEl.textContent = worst.variance < 0
        ? `Peak Overrun: ${worst.key} (${fmtCurrency(worst.variance)})`
        : `Highest Surplus: ${worst.key} (${fmtCurrency(worst.variance)})`;
      badgeEl.className = `badge ${worst.variance < 0 ? 'badge-red' : 'badge-green'}`;
    }

    let datasets = [];
    if (state.slabCompMode === 'variance') {
      datasets = [
        {
          type: 'bar',
          label: 'Net CAP Variance (CAP Value − CAP Consumption)',
          data: variances,
          backgroundColor: variances.map(v => v >= 0 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(239, 83, 80, 0.85)'),
          borderColor: variances.map(v => v >= 0 ? '#10b981' : '#ef5350'),
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.55
        },
        {
          type: 'line',
          label: 'Variance Trend',
          data: variances,
          borderColor: '#0d238a',
          backgroundColor: 'transparent',
          tension: 0.35,
          borderWidth: 2.2,
          pointRadius: 4,
          pointBackgroundColor: surfaceColor(),
          pointBorderColor: '#0d238a',
          pointBorderWidth: 2
        }
      ];
    } else {
      datasets = [
        {
          type: 'bar',
          label: 'CAP Value (Allocated Budget)',
          data: capVals,
          backgroundColor: '#10b981',
          borderRadius: 6,
          barPercentage: 0.72,
          categoryPercentage: 0.68,
          order: 2
        },
        {
          type: 'bar',
          label: 'CAP Consumption (Actual Spend)',
          data: capCons,
          backgroundColor: '#1d6ff2',
          borderRadius: 6,
          barPercentage: 0.72,
          categoryPercentage: 0.68,
          order: 2
        }
      ];

      if (state.slabCompMode === 'combo') {
        datasets.push(
          {
            type: 'line',
            label: 'CAP Value Trend',
            data: capVals,
            borderColor: '#059669',
            borderDash: [5, 4],
            tension: 0.36,
            borderWidth: 2.2,
            pointRadius: 3.5,
            pointBackgroundColor: surfaceColor(),
            pointBorderColor: '#059669',
            pointBorderWidth: 2,
            order: 1
          },
          {
            type: 'line',
            label: 'CAP Consumption Trend',
            data: capCons,
            borderColor: '#ef5350',
            tension: 0.36,
            borderWidth: 2.6,
            pointRadius: 4,
            pointBackgroundColor: surfaceColor(),
            pointBorderColor: '#ef5350',
            pointBorderWidth: 2,
            order: 1
          }
        );
      }
    }

    charts.slabCapComp = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        onClick: (_, els) => {
          if (els && els.length > 0) {
            state.selectedSlabForUmc = rows[els[0].index].key;
            renderSlabHmrTableAndUmc(getFilteredData().cc);
          }
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { usePointStyle: true, boxWidth: 8, font: { size: 11.5 } }
          },
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
            }
          }
        },
        scales: {
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: { font: { size: 11, weight: '600' } }
          },
          y: {
            border: { display: false },
            grid: { color: gridColor() },
            ticks: { callback: (v) => fmtCurrency(v), font: { size: 11 } }
          }
        }
      }
    });
  }

  // Slab Column Chart (View 2: Supports vs CAP Value, Cap vs Non-Cap Grouped, or Stacked)
  function renderSlabColumns(yw, cc) {
    const ctx = document.getElementById('chartSlabColumns');
    if (!ctx) return;
    if (charts.slabCols) charts.slabCols.destroy();

    const rows = computeSlabReconciliation(yw, cc);
    const slabs = rows.map(r => r.key);
    const isStacked = state.slabChartType === 'stacked';
    const isVsCap = state.slabChartType === 'vs_cap';

    const datasets = isVsCap
      ? [
          {
            label: 'CAP Value (Budget)',
            data: rows.map(r => r.capValue),
            backgroundColor: '#10b981',
            borderRadius: 6,
            barPercentage: 0.68
          },
          {
            label: 'CAP Consumption (Actual)',
            data: rows.map(r => r.capCons),
            backgroundColor: '#1d6ff2',
            borderRadius: 6,
            barPercentage: 0.68
          }
        ]
      : [
          {
            label: 'Cap Consumption',
            data: rows.map(r => r.capCons),
            backgroundColor: '#1d6ff2',
            borderRadius: 6,
            barPercentage: 0.62
          },
          {
            label: 'Non-Cap Spend',
            data: rows.map(r => r.nonCap),
            backgroundColor: '#93c5fd',
            borderRadius: 6,
            barPercentage: 0.62
          }
        ];

    charts.slabCols = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: slabs,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, els) => {
          if (els && els.length > 0) {
            state.selectedSlabForUmc = slabs[els[0].index];
            renderSlabHmrTableAndUmc(getFilteredData().cc);
          }
        },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11.5 } } },
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
            }
          }
        },
        scales: {
          x: { stacked: isStacked, border: { display: false }, grid: { display: false } },
          y: {
            stacked: isStacked,
            border: { display: false },
            ticks: { callback: (v) => fmtCurrency(v), font: { size: 11 } },
            grid: { color: gridColor() }
          }
        }
      }
    });
  }

  // Monthly SMR & CAP Value Area Chart
  function renderSmrArea(yw) {
    const ctx = document.getElementById('chartSmrArea');
    if (!ctx) return;
    if (charts.smrArea) charts.smrArea.destroy();

    const validRows = yw.filter(r => r.month);
    const labels = validRows.map(r => r.month.slice(0, 7));
    const values = validRows.map(r => {
      if (state.areaMetric === 'end_smr') return r.end_smr;
      if (state.areaMetric === 'run_hrs') return r.run_hrs;
      return r.cap_value;
    });

    const grad = ctx.getContext('2d').createLinearGradient(0, 0, 0, 260);
    grad.addColorStop(0, 'rgba(29, 111, 242, 0.34)');
    grad.addColorStop(1, 'rgba(29, 111, 242, 0.01)');

    const metricLabel = state.areaMetric === 'end_smr'
      ? 'End SMR Reading (Hrs)'
      : state.areaMetric === 'run_hrs'
        ? 'Monthly Run Hours'
        : 'Monthly CAP Value (₹)';

    charts.smrArea = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: metricLabel,
          data: values,
          borderColor: '#1d6ff2',
          backgroundColor: grad,
          fill: true,
          tension: 0.3,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11.5 } } },
          tooltip: {
            callbacks: {
              label: (c) => state.areaMetric === 'cap_value'
                ? `${metricLabel}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
                : `${metricLabel}: ${fmtNumber(c.raw)} Hrs`
            }
          }
        },
        scales: {
          x: { border: { display: false }, ticks: { maxTicksLimit: 9, font: { size: 10.5 } }, grid: { display: false } },
          y: {
            border: { display: false },
            ticks: { callback: (v) => state.areaMetric === 'cap_value' ? fmtCurrency(v) : fmtNumber(v), font: { size: 11 } },
            grid: { color: gridColor() }
          }
        }
      }
    });
  }

  // Year-wise CAP Value Table
  function renderYearwiseTable(yw, cc) {
    const tbody = document.getElementById('tbodyYearwiseCap');
    const tfoot = document.getElementById('tfootYearwiseCap');
    if (!tbody || !tfoot) return;

    const consByYear = {};
    cc.filter(r => r.category === 'Cap Consumption').forEach(r => {
      consByYear[r.year] = (consByYear[r.year] || 0) + r.total_consumption;
    });

    let rowsHtml = '';
    let totRun = 0, totParity = 0, totCapVal = 0, totCapCons = 0;

    if (state.yearTableMode === 'detailed') {
      const groups = new Map();
      yw.forEach(r => {
        if (!r.year) return;
        const key = `${r.year}|||${r.cost_hr}`;
        if (!groups.has(key)) groups.set(key, { year: r.year, cost_hr: r.cost_hr, run_hrs: 0, parity: 0, cap_value: 0 });
        const g = groups.get(key);
        g.run_hrs += r.run_hrs;
        g.parity += r.parity;
        g.cap_value += r.cap_value;
      });

      const sorted = [...groups.values()].sort((a, b) => yearSortKey(a.year) - yearSortKey(b.year));
      sorted.forEach(g => {
        totRun += g.run_hrs;
        totParity += g.parity;
        totCapVal += g.cap_value;
        rowsHtml += `
          <tr>
            <td><strong>${g.year}</strong></td>
            <td class="num">${fmtNumber(g.run_hrs)}</td>
            <td class="num">${g.parity.toFixed(2)}</td>
            <td><span class="badge badge-blue">₹${g.cost_hr}</span></td>
            <td class="num"><strong>₹${fmtIndianExact(g.cap_value)}</strong></td>
            <td class="num" style="color:var(--text-muted);">—</td>
            <td class="num" style="color:var(--text-muted);">—</td>
          </tr>
        `;
      });
      totCapCons = Object.values(consByYear).reduce((a, b) => a + b, 0);
    } else {
      const byYear = new Map();
      yw.forEach(r => {
        if (!r.year) return;
        if (!byYear.has(r.year)) byYear.set(r.year, { year: r.year, run_hrs: 0, parity: 0, rates: new Set(), cap_value: 0 });
        const g = byYear.get(r.year);
        g.run_hrs += r.run_hrs;
        g.parity += r.parity;
        if (r.cost_hr) g.rates.add(r.cost_hr);
        g.cap_value += r.cap_value;
      });

      const allYears = [...new Set([...byYear.keys(), ...Object.keys(consByYear)])].sort((a, b) => yearSortKey(a) - yearSortKey(b));
      allYears.forEach(y => {
        const g = byYear.get(y) || { year: y, run_hrs: 0, parity: 0, rates: new Set(['—']), cap_value: 0 };
        const capC = consByYear[y] || 0;
        const diff = g.cap_value - capC;
        totRun += g.run_hrs;
        totParity += g.parity;
        totCapVal += g.cap_value;
        totCapCons += capC;
        const badgeCls = diff >= 0 ? 'badge-green' : 'badge-red';
        rowsHtml += `
          <tr class="clickable" onclick="window.__inspectYearInTree('${y}')">
            <td><strong>${y}</strong></td>
            <td class="num">${fmtNumber(g.run_hrs)}</td>
            <td class="num">${g.parity.toFixed(2)}</td>
            <td style="color:var(--text-secondary);">${[...g.rates].join(', ')}</td>
            <td class="num"><strong>₹${fmtIndianExact(g.cap_value)}</strong></td>
            <td class="num">₹${fmtIndianExact(capC)}</td>
            <td class="num"><span class="badge ${badgeCls}">${fmtCurrency(diff)}</span></td>
          </tr>
        `;
      });
    }

    const totalDiff = totCapVal - totCapCons;
    tbody.innerHTML = rowsHtml;
    tfoot.innerHTML = `
      <tr>
        <td>Total</td>
        <td class="num">${fmtNumber(totRun)}</td>
        <td class="num">${totParity.toFixed(2)}</td>
        <td>—</td>
        <td class="num">₹${fmtIndianExact(totCapVal)}</td>
        <td class="num">₹${fmtIndianExact(totCapCons)}</td>
        <td class="num"><span class="badge ${totalDiff >= 0 ? 'badge-green' : 'badge-red'}">${fmtCurrency(totalDiff)}</span></td>
      </tr>
    `;
  }

  window.__inspectYearInTree = function (year) {
    state.tree1SelectedYear = year;
    renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc);
  };

  // Horizontal Stacked Bar + Slab Donut (Toggleable cleanly in 1 spacious card)
  function renderSlabHorizontalAndDonut(cc) {
    const ctxBar = document.getElementById('chartSlabHorizontalBar');
    const ctxDonut = document.getElementById('chartSlabDonut');
    if (!ctxBar || !ctxDonut) return;

    if (charts.slabHoriz) charts.slabHoriz.destroy();
    if (charts.slabDonut) charts.slabDonut.destroy();

    const slabMap = {};
    cc.forEach(r => {
      if (!r.slab) return;
      if (!slabMap[r.slab]) slabMap[r.slab] = { cap: 0, nonCap: 0, total: 0 };
      if (r.category === 'Cap Consumption') slabMap[r.slab].cap += r.total_consumption;
      else slabMap[r.slab].nonCap += r.total_consumption;
      slabMap[r.slab].total += r.total_consumption;
    });

    const sortedSlabs = Object.keys(slabMap).sort((a, b) => slabMap[b].total - slabMap[a].total);

    charts.slabHoriz = new Chart(ctxBar, {
      type: 'bar',
      data: {
        labels: sortedSlabs,
        datasets: [
          {
            label: 'Cap Consumption',
            data: sortedSlabs.map(s => slabMap[s].cap),
            backgroundColor: '#1d6ff2',
            borderRadius: 5
          },
          {
            label: 'Non-Cap Spend',
            data: sortedSlabs.map(s => slabMap[s].nonCap),
            backgroundColor: '#f59e0b',
            borderRadius: 5
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
            }
          }
        },
        scales: {
          x: { stacked: true, border: { display: false }, ticks: { callback: (v) => fmtCurrency(v), font: { size: 10.5 } }, grid: { color: gridColor() } },
          y: { stacked: true, border: { display: false }, grid: { display: false } }
        }
      }
    });

    const donutColors = ['#1d6ff2', '#0d238a', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#64748b'];
    charts.slabDonut = new Chart(ctxDonut, {
      type: 'doughnut',
      data: {
        labels: sortedSlabs,
        datasets: [{
          data: sortedSlabs.map(s => slabMap[s].cap),
          backgroundColor: donutColors,
          borderWidth: 3,
          borderColor: surfaceColor(),
          cutout: '64%'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11.5 } } },
          tooltip: {
            callbacks: {
              label: (c) => `${c.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})`
            }
          }
        }
      }
    });
  }

  // Section 3: Slab HMR Matrix & Clickable UMC List
  function renderSlabHmrTableAndUmc(cc) {
    const tbody = document.getElementById('tbodySlabHmr');
    const tfoot = document.getElementById('tfootSlabHmr');
    if (!tbody || !tfoot) return;

    const slabData = {};
    cc.forEach(r => {
      if (!r.slab) return;
      if (!slabData[r.slab]) {
        slabData[r.slab] = { slab: r.slab, hmr: r.hmr_interval || '', cap: 0, nonCap: 0, count: 0 };
      }
      if (!slabData[r.slab].hmr && r.hmr_interval) slabData[r.slab].hmr = r.hmr_interval;
      if (r.category === 'Cap Consumption') slabData[r.slab].cap += r.total_consumption;
      else slabData[r.slab].nonCap += r.total_consumption;
      slabData[r.slab].count += 1;
    });

    const slabs = Object.keys(slabData).sort((a, b) => slabSortKey(a) - slabSortKey(b));
    const grandCap = slabs.reduce((s, k) => s + slabData[k].cap, 0);
    const grandNonCap = slabs.reduce((s, k) => s + slabData[k].nonCap, 0);
    const grandCount = slabs.reduce((s, k) => s + slabData[k].count, 0);

    tbody.innerHTML = slabs.map(k => {
      const d = slabData[k];
      const pct = grandCap > 0 ? ((d.cap / grandCap) * 100).toFixed(1) : '0.0';
      const selected = state.selectedSlabForUmc === k ? 'row-selected' : '';
      return `
        <tr class="clickable ${selected}" onclick="window.__selectSlabForUmc('${k}')">
          <td><strong>${d.slab}</strong></td>
          <td><span class="badge badge-blue">${d.hmr} HMR</span></td>
          <td class="num"><strong>₹${fmtIndianExact(d.cap)}</strong></td>
          <td class="num">₹${fmtIndianExact(d.nonCap)}</td>
          <td class="num">${pct}%</td>
          <td class="num">${d.count}</td>
          <td><button class="btn btn-soft btn-sm" type="button">UMC <i class="fa-solid fa-chevron-right"></i></button></td>
        </tr>
      `;
    }).join('');

    tfoot.innerHTML = `
      <tr class="clickable" onclick="window.__selectSlabForUmc('ALL')">
        <td>Total</td>
        <td>0 – 30,000 HMR</td>
        <td class="num">₹${fmtIndianExact(grandCap)}</td>
        <td class="num">₹${fmtIndianExact(grandNonCap)}</td>
        <td class="num">100%</td>
        <td class="num">${grandCount}</td>
        <td>All</td>
      </tr>
    `;

    const umcRows = state.selectedSlabForUmc === 'ALL' ? cc : cc.filter(r => r.slab === state.selectedSlabForUmc);

    document.getElementById('selectedSlabIndicator').textContent =
      state.selectedSlabForUmc === 'ALL'
        ? 'All Slabs (0 – 30,000 HMR)'
        : `${state.selectedSlabForUmc} (${umcRows.length} POs)`;

    document.getElementById('umcPreviewTitle').textContent =
      state.selectedSlabForUmc === 'ALL'
        ? 'Top UMC / Material Numbers — All Slabs'
        : `Top UMC / Material Numbers — ${state.selectedSlabForUmc}`;

    const grouped = {};
    umcRows.forEach(r => {
      const key = `${r.slab}|${r.material}`;
      if (!grouped[key]) grouped[key] = { slab: r.slab, material: r.material, description: r.description, qty: 0, total: 0 };
      grouped[key].qty += r.qty;
      grouped[key].total += r.total_consumption;
    });

    const topUmc = Object.values(grouped).sort((a, b) => b.total - a.total).slice(0, 20);
    document.getElementById('tbodySlabUmcQuick').innerHTML = topUmc.map(u => `
      <tr>
        <td><span class="badge badge-blue">${u.slab}</span></td>
        <td><strong>${u.material}</strong></td>
        <td>${u.description}</td>
        <td class="num">${fmtNumber(u.qty)}</td>
        <td class="num"><strong>₹${fmtIndianExact(u.total)}</strong></td>
      </tr>
    `).join('');
  }

  window.__selectSlabForUmc = function (slab) {
    state.selectedSlabForUmc = slab;
    renderSlabHmrTableAndUmc(getFilteredData().cc);
  };

  // Section 4: Sidebar + Dual Decomposition Trees
  function renderSidebarAndDecompTrees(yw, cc) {
    const dq = state.decompSearch.trim().toLowerCase();

    const slabTotals = {};
    cc.filter(r => r.category === 'Cap Consumption').forEach(r => {
      slabTotals[r.slab] = (slabTotals[r.slab] || 0) + r.total_consumption;
    });
    const totalCap = Object.values(slabTotals).reduce((a, b) => a + b, 0) || 1;
    const sortedSlabs = Object.keys(slabTotals).sort((a, b) => slabTotals[b] - slabTotals[a]);
    const barColors = ['#f87171', '#fbbf24', '#38bdf8', '#34d399', '#c084fc', '#f472b6', '#facc15'];

    document.getElementById('sidebarSlabBars').innerHTML = sortedSlabs.map((s, idx) => {
      const val = slabTotals[s];
      const pct = ((val / totalCap) * 100).toFixed(1);
      return `
        <div class="slab-bar-row" onclick="window.__tree2FocusSlab('${s}')">
          <div class="slab-bar-meta">
            <span>${s}</span>
            <span>${fmtCurrency(val)} (${pct}%)</span>
          </div>
          <div class="slab-bar-track">
            <div class="slab-bar-fill" style="width:${Math.max(4, pct)}%; background:${barColors[idx % barColors.length]};"></div>
          </div>
        </div>
      `;
    }).join('');

    // Tree 1: Year -> Cost/Hr & Parity -> Monthly SMR
    const byYear = {};
    yw.forEach(r => {
      if (!r.year) return;
      if (dq && !`${r.year} ${r.cost_hr} ${r.month}`.toLowerCase().includes(dq)) return;
      if (!byYear[r.year]) byYear[r.year] = { total: 0, rows: [] };
      byYear[r.year].total += r.cap_value;
      byYear[r.year].rows.push(r);
    });

    const sortedYears = Object.keys(byYear).sort((a, b) => byYear[b].total - byYear[a].total);
    if (!state.tree1SelectedYear || !byYear[state.tree1SelectedYear]) state.tree1SelectedYear = sortedYears[0] || null;
    const maxY = Math.max(...sortedYears.map(y => byYear[y].total), 1);
    const totTree1 = sortedYears.reduce((s, y) => s + byYear[y].total, 0);
    document.getElementById('tree1RootTotal').textContent = `Total: ${fmtCurrency(totTree1)}`;

    document.getElementById('tree1ColYear').innerHTML = sortedYears.map(y => {
      const val = byYear[y].total;
      const w = Math.max(6, Math.round((val / maxY) * 100));
      return `
        <div class="tree-node ${state.tree1SelectedYear === y ? 'active' : ''}" onclick="window.__tree1SelectYear('${y}')">
          <div class="tree-progress"><div class="tree-progress-fill" style="width:${w}%;"></div></div>
          <div class="tree-node-top"><span>${y}</span><i class="fa-solid fa-chevron-right" style="font-size:10px; opacity:0.5;"></i></div>
          <div class="tree-node-sub">₹${fmtIndianExact(val)}</div>
        </div>
      `;
    }).join('');

    const yRows = (state.tree1SelectedYear && byYear[state.tree1SelectedYear]) ? byYear[state.tree1SelectedYear].rows : [];
    const byRate = {};
    yRows.forEach(r => {
      const k = `₹${r.cost_hr}/Hr • Parity ${r.parity}`;
      if (!byRate[k]) byRate[k] = { total: 0, hrs: 0, rows: [] };
      byRate[k].total += r.cap_value;
      byRate[k].hrs += r.run_hrs;
      byRate[k].rows.push(r);
    });

    const rateKeys = Object.keys(byRate).sort((a, b) => byRate[b].total - byRate[a].total);
    if (!state.tree1SelectedRate || !byRate[state.tree1SelectedRate]) state.tree1SelectedRate = rateKeys[0] || null;
    const maxR = Math.max(...rateKeys.map(k => byRate[k].total), 1);

    document.getElementById('tree1ColRate').innerHTML = rateKeys.map(k => {
      const d = byRate[k];
      const w = Math.max(6, Math.round((d.total / maxR) * 100));
      return `
        <div class="tree-node ${state.tree1SelectedRate === k ? 'active' : ''}" onclick="window.__tree1SelectRate('${k.replace(/'/g, "\\'")}')">
          <div class="tree-progress"><div class="tree-progress-fill" style="width:${w}%;"></div></div>
          <div class="tree-node-top"><span>${k}</span><span>${fmtNumber(d.hrs)}h</span></div>
          <div class="tree-node-sub">₹${fmtIndianExact(d.total)}</div>
        </div>
      `;
    }).join('');

    const mRows = (state.tree1SelectedRate && byRate[state.tree1SelectedRate]) ? byRate[state.tree1SelectedRate].rows : yRows;
    document.getElementById('tree1ColMonths').innerHTML = mRows.map(r => `
      <div class="tree-node">
        <div class="tree-node-top"><span>${r.month || r.year}</span><span class="badge badge-blue">${fmtNumber(r.run_hrs)} Hrs</span></div>
        <div class="tree-node-sub">SMR ${fmtNumber(r.start_smr)} → ${fmtNumber(r.end_smr)} • ₹${fmtIndianExact(r.cap_value)}</div>
      </div>
    `).join('');

    // Tree 2: Year/Slab -> Material -> Description & VMI
    const l1Key = state.tree2Mode === 'slab' ? 'slab' : 'year';
    document.getElementById('tree2Header1').textContent = state.tree2Mode === 'slab' ? 'Step 1 • HMR Slab' : 'Step 1 • Year';

    const byL1 = {};
    cc.forEach(r => {
      const k = r[l1Key] || 'Other';
      if (dq && !`${r.year} ${r.slab} ${r.material} ${r.description}`.toLowerCase().includes(dq)) return;
      if (!byL1[k]) byL1[k] = { total: 0, rows: [] };
      byL1[k].total += r.total_consumption;
      byL1[k].rows.push(r);
    });

    const l1Keys = Object.keys(byL1).sort((a, b) => byL1[b].total - byL1[a].total);
    if (!state.tree2SelectedL1 || !byL1[state.tree2SelectedL1]) state.tree2SelectedL1 = l1Keys[0] || null;
    const maxL1 = Math.max(...l1Keys.map(k => byL1[k].total), 1);
    const totTree2 = l1Keys.reduce((s, k) => s + byL1[k].total, 0);
    document.getElementById('tree2RootTotal').textContent = `Total: ${fmtCurrency(totTree2)}`;

    document.getElementById('tree2ColLevel1').innerHTML = l1Keys.map(k => {
      const val = byL1[k].total;
      const w = Math.max(6, Math.round((val / maxL1) * 100));
      return `
        <div class="tree-node ${state.tree2SelectedL1 === k ? 'active' : ''}" onclick="window.__tree2SelectL1('${k}')">
          <div class="tree-progress"><div class="tree-progress-fill navy" style="width:${w}%;"></div></div>
          <div class="tree-node-top"><span>${k}</span><i class="fa-solid fa-chevron-right" style="font-size:10px; opacity:0.5;"></i></div>
          <div class="tree-node-sub">₹${fmtIndianExact(val)}</div>
        </div>
      `;
    }).join('');

    const l1Rows = (state.tree2SelectedL1 && byL1[state.tree2SelectedL1]) ? byL1[state.tree2SelectedL1].rows : [];
    const byMat = {};
    l1Rows.forEach(r => {
      const m = r.material || 'Unknown';
      if (!byMat[m]) byMat[m] = { total: 0, qty: 0, rows: [] };
      byMat[m].total += r.total_consumption;
      byMat[m].qty += r.qty;
      byMat[m].rows.push(r);
    });

    const matKeys = Object.keys(byMat).sort((a, b) => byMat[b].total - byMat[a].total).slice(0, 20);
    if (!state.tree2SelectedL2 || !byMat[state.tree2SelectedL2]) state.tree2SelectedL2 = matKeys[0] || null;
    const maxM = Math.max(...matKeys.map(m => byMat[m].total), 1);

    document.getElementById('tree2ColLevel2').innerHTML = matKeys.map(m => {
      const d = byMat[m];
      const w = Math.max(6, Math.round((d.total / maxM) * 100));
      return `
        <div class="tree-node ${state.tree2SelectedL2 === m ? 'active' : ''}" onclick="window.__tree2SelectL2('${m.replace(/'/g, "\\'")}')">
          <div class="tree-progress"><div class="tree-progress-fill navy" style="width:${w}%;"></div></div>
          <div class="tree-node-top"><span>${m}</span><span>Qty ${fmtNumber(d.qty)}</span></div>
          <div class="tree-node-sub">₹${fmtIndianExact(d.total)}</div>
        </div>
      `;
    }).join('');

    const mItems = (state.tree2SelectedL2 && byMat[state.tree2SelectedL2]) ? byMat[state.tree2SelectedL2].rows : [];
    document.getElementById('tree2ColLevel3').innerHTML = mItems.map(r => `
      <div class="tree-node">
        <div class="tree-node-top">
          <span>${r.description}</span>
          <span class="badge ${r.vmi_status < 0 ? 'badge-red' : 'badge-green'}">VMI ${r.vmi_status}</span>
        </div>
        <div class="tree-node-sub">${r.slab} (${r.hmr_interval}) • Qty ${r.qty} • ₹${fmtIndianExact(r.total_consumption)}</div>
      </div>
    `).join('');
  }

  window.__tree1SelectYear = (y) => { state.tree1SelectedYear = y; state.tree1SelectedRate = null; renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc); };
  window.__tree1SelectRate = (r) => { state.tree1SelectedRate = r; renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc); };
  window.__tree2SelectL1 = (k) => { state.tree2SelectedL1 = k; state.tree2SelectedL2 = null; renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc); };
  window.__tree2SelectL2 = (m) => { state.tree2SelectedL2 = m; renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc); };
  window.__tree2FocusSlab = (s) => {
    state.tree2Mode = 'slab';
    state.tree2SelectedL1 = s;
    state.tree2SelectedL2 = null;
    document.querySelectorAll('#decompRightModePills .seg-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-tree') === 'slab'));
    renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc);
  };

  // Page 2: VMI Explorer
  function renderVmiExplorer(cc) {
    const vq = state.vmiSearch.trim().toLowerCase();
    const filtered = cc.filter(r => {
      if (state.vmiStatusFilter === 'DEFICIT' && !(r.vmi_status < 0)) return false;
      if (state.vmiStatusFilter === 'ZERO' && !(r.vmi_status === 0)) return false;
      if (state.vmiStatusFilter === 'POSITIVE' && !(r.vmi_status > 0)) return false;
      if (vq) {
        const hay = `${r.material} ${r.description} ${r.slab} ${r.year} ${r.po_no} ${r.category}`.toLowerCase();
        if (!hay.includes(vq)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / state.vmiPageSize));
    if (state.vmiPage > totalPages) state.vmiPage = 1;
    const start = (state.vmiPage - 1) * state.vmiPageSize;
    const pageRows = filtered.slice(start, start + state.vmiPageSize);

    document.getElementById('vmiPaginationInfo').textContent =
      `Showing ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.vmiPageSize)} of ${filtered.length} records (Page ${state.vmiPage}/${totalPages})`;

    document.getElementById('tbodyVmiExplorer').innerHTML = pageRows.map(r => {
      const vmiBadge = r.vmi_status < 0
        ? `<span class="badge badge-red">${r.vmi_status} Deficit</span>`
        : r.vmi_status === 0
          ? `<span class="badge badge-amber">0 Zero</span>`
          : `<span class="badge badge-green">+${r.vmi_status} Stock</span>`;
      return `
        <tr>
          <td><strong>${r.slab}</strong></td>
          <td>${r.year}</td>
          <td style="color:var(--text-secondary);">${r.hmr_interval}</td>
          <td><strong>${r.material}</strong></td>
          <td>${r.description}</td>
          <td><span class="badge ${r.category === 'Cap Consumption' ? 'badge-blue' : 'badge-amber'}">${r.category === 'Cap Consumption' ? 'Cap' : 'Non-Cap'}</span></td>
          <td class="num">${fmtNumber(r.qty)}</td>
          <td class="num"><strong>₹${fmtIndianExact(r.total_consumption)}</strong></td>
          <td class="num">${r.availability}</td>
          <td class="num">${vmiBadge}</td>
        </tr>
      `;
    }).join('');
  }

  // Page 3: Slab 5 Fleet Comparison
  function renderSlab5FleetSection() {
    const dumpers = ['N10706', 'N10710', 'N10711', 'N10712'];
    const activeDumpers = state.slab5Dumper === 'ALL' ? dumpers : [state.slab5Dumper];

    const summary = activeDumpers.map(mc => {
      const fundRows = DATA.slab5AllDumper.filter(r => r.mc === mc);
      const consRows = DATA.capConsumptionSlab5.filter(r => r.mc === mc);
      const runHrs = fundRows.reduce((s, r) => s + (r.run_hrs || 0), 0);
      const fund = fundRows.reduce((s, r) => s + (r.total_fund || 0), 0);
      const spend = consRows.reduce((s, r) => s + (r.total_consumption || 0), 0);
      return { mc, runHrs, fund, spend, variance: fund - spend, poCount: consRows.length };
    });

    const allVar = dumpers.reduce((acc, mc) => {
      const f = DATA.slab5AllDumper.filter(r => r.mc === mc).reduce((s, r) => s + (r.total_fund || 0), 0);
      const c = DATA.capConsumptionSlab5.filter(r => r.mc === mc).reduce((s, r) => s + (r.total_consumption || 0), 0);
      return acc + (f - c);
    }, 0);
    document.getElementById('fleetKpiSlab5Var').textContent = fmtCurrency(allVar);

    const ctx = document.getElementById('chartSlab5Fleet');
    if (ctx) {
      if (charts.slab5Fleet) charts.slab5Fleet.destroy();
      charts.slab5Fleet = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: summary.map(s => `Dumper ${s.mc}`),
          datasets: [
            { label: 'Allocated Fund', data: summary.map(s => s.fund), backgroundColor: '#10b981', borderRadius: 6, barPercentage: 0.65 },
            { label: 'Actual Spend', data: summary.map(s => s.spend), backgroundColor: '#1d6ff2', borderRadius: 6, barPercentage: 0.65 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { size: 11.5 } } },
            tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtCurrency(c.raw)} (₹${fmtIndianExact(c.raw)})` } }
          },
          scales: {
            y: { border: { display: false }, ticks: { callback: (v) => fmtCurrency(v) }, grid: { color: gridColor() } },
            x: { border: { display: false }, grid: { display: false } }
          }
        }
      });
    }

    let totHrs = 0, totFund = 0, totSpend = 0, totPo = 0;
    document.getElementById('tbodySlab5Summary').innerHTML = summary.map(s => {
      totHrs += s.runHrs; totFund += s.fund; totSpend += s.spend; totPo += s.poCount;
      return `
        <tr>
          <td><strong>${s.mc}</strong></td>
          <td class="num">${fmtNumber(s.runHrs)}</td>
          <td class="num">₹${fmtIndianExact(s.fund)}</td>
          <td class="num">₹${fmtIndianExact(s.spend)}</td>
          <td class="num"><span class="badge ${s.variance >= 0 ? 'badge-green' : 'badge-red'}">${fmtCurrency(s.variance)}</span></td>
          <td class="num">${s.poCount}</td>
        </tr>
      `;
    }).join('');

    const totVar = totFund - totSpend;
    document.getElementById('tfootSlab5Summary').innerHTML = `
      <tr>
        <td>Fleet Total</td>
        <td class="num">${fmtNumber(totHrs)}</td>
        <td class="num">₹${fmtIndianExact(totFund)}</td>
        <td class="num">₹${fmtIndianExact(totSpend)}</td>
        <td class="num"><span class="badge ${totVar >= 0 ? 'badge-green' : 'badge-red'}">${fmtCurrency(totVar)}</span></td>
        <td class="num">${totPo}</td>
      </tr>
    `;
  }

  // Way Forward Prediction Calculator
  function runPredictionCalculator() {
    const runHrs = parseFloat(document.getElementById('predRunHrs')?.value) || 5000;
    const costHr = parseFloat(document.getElementById('predCostHr')?.value) || 1329;
    const parity = parseFloat(document.getElementById('predParity')?.value) || 2.02;
    const burnRatio = parseFloat(document.getElementById('predBurnRatio')?.value) || 124.06;

    const projCapVal = runHrs * costHr * parity;
    const projCons = projCapVal * (burnRatio / 100);
    const projVar = projCapVal - projCons;

    document.getElementById('predOutCapVal').textContent = fmtCurrency(projCapVal);
    document.getElementById('predOutCapFormula').textContent = `${fmtNumber(runHrs)} Hrs × ₹${fmtNumber(costHr)} × ${parity.toFixed(2)}`;

    document.getElementById('predOutCons').textContent = fmtCurrency(projCons);
    document.getElementById('predOutConsFormula').textContent = `At ${burnRatio.toFixed(2)}% Burn Ratio`;

    const varEl = document.getElementById('predOutVariance');
    varEl.textContent = fmtCurrency(projVar);
    varEl.style.color = projVar >= 0 ? 'var(--accent-green-text)' : 'var(--accent-coral-text)';
    document.getElementById('predOutRec').textContent = projVar >= 0 ? 'Projected Budget Surplus' : 'Recommended Contingency Buffer';

    const byMat = {};
    DATA.capConsumption.forEach(r => {
      if (!byMat[r.material]) {
        byMat[r.material] = { material: r.material, description: r.description, slab: r.slab, spend: 0, vmi: r.vmi_status };
      }
      byMat[r.material].spend += r.total_consumption;
      byMat[r.material].vmi = Math.min(byMat[r.material].vmi, r.vmi_status);
    });

    const topSpares = Object.values(byMat).sort((a, b) => b.spend - a.spend).slice(0, 8);
    document.getElementById('tbodyPredRecommendations').innerHTML = topSpares.map(s => `
      <tr>
        <td><strong>${s.material}</strong></td>
        <td>${s.description}</td>
        <td><span class="badge badge-blue">${s.slab}</span></td>
        <td class="num"><strong>₹${fmtIndianExact(s.spend)}</strong></td>
        <td class="num"><span class="badge ${s.vmi < 0 ? 'badge-red' : 'badge-green'}">${s.vmi}</span></td>
        <td><span class="badge ${s.vmi < 0 ? 'badge-red' : 'badge-amber'}">${s.vmi < 0 ? 'Reorder Now' : 'Pre-Book'}</span></td>
      </tr>
    `).join('');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Workspace Navigation Tabs
    document.querySelectorAll('#workspaceNav .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
    });

    // Org Filters Collapsible Drawer
    const orgDrawer = document.getElementById('orgFiltersDrawer');
    const orgToggleBtn = document.getElementById('btnToggleOrgFilters');
    orgToggleBtn.addEventListener('click', () => {
      const isOpen = orgDrawer.classList.toggle('open');
      orgToggleBtn.classList.toggle('active', isOpen);
    });

    // Currency Toggle
    document.getElementById('btnCurrencyFormat').addEventListener('click', () => {
      state.currencyMode = state.currencyMode === 'M' ? 'INR' : 'M';
      document.getElementById('currencyFormatLabel').textContent = state.currencyMode === 'M' ? 'Millions (M)' : '₹ Cr / Lakhs';
      renderDashboard();
    });

    // Dark Mode Toggle
    document.getElementById('btnThemeToggle').addEventListener('click', () => {
      state.darkMode = !state.darkMode;
      document.body.classList.toggle('dark-mode', state.darkMode);
      document.getElementById('themeIcon').className = state.darkMode ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
      renderDashboard();
    });

    // Global Search
    document.getElementById('globalSearchInput').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderDashboard();
    });

    // Slicers
    const bindSlicer = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        state[key] = e.target.value;
        renderDashboard();
      });
    };
    bindSlicer('slicerDivision', 'division');
    bindSlicer('slicerDepartment', 'department');
    bindSlicer('slicerSection', 'section');
    bindSlicer('slicerEquipment', 'equipment');
    bindSlicer('slicerMC', 'mc');
    bindSlicer('slicerYear', 'year');
    bindSlicer('slicerSlab', 'slab');
    bindSlicer('slicerCategory', 'category');

    // Reset Filters
    document.getElementById('btnResetFilters').addEventListener('click', () => {
      Object.assign(state, {
        division: 'ALL', department: 'ALL', section: 'ALL', equipment: 'ALL',
        mc: 'N10706', year: 'ALL', slab: 'ALL', category: 'ALL',
        selectedSlabForUmc: 'ALL', searchQuery: ''
      });
      document.getElementById('globalSearchInput').value = '';
      ['slicerDivision', 'slicerDepartment', 'slicerSection', 'slicerEquipment', 'slicerYear', 'slicerSlab', 'slicerCategory']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = 'ALL'; });
      document.getElementById('slicerMC').value = 'N10706';
      renderDashboard();
    });

    // Segmented Helper
    const bindSegmented = (containerId, attr, cb) => {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.querySelectorAll('.seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          cb(btn.getAttribute(attr));
        });
      });
    };

    bindSegmented('trendModePills', 'data-mode', (val) => {
      state.trendMode = val;
      renderReconciliationSpline(getFilteredData().yw, getFilteredData().cc);
    });

    bindSegmented('slabCompModePills', 'data-compmode', (val) => {
      state.slabCompMode = val;
      renderSlabCapComparison(getFilteredData().yw, getFilteredData().cc);
    });

    bindSegmented('slabChartPills', 'data-type', (val) => {
      state.slabChartType = val;
      renderSlabColumns(getFilteredData().yw, getFilteredData().cc);
    });

    bindSegmented('areaChartPills', 'data-metric', (val) => {
      state.areaMetric = val;
      renderSmrArea(getFilteredData().yw);
    });

    bindSegmented('yearTableModePills', 'data-view', (val) => {
      state.yearTableMode = val;
      renderYearwiseTable(getFilteredData().yw, getFilteredData().cc);
    });

    bindSegmented('slabSubVizPills', 'data-subviz', (val) => {
      state.slabSubViz = val;
      document.getElementById('wrapSlabBar').style.display = val === 'bar' ? '' : 'none';
      document.getElementById('wrapSlabDonut').style.display = val === 'donut' ? '' : 'none';
      requestAnimationFrame(() => {
        if (val === 'bar' && charts.slabHoriz) charts.slabHoriz.resize();
        if (val === 'donut' && charts.slabDonut) charts.slabDonut.resize();
      });
    });

    bindSegmented('decompRightModePills', 'data-tree', (val) => {
      state.tree2Mode = val;
      state.tree2SelectedL1 = null;
      state.tree2SelectedL2 = null;
      renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc);
    });

    bindSegmented('fleetSubTabPills', 'data-sub', (val) => {
      state.fleetSubView = val;
      document.getElementById('cardVmiSection').style.display = (val === 'both' || val === 'vmi') ? '' : 'none';
      document.getElementById('cardSlab5Section').style.display = (val === 'both' || val === 'slab5') ? '' : 'none';
      if ((val === 'both' || val === 'slab5') && charts.slab5Fleet) {
        requestAnimationFrame(() => charts.slab5Fleet.resize());
      }
    });

    bindSegmented('vmiStatusPills', 'data-vmi', (val) => {
      state.vmiStatusFilter = val;
      state.vmiPage = 1;
      renderVmiExplorer(getFilteredData().cc);
    });

    document.getElementById('decompSearchInput').addEventListener('input', (e) => {
      state.decompSearch = e.target.value;
      renderSidebarAndDecompTrees(getFilteredData().yw, getFilteredData().cc);
    });

    document.getElementById('vmiTableSearch').addEventListener('input', (e) => {
      state.vmiSearch = e.target.value;
      state.vmiPage = 1;
      renderVmiExplorer(getFilteredData().cc);
    });

    document.getElementById('btnVmiPrev').addEventListener('click', () => {
      if (state.vmiPage > 1) { state.vmiPage--; renderVmiExplorer(getFilteredData().cc); }
    });
    document.getElementById('btnVmiNext').addEventListener('click', () => {
      state.vmiPage++;
      renderVmiExplorer(getFilteredData().cc);
    });

    document.getElementById('slab5DumperFilter').addEventListener('change', (e) => {
      state.slab5Dumper = e.target.value;
      renderSlab5FleetSection();
    });

    // Forecast Calculator
    document.getElementById('predSlabPreset').addEventListener('change', (e) => {
      const [rate, par] = e.target.value.split('|');
      document.getElementById('predCostHr').value = rate;
      document.getElementById('predParity').value = par;
      runPredictionCalculator();
    });
    ['predRunHrs', 'predCostHr', 'predParity', 'predBurnRatio', 'predDumper'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', runPredictionCalculator);
    });
    document.getElementById('btnRunPrediction').addEventListener('click', runPredictionCalculator);
    document.getElementById('btnResetForecast').addEventListener('click', () => {
      document.getElementById('predSlabPreset').value = '1329|2.02';
      document.getElementById('predRunHrs').value = '5000';
      document.getElementById('predCostHr').value = '1329';
      document.getElementById('predParity').value = '2.02';
      document.getElementById('predBurnRatio').value = '124.06';
      runPredictionCalculator();
    });

    // Export CSV
    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const { cc } = getFilteredData();
      const headers = ['SLAB', 'YEAR', 'HMR Interval', 'Material', 'Product Description', 'Category', 'QTY', 'Total Consumption', 'Availability', 'VMI Stock Status'];
      const csvRows = [
        headers.join(','),
        ...cc.map(r => [
          `"${r.slab}"`, `"${r.year}"`, `"${r.hmr_interval}"`, `"${r.material}"`,
          `"${(r.description || '').replace(/"/g, '""')}"`, `"${r.category}"`,
          r.qty, r.total_consumption, r.availability, r.vmi_status
        ].join(','))
      ];
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TataSteel_KIM_Reconciliation_${state.mc}_${state.slab}.csv`;
      a.click();
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    initSlicers();
    bindEvents();
    renderDashboard();
  });
})();
