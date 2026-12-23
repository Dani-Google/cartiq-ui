// Geometry for a dependency-free inline SVG sparkline.

export interface Point {
  /** Unix seconds. */
  t: number;
  value: number;
}

export interface Sparkline {
  /** SVG path `d` for the line. */
  line: string;
  /** SVG path `d` for the filled area under the line. */
  area: string;
  min: number;
  max: number;
  last: { x: number; y: number } | null;
  /** Points in SVG coordinates, for markers and tooltips. */
  points: { x: number; y: number; t: number; value: number }[];
}

/**
 * Lay a series out in a `width` x `height` box. `from`/`to` fix the x-axis to
 * the requested window, so days before the first reading stay empty rather
 * than being stretched over.
 */
export function sparkline(series: Point[], width: number, height: number, from: number, to: number, pad = 4): Sparkline {
  const pts = [...series].sort((a, b) => a.t - b.t);
  if (pts.length === 0) return { line: '', area: '', min: 0, max: 0, last: null, points: [] };
  const values = pts.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const tSpan = to - from || 1;
  const x = (t: number) => {
    const fraction = Math.max(0, Math.min(1, (t - from) / tSpan));
    return pad + fraction * (width - 2 * pad);
  };
  const y = (v: number) => (max === min ? height / 2 : pad + (1 - (v - min) / span) * (height - 2 * pad));
  const points = pts.map((p) => ({ x: round(x(p.t)), y: round(y(p.value)), t: p.t, value: p.value }));
  // Step line: a daily close holds until the next reading.
  let line = `M${points[0]!.x},${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    line += ` H${p.x} V${p.y}`;
  }
  const first = points[0]!;
  const lastPt = points[points.length - 1]!;
  const area = `${line} V${height - pad} H${first.x} Z`;
  return { line, area, min, max, last: { x: lastPt.x, y: lastPt.y }, points };
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
