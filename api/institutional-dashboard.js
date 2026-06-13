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

function parseBtcAmount(value) {
    if (value === undefined || value === null) return null;

    let raw = String(value)
        .replace(/\u00A0/g, ' ')
        .replace(/[₿$]/g, '')
        .trim();

    if (!raw) return null;

    // 43,514 -> 43514
    // 43.514 -> 43514
    // 818334 -> 818334
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) {
        raw = raw.replace(/,/g, '');
    } else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw)) {
        raw = raw.replace(/\./g, '').replace(',', '.');
    } else {
        raw = raw.replace(/,/g, '');
    }

    const num = Number(raw);

    return Number.isFinite(num) ? num : null;
}

function extractBtcFromChunk(chunk) {
    const text = String(chunk || '');

    const patterns = [
        /reported to hold\s+([\d,.]+)\s*BTC/gi,
        /currently holds?\s+([\d,.]+)\s*BTC/gi,
        /holds?\s+([\d,.]+)\s*BTC/gi,
        /holding\s+([\d,.]+)\s*BTC/gi,
        /([\d,.]+)\s*BTC\s+on their balance sheet/gi,
        /([\d,.]+)\s*BTC/gi
    ];

    const candidates = [];

    for (const pattern of patterns) {
        const matches = [...text.matchAll(pattern)];

        for (const match of matches) {
            const value = parseBtcAmount(match[1]);

            if (value && value > 0) {
                candidates.push(value);
            }
        }
    }

    if (!candidates.length) return null;

    return Math.max(...candidates);
}

function normalizeTreasuryName(name) {
    const clean = String(name || '')
        .replace(/\s+/g, ' ')
        .replace(/\s+,/g, ',')
        .trim();

    const lower = clean.toLowerCase();

    if (lower.includes('strategy') || lower.includes('microstrategy')) return 'Strategy';
    if (lower.includes('twenty one capital')) return 'Twenty One Capital';
    if (lower.includes('metaplanet')) return 'Metaplanet';
    if (lower.includes('mara')) return 'MARA';
    if (lower.includes('bitcoin standard treasury')) return 'Bitcoin Standard Treasury Company';
    if (lower.includes('bullish')) return 'Bullish';
    if (lower.includes('strive')) return 'Strive';
    if (lower.includes('spacex')) return 'SpaceX';
    if (lower.includes('coinbase')) return 'Coinbase';
    if (lower.includes('riot')) return 'Riot';
    if (lower.includes('cleanspark')) return 'CleanSpark';
    if (lower.includes('tesla')) return 'Tesla';
    if (lower.includes('hut 8')) return 'Hut 8';
    if (lower.includes('trump media')) return 'Trump Media';
    if (lower.includes('block,')) return 'Block';
    if (lower === 'block inc' || lower === 'block, inc.') return 'Block';
    if (lower.includes('american bitcoin')) return 'American Bitcoin';
    if (lower.includes('galaxy digital')) return 'Galaxy Digital';
    if (lower.includes('next technology')) return 'Next Technology Holding';
    if (lower.includes('procap')) return 'ProCap Financial';
    if (lower.includes('gemini')) return 'Gemini';
    if (lower.includes('nakamoto')) return 'Nakamoto';

    return clean
        .replace(/\s+Inc\.?$/i, '')
        .replace(/\s+Corp\.?$/i, '')
        .replace(/\s+Corporation$/i, '')
        .replace(/\s+Ltd\.?$/i, '')
        .replace(/\s+PLC$/i, '')
        .trim();
}

