"use client";

import React from "react";
import { Activity, LogIn, LogOut, Star, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MarketIndex } from "@/types/market";

interface NavbarProps {
  activeMarket: MarketIndex;
  onMarketChange: (market: MarketIndex) => void;
  showFavoritesOnly: boolean;
  onToggleFavoritesFilter: () => void;
  marketFavoriteCount: number;
}

export function Navbar({
  activeMarket,
  onMarketChange,
  showFavoritesOnly,
  onToggleFavoritesFilter,
  marketFavoriteCount,
}: NavbarProps) {
  const { user, openAuthModal, signOut, isDemoMode } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-terminal-border bg-terminal-bg/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Sol: Logo */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
            <Activity className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-100">
                PulseMap
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400 ring-1 ring-emerald-500/25">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Canlı
              </span>
            </div>
            <p className="hidden text-xs text-terminal-muted sm:block">
              BIST &amp; NASDAQ Piyasa Isı Haritası
            </p>
          </div>
        </div>

        {/* Orta: BIST 100 / NASDAQ 100 Sekme Geçişi */}
        <nav
          aria-label="Endeks Seçimi"
          className="order-3 flex w-full items-center justify-center sm:order-2 sm:w-auto"
        >
          <div className="inline-flex w-full rounded-xl border border-terminal-border bg-terminal-surface p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => onMarketChange("BIST100")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition-all sm:flex-initial ${
                activeMarket === "BIST100"
                  ? "bg-emerald-500/20 text-emerald-300 shadow-sm ring-1 ring-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="text-xs font-bold tracking-wide">TR</span>
              <span>BIST 100</span>
            </button>
            <button
              type="button"
              onClick={() => onMarketChange("NASDAQ100")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition-all sm:flex-initial ${
                activeMarket === "NASDAQ100"
                  ? "bg-sky-500/20 text-sky-300 shadow-sm ring-1 ring-sky-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="text-xs font-bold tracking-wide">US</span>
              <span>NASDAQ 100</span>
            </button>
          </div>
        </nav>

        {/* Sağ: Giriş / Profil ve Favorilerim Filtresi */}
        <div className="order-2 flex items-center gap-2.5 sm:order-3">
          {user ? (
            <>
              <button
                type="button"
                onClick={onToggleFavoritesFilter}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  showFavoritesOnly
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                    : "border-terminal-border bg-terminal-surface text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
                title="Sadece favori hisselerimi göster"
              >
                <Star
                  className={`h-4 w-4 ${
                    showFavoritesOnly
                      ? "fill-amber-400 text-amber-400"
                      : "text-amber-400"
                  }`}
                />
                <span className="hidden md:inline">Favorilerim</span>
                <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-200">
                  {marketFavoriteCount}
                </span>
              </button>

              <div className="flex items-center gap-2 rounded-lg border border-terminal-border bg-terminal-surface px-2.5 py-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-slate-200">
                  <User className="h-3.5 w-3.5" />
                </div>
                <div className="hidden leading-tight lg:block">
                  <p className="text-xs font-semibold text-slate-200">
                    {user.fullName}
                  </p>
                  <p className="text-[10px] text-terminal-muted">
                    {isDemoMode ? "Demo Oturum" : "Supabase"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="ml-1 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-400"
                  title="Çıkış Yap"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 sm:text-sm"
            >
              <LogIn className="h-4 w-4" />
              <span>Giriş Yap / Kayıt Ol</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
