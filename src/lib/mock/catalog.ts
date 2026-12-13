// Fixture catalog for mock mode. Invented products, sold by invented merchants
// on example.com hosts. Prices are stored the way the API stores them: integer
// minor units of the market's reference currency (USD).

export const REFERENCE_CURRENCY = 'USD';
export const NATIVE_CURRENCY = 'SGD';
/** Reference units per native unit, as the API's `price_conversion.rate_to_reference`. */
export const RATE_TO_REFERENCE = 0.74;
export const FX_VERSION = 3;
export const FX_AS_OF = '2026-12-01';
export const EPOCH = 42;

export interface FacetDef {
  key: string;
  kind: 'Categorical' | 'MultiLabel' | 'Ordinal';
  role: 'Hard' | 'Soft';
  /** Vocabulary in declared order (the order matters for Ordinal facets). */
  values: string[];
}

export const FACETS: FacetDef[] = [
  { key: 'form', kind: 'Categorical', role: 'Hard', values: ['over-ear', 'on-ear', 'in-ear'] },
  { key: 'connectivity', kind: 'Categorical', role: 'Hard', values: ['wired', 'wireless'] },
  { key: 'noise_cancelling', kind: 'Categorical', role: 'Hard', values: ['none', 'passive', 'active'] },
  { key: 'machine_type', kind: 'Categorical', role: 'Hard', values: ['drip', 'pod', 'espresso'] },
  { key: 'size', kind: 'Ordinal', role: 'Hard', values: ['compact', 'standard', 'large'] },
  { key: 'gender', kind: 'Categorical', role: 'Hard', values: ['men', 'women', 'unisex'] },
  { key: 'room_size', kind: 'Ordinal', role: 'Hard', values: ['small', 'medium', 'large'] },
  { key: 'cushioning', kind: 'Ordinal', role: 'Soft', values: ['low', 'medium', 'high'] },
  { key: 'features', kind: 'MultiLabel', role: 'Soft', values: ['hepa', 'carbon', 'ioniser', 'app', 'milk-frother', 'grinder', 'foldable', 'waterproof', 'reflective'] },
  { key: 'color', kind: 'Categorical', role: 'Soft', values: ['black', 'white', 'silver', 'blue', 'red', 'green'] },
];

export const FACET_BY_KEY = new Map(FACETS.map((f) => [f.key, f]));

export interface CategoryDef {
  slug: string;
  name: string;
  image: string;
}

export const CATEGORIES: CategoryDef[] = [
  { slug: 'headphones', name: 'Headphones', image: '/mock/headphones.svg' },
  { slug: 'coffee-machines', name: 'Coffee machines', image: '/mock/coffee.svg' },
  { slug: 'running-shoes', name: 'Running shoes', image: '/mock/shoes.svg' },
  { slug: 'air-purifiers', name: 'Air purifiers', image: '/mock/purifier.svg' },
];

export interface MockOffer {
  merchant: string;
  /** Item price in reference minor units; null when no verified price exists. */
  price: number | null;
  shipping: number;
  in_stock: boolean;
  verified_secs_ago: number;
}

export interface MockSku {
  sku_id: string;
  title: string;
  brand: string | null;
  category: string;
  facets: string[];
  gtin: string | null;
  merchant_count: number;
  catalog_legitimacy: number;
  offers: MockOffer[];
  /** Days of price history before which nothing was observed. */
  history_known_days: number;
  /** True when the competitive set could not be determined. */
  no_competitive_set?: boolean;
}

const M1 = 'shop.example.com';
const M2 = 'store.example.com';
const M3 = 'market.example.com';

