"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Star, TrendingDown, TrendingUp } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { Heatmap } from "@/components/Heatmap";
import { Navbar } from "@/components/Navbar";
import { StockDetailDrawer } from "@/components/StockDetailDrawer";
import { useAuth } from "@/context/AuthContext";
import {
  formatMarketCap,
  formatPercent,
  getChangeBadgeClass,
} from "@/lib/formatters";
import { marketDataService } from "@/services/marketDataService";
import { IndexSummary, MarketIndex, Stock } from "@/types/market";

export default function HomePage() {
  const { user, favorites, openAuthModal } = useAuth();

  const [activeMarket, setActiveMarket] = useState<MarketIndex>("BIST100");
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [summary, setSummary] = useState<IndexSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSector, setSelectedSector] = useState<string>("ALL");

  useEffect(() => {
    let mounted = true;
    async function fetchMarketData() {
      setLoading(true);
      const [marketStocks, marketSummary] = await Promise.all([
        marketDataService.getStocksByMarket(activeMarket),
        marketDataService.getIndexSummary(activeMarket),
      ]);
      if (!mounted) return;
      setStocks(marketStocks);
      setSummary(marketSummary);
      setSelectedSector("ALL");
      setSearchQuery("");
      setSelectedStock(null);
      setLoading(false);
    }

    void fetchMarketData();
    return () => {
      mounted = false;
    };
  }, [activeMarket]);

  // Kullanıcı çıkış yaparsa favori filtresini otomatik kapat
  useEffect(() => {
    if (!user && showFavoritesOnly) {
      setShowFavoritesOnly(false);
    }
  }, [user, showFavoritesOnly]);

  const favoriteTickersInMarket = useMemo(() => {
    return new Set(
      favorites
        .filter((f) => f.market === activeMarket)
        .map((f) => f.ticker)
    );
  }, [favorites, activeMarket]);

  const availableSectors = useMemo(() => {
    const set = new Set<string>();
    for (const stock of stocks) {
      set.add(stock.sector);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [stocks]);

  const filteredStocks = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase("tr");
    return stocks.filter((stock) => {
      if (showFavoritesOnly && !favoriteTickersInMarket.has(stock.ticker)) {
        return false;
      }
      if (selectedSector !== "ALL" && stock.sector !== selectedSector) {
        return false;
      }
      if (
        query &&
        !stock.ticker.toLocaleLowerCase("tr").includes(query) &&
        !stock.name.toLocaleLowerCase("tr").includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [
    stocks,
    showFavoritesOnly,
    favoriteTickersInMarket,
    selectedSector,
    searchQuery,
  ]);

  const handleToggleFavoritesFilter = () => {
    if (!user) {
      openAuthModal("Favori hisselerinizi filtrelemek için lütfen giriş yapın.");
      return;
    }
    setShowFavoritesOnly((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-terminal-bg text-slate-100">
      <Navbar
        activeMarket={activeMarket}
        onMarketChange={setActiveMarket}
        showFavoritesOnly={showFavoritesOnly}
        onToggleFavoritesFilter={handleToggleFavoritesFilter}
        marketFavoriteCount={favoriteTickersInMarket.size}
      />

      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6">
        {/* Endeks Özet & Kontrol Çubuğu */}
        <section className="flex flex-col gap-3 rounded-2xl border border-terminal-border bg-terminal-surface/90 p-4 lg:flex-row lg:items-center lg:justify-between">
          {summary ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-terminal-muted">
                  {summary.label} Endeksi
                </p>
                <div className="mt-0.5 flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold text-white">
                    {summary.value.toLocaleString("tr-TR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${getChangeBadgeClass(
                      summary.changePercent
                    )}`}
                  >
                    {summary.changePercent >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    {formatPercent(summary.changePercent)}
                  </span>
                </div>
              </div>

              <div className="hidden h-9 w-px bg-terminal-border sm:block" />

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-terminal-muted">Yükselen: </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {summary.advancers}
                  </span>
                </div>
                <div>
                  <span className="text-terminal-muted">Düşen: </span>
                  <span className="font-mono font-bold text-rose-400">
                    {summary.decliners}
                  </span>
                </div>
                <div>
                  <span className="text-terminal-muted">Yatay: </span>
                  <span className="font-mono font-bold text-slate-300">
                    {summary.unchanged}
                  </span>
                </div>
                <div className="hidden sm:block">
                  <span className="text-terminal-muted">Toplam Piyasa Değeri: </span>
                  <span className="font-mono font-semibold text-slate-200">
                    {formatMarketCap(
                      summary.totalMarketCapBillions,
                      summary.currency
                    )}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-12 w-64 animate-pulse rounded-lg bg-slate-800/60" />
          )}

          {/* Sağ Kontrol Araçları: Arama, Sektör Filtresi, Favori Anahtarı */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Hisse kodu veya şirket ara..."
                className="w-full rounded-xl border border-terminal-border bg-terminal-bg py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
              />
            </div>

            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              aria-label="Sektör Filtresi"
              className="rounded-xl border border-terminal-border bg-terminal-bg px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none sm:text-sm"
            >
              <option value="ALL">Tüm Sektörler ({stocks.length})</option>
              {availableSectors.map((sector) => (
                <option key={sector} value={sector}>
                  {sector}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleFavoritesFilter}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                showFavoritesOnly
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                  : "border-terminal-border bg-terminal-bg text-slate-300 hover:border-slate-600"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  showFavoritesOnly
                    ? "fill-amber-400 text-amber-400"
                    : "text-amber-400"
                }`}
              />
              <span>Sadece Favorilerimi Göster</span>
            </button>
          </div>
        </section>

        {/* Ana Heatmap Görünümü */}
        {loading ? (
          <div className="flex h-[620px] items-center justify-center rounded-2xl border border-terminal-border bg-terminal-surface">
            <div className="text-center">
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
              <p className="text-sm text-terminal-muted">
                {activeMarket === "BIST100" ? "BIST 100" : "NASDAQ 100"} ısı
                haritası yükleniyor...
              </p>
            </div>
          </div>
        ) : (
          <Heatmap
            stocks={filteredStocks}
            favoriteTickers={favoriteTickersInMarket}
            onSelectStock={setSelectedStock}
            showFavoritesOnly={showFavoritesOnly}
            onResetFavoritesFilter={() => setShowFavoritesOnly(false)}
          />
        )}

        {/* Alt Bilgi */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] text-terminal-muted">
          <span>
            Veri Katmanı: <strong className="text-slate-300">{marketDataService.getProviderName()}</strong>
          </span>
          <span>
            Gösterilen Hisse: <strong className="font-mono text-slate-300">{filteredStocks.length}</strong> / {stocks.length}
          </span>
        </footer>
      </main>

      {/* Sağdan Açılan Hisse Detay & Haberler Paneli */}
      <StockDetailDrawer
        stock={selectedStock}
        onClose={() => setSelectedStock(null)}
      />

      {/* Giriş / Kayıt Modalı */}
      <AuthModal />
    </div>
  );
}
