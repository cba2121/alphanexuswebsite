// /api/institutional-dashboard.js

const SOURCES = {
    btcEtf: 'https://farside.co.uk/btc/',
    ethEtf: 'https://farside.co.uk/eth/',
    btcEtfFallback: 'https://farside.co.uk/bitcoin-etf-flow-all-data/',
    ethEtfFallback: 'https://farside.co.uk/ethereum-etf-flow-all-data/',
    defillamaProtocols: 'https://api.llama.fi/protocols',
    bitcoinTreasuries: 'https://bitcointreasuries.net/'
};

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

function parseNumber(value) {
    if (value === undefined || value === null) return null;

    const raw = String(value)
        .replace(/\u00A0/g, ' ')
        .replace(/−/g, '-')
        .trim();

    if (!raw || raw === '-' || raw === '–' || raw === '—') return null;

    const negative = raw.startsWith('(') || raw.startsWith('-');

    const clean = raw
        .replace(/[()$₿,*]/g, '')
        .replace(/,/g, '')
        .replace(/−/g, '-')
        .trim();

    const num = Number(clean);

    if (!Number.isFinite(num)) return null;

    return negative ? -Math.abs(num) : num;
}
function parseFarsideDate(dateText) {
    const months = {
        jan: 0,
        feb: 1,
        mar: 2,
        apr: 3,
        may: 4,
        jun: 5,
        jul: 6,
        aug: 7,
        sep: 8,
        sept: 8,
        oct: 9,
        nov: 10,
        dec: 11
    };

    const match = String(dateText || '').match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);

    if (!match) return 0;

    const day = Number(match[1]);
    const month = months[match[2].toLowerCase()];
    const year = Number(match[3]);

    if (!Number.isFinite(day) || month === undefined || !Number.isFinite(year)) return 0;

    return new Date(Date.UTC(year, month, day)).getTime();
}
function parseFarsideEtf(text, asset) {
    const cleanText = stripHtml(text)
        .replace(/\u00A0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const monthPattern = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';
    const dateRegex = new RegExp(`\\b\\d{1,2}\\s+${monthPattern}\\s+\\d{4}\\b`, 'gi');

    const matches = [...cleanText.matchAll(dateRegex)];
    const rows = [];

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index;
        const end = matches[i + 1]?.index || cleanText.length;
        const date = matches[i][0];

        let segment = cleanText.slice(start + date.length, end);

        const stopIndex = segment.search(/\b(Total|Average|Maximum|Minimum|Source:|Note:)\b/i);

        if (stopIndex !== -1) {
            segment = segment.slice(0, stopIndex);
        }

        const values = segment.match(/\(?-?\d[\d,]*(?:\.\d+)?\)?\*?/g) || [];

        const parsed = values
            .map(parseNumber)
            .filter((v) => Number.isFinite(v));

        if (!parsed.length) continue;

        rows.push({
            asset,
            date,
            totalFlowUsdM: parsed[parsed.length - 1],
            rawValues: parsed
        });
    }

const cleanRows = rows
    .filter((row) => Number.isFinite(row.totalFlowUsdM))
    .map((row) => ({
        ...row,
        timestamp: parseFarsideDate(row.date)
    }))
    .filter((row) => row.timestamp > 0)
    .sort((a, b) => a.timestamp - b.timestamp);

const last7 = cleanRows.slice(-7);
const last30 = cleanRows.slice(-30);

return {
    asset,
    latest: cleanRows[cleanRows.length - 1] || null,
    last7,
    last30,
    totalLast7: last7.reduce((sum, row) => sum + row.totalFlowUsdM, 0),
    totalLast30: last30.reduce((sum, row) => sum + row.totalFlowUsdM, 0),
    rowCount: cleanRows.length
};
}

async function fetchFarsideHtml(url) {
    const response = await fetch(url, {
        headers: {
            accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'accept-language': 'en-US,en;q=0.9',
            'cache-control': 'no-cache',
            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36'
        }
    });

    const html = await response.text();

    if (!response.ok) {
        throw new Error(`Farside fetch failed: ${response.status}`);
    }

    return html;
}

async function fetchAndParseEtf(asset, urls) {
    const errors = [];

    for (const url of urls) {
        try {
            const html = await fetchFarsideHtml(url);
            const parsed = parseFarsideEtf(html, asset);

            if (parsed.last7.length > 0 && parsed.latest) {
                return {
                    ...parsed,
                    sourceUrl: url
                };
            }

            errors.push(`${url}: no ETF rows parsed`);
        } catch (error) {
            errors.push(`${url}: ${error.message}`);
        }
    }

    return {
        asset,
        latest: null,
        last7: [],
        last30: [],
        totalLast7: 0,
        totalLast30: 0,
        rowCount: 0,
        error: errors.join(' | ')
    };
}

