// Same fixed spot basket for the dashboard and the detailed view.
const symbols = 'ETH BNB SOL XRP ADA AVAX DOGE DOT LINK TRX LTC BCH ATOM UNI XLM NEAR ICP FIL APT ARB OP INJ SUI SEI TIA AAVE RUNE ALGO VET GRT FTM SAND MANA AXS EGLD FLOW XTZ CHZ ENA ONDO'.split(' ');
const day = 86400000;
let cache;

export function performance90(rows, end) {
    if (!Array.isArray(rows)) return null;
    const open = stamp => Number(rows.find(row => row?.[0] === stamp)?.[1]);
    const startPrice = open(end - day * 90), endPrice = open(end);
    return startPrice > 0 && endPrice > 0 && Number.isFinite(startPrice + endPrice)
        ? (endPrice / startPrice - 1) * 100 : null;
}

async function snapshot(end) {
    const results = new Map();
    const queue = ['BTC', ...symbols];
    const signal = AbortSignal.timeout(16000);
    async function worker() {
        while (queue.length && !signal.aborted) {
            const symbol = queue.shift();
            try {
                const url = 'https://data-api.binance.vision/api/v3/klines?interval=1d&limit=91&symbol=' + symbol + 'USDT';
                const r = await fetch(url, {signal});
                if (r.ok) results.set(symbol, performance90(await r.json(), end));
            } catch { /* An unavailable pair is excluded and reduces coverage. */ }
        }
    }
    await Promise.all(Array.from({length:5}, worker));
    const btcPerf = results.get('BTC');
    const valid = symbols.map(s => results.get(s)).filter(Number.isFinite);
    if (!Number.isFinite(btcPerf) || valid.length < symbols.length / 2) throw Error('Insufficient coverage');
    const outperformed = valid.filter(p => p > btcPerf).length;
    return {index:Math.round(outperformed / valid.length * 100), outperformed, total:valid.length,
        basket:symbols.length, btcPerf, timestamp:end};
}

export default async function handler(req, res) {
    if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
    const end = Math.floor(Date.now()/day)*day;
    try {
        if (!cache || cache.end !== end || cache.until <= Date.now()) {
            const promise = snapshot(end);
            cache = {end, promise, until:Date.now()+3600000};
            promise.catch(() => { if (cache?.promise === promise) cache = null; });
        }
        const data = await cache.promise;
        const ttl = Math.max(0, Math.min(3600, Math.floor((end + day - Date.now())/1000)));
        res.setHeader('Cache-Control','public, max-age=0, s-maxage='+ttl);
        return res.status(200).json(data);
    } catch {
        res.setHeader('Cache-Control','no-store');
        return res.status(502).json({error:'Altcoin comparison unavailable'});
    }
}
