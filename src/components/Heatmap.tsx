"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as echarts from "echarts";
import { Star } from "lucide-react";
import {
  formatMarketCap,
  formatPercent,
  formatPrice,
  getHeatmapTileColor,
} from "@/lib/formatters";
import { Stock } from "@/types/market";

interface HeatmapProps {
  stocks: Stock[];
  favoriteTickers: Set<string>;
  onSelectStock: (stock: Stock) => void;
  showFavoritesOnly: boolean;
  onResetFavoritesFilter?: () => void;
}

interface TreemapLeafNode {
  name: string;
  value: number;
  stock: Stock;
  isFav: boolean;
  itemStyle: {
    color: string;
    borderColor: string;
    borderWidth: number;
  };
}

interface TreemapSectorNode {
  name: string;
  value: number;
  children: TreemapLeafNode[];
}

export function Heatmap({
  stocks,
  favoriteTickers,
  onSelectStock,
  showFavoritesOnly,
  onResetFavoritesFilter,
}: HeatmapProps) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  const sectorTreeData = useMemo<TreemapSectorNode[]>(() => {
    const grouped = new Map<string, Stock[]>();

    for (const stock of stocks) {
      const list = grouped.get(stock.sector) ?? [];
      list.push(stock);
      grouped.set(stock.sector, list);
    }

    return Array.from(grouped.entries()).map(([sector, sectorStocks]) => {
      const totalMarketCap = sectorStocks.reduce(
        (acc, item) => acc + item.marketCapBillions,
        0
      );

      const children: TreemapLeafNode[] = sectorStocks.map((stock) => {
        const isFav = favoriteTickers.has(stock.ticker);
        return {
          name: stock.ticker,
          value: stock.marketCapBillions,
          stock,
          isFav,
          itemStyle: {
            color: getHeatmapTileColor(stock.changePercent),
            borderColor: isFav ? "#fbbf24" : "#090d16",
            borderWidth: isFav ? 2 : 1,
          },
        };
      });

      return {
        name: sector,
        value: Number(totalMarketCap.toFixed(2)),
        children,
      };
    });
  }, [stocks, favoriteTickers]);

  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || stocks.length === 0) return;

    if (!chartInstanceRef.current) {
      chartInstanceRef.current = echarts.init(container, undefined, {
        renderer: "canvas",
      });
    }

    const chart = chartInstanceRef.current;

    const option: echarts.EChartsOption = {
      backgroundColor: "#090d16",
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "rgba(15, 22, 35, 0.96)",
        borderColor: "#2b3a55",
        borderWidth: 1,
        padding: [10, 14],
        textStyle: {
          color: "#f1f5f9",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 12,
        },
        formatter: (params: unknown) => {
          const item = params as {
            data?: TreemapLeafNode | TreemapSectorNode;
            name?: string;
            value?: number;
          };
          const data = item.data;

          // Sektör başlığı hover edildiğinde
          if (!data || !("stock" in data)) {
            return `<div style="font-weight:700;color:#e2e8f0;">${item.name ?? ""}</div>
                    <div style="color:#94a3b8;font-size:11px;margin-top:2px;">Sektör Grubu</div>`;
          }

          const { stock, isFav } = data;
          const changeColor =
            stock.changePercent > 0.15
              ? "#34d399"
              : stock.changePercent < -0.15
                ? "#fb7185"
                : "#94a3b8";

          return `
            <div style="min-width:210px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px;">
                <span style="font-weight:800;font-size:14px;color:#ffffff;letter-spacing:0.02em;">
                  ${stock.ticker} ${isFav ? "★" : ""}
                </span>
                <span style="font-weight:700;font-size:13px;color:${changeColor};font-family:monospace;">
                  ${formatPercent(stock.changePercent)}
                </span>
              </div>
              <div style="color:#cbd5e1;font-size:12px;margin-bottom:8px;">
                ${stock.name}
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;border-top:1px solid #1f2a3d;padding-top:6px;font-size:11px;">
                <div>
                  <div style="color:#64748b;">Güncel Fiyat</div>
                  <div style="color:#f8fafc;font-weight:600;font-family:monospace;">${formatPrice(stock.price, stock.currency)}</div>
                </div>
                <div>
                  <div style="color:#64748b;">Piyasa Değeri</div>
                  <div style="color:#f8fafc;font-weight:600;font-family:monospace;">${formatMarketCap(stock.marketCapBillions, stock.currency)}</div>
                </div>
              </div>
              <div style="margin-top:6px;font-size:10px;color:#64748b;">
                ${stock.sector} • Detay &amp; haberler için tıklayın
              </div>
            </div>
          `;
        },
      },
      series: [
        {
          name: "Piyasa Isı Haritası",
          type: "treemap",
          top: 4,
          left: 4,
          right: 4,
          bottom: 4,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          squareRatio: 0.72,
          visualMin: 0,
          label: {
            show: true,
            position: "inside",
            formatter: (params: unknown) => {
              const item = params as {
                data?: TreemapLeafNode;
              };
              const stock = item.data?.stock;
              if (!stock) return "";
              const favPrefix = item.data?.isFav ? "★ " : "";
              return `{ticker|${favPrefix}${stock.ticker}}\n{pct|${formatPercent(stock.changePercent)}}`;
            },
            rich: {
              ticker: {
                fontSize: 12,
                fontWeight: 700,
                color: "#ffffff",
                lineHeight: 16,
                textShadowColor: "rgba(0,0,0,0.65)",
                textShadowBlur: 3,
              },
              pct: {
                fontSize: 10,
                fontWeight: 600,
                color: "rgba(255,255,255,0.92)",
                lineHeight: 14,
                fontFamily: "monospace",
                textShadowColor: "rgba(0,0,0,0.65)",
                textShadowBlur: 3,
              },
            },
          },
          labelLayout: {
            hideOverlap: true,
          },
          upperLabel: {
            show: true,
            height: 22,
            formatter: "{b}",
            color: "#cbd5e1",
            backgroundColor: "#0f172a",
            fontSize: 11,
            fontWeight: 700,
            padding: [0, 8],
          },
          itemStyle: {
            borderColor: "#090d16",
            borderWidth: 1,
            gapWidth: 1,
          },
          levels: [
            {
              itemStyle: {
                borderColor: "#090d16",
                borderWidth: 2,
                gapWidth: 3,
              },
              upperLabel: { show: false },
            },
            {
              // Sektör grubu seviyesi
              itemStyle: {
                borderColor: "#1e293b",
                borderWidth: 2,
                gapWidth: 2,
              },
              upperLabel: {
                show: true,
                height: 22,
                formatter: "{b}",
                color: "#cbd5e1",
                backgroundColor: "#0f1623",
                fontSize: 11,
                fontWeight: 700,
                padding: [0, 8],
              },
            },
            {
              // Hisse kutusu seviyesi
              itemStyle: {
                borderColor: "#090d16",
                borderWidth: 1,
                gapWidth: 1,
              },
            },
          ],
          data: sectorTreeData,
        },
      ],
    };

    chart.setOption(option, true);

    const handleClick = (params: unknown) => {
      const item = params as { data?: TreemapLeafNode | TreemapSectorNode };
      if (item.data && "stock" in item.data) {
        onSelectStock(item.data.stock);
      }
    };

    chart.off("click");
    chart.on("click", handleClick);

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.off("click", handleClick);
    };
  }, [sectorTreeData, stocks.length, onSelectStock]);

  useEffect(() => {
    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose();
        chartInstanceRef.current = null;
      }
    };
  }, []);

  if (stocks.length === 0) {
    return (
      <div className="flex h-[560px] flex-col items-center justify-center rounded-2xl border border-terminal-border bg-terminal-surface p-8 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 ring-1 ring-amber-500/30">
          <Star className="h-6 w-6 text-amber-400" />
        </div>
        <h3 className="text-base font-semibold text-slate-100">
          {showFavoritesOnly
            ? "Bu endekste henüz favori hisseniz bulunmuyor"
            : "Gösterilecek hisse bulunamadı"}
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-terminal-muted">
          {showFavoritesOnly
            ? "Isı haritasından herhangi bir hisseye tıklayıp yıldız ikonuna basarak kendi özel takip haritanızı oluşturabilirsiniz."
            : "Arama kriterinizi değiştirip tekrar deneyin."}
        </p>
        {showFavoritesOnly && onResetFavoritesFilter && (
          <button
            type="button"
            onClick={onResetFavoritesFilter}
            className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 ring-1 ring-slate-700 transition-colors hover:bg-slate-700"
          >
            Tüm Hisseleri Göster
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-terminal-border bg-terminal-bg shadow-2xl">
      {/* Treemap Kanvası */}
      <div
        ref={chartContainerRef}
        className="h-[580px] w-full cursor-pointer sm:h-[640px] lg:h-[700px]"
      />

      {/* Alt Renk Skalası & Açıklama Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border bg-terminal-surface/80 px-4 py-2.5 text-xs text-terminal-muted">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-300">Günlük Değişim:</span>
          <div className="flex items-center gap-1">
            <span className="rounded bg-[#7f1d1d] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              -4%+
            </span>
            <span className="rounded bg-[#b91c1c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              -2%
            </span>
            <span className="rounded bg-[#ef4444] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              -0.5%
            </span>
            <span className="rounded bg-[#334155] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
              0%
            </span>
            <span className="rounded bg-[#22c55e] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              +0.5%
            </span>
            <span className="rounded bg-[#15803d] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              +2%
            </span>
            <span className="rounded bg-[#14532d] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
              +4%+
            </span>
          </div>
        </div>
        <div className="text-[11px] text-slate-400">
          Kutu Büyüklüğü: <span className="text-slate-200">Piyasa Değeri</span> •
          Detay ve KAP/Borsa Haberleri için hisse kutusuna tıklayın
        </div>
      </div>
    </div>
  );
}