function parseBitcoinTreasuries(text) {
    const rawText = String(text || '')
        .replace(/\u00A0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const sectionStart = rawText.search(/Top\s+100\s+Public\s+Bitcoin\s+Treasury\s+Companies/i);

    let section = sectionStart >= 0
        ? rawText.slice(sectionStart)
        : rawText;

    const headerStart = section.search(/\bRank\b[\s\S]*?\bTicker\b[\s\S]*?\bBitcoin\b/i);

    if (headerStart >= 0) {
        section = section.slice(headerStart);
    }

    const stopIndex = section.search(/\bPrivate Companies\b|\bGovernment Entities\b|\bETFs and Exchanges\b|\bDeFi and Other\b/i);

    if (stopIndex > 0) {
        section = section.slice(0, stopIndex);
    }

    const rows = [];

    /*
      BitcoinTreasuries ana tablo formatı:
      1 Strategy MSTR 845,256 [0.88]
      2 Twenty One Capital XXI 43,514 [1.34]
      3 Metaplanet Inc. MPJPY 40,177 [0.84]
    */
    const rowRegex = /(?:^|\s)(\d{1,3})\s+(.+?)\s+([A-Z0-9.]{2,12})\s+(\d{1,3}(?:,\d{3})+|\d{3,})(?:\s+\[\d+(?:\.\d+)?\])?/g;

    for (const match of section.matchAll(rowRegex)) {
        const rank = Number(match[1]);
        const rawName = match[2];
        const ticker = match[3];
        const btc = parseBtcAmount(match[4]);

        if (!Number.isFinite(rank) || rank <= 0 || rank > 120) continue;
        if (!btc || btc <= 0) continue;

        let name = String(rawName || '')
            .replace(/Image:\s*BitcoinTreasuries logo/gi, '')
            .replace(/Country flag/gi, '')
            .replace(/\bRank\b/gi, '')
            .replace(/\bTicker\b/gi, '')
            .replace(/\bBitcoin\b/gi, '')
            .replace(/\bmNAV\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!name) continue;
        if (name.length > 90) continue;

        const normalizedName = normalizeTreasuryName(name);

        rows.push({
            rank,
            name: normalizedName,
            ticker,
            btc
        });
    }

    const map = new Map();

    for (const row of rows) {
        const key = row.name.toLowerCase();

        if (!map.has(key) || row.btc > map.get(key).btc) {
            map.set(key, row);
        }
    }

    return [...map.values()]
        .filter((row) => Number.isFinite(Number(row.btc)) && Number(row.btc) > 0)
        .sort((a, b) => b.btc - a.btc)
        .slice(0, 15)
        .map((row) => ({
            name: row.name,
            btc: row.btc
        }));
}

async function fetchStrategyTreasury() {
    try {
        const html = await fetch('https://bitcointreasuries.net/public-companies/strategy', {
            headers: {
                accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'accept-language': 'en-US,en;q=0.9',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36'
            }
        }).then((r) => r.text());

        const text = stripHtml(html);
        const btc = extractBtcFromChunk(text);

        if (!btc || btc <= 0) return null;

        return {
            name: 'Strategy',
            btc
        };
    } catch (error) {
        console.warn('[Treasury] Strategy correction failed:', error.message);
        return null;
    }
}

function mergeTreasuryRows(rows, correctionRows = []) {
    const map = new Map();

    for (const row of rows || []) {
        if (!row?.name || !row?.btc) continue;

        const key = row.name.toLowerCase();

        if (!map.has(key) || row.btc > map.get(key).btc) {
            map.set(key, row);
        }
    }

    for (const row of correctionRows || []) {
        if (!row?.name || !row?.btc) continue;

        const key = row.name.toLowerCase();
        map.set(key, row);
    }

    return [...map.values()]
        .filter((row) => Number.isFinite(Number(row.btc)) && Number(row.btc) > 0)
        .sort((a, b) => b.btc - a.btc)
        .slice(0, 15);
}

async function fetchTreasuries() {
    try {
        const [mainHtml, strategyRow] = await Promise.all([
            fetch(SOURCES.bitcoinTreasuries, {
                headers: {
                    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'accept-language': 'en-US,en;q=0.9',
                    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36'
                }
            }).then((r) => r.text()),

            fetchStrategyTreasury()
        ]);

        const text = stripHtml(mainHtml);
        const parsedRows = parseBitcoinTreasuries(text);
        const companies = mergeTreasuryRows(parsedRows, [strategyRow]);

        return {
            source: 'bitcointreasuries.net',
            companies,
            totalBtc: companies.reduce((sum, item) => sum + Number(item.btc || 0), 0)
        };
    } catch (error) {
        return {
            source: 'bitcointreasuries.net',
            companies: [],
            totalBtc: 0,
            error: error.message || 'Treasury parse failed.'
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
