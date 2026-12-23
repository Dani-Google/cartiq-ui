import { describe, expect, it } from 'vitest';
import { groupFacets, humanize, parseFacet, toggleParam, withParam } from '../src/lib/facets';

describe('parseFacet', () => {
  it('rejects malformed facets and preserves equals signs in values', () => {
    for (const raw of ['', 'brand', '=Acme', 'brand=']) {
      expect(parseFacet(raw)).toBeNull();
    }

    expect(parseFacet('query=a=b=c')).toEqual({ key: 'query', value: 'a=b=c' });
  });
});

describe('groupFacets', () => {
  it('groups valid facets, counts each value once per hit, and orders coverage and values', () => {
    const groups = groupFacets(
      [
        ['brand=Acme', 'brand=Acme', 'color=blue', 'color=red', 'department=Home', 'broken', '=bad', 'empty='],
        ['brand=Bravo', 'color=blue', 'department=Home', 'size=S'],
        ['brand=Acme', 'material=cotton', 'size=M'],
      ],
      [
        ['rating', 1],
        ['brand', 0.75],
        ['material', 0.5],
        ['color', 0],
      ],
    );

    expect(groups).toEqual([
      { key: 'rating', coverage: 1, values: [] },
      {
        key: 'brand',
        coverage: 0.75,
        values: [
          { value: 'Acme', count: 2 },
          { value: 'Bravo', count: 1 },
        ],
      },
      { key: 'material', coverage: 0.5, values: [{ value: 'cotton', count: 1 }] },
      {
        key: 'color',
        coverage: 0,
        values: [
          { value: 'blue', count: 2 },
          { value: 'red', count: 1 },
        ],
      },
      { key: 'department', coverage: null, values: [{ value: 'Home', count: 2 }] },
      {
        key: 'size',
        coverage: null,
        values: [
          { value: 'M', count: 1 },
          { value: 'S', count: 1 },
        ],
      },
    ]);
  });
});

describe('URL parameter helpers', () => {
  it('toggles one repeated value without mutating the original URL or unrelated parameters', () => {
    const url = new URL('https://cartiq.test/search?q=headphones&brand=Acme&brand=Sony&page=2');

    expect(toggleParam(url, 'brand', 'Sony')).toBe('/search?q=headphones&page=2&brand=Acme');
    expect(toggleParam(url, 'brand', 'Bose')).toBe('/search?q=headphones&page=2&brand=Acme&brand=Sony&brand=Bose');
    expect(url.href).toBe('https://cartiq.test/search?q=headphones&brand=Acme&brand=Sony&page=2');
  });

  it('removes a parameter for null without mutating the original URL', () => {
    const url = new URL('https://cartiq.test/search?q=headphones&page=2&sort=price');

    expect(withParam(url, 'page', null)).toBe('/search?q=headphones&sort=price');
    expect(url.href).toBe('https://cartiq.test/search?q=headphones&page=2&sort=price');
  });
});

describe('humanize', () => {
  it('turns facet keys into readable labels', () => {
    expect(humanize(' noise_cancelling-level ')).toBe('Noise cancelling level');
  });
});
