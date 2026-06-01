// /api/institutional-dashboard.js

const SOURCES = {
    btcEtf: 'https://farside.co.uk/bitcoin-etf-flow-all-data/',
    ethEtf: 'https://farside.co.uk/ethereum-etf-flow-all-data/',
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

    const raw = String(value).trim();

    if (!raw || raw === '-') return null;

    const negative = raw.startsWith('(') && raw.endsWith(')');
    const clean = raw
        .replace(/[(),$₿]/g, '')
        .replace(/,/g, '')
        .trim();

    const num = Number(clean);

    if (!Number.isFinite(num)) return null;

    return negative ? -num : num;
}

function parseFarsideEtf(text, asset) {
    const dateRegex = /\b\d{1,2}\s[A-Za-z]{3}\s\d{4}\b/g;
    const matches = [...text.matchAll(dateRegex)];

    const rows = [];

    for (let i = 0; i < matches.length; i++) {
        const start = matches[i].index;
        const end = matches[i + 1]?.index || text.length;
        const date = matches[i][0];

        let segment = text.slice(start + date.length, end);

        // Çok önemli:
        // Son tarih satırından sonra gelen Total / Average / Maximum / Minimum
        // özet satırlarını günlük flow gibi okumayı engeller.
        const stopWords = [' Total ', ' Average ', ' Maximum ', ' Minimum ', ' Source:'];

        for (const word of stopWords) {
            const idx = segment.indexOf(word);
            if (idx !== -1) {
                segment = segment.slice(0, idx);
            }
        }

        const values = segment.match(/\(?-?\d+(?:,\d{3})*(?:\.\d+)?\)?|-/g) || [];

        const parsed = values
            .map(parseNumber)
            .filter((v) => v !== null);

        if (!parsed.length) continue;

        // Farside satırında son numeric değer günlük Total flow kolonudur.
        const totalFlowUsdM = parsed[parsed.length - 1];

        rows.push({
            asset,
            date,
            totalFlowUsdM,
            rawValues: parsed
        });
    }

    const cleanRows = rows.filter((row) => Number.isFinite(row.totalFlowUsdM));

    return {
        asset,
        latest: cleanRows[cleanRows.length - 1] || null,
        last7: cleanRows.slice(-7),
        last30: cleanRows.slice(-30),
        totalLast7: cleanRows.slice(-7).reduce((sum, row) => sum + row.totalFlowUsdM, 0),
        totalLast30: cleanRows.slice(-30).reduce((sum, row) => sum + row.totalFlowUsdM, 0)
    };
}

async function fetchEtfFlows() {
    const [btcHtml, ethHtml] = await Promise.all([
        fetch(SOURCES.btcEtf, {
            headers: {
                accept: 'text/html',
                'user-agent': 'Mozilla/5.0 NexusAlphasBot/1.0'
            }
        }).then((r) => r.text()),
        fetch(SOURCES.ethEtf, {
            headers: {
                accept: 'text/html',
                'user-agent': 'Mozilla/5.0 NexusAlphasBot/1.0'
            }
        }).then((r) => r.text())
    ]);

    return {
        btc: parseFarsideEtf(stripHtml(btcHtml), 'BTC'),
        eth: parseFarsideEtf(stripHtml(ethHtml), 'ETH')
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

        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');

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
