// /api/defillama-cex-transparency.js

const SOURCE_URL = 'https://defillama.com/cexs';

const KNOWN_EXCHANGES = [
    'Binance',
    'OKX',
    'Bybit',
    'Robinhood',
    'Bitfinex',
    'Gemini',
    'Bitget',
    'HTX',
    'Deribit',
    'MEXC',
    'Gate',
    'KuCoin',
    'Crypto.com',
    'HashKey Exchange',
    'Bitstamp',
    'Bitkub',
    'Poloniex',
    'Bitmex',
    'SwissBorg',
    'OSL HK',
    'BingX',
    'Korbit',
    'Indodax',
    'Bitvavo',
    'Luno',
    'CoinW',
    'Kraken',
    'Coinbase',
    'Upbit',
    'Bithumb'
];

function decodeHtml(value) {
    return String(value || '')
        .replace(/&amp;/g, '&')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function stripHtml(html) {
    return decodeHtml(
        String(html || '')
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
    );
}

function parseMoney(raw) {
    if (!raw || typeof raw !== 'string') return null;

    const text = raw.trim().toLowerCase();
    const negative = text.startsWith('-');

    const clean = text
        .replace(/-/g, '')
        .replace(/\$/g, '')
        .replace(/,/g, '')
        .trim();

    const match = clean.match(/^([\d.]+)([kmbt])?$/i);
    if (!match) return null;

    const value = Number(match[1]);
    const suffix = match[2];

    if (!Number.isFinite(value)) return null;

    const multiplier = {
        k: 1e3,
        m: 1e6,
        b: 1e9,
        t: 1e12
    }[suffix] || 1;

    return (negative ? -1 : 1) * value * multiplier;
}

function parseLeverage(rowText) {
    const match = String(rowText || '').match(/(\d+(?:\.\d+)?)x\b/i);
    return match ? Number(match[1]) : null;
}

function findNextExchangeIndex(text, currentIndex) {
    let nextIndex = -1;

    for (const name of KNOWN_EXCHANGES) {
        const idx = text.indexOf(name, currentIndex + 1);

        if (idx !== -1 && (nextIndex === -1 || idx < nextIndex)) {
            nextIndex = idx;
        }
    }

    return nextIndex;
}

function parseCexRows(text) {
    const startMarker = 'Last audit date';
    const start = text.indexOf(startMarker);

    if (start === -1) {
        throw new Error('Could not locate CEX Transparency table in DeFiLlama page.');
    }

    const tableText = text.slice(start + startMarker.length);
    const rows = [];

    for (const name of KNOWN_EXCHANGES) {
        const rowStart = tableText.indexOf(name);
        if (rowStart === -1) continue;

        const nextIndex = findNextExchangeIndex(tableText, rowStart);

        const rowText = nextIndex === -1
            ? tableText.slice(rowStart)
            : tableText.slice(rowStart, nextIndex);

        const moneyValues = rowText.match(/-?\$[\d,.]+(?:[kmbt])?/gi) || [];

        // Beklenen sıra:
        // Assets, Clean Assets, 24h Inflows, 7d Inflows, 1m Inflows,
        // Spot Volume, 24h Open Interest
        if (moneyValues.length < 3) continue;

        const assets = parseMoney(moneyValues[0]);
        const cleanAssets = parseMoney(moneyValues[1]);
        const inflow24h = parseMoney(moneyValues[2]);
        const inflow7d = parseMoney(moneyValues[3]);
        const inflow1m = parseMoney(moneyValues[4]);
        const spotVolume = parseMoney(moneyValues[5]);
        const openInterest24h = parseMoney(moneyValues[6]);
        const avgLeverage = parseLeverage(rowText);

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
            avgLeverage,
            raw: rowText.trim()
        });
    }

    const unique = [];
    const seen = new Set();

    for (const row of rows) {
        const key = row.name.toLowerCase();
        if (seen.has(key)) continue;

        seen.add(key);
        unique.push(row);
    }

    return unique.sort((a, b) => b.assets - a.assets);
}

export default async function handler(req, res) {
    try {
        const response = await fetch(SOURCE_URL, {
            headers: {
                accept: 'text/html,application/xhtml+xml',
                'user-agent': 'Mozilla/5.0 NexusAlphasBot/1.0'
            }
        });

        const html = await response.text();

        if (!response.ok) {
            return res.status(response.status).json({
                error: `DeFiLlama CEX page error: ${response.status}`
            });
        }

        const text = stripHtml(html);
        const cexs = parseCexRows(text);

        if (!cexs.length) {
            return res.status(500).json({
                error: 'No CEX rows parsed from DeFiLlama Transparency page.'
            });
        }

        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');

        return res.status(200).json({
            source: 'defillama-cex-transparency',
            sourceUrl: SOURCE_URL,
            dataType: 'real_defillama_cex_transparency',
            estimated: false,
            updatedAt: new Date().toISOString(),
            count: cexs.length,
            cexs
        });
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'CEX Transparency proxy error.'
        });
    }
}
