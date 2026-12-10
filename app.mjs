import {parseMap, compare, demoMaps, MapError} from './analysis.mjs';
import {translate, getLanguage, setLanguage} from './i18n.mjs';

let language = getLanguage();
const t = (key, values) => translate(language, key, values);
const locale = () => language === 'tr' ? 'tr-TR' : 'en-US';
const $ = id => document.getElementById(id);
const slots = [...document.querySelectorAll('.file-card')];
const views = [...document.querySelectorAll('[data-view]')];
const presets = [...document.querySelectorAll('[data-tol]')];
const files = [null, null];
const reads = [0, 0];
const errors = [null, null];
const pageSize = 12;
let analysis = null;
let view = 'raw';
let page = 0;
let selected = null;
let hovered = null;
let plot = null;
let ranked = [];
let tolerance = .02;
const fmt = (n, places = 3) => n == null ? '—' : (Math.abs(n) < .5 * 10 ** -places ? 0 : n)
  .toLocaleString(locale(), {minimumFractionDigits: places, maximumFractionDigits: places});
const signed = value => (value >= .00005 ? '+' : '') + fmt(value, 4);
const coord = value => value.toLocaleString(locale(), {maximumFractionDigits: 6});
const pct = (n, of) => of ? (100 * n / of).toLocaleString(locale(), {maximumFractionDigits: 1}) + '%' : '—';
const canvas = $('map');
const ctx = canvas.getContext('2d');
const buttons = {raw: views[0], shape: views[1]};
const isOut = point => view === 'shape' ? point.shapeOut : point.out;

function showFile(index, state, error = null) {
  files[index] = state;
  errors[index] = error;
  renderFile(index);
}

function renderFile(index) {
  const slot = slots[index];
  const state = files[index];
  const error = errors[index];
  const name = state?.demo ? t(index ? 'sampleB' : 'sampleA') : state?.name;
  slot.querySelector('.filename').textContent = name ?? t('chooseFile');
  slot.querySelector('.filename').title = name ?? '';
  const m = state?.map;
  slot.querySelector('.fileinfo').textContent = m
    ? t('fileInfo', {nx:m.nx, ny:m.ny, valid:m.valid, total:m.z.length, format:state.demo ? t('sample') : t(m.format)})
    : state ? t('reading') : 'Candle .map';
  slot.querySelector('.clear').hidden = !state && !error;
  const message = slot.querySelector('.file-error');
  const values = error?.values ?? {};
  const localized = error ? t(error.key, {
    ...values, label:values.label ? t(values.label, values) : ''
  }) : '';
  message.textContent = error?.filename ? `${error.filename} · ${localized}` : localized;
  message.hidden = !error;
}

async function loadFiles(items, index = 0) {
  const chosen = [...items];
  if (!chosen.length) return;
  if (chosen.length > 2) {
    errors[index] = {key:'tooManyFiles'};
    renderFile(index);
    return;
  }
  if (files.some(file => file?.demo)) {
    for (let i = 0; i < 2; i++) {
      reads[i]++;
      showFile(i, null);
    }
  }
  const tasks = chosen.map(async (file, position) => {
    const i = chosen.length === 2 ? position : index;
    const operation = ++reads[i];
    showFile(i, {name:file.name});
    try {
      if (file.size > 8 * 1024 * 1024) throw new MapError('fileSize');
      const map = parseMap(await file.text());
      if (reads[i] === operation) showFile(i, {name:file.name, map});
    } catch (error) {
      if (reads[i] === operation) {
        const message = error instanceof MapError ? error : {key:'fileReadError'};
        showFile(i, null, {key:message.key, values:message.values, filename:file.name});
      }
    }
  });
  resetComparison();
  await Promise.all(tasks);
  resetComparison();
}

function loadDemo() {
  demoMaps().forEach((text, i) => {
    reads[i]++;
    showFile(i, {map:parseMap(text), demo:true});
  });
  resetComparison();
}

function verdict(state, title, desc) {
  $('verdict').className = 'verdict ' + state;
  $('verdict-icon').textContent = state === 'warn' ? '!' : state === 'pass' ? '✓' : 'i';
  $('status-title').textContent = title;
  $('status-text').textContent = desc;
  $('mode').textContent = files.every(file => file?.demo) ? t('sampleData') : '';
}

function resetComparison() {
  selected = null;
  hovered = null;
  setView('raw', false);
  update();
}

