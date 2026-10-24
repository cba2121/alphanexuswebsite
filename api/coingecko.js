// /api/coingecko.js

const COINGECKO_API_KEY = process.env.COINGECKO_API_KEY || '';

const ALLOWED_ENDPOINTS = [
    '/api/v3/coins/categories/list',
    '/api/v3/search/trending',
    '/api/v3/coins/markets'
];

export default async function handler(req, res) {
    try {
        const endpoint = String(req.query.endpoint || '');

        if (!endpoint.startsWith('/api/v3/')) {
            return res.status(400).json({
                error: 'Invalid CoinGecko endpoint.'
            });
        }

        const isAllowed = ALLOWED_ENDPOINTS.some((allowed) =>
            endpoint === allowed
        );

        if (!isAllowed) {
            return res.status(403).json({
                error: 'CoinGecko endpoint not allowed.'
            });
        }

        const url = new URL(`https://api.coingecko.com${endpoint}`);

        Object.entries(req.query).forEach(([key, value]) => {
            if (key === 'endpoint') return;
            url.searchParams.set(key, String(value));
        });

        const headers = {
            accept: 'application/json'
        };

        // Opsiyonel: Vercel Environment Variable eklediysen kullanır.
        // Demo API key için header adı CoinGecko dokümanında x-cg-demo-api-key olarak geçiyor.
        if (COINGECKO_API_KEY) {
            headers['x-cg-demo-api-key'] = COINGECKO_API_KEY;
        }

        const response = await fetch(url.toString(), {
            headers
        });

        const data = await response.json().catch(() => null);

        res.setHeader('Cache-Control', response.ok ? 's-maxage=120' : 'no-store');

        if (!response.ok) {
            return res.status(response.status).json({
                error: data?.error || data?.status?.error_message || `CoinGecko API error: ${response.status}`
            });
        }

        return res.status(200).json(data);
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'CoinGecko proxy error.'
        });
    }
}
