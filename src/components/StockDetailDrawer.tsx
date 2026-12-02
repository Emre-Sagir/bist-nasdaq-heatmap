"use client";

import React, { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import {
  BarChart3,
  Clock,
  FileText,
  Newspaper,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  formatMarketCap,
  formatPercent,
  formatPrice,
  formatVolume,
  getChangeBadgeClass,
} from "@/lib/formatters";
import { NewsCategory, Stock } from "@/types/market";

interface StockDetailDrawerProps {
  stock: Stock | null;
  onClose: () => void;
}

function getNewsCategoryBadge(category: NewsCategory) {
  switch (category) {
    case "KAP":
      return {
        label: "KAP Bildirimi",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      };
    case "EARNINGS":
      return {
        label: "Bilanço / Finansal",
        className: "bg-sky-500/15 text-sky-300 border-sky-500/30",
      };
    case "ANALYST":
      return {
        label: "Analist Raporu",
        className: "bg-violet-500/15 text-violet-300 border-violet-500/30",
      };
    default:
      return {
        label: "Borsa Haberi",
        className: "bg-slate-500/15 text-slate-300 border-slate-500/30",
      };
  }
}

export function StockDetailDrawer({ stock, onClose }: StockDetailDrawerProps) {
  const { isFavorite, toggleFavorite } = useAuth();
  const [timeframe, setTimeframe] = useState<"1D" | "1W">("1D");
  const miniChartRef = useRef<HTMLDivElement | null>(null);
  const miniChartInstance = useRef<echarts.ECharts | null>(null);

  // ESC tuşu ile paneli kapat
  useEffect(() => {
    if (!stock) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stock, onClose]);

  // Mini Fiyat Grafiği (ECharts Line/Area)
  useEffect(() => {
    if (!stock || !miniChartRef.current) return;

    if (!miniChartInstance.current) {
      miniChartInstance.current = echarts.init(miniChartRef.current);
    }

    const chart = miniChartInstance.current;
    const seriesPoints =
      timeframe === "1D" ? stock.intradaySeries : stock.weeklySeries;
    const isPositive =
      seriesPoints.length >= 2
        ? seriesPoints[seriesPoints.length - 1].price >= seriesPoints[0].price
        : stock.changePercent >= 0;

    const lineColor = isPositive ? "#10b981" : "#f43f5e";
    const areaTop = isPositive
      ? "rgba(16, 185, 129, 0.28)"
      : "rgba(244, 63, 94, 0.28)";
    const areaBottom = isPositive
      ? "rgba(16, 185, 129, 0.01)"
      : "rgba(244, 63, 94, 0.01)";

    chart.setOption({
      backgroundColor: "transparent",
      grid: { left: 10, right: 24, top: 14, bottom: 22, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0f1623",
        borderColor: "#1f2a3d",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = params as Array<{ axisValueLabel: string; value: number }>;
          if (!arr?.length) return "";
          return `<div style="font-family:monospace;">
            <div style="color:#94a3b8;font-size:11px;">${arr[0].axisValueLabel}</div>
            <div style="font-weight:700;">${formatPrice(arr[0].value, stock.currency)}</div>
          </div>`;
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: seriesPoints.map((p) => p.label),
        axisLine: { lineStyle: { color: "#1f2a3d" } },
        axisLabel: { color: "#64748b", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#161f30", type: "dashed" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 10,
          formatter: (val: number) => val.toFixed(0),
        },
      },
      series: [
        {
          type: "line",
          data: seriesPoints.map((p) => p.price),
          smooth: 0.25,
          showSymbol: false,
          lineStyle: { color: lineColor, width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: areaTop },
              { offset: 1, color: areaBottom },
            ]),
          },
        },
      ],
    });

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
    });
    resizeObserver.observe(miniChartRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [stock, timeframe]);

  useEffect(() => {
    if (!stock && miniChartInstance.current) {
      miniChartInstance.current.dispose();
      miniChartInstance.current = null;
    }
  }, [stock]);

  if (!stock) return null;

  const favorited = isFavorite(stock.market, stock.ticker);
  const isUp = stock.changePercent > 0.15;
  const isDown = stock.changePercent < -0.15;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${stock.ticker} hisse detayları`}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l border-terminal-border bg-terminal-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Üst Kısım: Hisse Başlığı, Fiyat, Değişim & Favori Butonu */}
        <div className="border-b border-terminal-border bg-terminal-bg/70 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold tracking-wide text-slate-200">
                  {stock.market === "BIST100" ? "BIST 100" : "NASDAQ 100"}
                </span>
                <span className="rounded-md border border-terminal-border bg-terminal-surface px-2 py-0.5 text-xs text-terminal-muted">
                  {stock.sector}
                </span>
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
                {stock.ticker}
              </h2>
              <p className="text-sm text-slate-300">{stock.name}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleFavorite(stock.market, stock.ticker)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                  favorited
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                    : "border-terminal-border bg-terminal-surface text-slate-300 hover:border-amber-400/40 hover:text-amber-300"
                }`}
              >
                <Star
                  className={`h-4 w-4 ${
                    favorited ? "fill-amber-400 text-amber-400" : ""
                  }`}
                />
                <span>{favorited ? "Favorilerde" : "Favorilere Ekle"}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-terminal-border bg-terminal-surface p-2 text-slate-400 transition-colors hover:text-white"
                aria-label="Paneli kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-white">
              {formatPrice(stock.price, stock.currency)}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold ${getChangeBadgeClass(
                stock.changePercent
              )}`}
            >
              {isUp && <TrendingUp className="h-4 w-4" />}
              {isDown && <TrendingDown className="h-4 w-4" />}
              {formatPercent(stock.changePercent)} (
              {stock.changeAmount >= 0 ? "+" : ""}
              {stock.changeAmount.toFixed(2)})
            </span>
          </div>
        </div>

        {/* Kaydırılabilir Gövde */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Orta Kısım: Mini Fiyat Grafiği */}
          <section className="rounded-xl border border-terminal-border bg-terminal-bg/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                <span>Fiyat Performansı</span>
              </div>
              <div className="inline-flex rounded-lg border border-terminal-border bg-terminal-surface p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTimeframe("1D")}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    timeframe === "1D"
                      ? "bg-slate-700 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Günlük (1G)
                </button>
                <button
                  type="button"
                  onClick={() => setTimeframe("1W")}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    timeframe === "1W"
                      ? "bg-slate-700 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Haftalık (1H)
                </button>
              </div>
            </div>
            <div ref={miniChartRef} className="h-44 w-full" />
          </section>

          {/* Orta Kısım: Temel Piyasa Verileri */}
          <section className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-terminal-border bg-terminal-bg/60 p-3.5">
              <p className="text-[11px] font-medium text-terminal-muted">
                İşlem Hacmi
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-100 sm:text-base">
                {formatVolume(stock.volumeMillions, stock.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-terminal-border bg-terminal-bg/60 p-3.5">
              <p className="text-[11px] font-medium text-terminal-muted">
                Piyasa Değeri
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-100 sm:text-base">
                {formatMarketCap(stock.marketCapBillions, stock.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-terminal-border bg-terminal-bg/60 p-3.5">
              <p className="text-[11px] font-medium text-terminal-muted">
                F/K Oranı
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-100 sm:text-base">
                {stock.peRatio !== null ? `${stock.peRatio.toFixed(1)}x` : "A/D"}
              </p>
            </div>
          </section>

          {/* Alt Kısım: Son Borsa Haberleri, KAP Bildirimleri & Gelişmeler */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                {stock.market === "BIST100" ? (
                  <FileText className="h-4 w-4 text-amber-400" />
                ) : (
                  <Newspaper className="h-4 w-4 text-sky-400" />
                )}
                <span>
                  {stock.market === "BIST100"
                    ? "Son Haberler & KAP Bildirimleri"
                    : "Son Borsa Haberleri & Gelişmeler"}
                </span>
              </h3>
              <span className="text-xs text-terminal-muted">
                Kronolojik Akış
              </span>
            </div>

            <div className="space-y-3">
              {stock.news.map((item) => {
                const badge = getNewsCategoryBadge(item.category);
                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-terminal-border bg-terminal-bg/70 p-4 transition-colors hover:border-slate-700"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-terminal-muted">
                        <Clock className="h-3 w-3" />
                        {item.publishedAt}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold leading-snug text-slate-100">
                      {item.title}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {item.summary}
                    </p>
                    <div className="mt-2.5 text-[11px] font-medium text-slate-500">
                      Kaynak: <span className="text-slate-300">{item.source}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
