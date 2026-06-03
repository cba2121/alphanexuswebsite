// /api/cryptocompare-news.js

export default async function handler(req, res) {
    try {
        const apiKey = process.env.CRYPTOCOMPARE_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                error: 'Missing CRYPTOCOMPARE_API_KEY environment variable.'
            });
        }

        const lang = String(req.query.lang || 'EN').toUpperCase();

        const url = new URL('https://min-api.cryptocompare.com/data/v2/news/');
        url.searchParams.set('lang', lang);
        url.searchParams.set('api_key', apiKey);

        const response = await fetch(url.toString(), {
            headers: {
                accept: 'application/json'
            }
        });

        const data = await response.json().catch(() => null);

        res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

        if (!response.ok) {
            return res.status(response.status).json({
                error: data?.Message || data?.message || `CryptoCompare API error: ${response.status}`
            });
        }

        return res.status(200).json(data);
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'CryptoCompare news proxy error.'
        });
    }
}