function update(preservePage = false) {
  const value = $('tolerance').value.trim().replace(',', '.');
  const valid = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Number(value) > 0 &&
    Number(value) <= 100 && Number(value) >= .000001;
  $('tolerance').setAttribute('aria-invalid', String(!valid));
  tolerance = valid ? Number(value) : null;
  $('tolerance-help').textContent = valid
    ? t('toleranceHint', {value:coord(tolerance * 1000)})
    : t('invalidToleranceRange');
  presets.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.tol) === tolerance)));
  $('results').hidden = true;
  analysis = null;
  if (!valid) return verdict('warn', t('checkTolerance'), t('enterTolerance'));
  if (!files.every(file => file?.map)) {
    return verdict('', t('waiting'), t('waitingDescription'));
  }
  const [a,b] = files.map(file => file.map);
  analysis = compare(a,b,tolerance);
  const {stats, pairs, common, complete, sameOrigin} = analysis;
  const flags = [];
  if (!sameOrigin) flags.push(t('differentOrigin'));
  if (!complete) flags.push(t('coverage', {pairs:pairs.length, a:a.z.length, b:b.z.length}));
  if ((a.valid > 1 && a.span === 0) || (b.valid > 1 && b.span === 0)) {
    flags.push(t('constantZ'));
  }
  if (!stats) {
    verdict('warn', t('noComparable'), common
      ? [t('sharedNoPairs', {count:common}), ...flags].join(' ')
      : t('noCommon'));
  } else if (stats.over) {
    verdict('warn', t('exceeded'),
      [t('exceededDescription', {total:pairs.length, over:stats.over, tolerance:coord(tolerance)}), ...flags].join(' '));
  } else if (!complete || !sameOrigin || pairs.length < 2 || flags.length) {
    verdict('warn', t('comparedPass'),
      [pairs.length < 2 ? t('onePair') : '', ...flags].filter(Boolean).join(' '));
  } else {
    verdict('pass', t('pass'),
      t('passDescription', {count:pairs.length}));
  }
  $('results').hidden = false;
  buttons.shape.disabled = pairs.length < 2;
  if (buttons.shape.disabled && view === 'shape') setView('raw', false);
  renderMetrics();
  renderMap();
  renderTable(true, preservePage === true);
}

function renderMetrics() {
  const [a,b] = files.map(file => file.map);
  const {pairs, common, stats} = analysis;
  const unit = ' <em>mm</em>';
  $('metrics').innerHTML = [
    [t('validPairs'), pairs.length.toLocaleString(locale()), t('sharedXY', {count:common})],
    [t('max'), fmt(stats?.max, 4) + unit, t('rawMetric'), stats?.over],
    [t('rms'), fmt(stats?.rms, 4) + unit, t('rmsDescription')],
    [t('withinTolerance'), pct(pairs.length - (stats?.over ?? 0), pairs.length), stats ? t('outCount', {count:stats.over}) : t('noPairs'), stats?.over]
  ].map(([title, value, note, alert]) =>
    `<article class="metric ${alert ? 'alert' : ''}"><h3>${title}</h3><strong>${value}</strong><small>${note}</small></article>`).join('');
  const details = [
    [t('missingZAorB'), `${a.z.length - a.valid} / ${b.z.length - b.valid}`],
    [t('unmatchedXY'), `${a.z.length-common} / ${b.z.length-common}`],
    [t('zSpan'), `${fmt(a.span,4)} / ${fmt(b.span,4)} mm`],
    [t('mean'), `${stats ? signed(stats.mean) : '—'} mm`],
    [t('mae'), `${fmt(stats?.mae,4)} mm`],
    [t('p95'), `${fmt(stats?.p95,4)} mm`],
    [t('median'), `${stats ? signed(stats.offset) : '—'} mm`],
    [t('adjustedStats'), `${fmt(pairs.length > 1 ? stats?.shapeRms : null,4)} / ${fmt(pairs.length > 1 ? stats?.shapeMax : null,4)} mm`]
  ];
  $('details').innerHTML = details.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
}

function setView(next, redraw = true) {
  view = next;
  for (const [key,button] of Object.entries(buttons)) button.setAttribute('aria-pressed', String(key === view));
  if (!redraw) return;
  renderMap();
  renderTable(true);
}

function color(value, limit) {
  const amount = Math.min(1, Math.abs(value) / limit);
  const neutral = [230,237,243];
  const end = value < 0 ? [25,87,141] : [189,84,30];
  return 'rgb(' + neutral.map((n,i) => Math.round(n + (end[i]-n)*amount)).join(',') + ')';
}

