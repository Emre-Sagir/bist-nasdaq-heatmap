# PulseMap — BIST 100 & NASDAQ 100 Canlı Piyasa Isı Haritası

Next.js (App Router + TypeScript), Tailwind CSS, Apache ECharts (Treemap & Mini Grafik) ve Supabase Auth/Database mimarisi ile geliştirilmiş interaktif finans terminali.

## Yerelde Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

## GitHub Pages ile Yayınlama

Bu depo `.github/workflows/deploy.yml` ve `output: "export"` yapılandırması ile gelir:

1. GitHub deponuzda **Settings → Pages** bölümünü açın.
2. **Build and deployment → Source** seçeneğini **GitHub Actions** olarak değiştirin.
3. `main` dalına yükleme yapıldığında site otomatik olarak derlenip yayınlanır.

## Supabase Bağlantısı (Opsiyonel)

Uygulama `.env.local` ayarlanmadan doğrudan **Demo Modu** (`localStorage`) ile çalışır. Gerçek Supabase Auth + PostgreSQL bağlantısı için:

1. `.env.example` dosyasını `.env.local` olarak kopyalayın ve Supabase URL / Anon Key değerlerini girin.
2. `supabase/schema.sql` dosyasındaki SQL komutlarını Supabase SQL Editor üzerinde çalıştırın.
