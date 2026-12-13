// Response shapes of the CartIQ market API, transcribed from its OpenAPI
// contract. Only the tools this UI calls are modelled. Every `*_minor` price
// is an integer in the minor units of the response's `price_currency`.

/** `[facet key, fraction of results carrying it]`. */
export type FacetCoverage = [string, number];

export interface PriceConversion {
  from: string;
  to: string;
  rate_to_reference: number;
  fx_version: number;
  fx_as_of?: string | null;
}

export interface Hit {
  sku_id: string;
  title: string;
  score: number;
  /** `key=value` pairs. */
  facets: string[];
  brand?: string | null;
  category?: string | null;
  image?: string | null;
  in_stock?: boolean | null;
  price_minor?: number | null;
  price_age_secs?: number | null;
}

export interface SearchResponse {
  hits: Hit[];
  total: number;
  examined: number;
  facet_coverage: FacetCoverage[];
  exhaustive: boolean;
  rejected_filters: string[];
  price_currency?: string | null;
  price_conversion?: PriceConversion | null;
}

export interface BrowseResponse {
  tag: string;
  hits: Hit[];
  total: number;
  price_currency: string;
  epoch?: number | null;
  price_conversion?: PriceConversion | null;
}

export interface Product {
  sku_id: string;
  title: string;
  facets: string[];
  images: string[];
  brand?: string | null;
  category?: string | null;
  epoch?: number | null;
  gtin?: string | null;
  merchant?: string | null;
  url?: string | null;
}

export interface Quote {
  price_minor: number;
  shipping_minor: number;
  delivered_minor: number;
  in_stock: boolean;
  verified_secs_ago: number;
  merchant?: string | null;
  url?: string | null;
}

export interface Offers {
  sku_id: string;
  price_currency: string;
  offers: Quote[];
  unquoted: number;
  note: string;
  cheapest?: number | null;
  epoch?: number | null;
  price_conversion?: PriceConversion | null;
}

export interface HistoryDay {
  /** Unix seconds at the start of the day. */
  day: number;
  price_minor: number;
  in_stock: boolean;
  observed_at: number;
}

export interface OfferHistory {
  offer: string;
  days: HistoryDay[];
  observations: number;
  coverage: { window_days: number; known_days: number };
  highest_minor?: number | null;
  lowest_minor?: number | null;
}

export interface PriceHistory {
  sku_id: string;
  price_currency: string;
  window: { from: number; to: number; days: number };
  offers: OfferHistory[];
  offers_not_read: number;
  epoch?: number | null;
  price_conversion?: PriceConversion | null;
}

export interface Alternative {
  sku_id: string;
  merchant_count: number;
  catalog_legitimacy: number;
  title?: string | null;
  brand?: string | null;
  image?: string | null;
  in_stock?: boolean | null;
  price_minor?: number | null;
  verified_secs_ago?: number | null;
}

export interface Alternatives {
  sku_id: string;
  price_currency: string;
  alternatives: Alternative[];
  reason?: string | null;
  epoch?: number | null;
  price_conversion?: PriceConversion | null;
}

export interface Cell {
  values: string[];
  unaligned: string[];
  level?: number | null;
}

export interface CompareRow {
  facet: string;
  kind: 'Categorical' | 'MultiLabel' | 'Ordinal';
  role: 'Hard' | 'Soft';
  cells: Cell[];
  differs: boolean;
  missing: string[];
}

export interface Subject {
  sku_id: string;
  title: string;
  brand?: string | null;
  image?: string | null;
}

export interface Compare {
  comparison: {
    subjects: Subject[];
    rows: CompareRow[];
    differences: string[];
    incomplete: string[];
    undeclared: string[];
    facet_coverage: FacetCoverage[];
    unaligned_keys: string[];
  };
  not_in_this_epoch: string[];
  epoch?: number | null;
}

export interface DescribeParam {
  name: string;
  kind: 'Str' | 'Int' | 'Bool' | 'StrList';
  required: boolean;
  description: string;
  default?: number | null;
  minimum?: number | null;
  maximum?: number | null;
  max_length?: number | null;
  max_terms?: number | null;
}

export interface DescribeTool {
  name: string;
  description: string;
  capability: 'search' | 'intelligence';
  params: DescribeParam[];
  input_schema: Record<string, unknown>;
}

export interface Describe {
  version: number;
  /** `[filter grammar, meaning]` pairs. */
  filters: [string, string][];
  filterable: string[];
  sortable: string[];
  tools: DescribeTool[];
  hard_facets: string[];
  soft_facets: string[];
  unavailable: string[];
  notes: string[];
}

/** The body of every refusal. */
export interface ApiErrorBody {
  code: string;
  error: string;
}
