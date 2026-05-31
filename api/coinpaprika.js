export default async function handler(req, res) {
  // Sadece GET isteklerini kabul et
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Frontend'den gelen endpoint'i ve diğer query'leri (limit=100 gibi) al
  const { endpoint, ...queryParams } = req.query;

  if (!endpoint) {
    return res.status(400).json({ error: 'Endpoint parametresi eksik' });
  }

  try {
    // Hedef Coinpaprika URL'ini oluştur
    const targetUrl = new URL(`https://api.coinpaprika.com${endpoint}`);

    // Gelen diğer tüm parametreleri URL'e ekle (örnek: limit=100)
    Object.keys(queryParams).forEach(key => {
      targetUrl.searchParams.append(key, queryParams[key]);
    });

    // Kendi sunucumuz üzerinden (CORS engeline takılmadan) isteği atıyoruz
    const response = await fetch(targetUrl.toString());

    if (!response.ok) {
      // Rate limit veya başka hata — cache'leme, frontend retry edebilsin
      return res.status(response.status).json({
        error: `Coinpaprika API error: ${response.status}`
      });
    }

    const data = await response.json();

    // ── EDGE CACHE ──
    // Vercel bu yanıtı 60 sn cache'ler, 120 sn boyunca eski veriyi
    // gösterirken arka planda yeniler. Aynı veriyi tekrar tekrar
    // çekmek yerine CDN'den döner → CoinPaprika'ya çok daha az istek.
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');

    res.status(200).json(data);
  } catch (error) {
    console.error('Proxy Hatası:', error);
    res.status(500).json({ error: 'Veri çekilirken bir hata oluştu' });
  }
}
