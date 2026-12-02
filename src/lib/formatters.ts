import { CurrencyCode } from "@/types/market";

export function formatPrice(value: number, currency: CurrencyCode): string {
  const symbol = currency === "TRY" ? "₺" : "$";
  return `${symbol}${value.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatMarketCap(
  billions: number,
  currency: CurrencyCode
): string {
  const symbol = currency === "TRY" ? "₺" : "$";
  if (billions >= 1000) {
    return `${symbol}${(billions / 1000).toFixed(2)} Trilyon`;
  }
  if (billions >= 1) {
    return `${symbol}${billions.toFixed(1)} Mr`;
  }
  return `${symbol}${(billions * 1000).toFixed(0)} Mn`;
}

export function formatVolume(millions: number, currency: CurrencyCode): string {
  const symbol = currency === "TRY" ? "₺" : "$";
  if (millions >= 1000) {
    return `${symbol}${(millions / 1000).toFixed(2)} Mr`;
  }
  return `${symbol}${millions.toFixed(1)} Mn`;
}

/**
 * Günlük yüzde değişime göre Heatmap kutu rengini döndürür:
 * - Koyu yeşilden açık yeşile yükseliş
 * - Açıktan koyu kırmızıya düşüş
 * - Yatay seyir için gri
 */
export function getHeatmapTileColor(changePercent: number): string {
  if (changePercent >= 4.0) return "#14532d"; // Çok güçlü yükseliş (koyu yeşil)
  if (changePercent >= 2.2) return "#166534"; // Güçlü yükseliş
  if (changePercent >= 0.9) return "#15803d"; // Orta yükseliş
  if (changePercent > 0.15) return "#22c55e"; // Hafif yükseliş (açık yeşil)
  if (changePercent >= -0.15) return "#334155"; // Yatay seyir (nötr gri)
  if (changePercent > -0.9) return "#ef4444"; // Hafif düşüş (açık kırmızı)
  if (changePercent > -2.2) return "#dc2626"; // Orta düşüş
  if (changePercent > -4.0) return "#b91c1c"; // Güçlü düşüş
  return "#7f1d1d"; // Sert düşüş (koyu kırmızı)
}

export function getChangeBadgeClass(changePercent: number): string {
  if (changePercent > 0.15) {
    return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  }
  if (changePercent < -0.15) {
    return "bg-rose-500/15 text-rose-400 border-rose-500/30";
  }
  return "bg-slate-500/15 text-slate-300 border-slate-500/30";
}
