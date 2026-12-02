import {
  CurrencyCode,
  MarketIndex,
  PricePoint,
  Stock,
  StockNewsItem,
} from "@/types/market";

interface RawStockSeed {
  ticker: string;
  name: string;
  sector: string;
  price: number;
  changePercent: number;
  marketCapBillions: number;
  volumeMillions: number;
  peRatio: number | null;
  customNews?: StockNewsItem[];
}

function deterministicNoise(seed: string, idx: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= idx * 374761393;
  hash = Math.imul(hash, 668265263);
  return ((hash >>> 0) % 1000) / 1000 - 0.5;
}

function buildSeries(
  ticker: string,
  currentPrice: number,
  changePercent: number,
  mode: "intraday" | "weekly"
): PricePoint[] {
  const labels =
    mode === "intraday"
      ? ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"]
      : ["Pzt", "Sal", "Çar", "Per", "Cum", "Pzt", "Bugün"];

  const startFactor =
    mode === "intraday"
      ? 1 / (1 + changePercent / 100)
      : 1 / (1 + (changePercent * 1.45) / 100);
  const startPrice = currentPrice * startFactor;

  return labels.map((label, index) => {
    const progress = index / (labels.length - 1);
    const trendPrice = startPrice + (currentPrice - startPrice) * progress;
    const waveScale = mode === "intraday" ? 0.012 : 0.022;
    const envelope = Math.sin(progress * Math.PI);
    const noise = deterministicNoise(`${ticker}-${mode}`, index) * waveScale * envelope;
    const pointPrice =
      index === labels.length - 1
        ? currentPrice
        : Number((trendPrice * (1 + noise)).toFixed(2));
    return { label, price: pointPrice };
  });
}

function buildDefaultNews(
  seed: RawStockSeed,
  market: MarketIndex
): StockNewsItem[] {
  const isUp = seed.changePercent > 0.15;
  const isDown = seed.changePercent < -0.15;
  const directionText = isUp
    ? "yükseliş ivmesini koruyor"
    : isDown
      ? "satıcılı bir seyir izliyor"
      : "yatay bantta dengeleniyor";

  if (market === "BIST100") {
    return [
      {
        id: `${seed.ticker}-kap-1`,
        title: `${seed.name} (${seed.ticker}) Özel Durum Açıklaması: Yeni Yatırım ve Operasyonel Güncelleme`,
        source: "KAP (Kamuyu Aydınlatma Platformu)",
        publishedAt: "11:18",
        summary: `${seed.name}, ${seed.sector} segmentindeki kapasite verimliliği ve devam eden sözleşmelere ilişkin güncel bilgilendirmesini yatırımcılarla paylaştı.`,
        category: "KAP",
        sentiment: isUp ? "positive" : "neutral",
      },
      {
        id: `${seed.ticker}-news-2`,
        title: `${seed.ticker} hissesi seans ortasında ${directionText}`,
        source: "Bloomberg HT",
        publishedAt: "10:42",
        summary: `BIST 100 ${seed.sector} endeksindeki hareketlilikle birlikte ${seed.ticker} paylarında günlük işlem hacmi ${seed.volumeMillions.toFixed(0)} milyon TL bandına yaklaştı.`,
        category: "NEWS",
        sentiment: isUp ? "positive" : isDown ? "negative" : "neutral",
      },
      {
        id: `${seed.ticker}-analyst-3`,
        title: `Aracı Kurumlardan ${seed.ticker} İçin Güncel Hedef Fiyat ve F/K Değerlendirmesi`,
        source: "Foreks Haber",
        publishedAt: "Dün 17:35",
        summary: `Araştırma raporlarında şirketin ${seed.peRatio ? `${seed.peRatio.toFixed(1)}x F/K çarpanı` : "mevcut çarpanları"} ve nakit yaratma kapasitesi öne çıkarıldı.`,
        category: "ANALYST",
        sentiment: "neutral",
      },
    ];
  }

  return [
    {
      id: `${seed.ticker}-news-1`,
      title: `${seed.name} (${seed.ticker}) ${seed.sector} Talebiyle Gündemde`,
      source: "Reuters",
      publishedAt: "10:55",
      summary: `Kurumsal yatırımcı akışının hızlandığı seansta ${seed.name} hisseleri piyasa değeri açısından sektör ortalamasına göre ${directionText}.`,
      category: "NEWS",
      sentiment: isUp ? "positive" : isDown ? "negative" : "neutral",
    },
    {
      id: `${seed.ticker}-earnings-2`,
      title: `Analistler ${seed.ticker} Çeyreklik Gelir Projeksiyonlarını Güncelledi`,
      source: "Bloomberg",
      publishedAt: "09:30",
      summary: `Wall Street konsensüsü, şirketin marj görünümü ve ${seed.marketCapBillions.toFixed(1)} milyar dolarlık piyasa ölçeği çerçevesinde yeni dönem beklentilerini değerlendirdi.`,
      category: "ANALYST",
      sentiment: isUp ? "positive" : "neutral",
    },
    {
      id: `${seed.ticker}-sec-3`,
      title: `${seed.ticker} Kurumsal Yatırımcı Sunumu ve Sermaye Tahsisi Özeti`,
      source: "CNBC",
      publishedAt: "Dün 21:15",
      summary: `Yönetim kurulu, Ar-Ge harcamaları ve operasyonel nakit akışı hedeflerine ilişkin güncellenmiş orta vadeli yol haritasını yayımladı.`,
      category: "EARNINGS",
      sentiment: "neutral",
    },
  ];
}

function hydrateStocks(seeds: RawStockSeed[], market: MarketIndex): Stock[] {
  const currency: CurrencyCode = market === "BIST100" ? "TRY" : "USD";

  return seeds.map((seed) => {
    const prevPrice = seed.price / (1 + seed.changePercent / 100);
    const changeAmount = Number((seed.price - prevPrice).toFixed(2));
    return {
      ticker: seed.ticker,
      name: seed.name,
      market,
      sector: seed.sector,
      currency,
      price: seed.price,
      changePercent: seed.changePercent,
      changeAmount,
      marketCapBillions: seed.marketCapBillions,
      volumeMillions: seed.volumeMillions,
      peRatio: seed.peRatio,
      intradaySeries: buildSeries(seed.ticker, seed.price, seed.changePercent, "intraday"),
      weeklySeries: buildSeries(seed.ticker, seed.price, seed.changePercent, "weekly"),
      news: seed.customNews ?? buildDefaultNews(seed, market),
    };
  });
}