export const SKUS: MockSku[] = [
  // Headphones
  {
    sku_id: 'a1f04c7e9b2d3e10', title: 'Aurora ANC 700 Wireless Over-Ear Headphones', brand: 'Aurora', category: 'headphones',
    facets: ['form=over-ear', 'connectivity=wireless', 'noise_cancelling=active', 'color=black', 'features=foldable', 'features=app'],
    gtin: '00840268912345', merchant_count: 9, catalog_legitimacy: 0.94, history_known_days: 30,
    offers: [
      { merchant: M1, price: 27900, shipping: 0, in_stock: true, verified_secs_ago: 3_600 },
      { merchant: M2, price: 28950, shipping: 500, in_stock: true, verified_secs_ago: 14_400 },
      { merchant: M3, price: 26500, shipping: 1_200, in_stock: false, verified_secs_ago: 86_000 },
    ],
  },
  {
    sku_id: 'a1f04c7e9b2d3e11', title: 'Aurora ANC 700 Wireless Over-Ear Headphones, Silver', brand: 'Aurora', category: 'headphones',
    facets: ['form=over-ear', 'connectivity=wireless', 'noise_cancelling=active', 'color=silver', 'features=foldable', 'features=app'],
    gtin: '00840268912352', merchant_count: 6, catalog_legitimacy: 0.88, history_known_days: 21,
    offers: [{ merchant: M1, price: 28900, shipping: 0, in_stock: true, verified_secs_ago: 7_200 }],
  },
  {
    sku_id: 'b2e15d8fac3e4f21', title: 'Lumen Pods Pro True Wireless Earbuds', brand: 'Lumen', category: 'headphones',
    facets: ['form=in-ear', 'connectivity=wireless', 'noise_cancelling=active', 'color=white', 'features=waterproof'],
    gtin: '00194253398811', merchant_count: 12, catalog_legitimacy: 0.97, history_known_days: 30,
    offers: [
      { merchant: M2, price: 17900, shipping: 0, in_stock: true, verified_secs_ago: 1_800 },
      { merchant: M1, price: 18450, shipping: 0, in_stock: true, verified_secs_ago: 5_400 },
    ],
  },
  {
    sku_id: 'c3d26e90bd4f5032', title: 'Fieldnote Studio 50 Wired Monitoring Headphones', brand: 'Fieldnote', category: 'headphones',
    facets: ['form=over-ear', 'connectivity=wired', 'noise_cancelling=passive', 'color=black'],
    gtin: '04961310151208', merchant_count: 5, catalog_legitimacy: 0.81, history_known_days: 30,
    offers: [{ merchant: M3, price: 9900, shipping: 600, in_stock: true, verified_secs_ago: 40_000 }],
  },
  {
    sku_id: 'd4c37fa1ce506143', title: 'Kestrel Go On-Ear Bluetooth Headphones', brand: 'Kestrel', category: 'headphones',
    facets: ['form=on-ear', 'connectivity=wireless', 'noise_cancelling=none', 'color=blue', 'features=foldable'],
    gtin: null, merchant_count: 3, catalog_legitimacy: 0.62, history_known_days: 12,
    offers: [{ merchant: M2, price: 5490, shipping: 300, in_stock: false, verified_secs_ago: 172_800 }],
  },
  {
    sku_id: 'e5b48ab2df617254', title: 'Lumen Buds Lite Wireless Earbuds', brand: 'Lumen', category: 'headphones',
    facets: ['form=in-ear', 'connectivity=wireless', 'color=black'],
    gtin: '00194253399924', merchant_count: 7, catalog_legitimacy: 0.79, history_known_days: 30,
    offers: [{ merchant: M1, price: null, shipping: 0, in_stock: true, verified_secs_ago: 0 }],
  },
  // Coffee machines
  {
    sku_id: 'f6a59bc3e0728365', title: 'Brewhaus Barista Pro Espresso Machine with Grinder', brand: 'Brewhaus', category: 'coffee-machines',
    facets: ['machine_type=espresso', 'size=standard', 'color=silver', 'features=grinder', 'features=milk-frother'],
    gtin: '09312345678908', merchant_count: 8, catalog_legitimacy: 0.92, history_known_days: 30,
    offers: [
      { merchant: M1, price: 54900, shipping: 0, in_stock: true, verified_secs_ago: 9_000 },
      { merchant: M3, price: 52900, shipping: 2_500, in_stock: true, verified_secs_ago: 30_000 },
    ],
  },
  {
    sku_id: 'a7968cd4f1839476', title: 'Capsula Mini Pod Coffee Maker', brand: 'Capsula', category: 'coffee-machines',
    facets: ['machine_type=pod', 'size=compact', 'color=red'],
    gtin: '07630039400012', merchant_count: 10, catalog_legitimacy: 0.9, history_known_days: 30,
    offers: [{ merchant: M2, price: 8900, shipping: 0, in_stock: true, verified_secs_ago: 2_000 }],
  },
  {
    sku_id: 'b8a79de502940587', title: 'Morning Drip 12-Cup Programmable Coffee Maker', brand: 'Morning', category: 'coffee-machines',
    facets: ['machine_type=drip', 'size=large', 'color=black'],
    gtin: '00050946871234', merchant_count: 4, catalog_legitimacy: 0.71, history_known_days: 18,
    offers: [{ merchant: M3, price: 6400, shipping: 800, in_stock: true, verified_secs_ago: 60_000 }],
  },
  {
    sku_id: 'c9b80ef613a51698', title: 'Brewhaus Duo Espresso & Pod Machine', brand: 'Brewhaus', category: 'coffee-machines',
    facets: ['machine_type=espresso', 'size=compact', 'features=milk-frother'],
    gtin: null, merchant_count: 2, catalog_legitimacy: 0.55, history_known_days: 9,
    offers: [{ merchant: M1, price: 32900, shipping: 0, in_stock: false, verified_secs_ago: 250_000 }],
  },
  // Running shoes
  {
    sku_id: 'd0c91f0724b627a9', title: 'Stride Glide 4 Running Shoe, Men’s', brand: 'Stride', category: 'running-shoes',
    facets: ['gender=men', 'cushioning=high', 'color=blue', 'features=reflective'],
    gtin: '00195238123459', merchant_count: 11, catalog_legitimacy: 0.95, history_known_days: 30,
    offers: [
      { merchant: M2, price: 13900, shipping: 0, in_stock: true, verified_secs_ago: 4_000 },
      { merchant: M1, price: 12900, shipping: 700, in_stock: true, verified_secs_ago: 20_000 },
    ],
  },
  {
    sku_id: 'e1da2018350738ba', title: 'Stride Glide 4 Running Shoe, Women’s', brand: 'Stride', category: 'running-shoes',
    facets: ['gender=women', 'cushioning=high', 'color=green', 'features=reflective'],
    gtin: '00195238123466', merchant_count: 9, catalog_legitimacy: 0.93, history_known_days: 30,
    offers: [{ merchant: M2, price: 13900, shipping: 0, in_stock: true, verified_secs_ago: 4_000 }],
  },
  {
    sku_id: 'f2eb31294618490b', title: 'Tempo Racer Lightweight Road Shoe', brand: 'Tempo', category: 'running-shoes',
    facets: ['gender=unisex', 'cushioning=low', 'color=red'],
    gtin: '04059812345670', merchant_count: 6, catalog_legitimacy: 0.84, history_known_days: 30,
    offers: [{ merchant: M3, price: 11000, shipping: 500, in_stock: true, verified_secs_ago: 12_000 }],
  },
  // Air purifiers
  {
    sku_id: 'a3fc423a57295a1c', title: 'Clearleaf 300 HEPA Air Purifier', brand: 'Clearleaf', category: 'air-purifiers',
    facets: ['room_size=medium', 'features=hepa', 'features=carbon', 'features=app', 'color=white'],
    gtin: '08806091234567', merchant_count: 7, catalog_legitimacy: 0.9, history_known_days: 30,
    offers: [
      { merchant: M1, price: 19900, shipping: 0, in_stock: true, verified_secs_ago: 6_000 },
      { merchant: M2, price: 21500, shipping: 0, in_stock: true, verified_secs_ago: 8_000 },
    ],
  },
  {
    sku_id: 'b40d534b68306b2d', title: 'Clearleaf 600 Large-Room Air Purifier', brand: 'Clearleaf', category: 'air-purifiers',
    facets: ['room_size=large', 'features=hepa', 'features=carbon', 'features=app', 'features=ioniser'],
    gtin: '08806091234574', merchant_count: 5, catalog_legitimacy: 0.86, history_known_days: 30,
    offers: [{ merchant: M1, price: 34900, shipping: 0, in_stock: true, verified_secs_ago: 6_000 }],
  },
  {
    sku_id: 'c51e645c79417c3e', title: 'Breeze Desk Mini Air Purifier', brand: null, category: 'air-purifiers',
    facets: ['room_size=small', 'color=white'],
    gtin: null, merchant_count: 1, catalog_legitimacy: 0.38, history_known_days: 4,
    no_competitive_set: true,
    offers: [{ merchant: M3, price: 3900, shipping: 400, in_stock: true, verified_secs_ago: 90_000 }],
  },
];

export const SKU_BY_ID = new Map(SKUS.map((s) => [s.sku_id, s]));

export function categoryImage(slug: string): string | null {
  return CATEGORIES.find((c) => c.slug === slug)?.image ?? null;
}

/** The representative offer: the cheapest verified one, else the first. */
export function representativeOffer(sku: MockSku): MockOffer | undefined {
  const priced = sku.offers.filter((o) => o.price != null).sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  return priced[0] ?? sku.offers[0];
}
