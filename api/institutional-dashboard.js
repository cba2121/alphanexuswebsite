// /api/institutional-dashboard.js

const SOURCES = {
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

// ETF flows use official CryptoETF embeds in the browser; this endpoint serves RWA and treasury data.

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
    if (lower.includes('block')) return 'Block';
    if (lower.includes('galaxy digital')) return 'Galaxy Digital';
    if (lower.includes('american bitcoin')) return 'American Bitcoin';
    if (lower.includes('next technology')) return 'Next Technology Holding';

    return clean;
}

function parseBitcoinTreasuries(text) {
    const rawText = String(text || '')
        .replace(/\u00A0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const sectionStart = rawText.search(/Public Companies Ranked by Bitcoin Holdings|Top 100 Public Bitcoin Treasury Companies/i);

    let section = sectionStart >= 0
        ? rawText.slice(sectionStart)
        : rawText;

    const stopIndex = section.search(/Private Companies|Government Entities|ETFs and Exchanges|DeFi and Other|News/i);

    if (stopIndex > 0) {
        section = section.slice(0, stopIndex);
    }

    const companies = [
        { name: 'Strategy', ticker: 'MSTR', minBtc: 100000 },
        { name: 'Twenty One Capital', ticker: 'XXI', minBtc: 1000 },
        { name: 'Metaplanet', ticker: 'MPJPY', minBtc: 1000 },
        { name: 'MARA', ticker: 'MARA', minBtc: 1000 },
        { name: 'Bitcoin Standard Treasury Company', ticker: 'BSTR', minBtc: 1000 },
        { name: 'Bullish', ticker: 'BLSH', minBtc: 1000 },
        { name: 'Strive', ticker: 'ASST', minBtc: 1000 },
        { name: 'SpaceX', ticker: 'SPACEX', minBtc: 1000 },
        { name: 'Coinbase', ticker: 'COIN', minBtc: 1000 },
        { name: 'Riot', ticker: 'RIOT', minBtc: 1000 },
        { name: 'CleanSpark', ticker: 'CLSK', minBtc: 1000 },
        { name: 'Tesla', ticker: 'TSLA', minBtc: 1000 },
        { name: 'Hut 8', ticker: 'HUT', minBtc: 1000 },
        { name: 'Trump Media', ticker: 'DJT', minBtc: 1000 },
        { name: 'Block', ticker: 'XYZ', minBtc: 1000 },
        { name: 'American Bitcoin', ticker: 'ABTC', minBtc: 1000 },
        { name: 'Galaxy Digital', ticker: 'GLXY', minBtc: 1000 },
        { name: 'Next Technology Holding', ticker: 'NXTT', minBtc: 1000 }
    ];

    const rows = [];

    for (const company of companies) {
        const escapedName = company.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedTicker = company.ticker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        const nameIndex = section.toLowerCase().indexOf(company.name.toLowerCase());
        const tickerIndex = section.toLowerCase().indexOf(company.ticker.toLowerCase(), Math.max(0, nameIndex));

        if (nameIndex === -1 && tickerIndex === -1) continue;

        const start = nameIndex !== -1 ? nameIndex : tickerIndex;
        const chunk = section.slice(start, start + 500);

        const exactRegex = new RegExp(
            `${escapedName}[\\s\\S]{0,160}?\\b${escapedTicker}\\b[\\s\\S]{0,80}?(\\d{1,3}(?:,\\d{3})+|\\d{4,})`,
            'i'
        );

        let btc = null;
        const exactMatch = chunk.match(exactRegex);

        if (exactMatch?.[1]) {
            btc = parseBtcAmount(exactMatch[1]);
        }

        if (!btc) {
            const tickerRegex = new RegExp(
                `\\b${escapedTicker}\\b[\\s\\S]{0,80}?(\\d{1,3}(?:,\\d{3})+|\\d{4,})`,
                'i'
            );

            const tickerMatch = chunk.match(tickerRegex);

            if (tickerMatch?.[1]) {
                btc = parseBtcAmount(tickerMatch[1]);
            }
        }

        // Son güvenlik: chunk içindeki tüm büyük sayıları tara,
        // yıl gibi değerleri ele, en büyük mantıklı BTC değerini seç.
        const allNumbers = [...chunk.matchAll(/\b(\d{1,3}(?:,\d{3})+|\d{4,})\b/g)]
            .map((match) => parseBtcAmount(match[1]))
            .filter((num) => {
                if (!Number.isFinite(num)) return false;

                // 2024 / 2025 / 2026 gibi yılları ele.
                if (num >= 1900 && num <= 2100) return false;

                return num >= company.minBtc;
            });

        if ((!btc || btc < company.minBtc || (btc >= 1900 && btc <= 2100)) && allNumbers.length) {
            btc = Math.max(...allNumbers);
        }

        if (!btc || btc < company.minBtc) continue;
        if (btc >= 1900 && btc <= 2100) continue;

        rows.push({
            name: normalizeTreasuryName(company.name),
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
        .slice(0, 15);
}

async function fetchTreasuries() {
    try {
        const html = await fetch(SOURCES.bitcoinTreasuries, {
            headers: {
                accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'accept-language': 'en-US,en;q=0.9',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36'
            }
        }).then((r) => r.text());

        const text = stripHtml(html);
        const companies = parseBitcoinTreasuries(text);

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
        const [rwaProtocols, treasury] = await Promise.all([
            fetchRwaProtocols(),
            fetchTreasuries()
        ]);

        const totalRwaTvl = rwaProtocols.reduce((sum, item) => sum + item.tvl, 0);

       res.setHeader('Cache-Control', 'no-store, max-age=0');

        return res.status(200).json({
            source: 'defillama_bitcointreasuries',
            estimated: false,
            updatedAt: new Date().toISOString(),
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