// ============================================================================
// BIST 100 HİSSE VERİ SETİ (100 Şirket - Sektörlere Göre Gruplanmış)
// ============================================================================
const BIST_100_SEEDS: RawStockSeed[] = [
  // Bankacılık & Finans
  {
    ticker: "GARAN",
    name: "Garanti BBVA",
    sector: "Bankacılık",
    price: 124.8,
    changePercent: 3.42,
    marketCapBillions: 524.1,
    volumeMillions: 6420,
    peRatio: 5.8,
    customNews: [
      {
        id: "garan-1",
        title: "Garanti BBVA'dan 650 Milyon Dolarlık Sürdürülebilir Sendikasyon Kredisi",
        source: "KAP",
        publishedAt: "11:12",
        summary: "Banka, dış ticaretin finansmanı kapsamında uluslararası piyasalardan %115 yenileme oranıyla sendikasyon kredisi sağladığını duyurdu.",
        category: "KAP",
        sentiment: "positive",
      },
      {
        id: "garan-2",
        title: "Yabancı Kurumlar Türk Bankacılık Sektörü Hedef Fiyatlarını Yukarı Çekti",
        source: "Bloomberg HT",
        publishedAt: "10:15",
        summary: "Net faiz marjındaki toparlanma beklentisiyle Garanti BBVA model portföylerde en çok tercih edilen banka hisseleri arasında gösterildi.",
        category: "ANALYST",
        sentiment: "positive",
      },
      {
        id: "garan-3",
        title: "Dijital Kanal İşlem Hacmi Yıllık %48 Arttı",
        source: "Dünya Gazetesi",
        publishedAt: "Dün 16:40",
        summary: "Mobil bankacılık aktif müşteri sayısının 16 milyonu aşması komisyon gelirlerine güçlü katkı sunmaya devam ediyor.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  {
    ticker: "AKBNK",
    name: "Akbank",
    sector: "Bankacılık",
    price: 63.45,
    changePercent: 2.15,
    marketCapBillions: 329.9,
    volumeMillions: 4890,
    peRatio: 5.4,
    customNews: [
      {
        id: "akbnk-1",
        title: "Akbank Tahvil İhracı İçin SPK Başvurusunu Tamamladı",
        source: "KAP",
        publishedAt: "10:50",
        summary: "Yurt içi nitelikli yatırımcılara yönelik 15 milyar TL tavanlı borçlanma aracı ihracı kapsamında başvuru yapıldı.",
        category: "KAP",
        sentiment: "neutral",
      },
      {
        id: "akbnk-2",
        title: "Bankacılık Endeksi (XBANK) Güne %2 Primle Başladı",
        source: "Foreks",
        publishedAt: "10:04",
        summary: "AKBNK ve GARAN öncülüğünde bankacılık hisselerine gelen kurumsal alımlar BIST 100 endeksini yukarı taşıyor.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "ISCTR", name: "İş Bankası (C)", sector: "Bankacılık", price: 14.32, changePercent: 1.84, marketCapBillions: 358.0, volumeMillions: 5120, peRatio: 5.1 },
  { ticker: "YKBNK", name: "Yapı Kredi Bankası", sector: "Bankacılık", price: 31.18, changePercent: 2.67, marketCapBillions: 263.4, volumeMillions: 4650, peRatio: 5.3 },
  { ticker: "VAKBN", name: "VakıfBank", sector: "Bankacılık", price: 24.56, changePercent: 0.95, marketCapBillions: 243.5, volumeMillions: 1620, peRatio: 6.2 },
  { ticker: "HALKB", name: "Halkbank", sector: "Bankacılık", price: 17.85, changePercent: -0.45, marketCapBillions: 128.2, volumeMillions: 1140, peRatio: 7.4 },
  { ticker: "TSKB", name: "TSKB", sector: "Bankacılık", price: 13.42, changePercent: 1.21, marketCapBillions: 37.6, volumeMillions: 490, peRatio: 4.9 },
  { ticker: "SKBNK", name: "Şekerbank", sector: "Bankacılık", price: 4.88, changePercent: -0.81, marketCapBillions: 12.2, volumeMillions: 310, peRatio: 6.1 },
  { ticker: "ANSGR", name: "Anadolu Sigorta", sector: "Bankacılık", price: 98.5, changePercent: 1.55, marketCapBillions: 49.3, volumeMillions: 280, peRatio: 6.5 },
  { ticker: "TURSG", name: "Türkiye Sigorta", sector: "Bankacılık", price: 15.9, changePercent: 0.76, marketCapBillions: 79.5, volumeMillions: 410, peRatio: 7.2 },
  { ticker: "ISMEN", name: "İş Yatırım Menkul", sector: "Bankacılık", price: 42.1, changePercent: 2.34, marketCapBillions: 63.2, volumeMillions: 540, peRatio: 8.1 },

  // Holdingler
  {
    ticker: "KCHOL",
    name: "Koç Holding",
    sector: "Holdingler",
    price: 204.6,
    changePercent: 1.79,
    marketCapBillions: 518.8,
    volumeMillions: 3980,
    peRatio: 7.9,
    customNews: [
      {
        id: "kchol-1",
        title: "Koç Holding İştiraklerinden Enerji ve Otomotivde Yeni Kapasite Hamlesi",
        source: "KAP",
        publishedAt: "11:05",
        summary: "Holding bünyesindeki grup şirketlerinin 2026 yatırım bütçesi ve net aktif değer iskontosuna yönelik değerlendirme yayımlandı.",
        category: "KAP",
        sentiment: "positive",
      },
      {
        id: "kchol-2",
        title: "KCHOL Net Aktif Değer İskontosu Analizi",
        source: "Ekonomim",
        publishedAt: "09:45",
        summary: "Analistler, Koç Holding'in güçlü döviz likiditesi ve çeşitlendirilmiş portföy yapısıyla savunmacı getiri sunduğunu vurguladı.",
        category: "ANALYST",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "SAHOL", name: "Sabancı Holding", sector: "Holdingler", price: 97.4, changePercent: 1.14, marketCapBillions: 204.5, volumeMillions: 2150, peRatio: 6.4 },
  { ticker: "ENKAI", name: "Enka İnşaat", sector: "Holdingler", price: 51.25, changePercent: 0.08, marketCapBillions: 307.5, volumeMillions: 1320, peRatio: 11.2 },
  { ticker: "ALARK", name: "Alarko Holding", sector: "Holdingler", price: 94.3, changePercent: -1.36, marketCapBillions: 41.0, volumeMillions: 670, peRatio: 7.8 },
  { ticker: "AGHOL", name: "Anadolu Grubu Holding", sector: "Holdingler", price: 328.5, changePercent: 0.61, marketCapBillions: 80.0, volumeMillions: 340, peRatio: 8.5 },
  { ticker: "DOHOL", name: "Doğan Holding", sector: "Holdingler", price: 15.64, changePercent: -0.12, marketCapBillions: 40.9, volumeMillions: 520, peRatio: 7.1 },
  { ticker: "SISE", name: "Şişecam", sector: "Holdingler", price: 43.18, changePercent: -2.04, marketCapBillions: 132.3, volumeMillions: 1840, peRatio: 10.4 },
  { ticker: "TKFEN", name: "Tekfen Holding", sector: "Holdingler", price: 71.8, changePercent: 1.41, marketCapBillions: 26.6, volumeMillions: 480, peRatio: 12.6 },
  { ticker: "GSDHO", name: "GSD Holding", sector: "Holdingler", price: 4.34, changePercent: -0.91, marketCapBillions: 4.3, volumeMillions: 190, peRatio: 6.9 },

  // Havacılık & Ulaştırma
  {
    ticker: "THYAO",
    name: "Türk Hava Yolları",
    sector: "Ulaştırma",
    price: 306.5,
    changePercent: 4.25,
    marketCapBillions: 423.0,
    volumeMillions: 8940,
    peRatio: 4.6,
    customNews: [
      {
        id: "thyao-1",
        title: "THY Aylık Yolcu Trafik Verilerini Açıkladı: Doluluk Oranı %84,6",
        source: "KAP",
        publishedAt: "11:28",
        summary: "Dış hat transfer yolcu sayısındaki %11'lik artış ve kargo tonajındaki güçlü büyüme karlılık beklentilerini yukarı çekti.",
        category: "KAP",
        sentiment: "positive",
      },
      {
        id: "thyao-2",
        title: "THYAO BIST 100'de Günün En Çok İşlem Gören Hissesi Oldu",
        source: "Investing TR",
        publishedAt: "10:52",
        summary: "8,9 milyar TL'yi aşan hacimle Türk Hava Yolları endekse en yüksek puan katkısını sağlayan pay konumunda.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "PGSUS", name: "Pegasus Hava Taşımacılığı", sector: "Ulaştırma", price: 248.2, changePercent: 2.94, marketCapBillions: 124.1, volumeMillions: 2740, peRatio: 6.8 },
  { ticker: "TAVHL", name: "TAV Havalimanları", sector: "Ulaştırma", price: 264.0, changePercent: 1.85, marketCapBillions: 95.9, volumeMillions: 1230, peRatio: 9.7 },
  { ticker: "CLEBI", name: "Çelebi Hava Servisi", sector: "Ulaştırma", price: 2145.0, changePercent: 0.7, marketCapBillions: 52.1, volumeMillions: 210, peRatio: 14.2 },
  { ticker: "RYSAS", name: "Reysaş Lojistik", sector: "Ulaştırma", price: 18.42, changePercent: -0.65, marketCapBillions: 36.8, volumeMillions: 310, peRatio: 13.5 },
  { ticker: "PASEU", name: "Pasifik Eurasia Lojistik", sector: "Ulaştırma", price: 54.2, changePercent: 1.12, marketCapBillions: 36.4, volumeMillions: 245, peRatio: 19.4 },

  // Enerji & Petrokimya
  {
    ticker: "TUPRS",
    name: "Tüpraş",
    sector: "Enerji & Rafineri",
    price: 162.4,
    changePercent: -1.63,
    marketCapBillions: 313.0,
    volumeMillions: 4120,
    peRatio: 7.2,
    customNews: [
      {
        id: "tuprs-1",
        title: "Akdeniz Rafineri Marjlarındaki Gevşeme Tüpraş Hisselerinde Baskı Yarattı",
        source: "Bloomberg HT",
        publishedAt: "11:02",
        summary: "Dizel ürün marjlarındaki haftalık geri çekilme sonrası enerji hisselerinde kısa vadeli kar realizasyonu izleniyor.",
        category: "NEWS",
        sentiment: "negative",
      },
      {
        id: "tuprs-2",
        title: "Tüpraş Sıfır Emisyonlu Hidrojen Yatırım Fazını Paylaştı",
        source: "KAP",
        publishedAt: "Dün 18:05",
        summary: "Stratejik Dönüşüm Planı çerçevesinde yeşil hidrojen ve yenilenebilir elektrik üretim kapasitesi yatırımları sürüyor.",
        category: "KAP",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "ASTOR", name: "Astor Enerji", sector: "Enerji & Rafineri", price: 108.9, changePercent: 3.12, marketCapBillions: 108.7, volumeMillions: 2650, peRatio: 16.4 },
  { ticker: "PETKM", name: "Petkim", sector: "Enerji & Rafineri", price: 19.48, changePercent: -2.55, marketCapBillions: 49.4, volumeMillions: 1580, peRatio: null },
  { ticker: "ENJSA", name: "Enerjisa Enerji", sector: "Enerji & Rafineri", price: 64.15, changePercent: 0.47, marketCapBillions: 75.8, volumeMillions: 640, peRatio: 11.8 },
  { ticker: "ALFAS", name: "Alfa Solar Enerji", sector: "Enerji & Rafineri", price: 66.8, changePercent: -1.91, marketCapBillions: 24.6, volumeMillions: 520, peRatio: 18.2 },
  { ticker: "SMRTG", name: "Smart Güneş Enerjisi", sector: "Enerji & Rafineri", price: 42.6, changePercent: -3.18, marketCapBillions: 25.8, volumeMillions: 690, peRatio: 22.1 },
  { ticker: "CWENE", name: "CW Enerji", sector: "Enerji & Rafineri", price: 214.3, changePercent: -1.24, marketCapBillions: 26.5, volumeMillions: 430, peRatio: 19.6 },
  { ticker: "EUPWR", name: "Europower Enerji", sector: "Enerji & Rafineri", price: 31.4, changePercent: 0.84, marketCapBillions: 20.7, volumeMillions: 470, peRatio: 17.3 },
  { ticker: "GESAN", name: "Girişim Elektrik", sector: "Enerji & Rafineri", price: 48.92, changePercent: 1.05, marketCapBillions: 22.5, volumeMillions: 390, peRatio: 15.9 },
  { ticker: "KONTR", name: "Kontrolmatik Teknoloji", sector: "Enerji & Rafineri", price: 44.7, changePercent: -2.4, marketCapBillions: 29.1, volumeMillions: 880, peRatio: 28.4 },
  { ticker: "ZOREN", name: "Zorlu Enerji", sector: "Enerji & Rafineri", price: 4.56, changePercent: -1.08, marketCapBillions: 22.8, volumeMillions: 610, peRatio: 14.1 },
  { ticker: "AKSEN", name: "Aksa Enerji", sector: "Enerji & Rafineri", price: 40.22, changePercent: 0.35, marketCapBillions: 49.3, volumeMillions: 440, peRatio: 13.7 },
  { ticker: "ODAS", name: "Odaş Elektrik", sector: "Enerji & Rafineri", price: 6.84, changePercent: -0.73, marketCapBillions: 9.6, volumeMillions: 380, peRatio: 9.2 },
  { ticker: "GWIND", name: "Galata Wind Enerji", sector: "Enerji & Rafineri", price: 32.14, changePercent: 1.48, marketCapBillions: 17.4, volumeMillions: 260, peRatio: 14.5 },
  { ticker: "ENERY", name: "Enerya Enerji", sector: "Enerji & Rafineri", price: 186.5, changePercent: 0.05, marketCapBillions: 27.0, volumeMillions: 190, peRatio: 12.1 },
  { ticker: "CANTE", name: "Çan2 Termik", sector: "Enerji & Rafineri", price: 1.82, changePercent: -4.21, marketCapBillions: 12.7, volumeMillions: 720, peRatio: null },
  { ticker: "AYDEM", name: "Aydem Yenilenebilir", sector: "Enerji & Rafineri", price: 24.76, changePercent: 0.57, marketCapBillions: 17.5, volumeMillions: 210, peRatio: 16.0 },
  { ticker: "MAGEN", name: "Margün Enerji", sector: "Enerji & Rafineri", price: 21.3, changePercent: -0.47, marketCapBillions: 25.1, volumeMillions: 185, peRatio: 21.8 },

  // Savunma & Teknoloji
  {
    ticker: "ASELS",
    name: "Aselsan",
    sector: "Savunma & Teknoloji",
    price: 74.85,
    changePercent: 4.65,
    marketCapBillions: 341.3,
    volumeMillions: 5790,
    peRatio: 18.7,
    customNews: [
      {
        id: "asels-1",
        title: "Aselsan 185 Milyon Dolarlık Yeni Hava Savunma Sözleşmesi İmzaladı",
        source: "KAP",
        publishedAt: "11:22",
        summary: "Teslimatların 2027-2029 döneminde gerçekleştirileceği sözleşmenin şirketin bakiye sipariş hacmini rekor seviyeye taşıdığı açıklandı.",
        category: "KAP",
        sentiment: "positive",
      },
      {
        id: "asels-2",
        title: "Savunma Sanayii İhracat Rakamları ASELS Paylarını Destekliyor",
        source: "AA Finans",
        publishedAt: "10:18",
        summary: "Artan ihracat payı ve döviz bazlı bakiye sipariş portföyü ile Aselsan hisseleri günün en güçlü yükselişlerinden birini kaydediyor.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "MIATK", name: "MIA Teknoloji", sector: "Savunma & Teknoloji", price: 42.18, changePercent: 2.08, marketCapBillions: 20.8, volumeMillions: 740, peRatio: 19.3 },
  { ticker: "REEDR", name: "Reeder Teknoloji", sector: "Savunma & Teknoloji", price: 22.9, changePercent: -3.45, marketCapBillions: 21.8, volumeMillions: 910, peRatio: 24.5 },
  { ticker: "ARDYZ", name: "ARD Bilişim Teknolojileri", sector: "Savunma & Teknoloji", price: 36.74, changePercent: 1.66, marketCapBillions: 6.2, volumeMillions: 320, peRatio: 14.8 },
  { ticker: "SDTTR", name: "SDT Uzay ve Savunma", sector: "Savunma & Teknoloji", price: 242.0, changePercent: 2.54, marketCapBillions: 14.0, volumeMillions: 260, peRatio: 26.2 },
  { ticker: "ALTNY", name: "Altınay Savunma", sector: "Savunma & Teknoloji", price: 91.4, changePercent: 3.28, marketCapBillions: 21.5, volumeMillions: 610, peRatio: 31.4 },
  { ticker: "PAPIL", name: "Papilon Savunma", sector: "Savunma & Teknoloji", price: 14.6, changePercent: 0.0, marketCapBillions: 2.5, volumeMillions: 95, peRatio: 22.0 },
  { ticker: "YEOTK", name: "YEO Teknoloji", sector: "Savunma & Teknoloji", price: 54.8, changePercent: -1.17, marketCapBillions: 19.7, volumeMillions: 410, peRatio: 20.4 },

  // Telekomünikasyon
  { ticker: "TCELL", name: "Turkcell", sector: "Telekomünikasyon", price: 99.6, changePercent: 1.94, marketCapBillions: 219.1, volumeMillions: 2340, peRatio: 11.4 },
  { ticker: "TTKOM", name: "Türk Telekom", sector: "Telekomünikasyon", price: 49.36, changePercent: 1.35, marketCapBillions: 172.8, volumeMillions: 1490, peRatio: 12.9 },

  // Otomotiv & Dayanıklı Tüketim
  {
    ticker: "FROTO",
    name: "Ford Otosan",
    sector: "Otomotiv & Sanayi",
    price: 1024.0,
    changePercent: 1.29,
    marketCapBillions: 359.3,
    volumeMillions: 1840,
    peRatio: 8.6,
    customNews: [
      {
        id: "froto-1",
        title: "Ford Otosan Avrupa Ticari Araç İhracatında Pazar Payını Korudu",
        source: "KAP",
        publishedAt: "10:36",
        summary: "Yenilenen elektrikli ticari araç serisinin Yeniköy ve Craiova tesislerindeki üretim temposu beklentilere paralel ilerliyor.",
        category: "KAP",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "TOASO", name: "Tofaş Otomobil Fab.", sector: "Otomotiv & Sanayi", price: 218.4, changePercent: -1.89, marketCapBillions: 109.2, volumeMillions: 1420, peRatio: 9.8 },
  { ticker: "DOAS", name: "Doğuş Otomotiv", sector: "Otomotiv & Sanayi", price: 212.6, changePercent: -0.75, marketCapBillions: 46.8, volumeMillions: 670, peRatio: 5.2 },
  { ticker: "OTKAR", name: "Otokar", sector: "Otomotiv & Sanayi", price: 468.5, changePercent: 2.38, marketCapBillions: 56.2, volumeMillions: 520, peRatio: 29.4 },
  { ticker: "TTRAK", name: "Türk Traktör", sector: "Otomotiv & Sanayi", price: 742.0, changePercent: 0.41, marketCapBillions: 74.2, volumeMillions: 310, peRatio: 9.1 },
  { ticker: "ARCLK", name: "Arçelik", sector: "Otomotiv & Sanayi", price: 144.2, changePercent: -2.17, marketCapBillions: 97.4, volumeMillions: 890, peRatio: 15.6 },
  { ticker: "VESTL", name: "Vestel Elektronik", sector: "Otomotiv & Sanayi", price: 68.9, changePercent: -1.43, marketCapBillions: 23.1, volumeMillions: 460, peRatio: 14.3 },
  { ticker: "BRSAN", name: "Borusan Boru Sanayi", sector: "Otomotiv & Sanayi", price: 432.0, changePercent: 0.93, marketCapBillions: 61.2, volumeMillions: 530, peRatio: 18.9 },
  { ticker: "TMSN", name: "Tümosan Motor", sector: "Otomotiv & Sanayi", price: 118.5, changePercent: -0.59, marketCapBillions: 13.6, volumeMillions: 280, peRatio: 17.5 },
  { ticker: "KARSN", name: "Karsan Otomotiv", sector: "Otomotiv & Sanayi", price: 13.84, changePercent: 1.62, marketCapBillions: 12.5, volumeMillions: 390, peRatio: 21.0 },
  { ticker: "EGEEN", name: "Ege Endüstri", sector: "Otomotiv & Sanayi", price: 10950.0, changePercent: 0.27, marketCapBillions: 34.5, volumeMillions: 180, peRatio: 22.4 },
  { ticker: "BRYAT", name: "Borusan Yatırım", sector: "Otomotiv & Sanayi", price: 2180.0, changePercent: -0.32, marketCapBillions: 61.3, volumeMillions: 150, peRatio: 19.8 },

  // Demir Çelik & Madencilik & Kimya
  { ticker: "EREGL", name: "Ereğli Demir Çelik", sector: "Metal & Kimya", price: 52.85, changePercent: -0.94, marketCapBillions: 185.0, volumeMillions: 3410, peRatio: 14.2 },
  { ticker: "ISDMR", name: "İskenderun Demir Çelik", sector: "Metal & Kimya", price: 38.6, changePercent: -0.52, marketCapBillions: 111.9, volumeMillions: 410, peRatio: 12.6 },
  { ticker: "KRDMD", name: "Kardemir (D)", sector: "Metal & Kimya", price: 27.94, changePercent: -1.48, marketCapBillions: 31.8, volumeMillions: 1480, peRatio: 13.9 },
  { ticker: "KOZAL", name: "Koza Altın", sector: "Metal & Kimya", price: 23.4, changePercent: 2.72, marketCapBillions: 74.9, volumeMillions: 1920, peRatio: 16.5 },
  { ticker: "KOZAA", name: "Koza Anadolu Metal", sector: "Metal & Kimya", price: 68.4, changePercent: 2.09, marketCapBillions: 26.5, volumeMillions: 470, peRatio: 11.3 },
  { ticker: "IPEKE", name: "İpek Doğal Enerji", sector: "Metal & Kimya", price: 46.12, changePercent: 1.36, marketCapBillions: 12.0, volumeMillions: 230, peRatio: 10.8 },
  { ticker: "SASA", name: "Sasa Polyester", sector: "Metal & Kimya", price: 4.18, changePercent: -3.69, marketCapBillions: 183.1, volumeMillions: 2940, peRatio: 25.4 },
  { ticker: "HEKTS", name: "Hektaş", sector: "Metal & Kimya", price: 3.92, changePercent: -4.16, marketCapBillions: 33.0, volumeMillions: 1320, peRatio: null },
  { ticker: "GUBRF", name: "Gübre Fabrikaları", sector: "Metal & Kimya", price: 234.5, changePercent: 1.96, marketCapBillions: 78.3, volumeMillions: 1180, peRatio: 19.1 },
  { ticker: "AKSA", name: "Aksa Akrilik", sector: "Metal & Kimya", price: 11.42, changePercent: 0.71, marketCapBillions: 44.4, volumeMillions: 460, peRatio: 14.0 },
  { ticker: "OYAKC", name: "Oyak Çimento", sector: "Metal & Kimya", price: 21.64, changePercent: 1.5, marketCapBillions: 105.2, volumeMillions: 980, peRatio: 11.2 },
  { ticker: "CIMSA", name: "Çimsa", sector: "Metal & Kimya", price: 44.8, changePercent: 2.28, marketCapBillions: 42.4, volumeMillions: 620, peRatio: 10.6 },
  { ticker: "NUHCM", name: "Nuh Çimento", sector: "Metal & Kimya", price: 298.0, changePercent: 0.17, marketCapBillions: 44.8, volumeMillions: 170, peRatio: 12.3 },
  { ticker: "ECILC", name: "Eczacıbaşı İlaç", sector: "Metal & Kimya", price: 47.9, changePercent: -0.42, marketCapBillions: 32.8, volumeMillions: 290, peRatio: 13.4 },
  { ticker: "BTCIM", name: "Batıçim", sector: "Metal & Kimya", price: 158.0, changePercent: 3.54, marketCapBillions: 28.4, volumeMillions: 310, peRatio: 18.7 },

  // Perakende & Gıda
  {
    ticker: "BIMAS",
    name: "BİM Birleşik Mağazalar",
    sector: "Perakende & Gıda",
    price: 534.0,
    changePercent: 2.49,
    marketCapBillions: 324.2,
    volumeMillions: 3190,
    peRatio: 15.2,
    customNews: [
      {
        id: "bimas-1",
        title: "BİM Yeni Mağaza Açılışları ve FİLE Formatı Büyüme Raporunu Paylaştı",
        source: "KAP",
        publishedAt: "10:48",
        summary: "Gıda enflasyonuna karşı güçlü trafik artışı ve FİLE mağazalarındaki sepet büyüklüğü marjları desteklemeye devam ediyor.",
        category: "KAP",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "MGROS", name: "Migros", sector: "Perakende & Gıda", price: 512.5, changePercent: 1.69, marketCapBillions: 92.8, volumeMillions: 1140, peRatio: 14.1 },
  { ticker: "SOKM", name: "Şok Marketler", sector: "Perakende & Gıda", price: 44.12, changePercent: -1.08, marketCapBillions: 26.2, volumeMillions: 590, peRatio: 11.7 },
  { ticker: "CCOLA", name: "Coca-Cola İçecek", sector: "Perakende & Gıda", price: 59.8, changePercent: 0.67, marketCapBillions: 167.3, volumeMillions: 920, peRatio: 12.8 },
  { ticker: "AEFES", name: "Anadolu Efes", sector: "Perakende & Gıda", price: 219.4, changePercent: 1.11, marketCapBillions: 129.9, volumeMillions: 870, peRatio: 9.6 },
  { ticker: "ULKER", name: "Ülker Bisküvi", sector: "Perakende & Gıda", price: 128.6, changePercent: 2.23, marketCapBillions: 47.5, volumeMillions: 760, peRatio: 8.9 },
  { ticker: "MAVI", name: "Mavi Giyim", sector: "Perakende & Gıda", price: 86.4, changePercent: 0.82, marketCapBillions: 34.3, volumeMillions: 510, peRatio: 11.5 },
  { ticker: "TABGD", name: "TAB Gıda", sector: "Perakende & Gıda", price: 158.2, changePercent: -0.63, marketCapBillions: 41.3, volumeMillions: 420, peRatio: 17.8 },
  { ticker: "MPARK", name: "MLP Sağlık (Medical Park)", sector: "Perakende & Gıda", price: 368.0, changePercent: 1.94, marketCapBillions: 70.3, volumeMillions: 490, peRatio: 15.1 },
  { ticker: "OBAMS", name: "Oba Makarnacılık", sector: "Perakende & Gıda", price: 37.8, changePercent: -2.83, marketCapBillions: 18.1, volumeMillions: 350, peRatio: 13.2 },
  { ticker: "TKNSA", name: "Teknosa", sector: "Perakende & Gıda", price: 31.5, changePercent: -1.56, marketCapBillions: 6.3, volumeMillions: 210, peRatio: 14.9 },

  // Gayrimenkul & İnşaat & Diğer
  { ticker: "EKGYO", name: "Emlak Konut GYO", sector: "GYO & İnşaat", price: 14.12, changePercent: 2.77, marketCapBillions: 53.7, volumeMillions: 2450, peRatio: 9.4 },
  { ticker: "TORUN", name: "Torunlar GYO", sector: "GYO & İnşaat", price: 54.6, changePercent: 0.55, marketCapBillions: 54.6, volumeMillions: 320, peRatio: 4.8 },
  { ticker: "RYGYO", name: "Reysaş GYO", sector: "GYO & İnşaat", price: 14.88, changePercent: -0.27, marketCapBillions: 29.8, volumeMillions: 270, peRatio: 6.3 },
  { ticker: "ISGYO", name: "İş GYO", sector: "GYO & İnşaat", price: 18.24, changePercent: 0.11, marketCapBillions: 17.5, volumeMillions: 240, peRatio: 5.7 },
  { ticker: "AKFGY", name: "Akfen GYO", sector: "GYO & İnşaat", price: 2.38, changePercent: -1.24, marketCapBillions: 9.3, volumeMillions: 180, peRatio: 7.1 },
  { ticker: "BINHO", name: "1000 Yatırımlar Holding", sector: "GYO & İnşaat", price: 312.0, changePercent: -2.19, marketCapBillions: 14.7, volumeMillions: 260, peRatio: 23.0 },
  { ticker: "KTLEV", name: "Katılımevim", sector: "GYO & İnşaat", price: 59.4, changePercent: 3.85, marketCapBillions: 10.7, volumeMillions: 410, peRatio: 8.4 },
  { ticker: "LMKDC", name: "Limak Doğu Anadolu Çimento", sector: "GYO & İnşaat", price: 26.8, changePercent: 0.37, marketCapBillions: 13.8, volumeMillions: 290, peRatio: 11.9 },
  { ticker: "KCAER", name: "Kocaer Çelik", sector: "Metal & Kimya", price: 41.2, changePercent: 1.48, marketCapBillions: 27.1, volumeMillions: 440, peRatio: 15.3 },
  { ticker: "BERA", name: "Bera Holding", sector: "Holdingler", price: 16.45, changePercent: -0.9, marketCapBillions: 11.2, volumeMillions: 230, peRatio: 9.5 },
  { ticker: "ECZYT", name: "Eczacıbaşı Yatırım", sector: "Holdingler", price: 208.5, changePercent: 0.24, marketCapBillions: 21.9, volumeMillions: 160, peRatio: 11.0 },
  { ticker: "POLHO", name: "Polisan Holding", sector: "Metal & Kimya", price: 14.3, changePercent: -0.69, marketCapBillions: 10.8, volumeMillions: 140, peRatio: 12.1 },
  { ticker: "VESBE", name: "Vestel Beyaz Eşya", sector: "Otomotiv & Sanayi", price: 18.74, changePercent: -1.37, marketCapBillions: 29.9, volumeMillions: 310, peRatio: 10.2 },
  { ticker: "KLSER", name: "Kaleseramik", sector: "Metal & Kimya", price: 34.6, changePercent: -2.26, marketCapBillions: 17.8, volumeMillions: 340, peRatio: 19.5 },
  { ticker: "SELEC", name: "Selçuk Ecza Deposu", sector: "Perakende & Gıda", price: 67.2, changePercent: 0.9, marketCapBillions: 41.7, volumeMillions: 220, peRatio: 11.4 },
  { ticker: "ANSGR2", name: "Agesa Hayat Emeklilik", sector: "Bankacılık", price: 132.4, changePercent: 1.07, marketCapBillions: 23.8, volumeMillions: 140, peRatio: 8.6 },
  { ticker: "BFREN", name: "Bosch Fren", sector: "Otomotiv & Sanayi", price: 785.0, changePercent: -0.88, marketCapBillions: 24.0, volumeMillions: 190, peRatio: 38.4 },
  { ticker: "KONKA", name: "Konya Kağıt", sector: "Metal & Kimya", price: 48.3, changePercent: 0.42, marketCapBillions: 6.3, volumeMillions: 120, peRatio: 14.7 },
  { ticker: "EFORC", name: "Efor Çay", sector: "Perakende & Gıda", price: 54.1, changePercent: 1.88, marketCapBillions: 19.6, volumeMillions: 280, peRatio: 21.2 },
  { ticker: "ALTIN", name: "Darphane Altın Sertifikası", sector: "Bankacılık", price: 31.45, changePercent: 0.64, marketCapBillions: 15.7, volumeMillions: 860, peRatio: null },
  { ticker: "TUKAS", name: "Tukaş Gıda", sector: "Perakende & Gıda", price: 7.42, changePercent: -1.2, marketCapBillions: 10.9, volumeMillions: 210, peRatio: 10.1 },
  { ticker: "KAYSE", name: "Kayseri Şeker", sector: "Perakende & Gıda", price: 22.14, changePercent: -0.14, marketCapBillions: 15.6, volumeMillions: 165, peRatio: 12.8 },
  { ticker: "BEGYO", name: "Batı Ege GYO", sector: "GYO & İnşaat", price: 7.95, changePercent: 2.19, marketCapBillions: 6.5, volumeMillions: 145, peRatio: 8.2 },
  { ticker: "IEYHO", name: "Işıklar Enerji Yapı", sector: "Holdingler", price: 11.2, changePercent: -1.75, marketCapBillions: 6.1, volumeMillions: 175, peRatio: 11.4 },
  { ticker: "KONYA", name: "Konya Çimento", sector: "Metal & Kimya", price: 6940.0, changePercent: 0.58, marketCapBillions: 33.8, volumeMillions: 210, peRatio: 42.1 },
];

// BIST 100'de AGESA ticker'ını düzeltelim (ANSGR2 yerine AGESA)
const BIST_100_CLEAN: RawStockSeed[] = BIST_100_SEEDS.map((item) =>
  item.ticker === "ANSGR2" ? { ...item, ticker: "AGESA" } : item
);

// ============================================================================
// NASDAQ 100 HİSSE VERİ SETİ (100 Şirket - Sektörlere Göre Gruplanmış)
// ============================================================================
const NASDAQ_100_SEEDS: RawStockSeed[] = [
  // Yarı İletkenler (Semiconductors)
  {
    ticker: "NVDA",
    name: "NVIDIA Corp.",
    sector: "Yarı İletkenler",
    price: 142.85,
    changePercent: 3.84,
    marketCapBillions: 3495.0,
    volumeMillions: 42800,
    peRatio: 48.2,
    customNews: [
      {
        id: "nvda-1",
        title: "NVIDIA Blackwell Mimari Sevkiyatları Hiper Ölçekli Veri Merkezlerinde Hızlandı",
        source: "Reuters",
        publishedAt: "11:25",
        summary: "Bulut sağlayıcılarının artan yapay zeka altyapı siparişleri sonrası veri merkezi gelir projeksiyonları yukarı yönlü revize edildi.",
        category: "NEWS",
        sentiment: "positive",
      },
      {
        id: "nvda-2",
        title: "Wall Street Analistlerinden NVDA İçin Güncel Hedef Fiyat Artışı",
        source: "Bloomberg",
        publishedAt: "09:40",
        summary: "Yeni nesil GPU talebindeki arz kısıtlarının hafiflemesiyle brüt kar marjının %73 üzerinde dengelenmesi bekleniyor.",
        category: "ANALYST",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "AVGO", name: "Broadcom Inc.", sector: "Yarı İletkenler", price: 224.6, changePercent: 2.91, marketCapBillions: 1052.0, volumeMillions: 7420, peRatio: 39.4 },
  { ticker: "AMD", name: "Advanced Micro Devices", sector: "Yarı İletkenler", price: 138.4, changePercent: -1.92, marketCapBillions: 224.5, volumeMillions: 6180, peRatio: 36.1 },
  { ticker: "QCOM", name: "Qualcomm Inc.", sector: "Yarı İletkenler", price: 168.25, changePercent: 1.14, marketCapBillions: 186.7, volumeMillions: 2140, peRatio: 18.2 },
  { ticker: "TXN", name: "Texas Instruments", sector: "Yarı İletkenler", price: 194.1, changePercent: 0.42, marketCapBillions: 177.2, volumeMillions: 1210, peRatio: 31.8 },
  { ticker: "ASML", name: "ASML Holding N.V.", sector: "Yarı İletkenler", price: 718.5, changePercent: 2.15, marketCapBillions: 285.4, volumeMillions: 1650, peRatio: 34.6 },
  { ticker: "AMAT", name: "Applied Materials", sector: "Yarı İletkenler", price: 176.8, changePercent: 1.38, marketCapBillions: 145.6, volumeMillions: 1420, peRatio: 20.5 },
  { ticker: "LRCX", name: "Lam Research", sector: "Yarı İletkenler", price: 78.4, changePercent: 0.89, marketCapBillions: 101.2, volumeMillions: 980, peRatio: 23.1 },
  { ticker: "KLAC", name: "KLA Corporation", sector: "Yarı İletkenler", price: 668.2, changePercent: 1.65, marketCapBillions: 89.5, volumeMillions: 740, peRatio: 26.4 },
  { ticker: "MU", name: "Micron Technology", sector: "Yarı İletkenler", price: 104.3, changePercent: -2.45, marketCapBillions: 115.8, volumeMillions: 3250, peRatio: 21.8 },
  { ticker: "INTC", name: "Intel Corporation", sector: "Yarı İletkenler", price: 21.65, changePercent: -3.78, marketCapBillions: 93.4, volumeMillions: 2890, peRatio: null },
  { ticker: "ADI", name: "Analog Devices", sector: "Yarı İletkenler", price: 218.7, changePercent: 0.14, marketCapBillions: 108.4, volumeMillions: 760, peRatio: 29.7 },
  { ticker: "MRVL", name: "Marvell Technology", sector: "Yarı İletkenler", price: 112.4, changePercent: 4.18, marketCapBillions: 97.3, volumeMillions: 2190, peRatio: 44.5 },
  { ticker: "NXPI", name: "NXP Semiconductors", sector: "Yarı İletkenler", price: 224.8, changePercent: -0.66, marketCapBillions: 57.2, volumeMillions: 640, peRatio: 19.6 },
  { ticker: "ON", name: "ON Semiconductor", sector: "Yarı İletkenler", price: 66.2, changePercent: -1.84, marketCapBillions: 28.4, volumeMillions: 710, peRatio: 15.8 },
  { ticker: "MCHP", name: "Microchip Technology", sector: "Yarı İletkenler", price: 61.9, changePercent: -1.12, marketCapBillions: 33.2, volumeMillions: 580, peRatio: 22.9 },
  { ticker: "GFS", name: "GlobalFoundries", sector: "Yarı İletkenler", price: 43.1, changePercent: 0.7, marketCapBillions: 23.8, volumeMillions: 310, peRatio: 24.1 },
  { ticker: "ARM", name: "Arm Holdings plc", sector: "Yarı İletkenler", price: 146.5, changePercent: 3.12, marketCapBillions: 153.6, volumeMillions: 1840, peRatio: 78.4 },

  // Teknoloji Devleri & Yazılım (Software & Cloud)
  {
    ticker: "AAPL",
    name: "Apple Inc.",
    sector: "Yazılım & Donanım",
    price: 242.3,
    changePercent: 1.46,
    marketCapBillions: 3660.0,
    volumeMillions: 14200,
    peRatio: 35.8,
    customNews: [
      {
        id: "aapl-1",
        title: "Apple Intelligence Güncellemeleri Sonrası Donanım Yenileme Döngüsü İvme Kazandı",
        source: "CNBC",
        publishedAt: "11:10",
        summary: "Tedarik zinciri verileri, üst segment Pro modellerine olan talebin yılın son çeyreğinde beklentilerin üzerinde seyrettiğine işaret ediyor.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  {
    ticker: "MSFT",
    name: "Microsoft Corp.",
    sector: "Yazılım & Donanım",
    price: 438.9,
    changePercent: 1.92,
    marketCapBillions: 3260.0,
    volumeMillions: 11850,
    peRatio: 34.2,
    customNews: [
      {
        id: "msft-1",
        title: "Microsoft Azure Bulut Gelirlerinde Yapay Zeka Katkısı %12 Puana Ulaştı",
        source: "Bloomberg",
        publishedAt: "10:28",
        summary: "Kurumsal Copilot lisans adaptasyonundaki artış, şirketin ticari sözleşme yükümlülüklerini yeni rekor seviyeye çıkardı.",
        category: "EARNINGS",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "ADBE", name: "Adobe Inc.", sector: "Yazılım & Donanım", price: 468.2, changePercent: -2.14, marketCapBillions: 206.4, volumeMillions: 1940, peRatio: 27.6 },
  { ticker: "INTU", name: "Intuit Inc.", sector: "Yazılım & Donanım", price: 634.5, changePercent: 0.78, marketCapBillions: 177.8, volumeMillions: 960, peRatio: 38.9 },
  { ticker: "PANW", name: "Palo Alto Networks", sector: "Yazılım & Donanım", price: 194.2, changePercent: 2.31, marketCapBillions: 127.6, volumeMillions: 1380, peRatio: 52.1 },
  { ticker: "CRWD", name: "CrowdStrike Holdings", sector: "Yazılım & Donanım", price: 362.4, changePercent: 2.86, marketCapBillions: 89.2, volumeMillions: 1490, peRatio: 71.3 },
  { ticker: "SNPS", name: "Synopsys Inc.", sector: "Yazılım & Donanım", price: 514.8, changePercent: 1.05, marketCapBillions: 79.4, volumeMillions: 620, peRatio: 41.2 },
  { ticker: "CDNS", name: "Cadence Design Systems", sector: "Yazılım & Donanım", price: 304.2, changePercent: 1.44, marketCapBillions: 83.4, volumeMillions: 670, peRatio: 49.6 },
  { ticker: "ADSK", name: "Autodesk Inc.", sector: "Yazılım & Donanım", price: 298.6, changePercent: 0.09, marketCapBillions: 64.2, volumeMillions: 520, peRatio: 37.5 },
  { ticker: "WDAY", name: "Workday Inc.", sector: "Yazılım & Donanım", price: 266.4, changePercent: -0.82, marketCapBillions: 70.8, volumeMillions: 690, peRatio: 36.8 },
  { ticker: "FTNT", name: "Fortinet Inc.", sector: "Yazılım & Donanım", price: 96.4, changePercent: 1.79, marketCapBillions: 73.9, volumeMillions: 810, peRatio: 43.2 },
  { ticker: "DDOG", name: "Datadog Inc.", sector: "Yazılım & Donanım", price: 148.9, changePercent: 3.19, marketCapBillions: 50.4, volumeMillions: 940, peRatio: 64.5 },
  { ticker: "TEAM", name: "Atlassian Corp.", sector: "Yazılım & Donanım", price: 258.3, changePercent: 2.04, marketCapBillions: 67.4, volumeMillions: 720, peRatio: null },
  { ticker: "ZS", name: "Zscaler Inc.", sector: "Yazılım & Donanım", price: 202.5, changePercent: 0.95, marketCapBillions: 31.1, volumeMillions: 480, peRatio: null },
  { ticker: "CTSH", name: "Cognizant Technology", sector: "Yazılım & Donanım", price: 78.6, changePercent: -0.38, marketCapBillions: 38.9, volumeMillions: 430, peRatio: 17.2 },
  { ticker: "ROP", name: "Roper Technologies", sector: "Yazılım & Donanım", price: 548.0, changePercent: 0.22, marketCapBillions: 58.8, volumeMillions: 310, peRatio: 35.1 },
  { ticker: "ANSS", name: "ANSYS Inc.", sector: "Yazılım & Donanım", price: 342.1, changePercent: 0.56, marketCapBillions: 29.9, volumeMillions: 260, peRatio: 44.0 },
  { ticker: "TTWO", name: "Take-Two Interactive", sector: "Yazılım & Donanım", price: 186.4, changePercent: 1.3, marketCapBillions: 32.7, volumeMillions: 520, peRatio: null },
  { ticker: "EA", name: "Electronic Arts", sector: "Yazılım & Donanım", price: 148.2, changePercent: -0.47, marketCapBillions: 39.1, volumeMillions: 440, peRatio: 22.8 },
  { ticker: "PLTR", name: "Palantir Technologies", sector: "Yazılım & Donanım", price: 74.6, changePercent: 4.82, marketCapBillions: 169.4, volumeMillions: 6450, peRatio: 96.5 },
  { ticker: "APP", name: "AppLovin Corp.", sector: "Yazılım & Donanım", price: 336.8, changePercent: 4.15, marketCapBillions: 113.4, volumeMillions: 2140, peRatio: 58.2 },
  { ticker: "MSTR", name: "MicroStrategy Inc.", sector: "Yazılım & Donanım", price: 384.2, changePercent: -4.32, marketCapBillions: 86.4, volumeMillions: 7920, peRatio: null },

  // İletişim & Dijital Medya
  {
    ticker: "GOOGL",
    name: "Alphabet Inc. (Class A)",
    sector: "İletişim & Medya",
    price: 189.4,
    changePercent: 2.18,
    marketCapBillions: 2320.0,
    volumeMillions: 6840,
    peRatio: 24.1,
    customNews: [
      {
        id: "googl-1",
        title: "Google Cloud ve YouTube Reklam Gelirleri Beklentileri Aştı",
        source: "Reuters",
        publishedAt: "10:44",
        summary: "Arama motorundaki yapay zeka özetleri reklam tıklama verimliliğini artırırken Cloud işletme kar marjı %17 seviyesine yükseldi.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  { ticker: "GOOG", name: "Alphabet Inc. (Class C)", sector: "İletişim & Medya", price: 190.8, changePercent: 2.12, marketCapBillions: 2335.0, volumeMillions: 4120, peRatio: 24.3 },
  { ticker: "META", name: "Meta Platforms Inc.", sector: "İletişim & Medya", price: 614.2, changePercent: 2.74, marketCapBillions: 1550.0, volumeMillions: 8940, peRatio: 27.9 },
  { ticker: "NFLX", name: "Netflix Inc.", sector: "İletişim & Medya", price: 912.4, changePercent: 1.56, marketCapBillions: 389.5, volumeMillions: 3120, peRatio: 44.8 },
  { ticker: "TMUS", name: "T-Mobile US Inc.", sector: "İletişim & Medya", price: 224.8, changePercent: 0.63, marketCapBillions: 260.8, volumeMillions: 1450, peRatio: 23.7 },
  { ticker: "CMCSA", name: "Comcast Corp.", sector: "İletişim & Medya", price: 39.4, changePercent: -1.25, marketCapBillions: 151.2, volumeMillions: 1210, peRatio: 10.6 },
  { ticker: "CHTR", name: "Charter Communications", sector: "İletişim & Medya", price: 368.5, changePercent: -0.94, marketCapBillions: 52.8, volumeMillions: 690, peRatio: 11.4 },
  { ticker: "TTD", name: "The Trade Desk", sector: "İletişim & Medya", price: 128.4, changePercent: 1.82, marketCapBillions: 63.4, volumeMillions: 980, peRatio: 74.1 },
  { ticker: "WBD", name: "Warner Bros. Discovery", sector: "İletişim & Medya", price: 10.65, changePercent: -2.65, marketCapBillions: 26.1, volumeMillions: 640, peRatio: null },

  // E-Ticaret, Tüketici & Otomotiv
  {
    ticker: "AMZN",
    name: "Amazon.com Inc.",
    sector: "Tüketici & E-Ticaret",
    price: 224.8,
    changePercent: 2.55,
    marketCapBillions: 2360.0,
    volumeMillions: 9840,
    peRatio: 42.6,
    customNews: [
      {
        id: "amzn-1",
        title: "Amazon AWS Altyapı Yatırımları ve Lojistik Verimliliği Karlılığı Besliyor",
        source: "CNBC",
        publishedAt: "11:02",
        summary: "Kuzey Amerika perakende segmentindeki bölgesel lojistik optimizasyonu teslimat maliyetlerini düşürürken AWS büyümesi hız kesmiyor.",
        category: "NEWS",
        sentiment: "positive",
      },
    ],
  },
  {
    ticker: "TSLA",
    name: "Tesla Inc.",
    sector: "Tüketici & E-Ticaret",
    price: 382.4,
    changePercent: -2.85,
    marketCapBillions: 1226.0,
    volumeMillions: 26400,
    peRatio: 84.2,
    customNews: [
      {
        id: "tsla-1",
        title: "Tesla Teslimat Verileri Öncesi Hisselerde Volatilite Yüksek",
        source: "Bloomberg",
        publishedAt: "10:50",
        summary: "Avrupa ve Çin pazarlarındaki fiyat rekabeti marj tartışmalarını gündemde tutarken yatırımcılar otonom sürüş takvimine odaklandı.",
        category: "NEWS",
        sentiment: "negative",
      },
    ],
  },
  { ticker: "COST", name: "Costco Wholesale", sector: "Tüketici & E-Ticaret", price: 964.2, changePercent: 0.88, marketCapBillions: 427.8, volumeMillions: 2150, peRatio: 54.3 },
  { ticker: "BKNG", name: "Booking Holdings", sector: "Tüketici & E-Ticaret", price: 5120.0, changePercent: 1.18, marketCapBillions: 171.2, volumeMillions: 1420, peRatio: 30.8 },
  { ticker: "PEP", name: "PepsiCo Inc.", sector: "Tüketici & E-Ticaret", price: 156.8, changePercent: -0.57, marketCapBillions: 215.4, volumeMillions: 1180, peRatio: 20.4 },
  { ticker: "SBUX", name: "Starbucks Corp.", sector: "Tüketici & E-Ticaret", price: 96.2, changePercent: -1.43, marketCapBillions: 109.1, volumeMillions: 1120, peRatio: 27.1 },
  { ticker: "MDLZ", name: "Mondelez International", sector: "Tüketici & E-Ticaret", price: 62.4, changePercent: -0.16, marketCapBillions: 83.6, volumeMillions: 670, peRatio: 19.8 },
  { ticker: "MAR", name: "Marriott International", sector: "Tüketici & E-Ticaret", price: 284.6, changePercent: 1.03, marketCapBillions: 79.5, volumeMillions: 590, peRatio: 28.4 },
  { ticker: "ABNB", name: "Airbnb Inc.", sector: "Tüketici & E-Ticaret", price: 136.4, changePercent: 0.74, marketCapBillions: 86.2, volumeMillions: 890, peRatio: 32.1 },
  { ticker: "ORLY", name: "O'Reilly Automotive", sector: "Tüketici & E-Ticaret", price: 1218.0, changePercent: 0.35, marketCapBillions: 70.3, volumeMillions: 410, peRatio: 29.7 },
  { ticker: "MELI", name: "MercadoLibre Inc.", sector: "Tüketici & E-Ticaret", price: 1842.0, changePercent: 2.41, marketCapBillions: 93.4, volumeMillions: 1080, peRatio: 52.6 },
  { ticker: "PDD", name: "PDD Holdings", sector: "Tüketici & E-Ticaret", price: 102.6, changePercent: -3.21, marketCapBillions: 142.3, volumeMillions: 1940, peRatio: 10.4 },
  { ticker: "MNST", name: "Monster Beverage", sector: "Tüketici & E-Ticaret", price: 52.8, changePercent: 0.19, marketCapBillions: 51.6, volumeMillions: 420, peRatio: 31.2 },
  { ticker: "KDP", name: "Keurig Dr Pepper", sector: "Tüketici & E-Ticaret", price: 32.6, changePercent: -0.61, marketCapBillions: 44.2, volumeMillions: 380, peRatio: 19.5 },
  { ticker: "KHC", name: "Kraft Heinz Co.", sector: "Tüketici & E-Ticaret", price: 31.2, changePercent: -1.11, marketCapBillions: 37.8, volumeMillions: 490, peRatio: 13.8 },
  { ticker: "ROST", name: "Ross Stores Inc.", sector: "Tüketici & E-Ticaret", price: 152.4, changePercent: 0.46, marketCapBillions: 50.6, volumeMillions: 430, peRatio: 24.3 },
  { ticker: "LULU", name: "Lululemon Athletica", sector: "Tüketici & E-Ticaret", price: 368.9, changePercent: 1.98, marketCapBillions: 45.2, volumeMillions: 910, peRatio: 26.9 },
  { ticker: "DASH", name: "DoorDash Inc.", sector: "Tüketici & E-Ticaret", price: 174.5, changePercent: 2.28, marketCapBillions: 72.8, volumeMillions: 860, peRatio: null },
  { ticker: "CPRT", name: "Copart Inc.", sector: "Tüketici & E-Ticaret", price: 59.8, changePercent: 0.67, marketCapBillions: 57.6, volumeMillions: 390, peRatio: 39.1 },

  // Sağlık & Biyoteknoloji
  { ticker: "AMGN", name: "Amgen Inc.", sector: "Sağlık & Biyoteknoloji", price: 274.2, changePercent: -1.54, marketCapBillions: 147.4, volumeMillions: 1320, peRatio: 21.8 },
  { ticker: "ISRG", name: "Intuitive Surgical", sector: "Sağlık & Biyoteknoloji", price: 542.6, changePercent: 1.72, marketCapBillions: 193.2, volumeMillions: 1040, peRatio: 72.4 },
  { ticker: "VRTX", name: "Vertex Pharmaceuticals", sector: "Sağlık & Biyoteknoloji", price: 448.5, changePercent: 0.94, marketCapBillions: 115.6, volumeMillions: 760, peRatio: 33.9 },
  { ticker: "GILD", name: "Gilead Sciences", sector: "Sağlık & Biyoteknoloji", price: 92.4, changePercent: 0.54, marketCapBillions: 115.1, volumeMillions: 890, peRatio: 18.4 },
  { ticker: "REGN", name: "Regeneron Pharma", sector: "Sağlık & Biyoteknoloji", price: 742.0, changePercent: -2.08, marketCapBillions: 81.9, volumeMillions: 740, peRatio: 18.6 },
  { ticker: "AZN", name: "AstraZeneca PLC", sector: "Sağlık & Biyoteknoloji", price: 68.4, changePercent: 0.29, marketCapBillions: 212.0, volumeMillions: 810, peRatio: 26.2 },
  { ticker: "DXCM", name: "DexCom Inc.", sector: "Sağlık & Biyoteknoloji", price: 78.9, changePercent: 1.54, marketCapBillions: 31.2, volumeMillions: 460, peRatio: 44.5 },
  { ticker: "BIIB", name: "Biogen Inc.", sector: "Sağlık & Biyoteknoloji", price: 158.2, changePercent: -1.74, marketCapBillions: 23.1, volumeMillions: 380, peRatio: 14.9 },
  { ticker: "GEHC", name: "GE HealthCare Tech", sector: "Sağlık & Biyoteknoloji", price: 84.6, changePercent: 0.71, marketCapBillions: 38.7, volumeMillions: 350, peRatio: 21.3 },
  { ticker: "IDXX", name: "IDEXX Laboratories", sector: "Sağlık & Biyoteknoloji", price: 428.0, changePercent: -0.88, marketCapBillions: 35.1, volumeMillions: 290, peRatio: 40.2 },

  // Endüstriyel & Altyapı & Finans
  { ticker: "LIN", name: "Linde plc", sector: "Endüstriyel & Altyapı", price: 442.8, changePercent: 0.52, marketCapBillions: 210.8, volumeMillions: 1120, peRatio: 31.4 },
  { ticker: "HON", name: "Honeywell International", sector: "Endüstriyel & Altyapı", price: 224.6, changePercent: 0.85, marketCapBillions: 146.2, volumeMillions: 940, peRatio: 24.8 },
  { ticker: "CSX", name: "CSX Corporation", sector: "Endüstriyel & Altyapı", price: 34.8, changePercent: -0.29, marketCapBillions: 67.4, volumeMillions: 520, peRatio: 18.9 },
  { ticker: "PCAR", name: "PACCAR Inc.", sector: "Endüstriyel & Altyapı", price: 112.4, changePercent: 1.17, marketCapBillions: 58.9, volumeMillions: 480, peRatio: 13.4 },
  { ticker: "ODFL", name: "Old Dominion Freight", sector: "Endüstriyel & Altyapı", price: 196.2, changePercent: -1.36, marketCapBillions: 42.1, volumeMillions: 430, peRatio: 34.5 },
  { ticker: "CTAS", name: "Cintas Corp.", sector: "Endüstriyel & Altyapı", price: 204.5, changePercent: 0.64, marketCapBillions: 82.4, volumeMillions: 460, peRatio: 48.7 },
  { ticker: "FAST", name: "Fastenal Co.", sector: "Endüstriyel & Altyapı", price: 78.4, changePercent: 0.13, marketCapBillions: 44.9, volumeMillions: 310, peRatio: 38.2 },
  { ticker: "VRSK", name: "Verisk Analytics", sector: "Endüstriyel & Altyapı", price: 282.4, changePercent: 0.75, marketCapBillions: 40.1, volumeMillions: 290, peRatio: 42.6 },
  { ticker: "AXON", name: "Axon Enterprise", sector: "Endüstriyel & Altyapı", price: 618.4, changePercent: 3.45, marketCapBillions: 47.2, volumeMillions: 780, peRatio: 89.2 },
  { ticker: "CEG", name: "Constellation Energy", sector: "Endüstriyel & Altyapı", price: 246.8, changePercent: 2.96, marketCapBillions: 77.1, volumeMillions: 1340, peRatio: 26.8 },
  { ticker: "EXC", name: "Exelon Corp.", sector: "Endüstriyel & Altyapı", price: 38.9, changePercent: -0.26, marketCapBillions: 38.9, volumeMillions: 390, peRatio: 16.4 },
  { ticker: "AEP", name: "American Electric Power", sector: "Endüstriyel & Altyapı", price: 96.4, changePercent: 0.31, marketCapBillions: 51.3, volumeMillions: 410, peRatio: 18.2 },
  { ticker: "XEL", name: "Xcel Energy Inc.", sector: "Endüstriyel & Altyapı", price: 68.2, changePercent: -0.44, marketCapBillions: 38.1, volumeMillions: 340, peRatio: 19.6 },
  { ticker: "FANG", name: "Diamondback Energy", sector: "Endüstriyel & Altyapı", price: 168.5, changePercent: -1.69, marketCapBillions: 49.4, volumeMillions: 610, peRatio: 10.8 },
  { ticker: "BKR", name: "Baker Hughes Co.", sector: "Endüstriyel & Altyapı", price: 42.6, changePercent: 1.19, marketCapBillions: 42.3, volumeMillions: 470, peRatio: 19.4 },
  { ticker: "ADP", name: "Automatic Data Proc.", sector: "Endüstriyel & Altyapı", price: 296.4, changePercent: 0.44, marketCapBillions: 120.8, volumeMillions: 680, peRatio: 30.8 },
  { ticker: "PAYX", name: "Paychex Inc.", sector: "Endüstriyel & Altyapı", price: 142.8, changePercent: 0.21, marketCapBillions: 51.4, volumeMillions: 360, peRatio: 29.3 },
  { ticker: "PYPL", name: "PayPal Holdings", sector: "Endüstriyel & Altyapı", price: 88.4, changePercent: 2.08, marketCapBillions: 89.2, volumeMillions: 1460, peRatio: 19.7 },
  { ticker: "CSGP", name: "CoStar Group", sector: "Endüstriyel & Altyapı", price: 76.2, changePercent: -1.04, marketCapBillions: 31.3, volumeMillions: 320, peRatio: 64.0 },
  { ticker: "CCEP", name: "Coca-Cola Europacific", sector: "Tüketici & E-Ticaret", price: 78.5, changePercent: 0.38, marketCapBillions: 36.1, volumeMillions: 240, peRatio: 19.1 },
  { ticker: "CDW", name: "CDW Corporation", sector: "Yazılım & Donanım", price: 184.2, changePercent: -0.75, marketCapBillions: 24.6, volumeMillions: 280, peRatio: 21.6 },
  { ticker: "PLTR2", name: "Monolithic Power Sys.", sector: "Yarı İletkenler", price: 598.4, changePercent: 1.62, marketCapBillions: 29.1, volumeMillions: 410, peRatio: 61.5 },
  { ticker: "CSCO", name: "Cisco Systems Inc.", sector: "Yazılım & Donanım", price: 58.9, changePercent: 0.68, marketCapBillions: 235.1, volumeMillions: 1840, peRatio: 22.4 },
];

const NASDAQ_100_CLEAN: RawStockSeed[] = NASDAQ_100_SEEDS.map((item) =>
  item.ticker === "PLTR2" ? { ...item, ticker: "MPWR" } : item
);

export const MOCK_STOCKS_BY_MARKET: Record<MarketIndex, Stock[]> = {
  BIST100: hydrateStocks(BIST_100_CLEAN.slice(0, 100), "BIST100"),
  NASDAQ100: hydrateStocks(NASDAQ_100_CLEAN.slice(0, 100), "NASDAQ100"),
};
