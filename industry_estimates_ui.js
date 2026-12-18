(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const T3_TITLE = '全品牌投放数据看板';
  const T3_SUB = '全量品牌 · 逐日消耗与成交 · 时间周期 / 品牌 / 人群标签筛选 · 每日 14:00 更新';
  const INS_TITLE = '行业洞察';
  const INS_SUB = '分品 / 内容类型 / 分品牌 / 分人群 · 自定义周期 · 维度趋势';
  const fmtAmount = v => {
    if (v == null || !isFinite(v)) return '—';
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万';
    return Math.round(v).toLocaleString('zh-CN');
  };
  const fmtRoi = v => v == null || !isFinite(v) ? '—' : Number(v).toFixed(2);
  const fmtPct = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(2) + '%';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DIM_CODE = { cat: 0, type: 1, age: 2, gender: 3, eight: 4, industry: 5 };
  const PERSONA_TITLE = { age: '年龄', gender: '性别', eight: '八大人群', industry: '美妆心智人群' };
  const DIM_TITLE = { cat: '分品（三级类目）', type: '内容类型', brand: '分品牌', persona: '分人群' };

  let loaded = false, data = null, dims = null, dataPromise = null, dimPromise = null;
  let dates = [], brands = [], rows = [], dateIndex = new Map(), brandIndexById = new Map();
  let dimDates = [], dimRows = [], dimDateIndex = new Map();
  let rangeS = 0, rangeE = 0;
  let selectedDim = 'cat', selectedPersona = 'eight', selectedBrandId = null;
  let selectedCat = null, selectedType = null, selectedPersonaItem = null;
  let matTypeFilter = '', matAgeFilter = '', matEightFilter = '', matIndustryFilter = '', matPage = 1, matPageSize = 20;
  let matCache = new Map(), matBrandData = null, matBrandId = null, matLoading = false, matToken = 0, matFailedId = null, matMonths = [];

  function loadData() {
    if (window.INDUSTRY_ESTIMATES) { data = window.INDUSTRY_ESTIMATES; return Promise.resolve(data); }
    if (dataPromise) return dataPromise;
    dataPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'industry_estimates.js';
      s.onload = () => window.INDUSTRY_ESTIMATES ? resolve(data = window.INDUSTRY_ESTIMATES) : reject(new Error('行业估算数据加载失败'));
      s.onerror = () => reject(new Error('行业估算数据文件加载失败'));
      document.head.appendChild(s);
    });
    return dataPromise;
  }
  function loadDims() {
    if (window.INDUSTRY_DIMENSIONS) { dims = window.INDUSTRY_DIMENSIONS; return Promise.resolve(dims); }
    if (dimPromise) return dimPromise;
    dimPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'industry_dimensions.js';
      s.onload = () => window.INDUSTRY_DIMENSIONS ? resolve(dims = window.INDUSTRY_DIMENSIONS) : reject(new Error('行业维度数据加载失败'));
      s.onerror = () => reject(new Error('行业维度数据文件加载失败'));
      document.head.appendChild(s);
    });
    return dimPromise;
  }

  function setHeader(view) {
    const title = $('pageTitle'), sub = $('pageSub'), badges = $('topBadges');
    if (view === 'estimate') {
      title.textContent = INS_TITLE;
      sub.textContent = data ? `${INS_SUB} · ${data.meta.start} 至 ${data.meta.end}` : INS_SUB;
      if (badges && data) badges.innerHTML = `<span class="pill">数据截至 ${data.meta.end}</span>`;
    } else {
      title.textContent = T3_TITLE; sub.textContent = T3_SUB;
    }
  }

  function switchView(view) {
    document.querySelectorAll('.view-tab').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    $('t3View').hidden = view !== 't3';
    $('industryView').hidden = view !== 'estimate';
    setHeader(view);
    if (view === 'estimate' && !loaded) loadInsights();
  }

  function lowerBound(arr, value) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < value) lo = m + 1; else hi = m; }
    return lo;
  }
  function dateToIndex(value, arr = dates) {
    const i = lowerBound(arr, value);
    return arr[i] === value ? i : i;
  }
  function clampRange() {
    rangeS = Math.max(0, Math.min(rangeS, dates.length - 1));
    rangeE = Math.max(0, Math.min(rangeE, dates.length - 1));
    if (rangeS > rangeE) { const t = rangeS; rangeS = rangeE; rangeE = t; }
  }
  function setRangeByDates(start, end, doRender = true) {
    if (!dates.length) return;
    let s = lowerBound(dates, start), e = lowerBound(dates, end);
    if (s > dates.length - 1) s = dates.length - 1;
    if (e > dates.length - 1) e = dates.length - 1;
    if (e < 0) e = 0;
    if (s > e) { const t = s; s = e; e = t; }
    rangeS = s; rangeE = e; matPage = 1;
    $('insStart').value = dates[rangeS]; $('insEnd').value = dates[rangeE];
    if (doRender) renderInsights();
  }
  function setPreset(key) {
    if (!dates.length) return;
    const N = dates.length - 1;
    if (key === 'd30') setRangeByDates(dates[Math.max(0, N - 29)], dates[N]);
    else if (key === 'y2026') setRangeByDates('2026-01-01', dates[N]);
    else if (key === 'y2025') setRangeByDates('2025-01-01', '2025-12-31');
    else setRangeByDates(dates[0], dates[N]);
  }
  function applyInputs() {
    const s = $('insStart').value, e = $('insEnd').value;
    if (!s || !e) return;
    setRangeByDates(s, e);
  }

  function initInsights(d, dd) {
    data = d; dims = dd;
    dates = d.dates; brands = d.brands; rows = d.rows;
    dimDates = dd.dates; dimRows = dd.rows;
    dates.forEach((x, i) => dateIndex.set(x, i));
    dimDates.forEach((x, i) => dimDateIndex.set(x, i));
    brands.forEach((b, i) => brandIndexById.set(String(b[0]), i));
    matMonths = [...new Set(dims.dates.map(d => d.slice(0, 7)))];
    const totalByBrand = new Array(brands.length).fill(0);
    for (const r of rows) totalByBrand[r[0]] += r[4];
    const order = brands.map((_, i) => i).sort((a, b) => totalByBrand[b] - totalByBrand[a]);
    $('insBrand').innerHTML = order.map(i => `<option value="${esc(brands[i][0])}">${esc(brands[i][1])}</option>`).join('');
    $('insBrandList').innerHTML = order.map(i => `<option value="${esc(brands[i][1])}"></option>`).join('');
    $('insMatTypeList').innerHTML = dims.labels.type.map(x => `<option value="${esc(x)}"></option>`).join('');
    $('insMatAgeList').innerHTML = dims.labels.age.map(x => `<option value="${esc(x)}"></option>`).join('');
    $('insMatEightList').innerHTML = dims.labels.eight.map(x => `<option value="${esc(x)}"></option>`).join('');
    $('insMatIndustryList').innerHTML = dims.labels.industry.map(x => `<option value="${esc(x)}"></option>`).join('');
    selectedBrandId = String(brands[order[0]][0]);
    $('insBrand').value = selectedBrandId;
    selectedCat = topLabel('cat'); selectedType = topLabel('type'); selectedPersonaItem = topLabel(selectedPersona);
    $('insStart').min = dates[0]; $('insStart').max = dates[dates.length - 1];
    $('insEnd').min = dates[0]; $('insEnd').max = dates[dates.length - 1];
    setRangeByDates('2026-01-01', dates[dates.length - 1], false);
    $('insBrand').addEventListener('change', e => selectBrand(e.target.value));
    $('insBrandSearch').addEventListener('change', () => {
      const q = $('insBrandSearch').value.trim().toLowerCase(); if (!q) return;
      const i = brands.findIndex(b => String(b[1]).toLowerCase() === q);
      const j = i >= 0 ? i : brands.findIndex(b => String(b[1]).toLowerCase().includes(q));
      if (j >= 0) selectBrand(brands[j][0]);
    });
    $('insStart').addEventListener('change', applyInputs);
    $('insEnd').addEventListener('change', applyInputs);
    $('insApply').addEventListener('click', applyInputs);
    document.querySelectorAll('.ins-quick').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.range)));
    document.querySelectorAll('.ins-dim-btn').forEach(b => b.addEventListener('click', () => {
      selectedDim = b.dataset.dim;
      if (selectedDim === 'persona' && !selectedPersona) selectedPersona = 'eight';
      renderInsights();
    }));
    document.querySelectorAll('.ins-sub-btn').forEach(b => b.addEventListener('click', () => {
      selectedPersona = b.dataset.persona;
      if (!dims.labels[selectedPersona].includes(selectedPersonaItem)) selectedPersonaItem = topLabel(selectedPersona);
      renderInsights();
    }));
    $('insItem').addEventListener('change', e => { setCurrentItem(e.target.value); renderTrend(); });
    $('insItemSearch').addEventListener('change', () => {
      const q = $('insItemSearch').value.trim().toLowerCase(); if (!q) return;
      const labels = dims.labels[currentDimKey()] || [];
      const found = labels.find(x => x.toLowerCase() === q) || labels.find(x => x.toLowerCase().includes(q));
      if (found) { setCurrentItem(found); $('insItem').value = found; renderTrend(); }
    });
    $('insDimBody').addEventListener('click', e => {
      const tr = e.target.closest('tr[data-brand]');
      if (!tr) return;
      selectBrand(tr.dataset.brand);
    });
    $('insMatTypeSearch').addEventListener('input', e => { matTypeFilter = e.target.value.trim(); matPage = 1; renderMaterials(); });
    $('insMatAgeSearch').addEventListener('input', e => { matAgeFilter = e.target.value.trim(); matPage = 1; renderMaterials(); });
    $('insMatEightSearch').addEventListener('input', e => { matEightFilter = e.target.value.trim(); matPage = 1; renderMaterials(); });
    $('insMatIndustrySearch').addEventListener('input', e => { matIndustryFilter = e.target.value.trim(); matPage = 1; renderMaterials(); });
    $('insMatClear').addEventListener('click', () => { matTypeFilter = matAgeFilter = matEightFilter = matIndustryFilter = ''; ['insMatTypeSearch','insMatAgeSearch','insMatEightSearch','insMatIndustrySearch'].forEach(id => $(id).value = ''); matPage = 1; renderMaterials(); });
    $('insMatPageSize').addEventListener('change', e => { matPageSize = Number(e.target.value) || 20; matPage = 1; renderMaterials(); });
    $('insMatPrev').addEventListener('click', () => { if (matPage > 1) { matPage--; renderMaterials(); } });
    $('insMatNext').addEventListener('click', () => { matPage++; renderMaterials(); });
    loaded = true;
    renderInsights();
    loadBrandMaterials();
  }

  function aggregateBrands(s, e) {
    const agg = brands.map(() => ({ s: 0, g: 0 }));
    for (const r of rows) {
      if (r[1] < s || r[1] > e) continue;
      const a = agg[r[0]]; a.s += r[4]; a.g += r[5];
    }
    return agg;
  }
  function brandAggFor(id) {
    const idx = brandIndexById.get(String(id));
    const agg = { s: 0, g: 0 };
    if (idx == null) return agg;
    for (const r of rows) {
      if (r[0] !== idx || r[1] < rangeS || r[1] > rangeE) continue;
      agg.s += r[4]; agg.g += r[5];
    }
    return agg;
  }

  function topLabel(key) {
    const labels = dims.labels[key] || [], code = DIM_CODE[key];
    const totals = new Array(labels.length).fill(0);
    for (const r of dimRows) if (r[1] === code) totals[r[2]] += r[4];
    const order = labels.map((l, i) => ({ l, i, v: totals[i] })).sort((a, b) => b.v - a.v);
    if (key === 'cat' || key === 'type') {
      const pick = order.find(x => !x.l.includes('其他')) || order[0];
      return pick ? pick.l : '';
    }
    return order[0] ? order[0].l : (labels[0] || '');
  }
  function currentDimKey() { return selectedDim === 'persona' ? selectedPersona : selectedDim; }
  function setCurrentItem(value) {
    if (selectedDim === 'cat') selectedCat = value;
    else if (selectedDim === 'type') selectedType = value;
    else if (selectedDim === 'persona') selectedPersonaItem = value;
  }
  function ensureItemSelection() {
    if (selectedDim === 'brand') return;
    const key = currentDimKey();
    const labels = dims.labels[key] || [];
    if (key === 'cat' && !labels.includes(selectedCat)) selectedCat = topLabel('cat');
    if (key === 'type' && !labels.includes(selectedType)) selectedType = topLabel('type');
    if (key === 'age' || key === 'gender' || key === 'eight' || key === 'industry') {
      if (!labels.includes(selectedPersonaItem)) selectedPersonaItem = topLabel(key);
    }
  }

  function renderTrend() {
    const isBrand = selectedDim === 'brand';
    ensureItemSelection();
    $('insBrandRow').hidden = !isBrand;
    $('insItemRow').hidden = isBrand;
    document.querySelectorAll('.ins-sub-btn').forEach(b => b.classList.toggle('active', b.dataset.persona === selectedPersona));
    const key = currentDimKey();
    const labels = isBrand ? [] : (dims.labels[key] || []);
    const selectedLabel = isBrand ? (brands[brandIndexById.get(String(selectedBrandId))]?.[1] || '') : (key === 'cat' ? selectedCat : key === 'type' ? selectedType : selectedPersonaItem);
    let title = '单品牌趋势', prefix = '品牌', shareMeta = '品牌 / 全行业';
    if (selectedDim === 'cat') { title = '分品趋势（三级类目）'; prefix = '品类'; shareMeta = '品类 / 全部品类'; }
    else if (selectedDim === 'type') { title = '内容类型趋势'; prefix = '内容类型'; shareMeta = '内容类型 / 全部类型'; }
    else if (selectedDim === 'persona') { title = `分人群趋势 · ${PERSONA_TITLE[selectedPersona]}`; prefix = '人群'; shareMeta = '人群 / 全部人群'; }
    $('insTrendTitle').textContent = title;
    if (!isBrand) {
      const itemName = selectedDim === 'cat' ? '品类' : selectedDim === 'type' ? '内容类型' : PERSONA_TITLE[selectedPersona];
      $('insItemLabel').textContent = itemName;
      $('insItemSearch').placeholder = `搜索${itemName}`;
      $('insItem').innerHTML = labels.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
      $('insItem').value = selectedLabel;
      $('insItemList').innerHTML = labels.map(x => `<option value="${esc(x)}"></option>`).join('');
    }
    const days = rangeE - rangeS + 1;
    const daily = days <= 92;
    const groups = [];
    if (daily) {
      for (let i = rangeS; i <= rangeE; i++) groups.push({ key: dates[i], label: dates[i].slice(5), s: 0, g: 0 });
    } else {
      const map = new Map();
      for (let i = rangeS; i <= rangeE; i++) {
        const k = dates[i].slice(0, 7);
        if (!map.has(k)) { const g = { key: k, label: k, s: 0, g: 0 }; map.set(k, g); groups.push(g); }
      }
    }
    const gmap = new Map(groups.map(g => [g.key, g]));

    let selS = 0, selG = 0, totalS = 0;
    if (isBrand) {
      const idx = brandIndexById.get(String(selectedBrandId));
      for (const r of rows) {
        if (r[0] !== idx || r[1] < rangeS || r[1] > rangeE) continue;
        selS += r[4]; selG += r[5];
        const g = gmap.get(daily ? dates[r[1]] : dates[r[1]].slice(0, 7));
        if (g) { g.s += r[4]; g.g += r[5]; }
      }
      totalS = aggregateBrands(rangeS, rangeE).reduce((a, x) => a + x.s, 0);
    } else {
      const code = DIM_CODE[key];
      const labelIdx = labels.indexOf(selectedLabel);
      for (const r of dimRows) {
        if (r[1] !== code || r[0] < rangeS || r[0] > rangeE) continue;
        totalS += r[4];
        if (r[2] !== labelIdx) continue;
        selS += r[4]; selG += r[5];
        const g = gmap.get(daily ? dates[r[0]] : dates[r[0]].slice(0, 7));
        if (g) { g.s += r[4]; g.g += r[5]; }
      }
    }
    $('insBrandNote').textContent = `${selectedLabel || '—'} · ${daily ? '按日' : '按月'}趋势`;
    $('insBrandKpis').innerHTML = `
      <div class="kpi"><div class="label">${prefix}投放消耗</div><div class="value">${fmtAmount(selS)}</div><div class="meta">观察周期内</div></div>
      <div class="kpi"><div class="label">${prefix}含券成交</div><div class="value">${fmtAmount(selG)}</div><div class="meta">观察周期内</div></div>
      <div class="kpi"><div class="label">${prefix}含券ROI</div><div class="value">${selS ? fmtRoi(selG / selS) : '—'}</div><div class="meta">含券成交 / 消耗</div></div>
      <div class="kpi"><div class="label">消耗份额</div><div class="value">${totalS ? fmtPct(selS / totalS) : '—'}</div><div class="meta">${shareMeta}</div></div>`;
    const maxV = Math.max(1, ...groups.map(g => Math.max(g.s, g.g)));
    $('insBrandBars').innerHTML = groups.map(g => {
      const h1 = Math.max(g.s / maxV * 100, g.s > 0 ? 1.5 : 0), h2 = Math.max(g.g / maxV * 100, g.g > 0 ? 1.5 : 0);
      return `<div class="est-month-group"><span style="height:${h1}%" title="${g.key} 消耗 ${fmtAmount(g.s)}"></span><span style="height:${h2}%" title="${g.key} 含券 ${fmtAmount(g.g)}"></span></div>`;
    }).join('') || '<span class="hint">暂无趋势数据</span>';
    const step = Math.max(1, Math.ceil(groups.length / 8));
    $('insBrandLabels').innerHTML = groups.map((g, i) => `<span>${i % step === 0 || i === groups.length - 1 ? esc(g.label) : ''}</span>`).join('');
  }

  function selectBrand(id) {
    const sid = String(id);
    if (!brandIndexById.has(sid)) return;
    selectedBrandId = sid;
    $('insBrand').value = sid;
    matPage = 1;
    renderTrend();
    loadBrandMaterials();
  }

  function loadBrandMaterials() {
    const id = String(selectedBrandId || '');
    if (!id) return;
    if (matCache.has(id)) {
      matBrandId = id; matBrandData = matCache.get(id); matLoading = false; matFailedId = null; renderMaterials(); return;
    }
    if (matLoading && matBrandId === id) return;
    matBrandId = id; matBrandData = null; matFailedId = null; matLoading = true;
    const token = ++matToken;
    window.INDUSTRY_MATERIALS = null;
    renderMaterials();
    const s = document.createElement('script');
    s.src = 'material_index/' + encodeURIComponent(id) + '.js';
    s.onload = () => {
      if (token !== matToken) return;
      matLoading = false;
      const d = window.INDUSTRY_MATERIALS;
      if (d && String(d.brand_id) === id) { matBrandData = d; matCache.set(id, d); matFailedId = null; }
      else { matBrandData = null; matFailedId = id; }
      renderMaterials();
    };
    s.onerror = () => { if (token !== matToken) return; matLoading = false; matBrandData = null; matFailedId = id; renderMaterials(); };
    document.head.appendChild(s);
  }

  function personaText(meta) {
    const tag = (mask, labels) => labels.filter((_, i) => mask & (1 << i)).join('、') || '—';
    return `<span>年龄：${tag(meta[3], dims.labels.age)}</span><span>性别：${tag(meta[4], dims.labels.gender)}</span><span>八大人群：${tag(meta[5], dims.labels.eight)}</span><span>美妆心智：${tag(meta[6], dims.labels.industry)}</span>`;
  }
  function maskMatches(mask, labels, q) {
    if (!q) return true;
    const ql = q.toLowerCase();
    return labels.some((x, i) => (mask & (1 << i)) && x.toLowerCase().includes(ql));
  }

  function renderMaterials() {
    const body = $('insMatBody'), note = $('insMatNote'), info = $('insMatInfo'), pageInfo = $('insMatPageInfo');
    if (!body) return;
    const bi = brandIndexById.get(String(selectedBrandId));
    const brandName = bi == null ? '' : brands[bi][1];
    if (matLoading || !matBrandData) {
      note.textContent = matLoading ? '素材明细加载中…' : `${brandName} · 暂无素材级估算`;
      info.textContent = '';
      body.innerHTML = `<tr><td colspan="14" class="empty">${matLoading ? '加载中…' : '该品牌当前没有可用的素材级估算数据'}</td></tr>`;
      pageInfo.textContent = '—'; $('insMatPrev').disabled = true; $('insMatNext').disabled = true;
      return;
    }
    const monthSet = new Set();
    for (let i = rangeS; i <= rangeE; i++) monthSet.add(dates[i].slice(0, 7));
    const typeQ = matTypeFilter.toLowerCase();
    const aggs = new Map();
    for (const r of matBrandData.rows) {
      if (!monthSet.has(matMonths[r[0]])) continue;
      const meta = matBrandData.materials[r[1]];
      if (!meta) continue;
      const typeLabel = dims.labels.type[meta[2]] || '';
      if (typeQ && !typeLabel.toLowerCase().includes(typeQ)) continue;
      if (!maskMatches(meta[3], dims.labels.age, matAgeFilter)) continue;
      if (!maskMatches(meta[5], dims.labels.eight, matEightFilter)) continue;
      if (!maskMatches(meta[6], dims.labels.industry, matIndustryFilter)) continue;
      let a = aggs.get(r[1]);
      if (!a) { a = { exp: 0, spend: 0, coupon: 0, ctr: 0, cvr: 0, pvr: 0, play3: 0, playOver: 0 }; aggs.set(r[1], a); }
      a.exp += r[2]; a.spend += r[3]; a.coupon += r[4]; a.ctr += r[5]; a.cvr += r[6]; a.pvr += r[7]; a.play3 += r[8]; a.playOver += r[9];
    }
    const list = [...aggs.entries()].map(([id, a]) => ({ id, meta: matBrandData.materials[id], ...a })).sort((a, b) => b.spend - a.spend).slice(0, 50);
    note.textContent = `${brandName} · ${dates[rangeS]} 至 ${dates[rangeE]} · 按覆盖月份估算${(matTypeFilter || matAgeFilter || matEightFilter || matIndustryFilter) ? ' · 在品牌月度TOP50候选内筛选' : ''}`;
    info.textContent = '品牌月度TOP50候选';
    const pages = Math.max(1, Math.ceil(list.length / matPageSize));
    if (matPage > pages) matPage = pages;
    const start = (matPage - 1) * matPageSize;
    const pageRows = list.slice(start, start + matPageSize);
    const typeName = i => dims.labels.type[i] || '—';
    body.innerHTML = pageRows.map((x, i) => {
      const m = x.meta; const uri = m[1] || '';
      const link = uri ? `https://yuntu.oceanengine.com/yuntu_brand/ecom/content/shared/video_previewer?aadvid=1703060929582087&code=${encodeURIComponent(uri)}` : '#';
      return `<tr><td class="num">${start + i + 1}</td><td class="mat-id">${esc(x.id)}</td><td class="mat-title"><a class="title-link" href="${link}" target="_blank" rel="noopener">${esc(m[0] || '（无标题）')}</a></td><td>${esc(typeName(m[2]))}</td><td class="mat-tags">${personaText(m)}</td><td class="num">${fmtAmount(x.exp)}</td><td class="num">${fmtAmount(x.spend)}</td><td class="num">${fmtAmount(x.coupon)}</td><td class="num">${x.spend ? fmtRoi(x.coupon / x.spend) : '—'}</td><td class="num">${x.exp ? fmtPct(x.ctr / x.exp) : '—'}</td><td class="num">${x.exp ? fmtPct(x.cvr / x.exp) : '—'}</td><td class="num">${x.exp ? fmtPct(x.pvr / x.exp) : '—'}</td><td class="num">${x.exp ? fmtPct(x.play3 / x.exp) : '—'}</td><td class="num">${x.exp ? fmtPct(x.playOver / x.exp) : '—'}</td></tr>`;
    }).join('') || '<tr><td colspan="14" class="empty">当前筛选下没有 TOP50 素材</td></tr>';
    pageInfo.textContent = `第 ${matPage} / ${pages} 页 · 共 ${list.length} 条`;
    $('insMatPrev').disabled = matPage <= 1; $('insMatNext').disabled = matPage >= pages;
  }

  function renderDimensionTable() {
    const s = rangeS, e = rangeE;
    const head = $('insDimHead'), body = $('insDimBody');
    $('insPersonaTabs').hidden = selectedDim !== 'persona';
    document.querySelectorAll('.ins-dim-btn').forEach(b => b.classList.toggle('active', b.dataset.dim === selectedDim));
    document.querySelectorAll('.ins-sub-btn').forEach(b => b.classList.toggle('active', b.dataset.persona === selectedPersona));

    if (selectedDim === 'brand') {
      const agg = aggregateBrands(s, e);
      const total = agg.reduce((a, x) => a + x.s, 0);
      const list = brands.map((b, i) => ({ id: b[0], name: b[1], s: agg[i].s, g: agg[i].g })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 30);
      $('insDimTitle').textContent = '分品牌';
      $('insDimNote').textContent = '按消耗排序 · TOP30 · 点击品牌切换趋势';
      head.innerHTML = '<tr><th>品牌</th><th>投放消耗</th><th>份额</th><th>含券成交</th><th>含券ROI</th></tr>';
      body.innerHTML = list.map(x => `<tr data-brand="${esc(x.id)}" style="cursor:pointer"><td><b>${esc(x.name)}</b></td><td class="num">${fmtAmount(x.s)}</td><td class="num">${total ? fmtPct(x.s / total) : '—'}</td><td class="num">${fmtAmount(x.g)}</td><td class="num">${x.s ? fmtRoi(x.g / x.s) : '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">该周期暂无品牌数据</td></tr>';
      return;
    }
    let key = selectedDim;
    if (selectedDim === 'persona') key = selectedPersona;
    const code = DIM_CODE[key];
    const labels = dims.labels[key] || [];
    const agg = labels.map(() => new Float64Array(8));
    for (const r of dimRows) {
      if (r[1] !== code || r[0] < s || r[0] > e) continue;
      const a = agg[r[2]]; a[0] += r[3]; a[1] += r[4]; a[2] += r[5]; a[3] += r[6]; a[4] += r[7]; a[5] += r[8]; a[6] += r[9]; a[7] += r[10];
    }
    const total = agg.reduce((x, a) => x + a[1], 0);
    const list = labels.map((label, i) => {
      const a = agg[i]; const exp = a[0];
      return { label, s: a[1], g: a[2], share: total ? a[1] / total : null, roi: a[1] ? a[2] / a[1] : null, ctr: exp ? a[3] / exp : null, cvr: exp ? a[4] / exp : null, pvr: exp ? a[5] / exp : null, play3: exp ? a[6] / exp : null, playOver: exp ? a[7] / exp : null };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    let title = DIM_TITLE[selectedDim] || '';
    if (selectedDim === 'persona') title = `分人群 · ${PERSONA_TITLE[selectedPersona]}`;
    $('insDimTitle').textContent = title;
    $('insDimNote').textContent = selectedDim === 'cat' ? '标题关键词探索归类 · 未明确到三级归入父类/其他' : selectedDim === 'type' ? '标题关键词探索分类 · 未识别归入其他' : '素材人群标签；金额与曝光按标签均分';
    head.innerHTML = '<tr><th>标签</th><th>投放消耗</th><th>份额</th><th>含券成交</th><th>含券ROI</th><th>CTR</th><th>CVR</th><th>PVR</th><th>3S完播率</th><th>完播率</th></tr>';
    body.innerHTML = list.map(x => `<tr><td><b>${esc(x.label)}</b></td><td class="num">${fmtAmount(x.s)}</td><td class="num">${x.share == null ? '—' : fmtPct(x.share)}</td><td class="num">${fmtAmount(x.g)}</td><td class="num">${x.roi == null ? '—' : fmtRoi(x.roi)}</td><td class="num">${fmtPct(x.ctr)}</td><td class="num">${fmtPct(x.cvr)}</td><td class="num">${fmtPct(x.pvr)}</td><td class="num">${fmtPct(x.play3)}</td><td class="num">${fmtPct(x.playOver)}</td></tr>`).join('') || '<tr><td colspan="10" class="empty">该周期暂无维度数据</td></tr>';
  }

  function renderInsights() {
    if (!loaded) return;
    clampRange();
    $('insRangeLabel').textContent = `${dates[rangeS]} 至 ${dates[rangeE]} · ${rangeE - rangeS + 1}天`;
    renderTrend();
    renderDimensionTable();
    renderMaterials();
  }

  function loadInsights() {
    if (loaded) { renderInsights(); return; }
    const ready = data ? Promise.resolve(data) : loadData();
    const readyDims = dims ? Promise.resolve(dims) : loadDims();
    Promise.all([ready, readyDims]).then(([d, dd]) => { if (!loaded) initInsights(d, dd); else renderInsights(); }).catch(() => {
      const body = $('insDimBody'); if (body) body.innerHTML = '<tr><td colspan="10" class="empty">行业洞察数据加载失败</td></tr>';
    });
  }

  document.querySelectorAll('.view-tab').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  if ($('pageTitle')) setHeader('t3');
})();
