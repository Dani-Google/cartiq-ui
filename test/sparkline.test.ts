import { describe, expect, it } from 'vitest';
import { sparkline } from '../src/lib/sparkline';

describe('sparkline', () => {
  it('has no paths or marker without readings', () => {
    expect(sparkline([], 108, 48, 0, 100)).toEqual({
      line: '', area: '', min: 0, max: 0, last: null, points: [],
    });
  });

  it('centres one reading vertically without extending it across the window', () => {
    const chart = sparkline([{ t: 75, value: 125 }], 108, 48, 0, 100);
    expect(chart.line).toBe('M79,24');
    expect(chart.last).toEqual({ x: 79, y: 24 });
    expect(chart.min).toBe(125);
    expect(chart.max).toBe(125);
  });

  it('keeps a flat series at mid-height and steps in time order', () => {
    const series = [{ t: 100, value: 90 }, { t: 0, value: 90 }];
    const chart = sparkline(series, 108, 48, 0, 100);
    expect(chart.line).toBe('M4,24 H104 V24');
    expect(series[0]!.t).toBe(100);
  });

  it('leaves the days before the first price blank in both the line and the fill', () => {
    const day = 86_400;
    const chart = sparkline([{ t: 2 * day, value: 120 }, { t: 4 * day, value: 150 }], 108, 48, 0, 4 * day);
    expect(chart.line).toBe('M54,44 H104 V4');
    expect(chart.area).toBe('M54,44 H104 V4 V44 H54 Z');
    expect(chart.min).toBe(120);
    expect(chart.max).toBe(150);
  });

  it('carries an earlier price to the left edge and keeps the next step at its own time', () => {
    const chart = sparkline(
      [{ t: 90, value: 10 }, { t: 150, value: 20 }],
      120, 60, 100, 200, 10,
    );
    expect(chart.line).toBe('M10,50 H60 V10');
    expect(chart.points[0]).toEqual({ t: 90, value: 10, x: 10, y: 50 });
    expect(chart.points[1]!.x).toBe(60);
    expect(chart.min).toBe(10);
  });

  it('clamps a later reading to the right edge without changing its tooltip or the maximum', () => {
    const chart = sparkline(
      [{ t: 150, value: 20 }, { t: 210, value: 30 }],
      120, 60, 100, 200, 10,
    );
    expect(chart.points[1]).toEqual({ t: 210, value: 30, x: 110, y: 10 });
    expect(chart.last).toEqual({ x: 110, y: 10 });
    expect(chart.max).toBe(30);
  });
});
