import { MOCK_STOCKS_BY_MARKET } from "@/data/mockStocks";
import { IndexSummary, MarketIndex, Stock } from "@/types/market";

/**
 * Modüler Veri Sağlayıcı Arayüzü
 * Gelecekte Yahoo Finance, Finnhub veya Matriks/KAP API sağlayıcılarına
 * yalnızca bu arayüzü implemente eden yeni bir sınıf yazarak geçilebilir.
 */
export interface IMarketDataProvider {
  readonly providerName: string;
  getStocksByMarket(market: MarketIndex): Promise<Stock[]>;
  getIndexSummary(market: MarketIndex): Promise<IndexSummary>;
  getStockDetail(market: MarketIndex, ticker: string): Promise<Stock | null>;
}

class MockMarketDataProvider implements IMarketDataProvider {
  public readonly providerName = "MockMarketProvider (Canlı Simülasyon)";

  async getStocksByMarket(market: MarketIndex): Promise<Stock[]> {
    return MOCK_STOCKS_BY_MARKET[market] ?? [];
  }

  async getIndexSummary(market: MarketIndex): Promise<IndexSummary> {
    const stocks = await this.getStocksByMarket(market);

    let advancers = 0;
    let decliners = 0;
    let unchanged = 0;
    let totalMarketCap = 0;
    let weightedChangeSum = 0;

    for (const s of stocks) {
      totalMarketCap += s.marketCapBillions;
      weightedChangeSum += s.changePercent * s.marketCapBillions;
      if (s.changePercent > 0.15) advancers += 1;
      else if (s.changePercent < -0.15) decliners += 1;
      else unchanged += 1;
    }

    const weightedChange =
      totalMarketCap > 0 ? weightedChangeSum / totalMarketCap : 0;

    return {
      market,
      label: market === "BIST100" ? "BIST 100" : "NASDAQ 100",
      value: market === "BIST100" ? 9842.65 : 21184.4,
      changePercent: Number(weightedChange.toFixed(2)),
      advancers,
      decliners,
      unchanged,
      totalMarketCapBillions: Number(totalMarketCap.toFixed(1)),
      currency: market === "BIST100" ? "TRY" : "USD",
    };
  }

  async getStockDetail(
    market: MarketIndex,
    ticker: string
  ): Promise<Stock | null> {
    const stocks = await this.getStocksByMarket(market);
    return (
      stocks.find((s) => s.ticker.toUpperCase() === ticker.toUpperCase()) ?? null
    );
  }
}

/**
 * Örnek Gerçek API Sağlayıcı İskeleti (Finnhub / Yahoo Finance entegrasyonu için hazır)
 * Aktif etmek için env anahtarlarını ekleyip activeProvider seçimini güncelleyin.
 */
// class FinnhubYahooProvider implements IMarketDataProvider {
//   public readonly providerName = "Finnhub + Yahoo Finance";
//   async getStocksByMarket(market: MarketIndex): Promise<Stock[]> { ... }
//   async getIndexSummary(market: MarketIndex): Promise<IndexSummary> { ... }
//   async getStockDetail(market: MarketIndex, ticker: string): Promise<Stock | null> { ... }
// }

const activeProvider: IMarketDataProvider = new MockMarketDataProvider();

export const marketDataService = {
  getProviderName: () => activeProvider.providerName,
  getStocksByMarket: (market: MarketIndex) =>
    activeProvider.getStocksByMarket(market),
  getIndexSummary: (market: MarketIndex) =>
    activeProvider.getIndexSummary(market),
  getStockDetail: (market: MarketIndex, ticker: string) =>
    activeProvider.getStockDetail(market, ticker),
};
