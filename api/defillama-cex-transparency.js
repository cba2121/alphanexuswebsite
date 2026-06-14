// /api/defillama-cex-transparency.js

const DIRECT_URL = 'https://defillama.com/cexs';
const JINA_URL = 'https://r.jina.ai/https://defillama.com/cexs';
const JINA_PREVIEW_URL = 'https://r.jina.ai/https://preview.dl.llama.fi/cexs';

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

function normalizeText(input = '') {
    return decodeHtml(String(input || ''))
        .replace(/\u00A0/g, ' ')
        .replace(/\r/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n+/g, '\n')
        .trim();
}

function getSection(text) {
    const normalized = normalizeText(text);

    const start = normalized.search(/CEX Transparency|CEXs ranked by Assets/i);

    let section = start >= 0 ? normalized.slice(start) : normalized;

    const stop = section.search(/Custom range Inflows|FAQ|How do I subscribe|Data Definitions|About Us|Terms of Service/i);

    if (stop > 0) {
        section = section.slice(0, stop);
    }

    return section;
}

function extractMoneyValues(chunk) {
    const matches = [];

    const regex = /-?\$?\d[\d,.]*(?:k|m|b|t)?/gi;

    for (const match of chunk.matchAll(regex)) {
        const raw = match[0];

        // Leverage değerlerini alma: 0.19x, 2.32x vb.
        const after = chunk.slice(match.index + raw.length, match.index + raw.length + 2);

        if (after.toLowerCase().startsWith('x')) continue;

        matches.push(raw);
    }

    return matches;
}

function parseCexRows(rawText) {
    const section = getSection(rawText);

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

    const lowerSection = section.toLowerCase();

    for (let i = 0; i < exchangeNames.length; i++) {
        const name = exchangeNames[i];
        const start = lowerSection.indexOf(name.toLowerCase());

        if (start === -1) continue;

        let end = section.length;

        for (const nextName of exchangeNames) {
            if (nextName === name) continue;

            const nextIndex = lowerSection.indexOf(nextName.toLowerCase(), start + name.length);

            if (nextIndex !== -1 && nextIndex > start && nextIndex < end) {
                end = nextIndex;
            }
        }

        const chunk = section.slice(start + name.length, end);

        const moneyMatches = extractMoneyValues(chunk);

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

async function fetchText(url, mode = 'direct') {
    const headers = mode === 'direct'
        ? {
            accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'accept-language': 'en-US,en;q=0.9,tr;q=0.8',
            'cache-control': 'no-cache',
            pragma: 'no-cache',
            referer: 'https://defillama.com/',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
        }
        : {
            accept: 'text/plain,text/markdown,*/*',
            'user-agent': 'Mozilla/5.0 AlphaNexusBot/1.0'
        };

    const response = await fetch(url, { headers });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(`${mode} fetch failed: ${response.status}`);
    }

    return text;
}

async function fetchCexText() {
    const attempts = [
        { url: DIRECT_URL, mode: 'direct', source: 'defillama_direct' },
        { url: JINA_URL, mode: 'jina', source: 'jina_reader_defillama' },
        { url: JINA_PREVIEW_URL, mode: 'jina', source: 'jina_reader_preview' }
    ];

    const errors = [];

    for (const attempt of attempts) {
        try {
            const raw = await fetchText(attempt.url, attempt.mode);
            const text = attempt.mode === 'direct' ? stripHtml(raw) : normalizeText(raw);
            const cexs = parseCexRows(text);

            if (cexs.length > 0) {
                return {
                    source: attempt.source,
                    sourceUrl: attempt.url,
                    text,
                    cexs
                };
            }

            errors.push(`${attempt.source}: no CEX rows parsed`);
        } catch (error) {
            errors.push(`${attempt.source}: ${error.message}`);
        }
    }

    throw new Error(errors.join(' | '));
}

export default async function handler(req, res) {
    try {
        const result = await fetchCexText();
        const cexs = result.cexs;

        const totalAssets = cexs.reduce((sum, item) => sum + Number(item.assets || 0), 0);
        const totalCleanAssets = cexs.reduce((sum, item) => sum + Number(item.cleanAssets || 0), 0);
        const totalInflow24h = cexs.reduce((sum, item) => sum + Number(item.inflow24h || 0), 0);

        res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1800');

        return res.status(200).json({
            source: result.source,
            sourceUrl: result.sourceUrl,
            estimated: false,
            updatedAt: new Date().toISOString(),
            totalAssets,
            totalCleanAssets,
            totalInflow24h,
            cexs
        });
    } catch (error) {
        // Önemli: burada 403 dönmüyoruz.
        // Frontend kırılmasın diye 200 + boş data dönüyoruz.
        return res.status(200).json({
            source: 'defillama_cex_transparency',
            estimated: false,
            degraded: true,
            updatedAt: new Date().toISOString(),
            totalAssets: 0,
            totalCleanAssets: 0,
            totalInflow24h: 0,
            cexs: [],
            error: error.message || 'CEX transparency data temporarily unavailable.'
        });
    }
}
