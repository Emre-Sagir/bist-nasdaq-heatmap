import type { Metadata } from "next";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulseMap | BIST 100 & NASDAQ 100 Canlı Piyasa Isı Haritası",
  description:
    "BIST 100 ve NASDAQ 100 hisselerini piyasa değeri ve günlük değişim bazlı interaktif ısı haritası üzerinden takip edin, favorilerinizi kaydedin ve KAP/borsa haberlerini inceleyin.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-terminal-bg font-sans text-slate-100 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
