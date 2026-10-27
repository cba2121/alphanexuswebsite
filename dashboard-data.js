// Pure dashboard rules shared by the browser and regression tests.
(() => {
    const cards = {
        btc: { title: 'Bitcoin', symbol: 'BTC', section: 'market-data' },
        eth: { title: 'Ethereum', symbol: 'ETH', section: 'market-data' },
        sentiment: { title: 'Fear & Greed', section: 'sentiment' },
        oi: { title: 'BTC open interest', section: 'advanced-analytics' },
        rwa: { title: 'RWA protocol TVL', section: 'institutional-dashboard' },
        treasury: { title: 'Company BTC holdings', section: 'institutional-dashboard' },
        watchlist: { title: 'My watchlist', section: 'watchlist' }
    };
    const presets = {
        balanced: ['btc', 'eth', 'sentiment', 'oi', 'rwa', 'treasury'],
        longterm: ['btc', 'eth', 'treasury', 'sentiment', 'watchlist', 'rwa'],
        derivatives: ['btc', 'eth', 'oi', 'sentiment'],
        defi: ['eth', 'rwa', 'btc', 'watchlist']
    };
    const feeds = {
        quotes: { name: 'Market prices', provider: 'CoinPaprika', section: 'market-data', maxAge: 15 * 60000, timeLabel: 'Price report', source: 'https://coinpaprika.com/' },
        sentiment: { name: 'Fear & Greed', provider: 'Alternative.me', section: 'sentiment', maxAge: 36 * 3600000, timeLabel: 'Daily report', source: 'https://alternative.me/crypto/fear-and-greed-index/' },
        oi: { name: 'BTC open interest', provider: 'Binance Futures', section: 'advanced-analytics', maxAge: 90 * 60000, timeLabel: 'Hourly observation', source: 'https://www.binance.com/en/futures/BTCUSDT' },
        rwa: { name: 'RWA protocol TVL', provider: 'DeFiLlama', section: 'institutional-dashboard', maxAge: 15 * 60000, timeLabel: 'Snapshot fetched', source: 'https://defillama.com/protocols/RWA' },
        treasury: { name: 'Company BTC holdings', provider: 'CoinGecko', section: 'institutional-dashboard', maxAge: 15 * 60000, timeLabel: 'Snapshot fetched', source: 'https://www.coingecko.com/en/treasuries/bitcoin' }
    };
    const number = value => value === null || value === undefined || value === '' || typeof value === 'boolean' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
    function preferences(value) {
        const ids = Array.isArray(value?.cards) ? [...new Set(value.cards.filter(id => typeof id === 'string' && Object.hasOwn(cards, id)))] : null;
        return { version: 1, cards: ids ?? [...presets.balanced] };
    }
    function move(ids, id, step) {
        const next = [...ids], from = next.indexOf(id), to = from + step;
        if (from >= 0 && to >= 0 && to < next.length) [next[from], next[to]] = [next[to], next[from]];
        return next;
    }
    function state(entry, maxAge, now = Date.now()) {
        if (entry?.loading) return { code: 'loading', label: 'Checking' };
        if (entry?.error) return { code: 'issue', label: entry.data ? 'Update failed · previous data' : 'Unavailable' };
        if (!entry?.data) return { code: 'empty', label: 'Not checked' };
        const stamp = number(entry.sourceAt);
        if (stamp === null || stamp <= 0 || stamp > now + 300000) return { code: 'unknown', label: 'Report time unverified' };
        if (now - stamp > maxAge) return { code: 'stale', label: 'Delayed' };
        if (entry.saved) return { code: 'saved', label: 'Saved snapshot' };
        return { code: 'fresh', label: 'On schedule' };
    }
    function openInterest(raw) {
        if (!Array.isArray(raw)) throw new Error('Invalid open-interest response');
        const unique = new Map();
        for (const row of raw) {
            const timestamp = number(row.timestamp), contracts = number(row.sumOpenInterest), usd = number(row.sumOpenInterestValue);
            if (timestamp > 0 && contracts > 0) unique.set(timestamp, { timestamp, contracts, usd });
        }
        const rows = [...unique.values()].sort((a, b) => a.timestamp - b.timestamp);
        if (!rows.length) throw new Error('Open interest unavailable');
        const latest = rows.at(-1), target = latest.timestamp - 86400000;
        const previous = rows.find(row => Math.abs(row.timestamp - target) <= 60000);
        return { ...latest, change: previous ? (latest.contracts / previous.contracts - 1) * 100 : null };
    }
    function fearGreed(raw) {
        const rows = (Array.isArray(raw?.data) ? raw.data : []).map(row => ({
            value: number(row.value), timestamp: number(row.timestamp) * 1000,
            classification: ['Extreme Fear','Fear','Neutral','Greed','Extreme Greed'].includes(row.value_classification) ? row.value_classification : null
        })).filter(row => row.value !== null && row.value >= 0 && row.value <= 100 && row.timestamp > 0)
            .sort((a, b) => b.timestamp - a.timestamp);
        if (!rows.length) throw new Error('Daily sentiment report unavailable');
        const current = rows[0], previous = rows.find(row => row.timestamp < current.timestamp);
        return { ...current, change: previous ? current.value - previous.value : null };
    }

    globalThis.NexusDashboard = { cards, presets, feeds, preferences, move, state, openInterest, fearGreed, number };
})();

