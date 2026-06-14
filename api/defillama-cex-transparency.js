// /api/defillama-cex-transparency.js

const SOURCE_URL = 'https://defillama.com/cexs';

function decodeHtml(value = '') {
    return String(value)
        .replace(/&amp;/g, '&')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#x27;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim();
}

function stripHtml(html = '') {
    return decodeHtml(
        String(html)
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
    );
}

function parseMoney(value) {
    if (value === undefined || value === null) return 0;

    let raw = String(value)
        .replace(/\u00A0/g, ' ')
        .replace(/,/g, '')
        .replace(/\$/g, '')
        .trim()
        .toLowerCase();

    if (!raw || raw === '-') return 0;

    const negative = raw.startsWith('-');
    raw = raw.replace(/-/g, '').trim();

    let multiplier = 1;

    if (raw.endsWith('t')) {
        multiplier = 1e12;
        raw = raw.slice(0, -1);
    } else if (raw.endsWith('b')) {
        multiplier = 1e9;
        raw = raw.slice(0, -1);
    } else if (raw.endsWith('m')) {
        multiplier = 1e6;
        raw = raw.slice(0, -1);
    } else if (raw.endsWith('k')) {
        multiplier = 1e3;
        raw = raw.slice(0, -1);
    }

    const num = Number(raw);

    if (!Number.isFinite(num)) return 0;

    return negative ? -(num * multiplier) : num * multiplier;
}

function getSection(text) {
    const start = text.search(/CEX Transparency/i);

    let section = start >= 0 ? text.slice(start) : text;

    const stop = section.search(/FAQ|How do I subscribe|Data Definitions|About Us|Terms of Service/i);

    if (stop > 0) {
        section = section.slice(0, stop);
    }

    return section;
}

function parseCexRows(text) {
    const section = getSection(text);

    const exchangeNames = [
        'Binance',
        'OKX',
        'Bybit',
        'Robinhood',
        'Bitfinex',
        'Gemini',
        'MEXC',
        'Bitget',
        'Deribit',
        'HTX',
        'Gate',
        'KuCoin',
        'Crypto.com',
        'HashKey Exchange',
        'Poloniex',
        'Bitkub',
        'Bitmex',
        'Bitstamp',
        'SwissBorg',
        'OSL HK',
        'BingX',
        'Indodax',
        'Korbit'
    ];

    const rows = [];

    for (let i = 0; i < exchangeNames.length; i++) {
        const name = exchangeNames[i];

        const start = section.toLowerCase().indexOf(name.toLowerCase());
        if (start === -1) continue;

        let end = section.length;

        for (let j = 0; j < exchangeNames.length; j++) {
            if (i === j) continue;

            const nextName = exchangeNames[j];
            const nextIndex = section.toLowerCase().indexOf(nextName.toLowerCase(), start + name.length);

            if (nextIndex !== -1 && nextIndex > start && nextIndex < end) {
                end = nextIndex;
            }
        }

        const chunk = section.slice(start + name.length, end);

        const moneyMatches = [...chunk.matchAll(/-?\$?\d[\d,.]*(?:k|m|b|t)?/gi)]
            .map((m) => m[0])
            .filter((value) => {
                const clean = value.replace(/\$/g, '').replace(/-/g, '').toLowerCase();

                // 0.19x gibi leverage değerlerini money olarak alma.
                if (/^\d+(\.\d+)?x$/i.test(clean)) return false;

                return true;
            });

        if (!moneyMatches.length) continue;

        const leverageMatch = chunk.match(/(\d+(?:\.\d+)?)x/i);

        const assets = parseMoney(moneyMatches[0]);
        const cleanAssets = parseMoney(moneyMatches[1]);
        const inflow24h = parseMoney(moneyMatches[2]);
        const inflow7d = parseMoney(moneyMatches[3]);
        const inflow1m = parseMoney(moneyMatches[4]);
        const spotVolume = parseMoney(moneyMatches[5]);
        const openInterest24h = parseMoney(moneyMatches[6]);
        const avgLeverage = leverageMatch ? Number(leverageMatch[1]) : 0;

        if (!assets || assets <= 0) continue;

        rows.push({
            name,
            assets,
            cleanAssets,
            inflow24h,
            inflow7d,
            inflow1m,
            spotVolume,
            openInterest24h,
            avgLeverage
        });
    }

    return rows
        .filter((row) => row.assets > 0)
        .sort((a, b) => b.assets - a.assets);
}

async function fetchDefiLlamaCexPage() {
    const response = await fetch(SOURCE_URL, {
        headers: {
            accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'accept-language': 'en-US,en;q=0.9,tr;q=0.8',
            'cache-control': 'no-cache',
            pragma: 'no-cache',
            referer: 'https://defillama.com/',
            origin: 'https://defillama.com',
            'sec-fetch-site': 'same-origin',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-dest': 'document',
            'upgrade-insecure-requests': '1',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
        }
    });

    const html = await response.text();

    if (!response.ok) {
        throw new Error(`DeFiLlama CEX page error: ${response.status}`);
    }

    return html;
}

export default async function handler(req, res) {
    try {
        const html = await fetchDefiLlamaCexPage();
        const text = stripHtml(html);
        const cexs = parseCexRows(text);

        if (!cexs.length) {
            return res.status(502).json({
                error: 'No CEX rows parsed from DeFiLlama page.',
                source: SOURCE_URL,
                cexs: []
            });
        }

        const totalAssets = cexs.reduce((sum, item) => sum + Number(item.assets || 0), 0);
        const totalCleanAssets = cexs.reduce((sum, item) => sum + Number(item.cleanAssets || 0), 0);
        const totalInflow24h = cexs.reduce((sum, item) => sum + Number(item.inflow24h || 0), 0);

        res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1800');

        return res.status(200).json({
            source: 'defillama_cex_transparency',
            sourceUrl: SOURCE_URL,
            estimated: false,
            updatedAt: new Date().toISOString(),
            totalAssets,
            totalCleanAssets,
            totalInflow24h,
            cexs
        });
    } catch (error) {
        return res.status(403).json({
            error: error.message || 'DeFiLlama CEX transparency proxy error.',
            source: SOURCE_URL,
            cexs: []
        });
    }
}
