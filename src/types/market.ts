export type MarketIndex = "BIST100" | "NASDAQ100";

export type CurrencyCode = "TRY" | "USD";

export type NewsCategory = "KAP" | "NEWS" | "EARNINGS" | "ANALYST";

export interface PricePoint {
  label: string;
  price: number;
}

export interface StockNewsItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string; // Örn: "11:24" veya "Dün 17:45"
  summary: string;
  category: NewsCategory;
  sentiment?: "positive" | "negative" | "neutral";
}

export interface Stock {
  ticker: string;
  name: string;
  market: MarketIndex;
  sector: string;
  currency: CurrencyCode;
  price: number;
  changePercent: number;
  changeAmount: number;
  /** Piyasa değeri (Milyar cinsinden: BIST için Milyar TL, NASDAQ için Milyar USD) */
  marketCapBillions: number;
  /** İşlem hacmi (Milyon TL veya Milyon USD) */
  volumeMillions: number;
  /** Fiyat / Kazanç oranı (F/K - P/E) */
  peRatio: number | null;
  /** Gün içi ve haftalık mini grafik verileri */
  intradaySeries: PricePoint[];
  weeklySeries: PricePoint[];
  /** Son borsa haberleri ve KAP bildirimleri */
  news: StockNewsItem[];
}

export interface IndexSummary {
  market: MarketIndex;
  label: string;
  value: number;
  changePercent: number;
  advancers: number;
  decliners: number;
  unchanged: number;
  totalMarketCapBillions: number;
  currency: CurrencyCode;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  provider: "email" | "google";
  avatarUrl?: string;
}

export interface FavoriteRecord {
  market: MarketIndex;
  ticker: string;
  createdAt: string;
}
