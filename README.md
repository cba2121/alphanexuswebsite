# Alpha Nexus

HTML, CSS ve JavaScript ile hazırlanmış kripto veri terminali. Arayüz
`index.html`, `style.css` ve `script.js` dosyalarındadır. `api/` klasöründeki
on Vercel fonksiyonu veri servislerine sunucu üzerinden erişir.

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

## ETF günlük akış grafikleri

ETF / RWA / Treasury bölümünde BTC ve ETH için kendi günlük sütun grafiklerimiz kullanılır. /api/etf-flows?asset=btc|eth sunucuda CryptoETF’nin herkese açık, anahtarsız MCP get_fund_flows aracını çağırır (https://cryptoetf.today/en/mcp). Başarılı sonuçlar 5 dakika önbelleğe alınır; iki varlık birbirinden bağımsız yüklenir. Yeni API anahtarı gerekmez. Sağlayıcı erişimi ve ücretsiz hizmet koşulları değişebilir.

5D/10D son 5/10 raporlanmış işlem tarihini, 1M son 30 takvim gününde sunulan işlem tarihlerini gösterir. Pozitif net akış yeşil, negatif kırmızı; eksik fon raporları sarı soru işareti ve “Incomplete” olarak görünür. Kaynağın eksik fonları sıfır toplayan toplamı, tamamlanmış günlük akış diye gösterilmez. Fare, dokunma ve klavye ile tarih/tutar seçilir; Daily figures tablosu da aynı gözlemleri içerir. Veri ve birim nettir: milyon USD, brüt giriş/çıkış değildir.

Raporlar T+1 gelir; işlem tarihi ile kontrol zamanı ayrı gösterilir. Bölüm görünürken 5 dakikada bir kontrol edilir ve Refresh Data ile yeniden istenir. Yenileme başarısızsa mevcut gözlemler hata uyarısıyla korunur. My Dashboard üzerindeki ETF özeti de aynı günlük raporlardan üretilir.

## Veri doğruluğu ve kapsam

- **Gas:** PublicNode RPC gözlemleri. Kaynak erişilemezse ücret uydurulmaz. L2 toplam işlem ücreti için L1 veri ücreti ve işlem simülasyonu gerekir. Solana taban ücreti protokol parametresi, öncelik ücreti ise örneklerden alınan medyandır.
- **Security Scan:** GoPlus alanları eksikse “Unknown” gösterilir. Honeypot tespit edilmemesi genel güvenlik garantisi değildir.
- **RWA / Treasury:** DeFiLlama'nın tam “RWA” kategorisi kullanılır. TVL, RWA piyasasının toplam değeri değildir. Treasury verileri CoinGecko şirket açıklamalarından gelir; toplam dönen şirketleri, tablo ilk 15 şirketi kapsar. İki kaynak bağımsız çalışır.
- **CEX:** Ücretsiz yapılandırılmış DeFiLlama CEX API'si kullanılır. Eksik metrikler sıfıra çevrilmez. OI / Clean Assets, yatırımcıların ortalama kaldıracı değildir. Özel stres skoru borçları veya ödeme gücünü ölçmez.
- **Portföy:** En fazla 365 günlük, 00:00 UTC tarihli gerçek fiyatlar kullanılır. Ücretsiz kaynağın sağlamadığı tarihler grafikte boşluk bırakır. Bugünkü fiyat geçmişe uygulanmaz. Mevduat/çekimlerin etkisi dahil olduğundan grafik yatırım getiri oranı değildir.
- **Whale:** BTC'de son 3 bloktaki tüm işlemler doğrulanır; coinbase hariç tutulur. Çıktı toplamı para üstünü de kapsar. ETH'de son 2 bloktaki yerel ETH transferleri taranır; token ve iç transferler dahil değildir.
- **Göstergeler:** Pi Cycle eşiği 111DMA / (2 × 350DMA) ≥ 1'dir. Teknik tarama tamamlanmış mumları kullanır. Fonlama yıllıklandırması gözlenen ödeme aralığına dayanır; gelecek getiri tahmini değildir. Max Pain karşılaştırmasında Deribit endeks fiyatı kullanılır.
- **Cüzdan:** Etherscan ağlarında token fiyatı sembolle değil ağ ve kontrat adresiyle eşleşir. Fiyatı bilinmeyen varlıklar “Unpriced” görünür; toplam yalnızca fiyatlanabilen bakiyeyi kapsar. Bu ağlar için mevcut Etherscan anahtarı gereksinimi devam eder.
- **Kesintiler:** Fear & Greed geçmişi rastgele üretilmez. Döviz kaynağı hatasında sabit kur kullanılmaz. Eksik, önceki ve hesaplanan veriler için panel açıklamalarına bakın.

Panellerde sağlayıcı adı ve bağlantısı içermeyen **Data & methodology** açılır açıklamaları bulunur. Tarihler aksi belirtilmedikçe UTC'dir; kaynak rapor zamanı ile kontrol zamanı farklı olabilir. Menü araması ve yıldızlı favoriler tarayıcıda saklanır; bölüm bağlantıları URL'nin # bölümünü kullanır.

Ortak CoinPaprika istekleri kısa süre önbelleğe alınır ve eşzamanlı kopyaları birleştirilir. Gas, OI, portföy ve whale yenilemeleri görünür panelde yapılır. Narrative sonuçları sektörler geldikçe gösterilir. Kaynakların hız limitleri ve ücretsiz geçmiş kapsamı yine geçerlidir.

## Doğrulama

Ek bağımlılık olmadan hesaplama, eksik veri, kaynak kesintisi ve veri kapsamı regresyon testleri:

~~~powershell
node --test tests/*.test.mjs
~~~

Veya Node/npm kuruluysa `npm test`. Yayın öncesinde yerel sunucuda masaüstü/mobil menü, bölüm bağlantıları, ETF karşılaştırmaları ve API yanıtları da kontrol edilmelidir. Canlı ortamdaki kaynak erişimi yerelden farklı olabilir.

## Kişisel ana ekran

Kök adres ve `#dashboard` artık **My Dashboard** sayfasını açar. Önceki Market Overview `#market-data` adresinde ve menüde korunur.

- **Customize:** Kartları göster/gizle, yukarı/aşağı taşı; Balanced, Long-term tracking, Derivatives ve DeFi düzenleri arasından seçim yap. Reset layout yalnızca ana ekran düzenini sıfırlar.
- Tercihler `nexus-dashboard-layout-v1` ile bu tarayıcıda saklanır. Hesap/cihaz senkronizasyonu yapılmaz. Tarayıcı depolaması engelliyse düzen yalnızca o ziyaret boyunca çalışır.
- **What changed?:** BTC/ETH hareketi rolling 24h, duyarlılık iki günlük rapor arasındaki puan değişimi, OI ise 24 saat aralıklı BTC kontrat gözlemleri üzerinden hesaplanır. Eşleşen eski OI gözlemi yoksa oran hesaplanmaz. Yorum/AI tahmini kullanılmaz.
- **Data freshness:** Ana ekranın beş veri akışını takip eder. Fiyat raporu için 15 dakika, günlük duyarlılık için 36 saat, saatlik OI için 90 dakika; RWA/treasury kaynak görüntüsünün alınması için 15 dakika eşikleri kullanılır. RWA/treasury alma zamanı, protokol veya şirket açıklamasının yayın tarihi değildir.
- Başarısız yenileme son başarılı gözlemi silmez; “Update failed · previous data” gösterir. Sayfa yeniden açıldığında kayıtlı gözlemler canlı olarak sunulmaz. Her kaynak bağımsız güncellenir; sayfa görünürken iki dakikada bir kontrol edilir. Sağlayıcı önbellekleri geçerlidir.
- ETF kartı son beş rapor tarihini ve fon kapsamını gösterir. T+1 akışlar 24 saatlik fiyat değişiminden ayrı tutulur.
- My Watchlist kartı mevcut takip listesinin ilk 25 coinini kapsar ve ilk 3'ünü gösterir.

Yeni arayüz `dashboard.js` ve `dashboard.css` dosyalarında, test edilebilir hesaplama kuralları `dashboard-data.js` dosyasındadır. Yeni API anahtarı veya npm bağımlılığı gerekmez.

## Arayüzde kaynak etiketleri

Sağlayıcı tanıtımları, kart altı kaynak adları ve kaynak bağlantıları sitedeki kendi bileşenlerimizden kaldırıldı. Güncellik, kapsam ve hesaplama açıklamaları korunur. Borsa seçicileri ve tablolardaki borsa/protokol adları verinin konusudur; haber yayıncıları ve işlem gezgini bağlantıları da işlevlerini korur. TradingView iframe içeriği dış servis tarafından sunulur; içindeki markalar değişmez. Bu görsel düzenleme veri kaynaklarını teknik olarak gizlemez: istemci kodu, ağ istekleri ve herkese açık depo incelenebilir.

## BTC / ETH birleşik görünümü ve isteğe bağlı yükleme

Menüdeki BTC / ETH Overview; fiyat, 24 saat hacmi, son gerçekleşen fonlama oranı, açık pozisyon, son beş ETF işlem tarihi ve ilgili haberleri birleştirir. Ana ekrandaki BTC/ETH kartları ve Market Overview coin adları bu ekrana gider. `/?asset=eth#coin-analysis` ve `/?asset=btc#coin-analysis` bağlantıları paylaşılabilir; tarayıcı geri/ileri gezinmesi varlık seçimini korur. Her veri akışı bağımsız güncellenir ve hata durumunda önceki gözlemi uyarıyla korur. Yeni anahtar gerekmez.

ETF günlük sütununa tıklamak/dokunmak, o güne ait fon kodunu, ihraççıyı ve net akışı açar. Eksik fon raporu Pending, gerçek sıfır $0M olarak gösterilir. Fonların yuvarlanmış tutarları yayınlanmış günlük toplamdan küçük fark gösterebilir. Kapsam, kaynağın takip ettiği ABD spot ETF'leridir.

`app-loader.js` araçları ilk sekme açılışında başlatır. Chart.js/TradingView kitaplıkları, `advanced-tools.js` ve `coin-analysis.js` gerektiğinde bir kez yüklenir; başarısız indirme Retry ile yeniden denenebilir. Kayıtlı fiyat alarmlarının arka plan kontrolü korunur. Market Overview üzerinden portföye ekleme, portföy yöneticisini gerektiğinde başlatır.

Ekim 2026 sürümünde yerel Chrome ölçümünde, ana ekranın ilk 5 saniyede aldığı kendi JavaScript dosyalarının sıkıştırılmamış toplamı yaklaşık 545 KB'den 333 KB'ye indi (%39 azalma). Bu bir dosya yükü ölçümüdür; cihaz/ağ koşullarına bağlı açılış süresi garantisi değildir. Veri doğruluğu testlerine ek olarak masaüstü/mobil bölüm geçişleri, ETF fon dökümü, bağlantı geçmişi, bağımsız veri kesintileri ve tüm araçların ilk açılışı tarayıcıda kontrol edilir.

## Market Pulse, ETF Analytics Pro ve Sector Rotation

- Market Pulse ilk 100 sıradaki varlıklar için son 30 dakikada güncellenmiş 24 saatlik fiyat değişimlerini sayar. En az 80 gözlem gerekir. Aynı yönde hareket edenlerin oranı %60'a ulaştığında Bullish veya Bearish gösterilir. Diğer durumlarda Mixed görünür. Stablecoinler dahildir. Bu, piyasa genişliğinin basit bir sınıflandırmasıdır.
- Alt Season ve ana sayfa aynı /api/alt-season çıktısını kullanır. Sabit 40 paritenin bugünkü UTC açılışı ile 90 gün önceki UTC açılışı karşılaştırılır. BTC ve en az 20 geçerli parite gerekir. Sunucu beş eşzamanlı istekle sınırlıdır, başarılı sonuçlar bir saat veya sonraki UTC gününe kadar saklanır.
- ETF Analytics Pro iki varlığın ortak zaman eksenini rapor tarihlerinin birleşiminden kurar. 5 ve 10 günlük net toplamlar yalnızca tam raporlarla hesaplanır. Kümülatif çizgi seçilen dönemin ilk eksik gününde kesilir. Fonlar kendi raporlarına göre sıralanır. Fiyat değişimi rapor günü UTC gece yarısı ile ertesi UTC gece yarısı arasında ölçülür. CSV günlük ve fon satırlarını ayrı içerir.
- Sector Rotation sekiz sabit beşli sepet kullanır. Seçim ve kimlikler market-insights.js içindedir. Sepetler örtüşebilir. En az üç geçerli getiri gerekir. Her dönem eşit ağırlıklıdır, BTC farkı yüzde puandır. Hacim mevcut USD hacimlerinin toplamıdır. Eksik kapsam hücrelerde belirtilir. Bu tablo, alttaki kategori taramasının veri limitlerinden bağımsızdır.

## Advanced Alerts

Sol menüdeki Advanced Alerts veya Crypto Tools kısayolu ile açılır. Fiyat, fonlama, açık pozisyonun 24 saatlik değişimi, günlük ETF net akışı, Fear & Greed, BTC dominansı, Alt Season, takip listesindeki bir coin ve sektör sepetlerinin 24 saatlik değişimi için eşik kurulabilir. Hedefler yüzde, puan, USDT veya milyon USD cinsindendir. Fiyat, fonlama ve açık pozisyon USDT vadeli pariteyi izler.

Kurallar site açıkken tüm bölümlerde çalışır. Fiyat akışı etkin fiyat kuralı varsa açılır. Akış kesilirse 30 saniyelik kontrol devreye girer. Diğer veriler için aralık 2–10 dakikadır. Uyutulmuş sekmelerde gecikme yaşanabilir. Tarayıcı kapalıyken kontrol yapılmaz. Verinin kendi yayın ve önbellek süresi ayrıca geçerlidir.

İlk geçerli gözlem eşik dahil koşulu sağlıyorsa alarm hemen çalışır. Tek seferlik alarm yeniden kurulabilir. Tekrarlı alarm ancak koşul bozulup tekrar sağlanınca çalışır. Eksik, gecikmiş veya tamamlanmamış gözlem alarmı tetiklemez ve sıfırlamaz. Yeni bir ETF raporu eksikse önceki güne geri dönülmez. Takip listesinden çıkarılan coin için kontrol askıya alınır.

Geçerli eski fiyat kuralları nexus_alerts kaydından okunur. Yeni kurallar, ses tercihi ve son 100 olay nexus-advanced-alerts-v1 altında bu tarayıcıda tutulur. Web Locks destekleyen tarayıcılarda sekmeler olay yazımını sıraya alır. Depolama engellenirse ayarlar yalnızca o ziyaret için geçerlidir. Bildirim izni kullanıcı tarafından etkinleştirilir. Tarayıcının ses politikası gereği sayfa yenilendiğinde Test alert ile sesi etkinleştirmek gerekebilir.