function renderMap() {
  if (!analysis || $('results').hidden) return;
  const a = files[0].map;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w*dpr);
  canvas.height = Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const left = 55, top = 22, width = w - left - 15, height = h - top - 45;
  const cw = width/a.nx, ch = height/a.ny;
  plot = {left,top,width,height,cw,ch,nx:a.nx,ny:a.ny};
  const limit = Math.max(tolerance, (view === 'raw' ? analysis.stats?.max : analysis.stats?.shapeMax) ?? 0);
  const precision = limit < .001 ? 6 : 4;
  $('legend-min').textContent = '−' + fmt(limit,precision) + ' mm';
  $('legend-max').textContent = '+' + fmt(limit,precision) + ' mm';
  $('map-caption').textContent = view === 'raw'
    ? t('rawCaption')
    : t('adjustedCaption', {offset:signed(analysis.stats.offset)});
  const gap = Math.min(2, cw*.12, ch*.12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const point of analysis.points) {
    const px = left + point.i*cw;
    const py = top + (a.ny-1-point.j)*ch;
    const value = view === 'raw' ? point.raw : point.residual;
    ctx.fillStyle = value == null ? '#d3dbe4' : color(value,limit);
    ctx.fillRect(px+gap/2,py+gap/2,cw-gap,ch-gap);
    if (isOut(point) && cw >= 7 && ch >= 7) {
      ctx.strokeStyle = '#293949';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(px+2,py+2,cw-4,ch-4);
    }
    if (cw >= 54 && ch >= 23 && analysis.points.length <= 180) {
      ctx.fillStyle = value != null && Math.abs(value)/limit > .61 ? '#fff' : '#233b51';
      ctx.font = '11px ui-monospace, Consolas, monospace';
      ctx.fillText(value == null ? '—' : signed(value), px+cw/2, py+ch/2);
    }
  }
  function axisTicks(count, capacity) {
    const number = Math.max(1,Math.min(count,capacity));
    if (number === 1) return [0];
    return Array.from({length:number},(_, i) => Math.round(i*(count-1)/(number-1)));
  }
  ctx.fillStyle = '#435b72';
  ctx.font = '10px ui-monospace, Consolas, monospace';
  for (const i of axisTicks(a.nx,Math.floor(width/54))) {
    ctx.fillText(coord(a.xs[i]),left+(i+.5)*cw,top+height+12);
  }
  ctx.textAlign = 'right';
  for (const j of axisTicks(a.ny,Math.floor(height/21))) {
    ctx.fillText(coord(a.ys[j]),left-5,top+(a.ny-j-.5)*ch);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px system-ui';
  ctx.fillText('Y (mm)', 28, 12);
  ctx.fillText('X (mm)', left+width/2, h-10);
  const focus = hovered ?? selected;
  if (focus) {
    const px = left + focus.i*cw;
    const py = top + (a.ny-1-focus.j)*ch;
    ctx.strokeStyle = '#172739';
    ctx.lineWidth = 2;
    if (cw > 3 && ch > 3) ctx.strokeRect(px+1,py+1,cw-2,ch-2);
  }
  $('inspection').textContent = focus
    ? `X ${coord(focus.x)} · Y ${coord(focus.y)} mm | A ${fmt(focus.za,4)} · B ${fmt(focus.zb,4)} mm | ` +
      (focus.raw === null ? (focus.sameXY ? t('missingReading') : t('noXYInB')) :
        `ΔZ ${signed(view === 'raw' ? focus.raw : focus.residual)} mm${isOut(focus) ? ' · ' + t('out') : ''}`)
    : t('inspect');
}

function renderTable(refresh = false, preservePage = false) {
  if (!analysis) return;
  if (refresh) {
    if (!preservePage) page = 0;
    ranked = analysis.pairs.filter(p => !$('only-out').checked || isOut(p))
      .sort((a,b) => Math.abs(b[view === 'raw' ? 'raw' : 'residual']) - Math.abs(a[view === 'raw' ? 'raw' : 'residual']));
  }
  $('table-info').textContent = t('ranked', {count:ranked.length, sort:t(view === 'raw' ? 'raw' : 'adjusted')});
  $('points').innerHTML = ranked.length ? ranked.slice(page*pageSize,(page+1)*pageSize).map(p =>
    `<tr><td>${coord(p.x)}</td><td>${coord(p.y)}</td><td>${fmt(p.za,4)}</td><td>${fmt(p.zb,4)}</td><td>${signed(p.raw)}</td><td>${analysis.pairs.length > 1 ? signed(p.residual) : '—'}</td><td class="${isOut(p) ? 'flag' : ''}">${isOut(p) ? t('outside') : t('inside')}</td></tr>`).join('')
    : `<tr><td colspan="7" class="table-empty">${t('emptyTable')}</td></tr>`;
  const pages = Math.ceil(ranked.length/pageSize);
  $('pagination').hidden = pages <= 1;
  $('page-info').textContent = `${page+1} / ${pages}`;
  $('prev').disabled = !page;
  $('next').disabled = page+1 >= pages;
}

