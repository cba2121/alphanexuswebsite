# Alpha Nexus

HTML, CSS ve JavaScript ile hazırlanmış kripto veri terminali. Arayüz
`index.html`, `style.css` ve `script.js` dosyalarındadır. `api/` klasöründeki
sekiz Vercel fonksiyonu veri servislerine sunucu üzerinden erişir.

## Yerelde çalıştırma

Node.js 22 veya üzeri gerekir. Kurulacak npm bağımlılığı veya derleme adımı yoktur.

Windows'ta `start-local.cmd` dosyasına çift tıklayın veya proje terminalinde
`.\start-local.cmd` çalıştırın. Başlatıcı önce kurulu Node.js'i, bulunamazsa
Codex'in bu bilgisayardaki Node.js çalışma ortamını kullanır.

Node.js terminalinizde zaten kullanılabiliyorsa doğrudan çalıştırabilirsiniz:

```powershell
node scripts/dev.mjs
```

Tarayıcıdan <http://127.0.0.1:3000> adresini açın. Durdurmak için terminalde
`Ctrl+C` kullanın. Sunucu/API kodu değiştiğinde otomatik yeniden başlatmak için:

```powershell
node --watch scripts/dev.mjs
```

Paket yöneticisi kullanıyorsanız `npm run dev` veya `pnpm dev` de aynı işi yapar.
HTML/CSS/istemci JavaScript değişiklikleri için tarayıcıyı yenileyin; otomatik
sayfa yenileme yoktur.

Yerel sunucu yalnızca bu bilgisayarda dinler. `/api/...` çağrılarını mevcut
Vercel fonksiyonlarına aktarır. Vercel hesabı veya Vercel CLI gerekmez.
Yeni API dosyası eklediğinizde sunucuyu yeniden başlatın. Yeni statik dosyaları
`scripts/dev.mjs` içindeki `assets` listesine ekleyin.

## İsteğe bağlı ayarlar

Ana ekranı açmak için API anahtarı gerekmez. İhtiyaç duyarsanız:

```powershell
Copy-Item .env.example .env.local
```

Mevcut `.env.local` dosyanız varsa kopyalama yerine onu düzenleyin.

| Değişken | Kullanım |
| --- | --- |
| `PORT` | Varsayılan `3000`. Doluysa `3001` kullanabilirsiniz. |
| `ETHERSCAN_API_KEY` | Smart Money Tracker'ın Etherscan kullanan ağları için gerekir. |
| `CRYPTOCOMPARE_API_KEY` | Yalnızca `/api/cryptocompare-news` için gerekir. Mevcut News ekranı anahtarsız RSS kullanır. |
| `COINGECKO_API_KEY` | CoinGecko proxy'si için isteğe bağlı demo anahtarı. |

`.env.local` otomatik okunur ve Git tarafından yok sayılır. Anahtarları
`script.js` içine yazmayın. Ortam değişkenlerini değiştirdikten sonra sunucuyu
yeniden başlatın.

## Canlı veri ve Vercel

TradingView, Chart.js, yazı tipleri ve veri sağlayıcıları internet gerektirir.
Bazı veriler doğrudan tarayıcıdan, bazıları `/api/` üzerinden alınır.
Sağlayıcının erişim, CORS, hız limiti veya API anahtarı koşulları ilgili
panelin yüklenmesini etkileyebilir.

Yerel sunucu geliştirme içindir. Üretimde mevcut `api/` fonksiyonları ve
`vercel.json` kullanılır; Vercel'in bölge ve önbellek davranışları yerelde
taklit edilmez. Yerel değişiklikler GitHub'a otomatik gönderilmez.

## ETF veri kaynağı

BTC ve ETH akış panelleri CryptoETF resmi ücretsiz iframe bileşenlerini kullanır:
<https://cryptoetf.today/en/crypto-etf-widgets>. API anahtarı gerekmez.
Veriler sonraki işlem sabahı (T+1) güncellenir; rapor tarihi bileşende görünür.
Büyük tutar son haftanın net akışıdır; son günün tutarı ve tarihi ayrıca gösterilir.
Kaynak atıflarını ve bağlantılarını koruyun. Bileşen engellenirse paneldeki
kaynak bağlantısından veriler açılabilir.

Farside istekleri canlı sunucuda HTTP 403 döndürdüğü için eski HTML kazıyıcısı
kaldırıldı. ETF bileşenleri sekme açılınca yüklenir ve Refresh Data ile yenilenir.
`/api/institutional-dashboard` artık yalnızca RWA ve treasury verisi döndürür;
ETF yüklemesi bu API yanıtına bağlı değildir.
