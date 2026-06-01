// /api/binance-futures.js

const ALLOWED_ENDPOINTS = [
    '/fapi/v1/ticker/24hr',
    '/fapi/v1/openInterest',
    '/fapi/v1/fundingRate',
    '/futures/data/openInterestHist',
    '/futures/data/topLongShortAccountRatio'
];

export default async function handler(req, res) {
    try {
        const endpoint = String(req.query.endpoint || '');

        if (!ALLOWED_ENDPOINTS.includes(endpoint)) {
            return res.status(403).json({
                error: 'Binance endpoint not allowed.'
            });
        }

        const url = new URL(`https://fapi.binance.com${endpoint}`);

        Object.entries(req.query).forEach(([key, value]) => {
            if (key === 'endpoint') return;
            url.searchParams.set(key, String(value));
        });

        const response = await fetch(url.toString(), {
            headers: {
                accept: 'application/json'
            }
        });

        const data = await response.json().catch(() => null);

        res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');

        if (!response.ok) {
            return res.status(response.status).json({
                error: data?.msg || data?.error || `Binance API error: ${response.status}`
            });
        }

        return res.status(200).json(data);
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'Binance futures proxy error.'
        });
    }
}