function mapPoint(event) {
  if (!plot) return null;
  const box = canvas.getBoundingClientRect();
  const x = event.clientX - box.left - plot.left;
  const y = event.clientY - box.top - plot.top;
  if (x < 0 || x >= plot.width || y < 0 || y >= plot.height || !analysis) return null;
  return analysis.points[(plot.ny-1-Math.floor(y/plot.ch))*plot.nx+Math.floor(x/plot.cw)];
}

canvas.addEventListener('pointermove', e => {
  const point = mapPoint(e);
  if (point === hovered) return;
  hovered = point;
  renderMap();
});
canvas.addEventListener('pointerleave', () => { hovered = null; renderMap(); });
canvas.addEventListener('click', e => { selected = mapPoint(e); renderMap(); });
canvas.addEventListener('keydown', e => {
  const move = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if (!move || !analysis) return;
  e.preventDefault();
  hovered = null;
  const a = files[0].map;
  const current = selected ?? {i:0,j:0};
  const i = Math.max(0,Math.min(a.nx-1,current.i+move[0]));
  const j = Math.max(0,Math.min(a.ny-1,current.j+move[1]));
  selected = analysis.points[j*a.nx+i];
  renderMap();
});
new ResizeObserver(renderMap).observe(canvas);

$('export').addEventListener('click', () => {
  const delimiter = language === 'tr' ? ';' : ',';
  const header = t('csvHeader');
  const cell = value => value == null ? '' : value.toLocaleString(locale(), {useGrouping:false, maximumFractionDigits:9});
  const rows = analysis.points.map(p => {
    const numbers = [p.x,p.y,p.za,p.zb,p.raw,analysis.pairs.length > 1 ? p.residual : null,tolerance];
    const status = p.raw === null ? (p.sameXY ? t('missingZ') : t('missingXY')) : p.out ? t('outside') : t('inside');
    const shape = analysis.pairs.length > 1 && p.raw !== null ? (p.shapeOut ? t('outside') : t('inside')) : '';
    return [...numbers.map(cell),status,shape].join(delimiter);
  });
  const url = URL.createObjectURL(new Blob(['\uFEFF'+[header,...rows].join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = t('csvFilename');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
$('tolerance').addEventListener('input',update);
$('demo').addEventListener('click',loadDemo);
$('only-out').addEventListener('change',() => renderTable(true));
$('prev').addEventListener('click',() => { page--; renderTable(); });
$('next').addEventListener('click',() => { page++; renderTable(); });
views.forEach(button => button.addEventListener('click',() => setView(button.dataset.view)));
presets.forEach(button => button.addEventListener('click',() => {
  $('tolerance').value = coord(Number(button.dataset.tol));
  update();
}));
slots.forEach((slot,index) => {
  const input = slot.querySelector('input');
  input.addEventListener('change',() => { loadFiles(input.files,index); input.value = ''; });
  slot.querySelector('.clear').addEventListener('click',() => {
    reads[index]++;
    showFile(index,null);
    resetComparison();
  });
  slot.addEventListener('dragover',e => { e.preventDefault(); slot.classList.add('drag'); });
  slot.addEventListener('dragleave',e => { if (!slot.contains(e.relatedTarget)) slot.classList.remove('drag'); });
  slot.addEventListener('drop',e => {
    e.preventDefault();
    slot.classList.remove('drag');
    loadFiles(e.dataTransfer.files,index);
  });
});
window.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
function renderLanguage() {
  document.documentElement.lang = language;
  document.querySelectorAll('[data-i18n]').forEach(node => {
    node.textContent = t(node.dataset.i18n);
  });
  for (const attribute of ['aria-label', 'title', 'content']) {
    document.querySelectorAll(`[data-i18n-${attribute}]`).forEach(node => {
      node.setAttribute(attribute, t(node.getAttribute(`data-i18n-${attribute}`)));
    });
  }
  document.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === language));
  });
  slots.forEach((_, index) => renderFile(index));
}

$('language').addEventListener('click', event => {
  const next = event.target.closest('button[data-lang]')?.dataset.lang;
  if (!next || next === language) return;
  language = next;
  setLanguage(language);
  if (tolerance !== null) $('tolerance').value = coord(tolerance);
  renderLanguage();
  update(true);
});

$('tolerance').value = fmt(tolerance);
renderLanguage();
loadDemo();
