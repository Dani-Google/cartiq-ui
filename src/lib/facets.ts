// Helpers for `key=value` facet strings and the search page's URL state.

export interface Facet {
  key: string;
  value: string;
}

export function parseFacet(raw: string): Facet | null {
  const i = raw.indexOf('=');
  if (i <= 0 || i === raw.length - 1) return null;
  return { key: raw.slice(0, i), value: raw.slice(i + 1) };
}

/** "noise_cancelling" -> "Noise cancelling". */
export function humanize(key: string): string {
  const s = key.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface FacetGroup {
  key: string;
  /** Fraction of results carrying this facet, from `facet_coverage`. */
  coverage: number | null;
  values: { value: string; count: number }[];
}

/**
 * Group the facets carried by a page of hits, ordered by the response's
 * facet_coverage so the best-populated facets come first.
 */
export function groupFacets(hitFacets: string[][], coverage: [string, number][]): FacetGroup[] {
  const groups = new Map<string, Map<string, number>>();
  for (const facets of hitFacets) {
    for (const raw of new Set(facets)) {
      const f = parseFacet(raw);
      if (!f) continue;
      const values = groups.get(f.key) ?? new Map<string, number>();
      values.set(f.value, (values.get(f.value) ?? 0) + 1);
      groups.set(f.key, values);
    }
  }
  const cov = new Map(coverage);
  const keys = new Set([...groups.keys(), ...cov.keys()]);
  return [...keys]
    .map((key) => ({
      key,
      coverage: cov.get(key) ?? null,
      values: [...(groups.get(key) ?? new Map<string, number>()).entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    }))
    .sort((a, b) => (b.coverage ?? -1) - (a.coverage ?? -1) || a.key.localeCompare(b.key));
}

/**
 * Keep selected facets visible even when no hit carries them any more,
 * adding them with a count of 0. Values may contain `=`; malformed
 * selections are skipped.
 */
export function keepSelected(groups: FacetGroup[], selected: string[]): FacetGroup[] {
  for (const raw of selected) {
    const f = parseFacet(raw);
    if (!f) continue;
    const g = groups.find((x) => x.key === f.key);
    if (g && !g.values.some((v) => v.value === f.value)) g.values.push({ value: f.value, count: 0 });
    if (!g) groups.push({ key: f.key, coverage: null, values: [{ value: f.value, count: 0 }] });
  }
  return groups;
}

/** Return a copy of `url` with `key` set (or removed, for null/empty). */
export function withParam(url: URL, key: string, value: string | null): string {
  const next = new URL(url);
  if (value == null || value === '') next.searchParams.delete(key);
  else next.searchParams.set(key, value);
  return next.pathname + next.search;
}

/** Return a copy of `url` with one value of a repeated param toggled on or off. */
export function toggleParam(url: URL, key: string, value: string): string {
  const next = new URL(url);
  const current = next.searchParams.getAll(key);
  next.searchParams.delete(key);
  const keep = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  for (const v of keep) next.searchParams.append(key, v);
  return next.pathname + next.search;
}
