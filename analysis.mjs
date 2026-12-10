const maxPoints = 100000;
const xyEpsilon = 0.000001;

export class MapError extends Error {
  constructor(key, values = {}) {
    super(key);
    this.key = key;
    this.values = values;
  }
}

function number(text, label, position) {
  const token = text.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token) ||
      !Number.isFinite(Number(token))) {
    throw new MapError("invalidNumber", {label, ...position});
  }
  return Number(token);
}

export function parseMap(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  const header = lines[0]?.trim().toLowerCase() ?? '';
  const v3 = header === 'candle map v3';
  if (!v3 && (!header.includes(';') || header.startsWith('candle map'))) {
    throw new MapError("unknownFormat");
  }
  const fields = (i, lengths, label) => {
    const tokens = (lines[i] ?? '').split(';');
    if (!lengths.includes(tokens.length)) throw new MapError("invalidFields", {label});
    return tokens.map(token => number(token, label));
  };
  const [x, y, width, height] = fields(v3 ? 1 : 0, [4], 'scanArea');
  const origin = v3 ? fields(2, [2], 'referenceXY') : [0, 0];
  const [nx, ny] = fields(v3 ? 3 : 1, v3 ? [5] : [4], 'probeGrid');
  fields(v3 ? 4 : 2, [3], 'interpolation');
  if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 1 || ny < 1 ||
      nx * ny > maxPoints || width < 0 || height < 0 || (nx > 1 && !width) ||
      (ny > 1 && !height) || !Number.isFinite(x + width) || !Number.isFinite(y + height)) {
    throw new MapError("invalidGrid");
  }
  const start = v3 ? 5 : 3;
  if (lines.length > start + ny) throw new MapError("tooManyRows");
  const z = [];
  let valid = 0;
  let minimum = Infinity;
  let maximum = -Infinity;
  for (let j = 0; j < ny; j++) {
    const row = lines[start + j]?.trim();
    const cells = row ? row.split(';') : [];
    if (cells.length > nx) throw new MapError("tooManyValues", {row:j + 1});
    for (let i = 0; i < nx; i++) {
      const token = cells[i]?.trim() ?? '';
      const value = /^(?:[+-]?nan)?$/i.test(token) ? null : number(token, 'zCell', {row:j + 1, column:i + 1});
      if (value !== null) {
        if (Math.abs(value) > 1e9) throw new MapError("zRange");
        valid++;
        minimum = Math.min(minimum, value);
        maximum = Math.max(maximum, value);
      }
      z.push(value);
    }
  }
  // Candle stores rows in ascending Y and columns in ascending X. Its probe moves
  // use XY coordinates rounded to three decimal places in millimetres.
  const axis = (offset, span, count) =>
    Array.from({length: count}, (_, i) => Number((offset + (count === 1 ? 0 : span * i / (count - 1))).toFixed(3)));
  const xs = axis(x, width, nx);
  const ys = axis(y, height, ny);
  for (const coords of [xs, ys]) {
    if (coords.some((value, i) => i && value - coords[i - 1] <= 2 * xyEpsilon)) {
      throw new MapError("indistinctXY");
    }
  }
  return {nx, ny, xs, ys, z, origin, valid, span: valid ? maximum - minimum : null,
    format: v3 ? 'v3' : 'classic'};
}

function matchAxis(a, b) {
  let j = 0;
  return a.map(value => {
    while (j < b.length && b[j] < value - xyEpsilon) j++;
    return j < b.length && Math.abs(value - b[j]) <= xyEpsilon ? j : -1;
  });
}

function percentile(sorted, fraction) {
  const i = (sorted.length - 1) * fraction;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

export function compare(a, b, tolerance) {
  const xMatches = matchAxis(a.xs, b.xs);
  const yMatches = matchAxis(a.ys, b.ys);
  const points = [];
  let common = 0;
  for (let j = 0; j < a.ny; j++) {
    for (let i = 0; i < a.nx; i++) {
      const index = j * a.nx + i;
      const sameXY = xMatches[i] >= 0 && yMatches[j] >= 0;
      const za = a.z[index];
      const zb = sameXY ? b.z[yMatches[j] * b.nx + xMatches[i]] : null;
      common += Number(sameXY);
      points.push({i, j, x:a.xs[i], y:a.ys[j], za, zb, sameXY,
        raw: za !== null && zb !== null ? zb - za : null});
    }
  }
  const pairs = points.filter(point => point.raw !== null);
  const complete = pairs.length === a.z.length && pairs.length === b.z.length;
  const sameOrigin = a.origin.every((value, i) => Math.abs(value - b.origin[i]) <= xyEpsilon);
  if (!pairs.length) return {points, pairs, common, complete, sameOrigin, stats:null};
  const offset = percentile(pairs.map(p => p.raw).sort((x,y) => x-y), 0.5);
  for (const p of pairs) {
    p.residual = p.raw - offset;
    p.out = Math.abs(p.raw) - tolerance > 1e-12;
    p.shapeOut = Math.abs(p.residual) - tolerance > 1e-12;
  }
  const absolute = pairs.map(p => Math.abs(p.raw)).sort((x,y) => x-y);
  const residual = pairs.map(p => Math.abs(p.residual)).sort((x,y) => x-y);
  const average = fn => pairs.reduce((sum, p) => sum + fn(p), 0) / pairs.length;
  const stats = {offset, max: absolute.at(-1), rms: Math.sqrt(average(p => p.raw ** 2)),
    mean: average(p => p.raw), p95: percentile(absolute, .95), mae: average(p => Math.abs(p.raw)),
    over: pairs.filter(p => p.out).length, shapeOver: pairs.filter(p => p.shapeOut).length,
    shapeMax: residual.at(-1), shapeRms: Math.sqrt(average(p => p.residual ** 2))};
  return {points, pairs, common, complete, sameOrigin, stats};
}

export function demoMaps() {
  const a = [];
  const b = [];
  for (let y = 0; y < 5; y++) {
    const row = [];
    const repeat = [];
    for (let x = 0; x < 7; x++) {
      const z = Math.round(11 * Math.sin(x * .65) + 7 * y - x * y) / 1000;
      const d = (4 + (x * 19 + y * 13) % 13 - 6 + (x === 5 && y === 3 ? 34 : 0) -
        (x === 1 && y === 1 ? 28 : 0)) / 1000;
      row.push(z.toFixed(3));
      repeat.push((z + d).toFixed(3));
    }
    a.push(row.join(';'));
    b.push(repeat.join(';'));
  }
  const header = '0;0;60;40\n7;5;-1;2\n0;7;5\n';
  return [header + a.join('\n'), header + b.join('\n')];
}
