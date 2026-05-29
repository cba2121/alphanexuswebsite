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
      throw new Error(`Coinpaprika API error: ${response.status}`);
    }

    const data = await response.json();

    // Veriyi frontend tarafına başarıyla ilet
    res.status(200).json(data);
  } catch (error) {
    console.error('Proxy Hatası:', error);
    res.status(500).json({ error: 'Veri çekilirken bir hata oluştu' });
  }
}
