"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { FavoriteRecord, MarketIndex, UserProfile } from "@/types/market";

interface AuthContextValue {
  user: UserProfile | null;
  favorites: FavoriteRecord[];
  isLoading: boolean;
  isDemoMode: boolean;
  authModalOpen: boolean;
  authPromptMessage: string | null;
  openAuthModal: (promptMessage?: string) => void;
  closeAuthModal: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  isFavorite: (market: MarketIndex, ticker: string) => boolean;
  toggleFavorite: (market: MarketIndex, ticker: string) => Promise<void>;
}

const DEMO_USER_KEY = "pulsemap_demo_user_v1";
const DEMO_FAVS_KEY = "pulsemap_demo_favorites_v1";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(null);
  const [pendingFavorite, setPendingFavorite] = useState<{
    market: MarketIndex;
    ticker: string;
  } | null>(null);

  const loadDemoFavorites = useCallback((userId: string) => {
    try {
      const raw = localStorage.getItem(`${DEMO_FAVS_KEY}_${userId}`);
      if (raw) {
        setFavorites(JSON.parse(raw) as FavoriteRecord[]);
      } else {
        setFavorites([]);
      }
    } catch {
      setFavorites([]);
    }
  }, []);

  const saveDemoFavorites = useCallback(
    (userId: string, next: FavoriteRecord[]) => {
      try {
        localStorage.setItem(`${DEMO_FAVS_KEY}_${userId}`, JSON.stringify(next));
      } catch {
        // Storage doluysa sessizce yoksay
      }
    },
    []
  );

  const loadSupabaseFavorites = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from("favorites")
        .select("market, ticker, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setFavorites(
          data.map((row) => ({
            market: row.market as MarketIndex,
            ticker: row.ticker as string,
            createdAt: row.created_at as string,
          }))
        );
      }
    },
    [supabase]
  );

  // Başlangıç oturum kontrolü
  useEffect(() => {
    let active = true;

    async function init() {
      if (supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (active && session?.user) {
          const u = session.user;
          const profile: UserProfile = {
            id: u.id,
            email: u.email ?? "",
            fullName:
              (u.user_metadata?.full_name as string) ||
              (u.user_metadata?.name as string) ||
              (u.email?.split("@")[0] ?? "Yatırımcı"),
            provider:
              u.app_metadata?.provider === "google" ? "google" : "email",
            avatarUrl: u.user_metadata?.avatar_url as string | undefined,
          };
          setUser(profile);
          await loadSupabaseFavorites(u.id);
        }

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, sessionData) => {
          if (!active) return;
          if (sessionData?.user) {
            const u = sessionData.user;
            setUser({
              id: u.id,
              email: u.email ?? "",
              fullName:
                (u.user_metadata?.full_name as string) ||
                (u.user_metadata?.name as string) ||
                (u.email?.split("@")[0] ?? "Yatırımcı"),
              provider:
                u.app_metadata?.provider === "google" ? "google" : "email",
              avatarUrl: u.user_metadata?.avatar_url as string | undefined,
            });
            await loadSupabaseFavorites(u.id);
          } else {
            setUser(null);
            setFavorites([]);
          }
        });

        if (active) setIsLoading(false);
        return () => {
          subscription.unsubscribe();
        };
      } else {
        // Demo Auth Modu (LocalStorage)
        try {
          const rawUser = localStorage.getItem(DEMO_USER_KEY);
          if (rawUser && active) {
            const parsed = JSON.parse(rawUser) as UserProfile;
            setUser(parsed);
            loadDemoFavorites(parsed.id);
          }
        } catch {
          // Yoksay
        }
        if (active) setIsLoading(false);
      }
      return undefined;
    }

    init();
    return () => {
      active = false;
    };
  }, [supabase, loadDemoFavorites, loadSupabaseFavorites]);

  const applyPendingFavorite = useCallback(
    async (loggedInUser: UserProfile) => {
      if (!pendingFavorite) return;
      const { market, ticker } = pendingFavorite;
      setPendingFavorite(null);

      if (supabase) {
        const { error } = await supabase.from("favorites").upsert(
          {
            user_id: loggedInUser.id,
            market,
            ticker,
          },
          { onConflict: "user_id,market,ticker" }
        );
        if (!error) {
          await loadSupabaseFavorites(loggedInUser.id);
        }
      } else {
        setFavorites((prev) => {
          const exists = prev.some(
            (f) => f.market === market && f.ticker === ticker
          );
          if (exists) return prev;
          const next = [
            { market, ticker, createdAt: new Date().toISOString() },
            ...prev,
          ];
          saveDemoFavorites(loggedInUser.id, next);
          return next;
        });
      }
    },
    [pendingFavorite, supabase, loadSupabaseFavorites, saveDemoFavorites]
  );

  const openAuthModal = useCallback((promptMessage?: string) => {
    setAuthPromptMessage(promptMessage ?? null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthPromptMessage(null);
    setPendingFavorite(null);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!email.trim() || !password.trim()) {
        return { error: "Lütfen e-posta ve şifre alanlarını doldurun." };
      }

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) return { error: error.message };
        if (data.user) {
          const profile: UserProfile = {
            id: data.user.id,
            email: data.user.email ?? email,
            fullName:
              (data.user.user_metadata?.full_name as string) ||
              email.split("@")[0],
            provider: "email",
          };
          setUser(profile);
          await loadSupabaseFavorites(data.user.id);
          await applyPendingFavorite(profile);
        }
        setAuthModalOpen(false);
        return {};
      }

      // Demo Modu
      const demoProfile: UserProfile = {
        id: `demo_${email.toLowerCase().trim()}`,
        email: email.trim(),
        fullName: email.split("@")[0] || "Yatırımcı",
        provider: "email",
      };
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoProfile));
      setUser(demoProfile);
      loadDemoFavorites(demoProfile.id);
      await applyPendingFavorite(demoProfile);
      setAuthModalOpen(false);
      return {};
    },
    [
      supabase,
      loadSupabaseFavorites,
      loadDemoFavorites,
      applyPendingFavorite,
    ]
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      fullName: string
    ): Promise<{ error?: string }> => {
      if (!email.trim() || password.length < 6) {
        return { error: "Geçerli bir e-posta ve en az 6 karakterli şifre girin." };
      }

      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() || email.split("@")[0] },
          },
        });
        if (error) return { error: error.message };
        if (data.user) {
          const profile: UserProfile = {
            id: data.user.id,
            email: data.user.email ?? email,
            fullName: fullName.trim() || email.split("@")[0],
            provider: "email",
          };
          setUser(profile);
          await applyPendingFavorite(profile);
        }
        setAuthModalOpen(false);
        return {};
      }

      // Demo Modu
      const demoProfile: UserProfile = {
        id: `demo_${email.toLowerCase().trim()}`,
        email: email.trim(),
        fullName: fullName.trim() || email.split("@")[0] || "Yatırımcı",
        provider: "email",
      };
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoProfile));
      setUser(demoProfile);
      loadDemoFavorites(demoProfile.id);
      await applyPendingFavorite(demoProfile);
      setAuthModalOpen(false);
      return {};
    },
    [supabase, loadDemoFavorites, applyPendingFavorite]
  );

  const signInWithGoogle = useCallback(async (): Promise<{ error?: string }> => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (error) return { error: error.message };
      return {};
    }

    // Demo Google Girişi
    const demoGoogleUser: UserProfile = {
      id: "demo_google_user",
      email: "yatirimci@gmail.com",
      fullName: "Ahmet Yılmaz",
      provider: "google",
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoGoogleUser));
    setUser(demoGoogleUser);
    loadDemoFavorites(demoGoogleUser.id);
    await applyPendingFavorite(demoGoogleUser);
    setAuthModalOpen(false);
    return {};
  }, [supabase, loadDemoFavorites, applyPendingFavorite]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(DEMO_USER_KEY);
    }
    setUser(null);
    setFavorites([]);
  }, [supabase]);

  const isFavorite = useCallback(
    (market: MarketIndex, ticker: string) => {
      return favorites.some(
        (f) => f.market === market && f.ticker === ticker
      );
    },
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (market: MarketIndex, ticker: string) => {
      if (!user) {
        setPendingFavorite({ market, ticker });
        openAuthModal(
          `${ticker} hissesini favorilerinize eklemek için lütfen giriş yapın.`
        );
        return;
      }

      const exists = favorites.some(
        (f) => f.market === market && f.ticker === ticker
      );

      if (supabase) {
        if (exists) {
          const { error } = await supabase
            .from("favorites")
            .delete()
            .eq("user_id", user.id)
            .eq("market", market)
            .eq("ticker", ticker);
          if (!error) {
            setFavorites((prev) =>
              prev.filter(
                (f) => !(f.market === market && f.ticker === ticker)
              )
            );
          }
        } else {
          const { error } = await supabase.from("favorites").insert({
            user_id: user.id,
            market,
            ticker,
          });
          if (!error) {
            setFavorites((prev) => [
              { market, ticker, createdAt: new Date().toISOString() },
              ...prev,
            ]);
          }
        }
      } else {
        setFavorites((prev) => {
          const next = exists
            ? prev.filter((f) => !(f.market === market && f.ticker === ticker))
            : [
                { market, ticker, createdAt: new Date().toISOString() },
                ...prev,
              ];
          saveDemoFavorites(user.id, next);
          return next;
        });
      }
    },
    [user, favorites, supabase, openAuthModal, saveDemoFavorites]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      favorites,
      isLoading,
      isDemoMode: !isSupabaseConfigured,
      authModalOpen,
      authPromptMessage,
      openAuthModal,
      closeAuthModal,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      isFavorite,
      toggleFavorite,
    }),
    [
      user,
      favorites,
      isLoading,
      authModalOpen,
      authPromptMessage,
      openAuthModal,
      closeAuthModal,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      isFavorite,
      toggleFavorite,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
