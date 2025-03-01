// /api/crypto/coinmarketcap.js
export default async function handler(req, res) {
  // CORS başlıkları ekle
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    // URL parametrelerini al
    const { endpoint } = req.query;
    
    if (!endpoint) {
      return res.status(400).json({ error: 'Endpoint parameter is required' });
    }
    
    // Diğer query parametrelerini al
    const queryParams = { ...req.query };
    delete queryParams.endpoint;
    
    // Query string oluştur
    const queryString = new URLSearchParams(queryParams).toString();
    
    // Log the request details for debugging
    console.log('CoinMarketCap API Request:', {
      endpoint,
      queryParams,
      apiKey: process.env.COINMARKETCAP_API_KEY ? 'Present' : 'Missing'
    });
    
    // CoinMarketCap API'sine istek gönder
    const baseURL = 'https://pro-api.coinmarketcap.com/v1';
    const apiURL = `${baseURL}/${endpoint}${queryString ? '?' + queryString : ''}`;
    
    console.log('Final API URL:', apiURL);
    
    const apiKey = process.env.COINMARKETCAP_API_KEY;
    if (!apiKey) {
      throw new Error('COINMARKETCAP_API_KEY environment variable is not set');
    }
    
    const response = await fetch(apiURL, {
      headers: {
        'X-CMC_PRO_API_KEY': apiKey,
        'Accept': 'application/json'
      }
    });
    
    if (!response.ok) {
      // Try to get more details about the error
      const errorText = await response.text();
      console.error('CoinMarketCap API error response:', errorText);
      throw new Error(`API returned ${response.status}: ${response.statusText} - ${errorText}`);
    }
    
    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    console.error('CoinMarketCap API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch from CoinMarketCap API', 
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
}