async function fetchEtfFlows() {
    const [btc, eth] = await Promise.all([
        fetchAndParseEtf('BTC', [
            SOURCES.btcEtf,
            SOURCES.btcEtfFallback
        ]),
        fetchAndParseEtf('ETH', [
            SOURCES.ethEtf,
            SOURCES.ethEtfFallback
        ])
    ]);

    return {
        btc,
        eth
    };
}

async function fetchRwaProtocols() {
    const response = await fetch(SOURCES.defillamaProtocols, {
        headers: {
            accept: 'application/json'
        }
    });

    const data = await response.json();

    if (!Array.isArray(data)) return [];

    return data
        .filter((item) => {
            const category = String(item.category || '').toLowerCase();
            const name = String(item.name || '').toLowerCase();
            const description = String(item.description || '').toLowerCase();

            return (
                category.includes('rwa') ||
                category.includes('real world') ||
                name.includes('rwa') ||
                description.includes('real world asset') ||
                description.includes('tokenized') ||
                description.includes('treasury')
            );
        })
        .map((item) => ({
            name: item.name,
            slug: item.slug || '',
            category: item.category || 'RWA',
            tvl: Number(item.tvl || 0),
            change_1d: Number(item.change_1d || 0),
            change_7d: Number(item.change_7d || 0),
            change_1m: Number(item.change_1m || 0),
            chains: Array.isArray(item.chains) ? item.chains : [],
            url: item.url || ''
        }))
        .filter((item) => item.tvl > 0)
        .sort((a, b) => b.tvl - a.tvl);
}

function parseBitcoinTreasuries(text) {
    const knownCompanies = [
        'Strategy',
        'Twenty One Capital',
        'Metaplanet',
        'MARA',
        'Bitcoin Standard Treasury Company',
        'Bullish',
        'Strive',
        'Coinbase',
        'CleanSpark',
        'Riot',
        'Hut 8',
        'Tesla',
        'Block',
        'Semler Scientific',
        'Galaxy Digital'
    ];

    const rows = [];

    for (const name of knownCompanies) {
        const idx = text.toLowerCase().indexOf(name.toLowerCase());
        if (idx === -1) continue;

        const chunk = text.slice(idx, idx + 180);

        const btcMatch = chunk.match(/\b([\d,]{2,}(?:\.\d+)?)\b/);
        const btc = btcMatch ? parseNumber(btcMatch[1]) : null;

        if (!btc || btc <= 0) continue;

        rows.push({
            name,
            btc
        });
    }

    const unique = [];
    const seen = new Set();

    for (const row of rows) {
        if (seen.has(row.name)) continue;
        seen.add(row.name);
        unique.push(row);
    }

    return unique.sort((a, b) => b.btc - a.btc).slice(0, 12);
}

async function fetchTreasuries() {
    try {
        const html = await fetch(SOURCES.bitcoinTreasuries, {
            headers: {
                accept: 'text/html',
                'user-agent': 'Mozilla/5.0 NexusAlphasBot/1.0'
            }
        }).then((r) => r.text());

        const text = stripHtml(html);
        const companies = parseBitcoinTreasuries(text);

        return {
            source: 'bitcointreasuries.net',
            companies,
            totalBtc: companies.reduce((sum, item) => sum + item.btc, 0)
        };
    } catch {
        return {
            source: 'bitcointreasuries.net',
            companies: [],
            totalBtc: 0
        };
    }
}

export default async function handler(req, res) {
    try {
        const [etf, rwaProtocols, treasury] = await Promise.all([
            fetchEtfFlows(),
            fetchRwaProtocols(),
            fetchTreasuries()
        ]);

        const totalRwaTvl = rwaProtocols.reduce((sum, item) => sum + item.tvl, 0);

       res.setHeader('Cache-Control', 'no-store, max-age=0');

        return res.status(200).json({
            source: 'farside_defillama_bitcointreasuries',
            estimated: false,
            updatedAt: new Date().toISOString(),
            etf,
            rwa: {
                totalTvl: totalRwaTvl,
                protocols: rwaProtocols.slice(0, 25)
            },
            treasury
        });
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'Institutional dashboard proxy error.'
        });
    }
}
