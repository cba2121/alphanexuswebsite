// Personalized overview. Public snapshots and layout only; no account is required.
(() => {
    const D = NexusDashboard, esc = NexusData.escape;
    const PREFS = 'nexus-dashboard-layout-v1', SNAPSHOT = 'nexus-dashboard-snapshot-v1';
    const usd = value => D.number(value) === null ? '--' : new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits: value < 1 ? 6 : 2}).format(value);
    const compact = value => D.number(value) === null ? '--' : new Intl.NumberFormat('en-US', {notation:'compact', maximumFractionDigits:2}).format(value);
    const pct = value => D.number(value) === null ? '24h change unavailable' : (value > 0 ? '+' : '') + D.number(value).toFixed(2) + '%';
    const utc = value => Number.isFinite(value) && value > 0 ? new Date(value).toISOString().replace('T',' ').slice(0,16) + ' UTC' : 'Not supplied';
    function read(key, fallback) {
        try { const text = localStorage.getItem(key); return text && text.length < 250000 ? JSON.parse(text) : fallback; } catch { return fallback; }
    }

    class Dashboard {
        constructor() {
            this.layout = D.preferences(read(PREFS, null));
            this.entries = {};
            this.busy = false;
            this.etfAsset = 'btc';
            const saved = read(SNAPSHOT, {});
            for (const id of Object.keys(D.feeds)) {
                const entry = saved?.[id];
                if (entry && typeof entry === 'object' && entry.data && typeof entry.data === 'object') {
                    this.entries[id] = {data:entry.data, sourceAt:D.number(entry.sourceAt), lastSuccess:D.number(entry.lastSuccess), saved:true};
                }
            }
            this.bind();
            this.renderOptions();
            this.render();
            NexusData.activate('dashboard', () => { this.loadEmbed(); this.refresh(); });
            document.addEventListener('visibilitychange', () => {
                if (this.visible()) { this.render(); if (Date.now() - (this.lastAttempt || 0) >= 120000) this.refresh(); }
            });
            window.addEventListener('storage', event => {
                if (event.key === PREFS || event.key === null) {
                    this.layout = D.preferences(read(PREFS, null)); this.renderOptions(); this.renderCards();
                }
                if ((event.key === 'nexus_watchlist' || event.key === null) && this.visible()) this.refresh();
            });
            setInterval(() => { if (this.visible()) this.refresh(); }, 120000);
            setInterval(() => { if (this.visible()) this.render() }, 30000);
        }
        visible() { return !document.hidden && document.getElementById('dashboard').classList.contains('active'); }
        bind() {
            const section = document.getElementById('dashboard');
            section.addEventListener('click', event => {
                const go = event.target.closest('[data-dash-go]');
                if (go) {
                    if (go.dataset.dashGo === 'advanced-analytics') document.getElementById('oi-symbol-select').value = 'BTCUSDT';
                    document.querySelector('.sidebar-link[data-section="' + go.dataset.dashGo + '"]')?.click();
                }
                const move = event.target.closest('[data-dash-move]');
                if (move) {
                    const id = move.dataset.card, step = Number(move.dataset.dashMove);
                    this.layout.cards = D.move(this.layout.cards, id, step);
                    this.saveLayout(); this.renderOptions(); this.renderCards();
                    const button = document.querySelector('[data-card="' + id + '"][data-dash-move="' + step + '"]');
                    (button?.disabled ? document.getElementById('dash-option-' + id) : button)?.focus();
                }
                const asset = event.target.closest('[data-dash-etf]');
                if (asset && asset.dataset.dashEtf !== this.etfAsset) {
                    this.etfAsset = asset.dataset.dashEtf; this.loadEmbed();
                }
            });
            document.getElementById('dash-customize').addEventListener('click', () => this.toggleEditor());
            document.getElementById('dash-done').addEventListener('click', () => this.toggleEditor(false));
            document.getElementById('dash-refresh').addEventListener('click', () => this.refresh(true));
            document.getElementById('dash-reset').addEventListener('click', () => {
                this.layout = D.preferences(null); this.saveLayout(); this.renderOptions(); this.renderCards();
                document.getElementById('dash-preset').value = '';
            });
            document.getElementById('dash-preset').addEventListener('change', event => {
                const preset = D.presets[event.target.value];
                if (preset) { this.layout.cards = [...preset]; this.saveLayout(); this.renderOptions(); this.renderCards(); }
            });
            document.getElementById('dash-card-options').addEventListener('change', event => {
                if (!event.target.matches('[data-dash-card]')) return;
                const id = event.target.dataset.dashCard;
                this.layout.cards = event.target.checked ? [...this.layout.cards, id] : this.layout.cards.filter(card => card !== id);
                this.saveLayout(); this.renderOptions(); this.renderCards();
                document.getElementById('dash-option-' + id)?.focus();
            });
            document.querySelector('.dash-meta a').addEventListener('click', event => {
                event.preventDefault(); document.getElementById('dash-health').scrollIntoView({behavior:'smooth'}); document.getElementById('dash-health').focus({preventScroll:true});
            });
        }
        toggleEditor(open = document.getElementById('dash-editor').hidden) {
            document.getElementById('dash-editor').hidden = !open;
            document.getElementById('dash-customize').setAttribute('aria-expanded', String(open));
            (open ? document.getElementById('dash-preset') : document.getElementById('dash-customize')).focus();
        }
        saveLayout() {
            try {
                localStorage.setItem(PREFS, JSON.stringify(this.layout));
                document.getElementById('dash-save-status').textContent = 'Layout saved on this browser.';
            } catch {
                document.getElementById('dash-save-status').textContent = 'Browser storage unavailable. Layout works for this visit only.';
            }
        }
        saveSnapshot() {
            const snapshot = {};
            for (const [id, entry] of Object.entries(this.entries)) {
                if (entry.data) snapshot[id] = { data:entry.data, sourceAt:entry.sourceAt, lastSuccess:entry.lastSuccess };
            }
            try { localStorage.setItem(SNAPSHOT, JSON.stringify(snapshot)); } catch { /* Layout/status UI remains usable without storage. */ }
        }
        renderOptions() {
            const order = [...this.layout.cards, ...Object.keys(D.cards).filter(id => !this.layout.cards.includes(id))];
            document.getElementById('dash-card-options').innerHTML = order.map(id => {
                const index = this.layout.cards.indexOf(id);
                return '<div class="dash-option"><label><input type="checkbox" id="dash-option-' + id + '" data-dash-card="' + id + '"' + (index >= 0 ? ' checked' : '') + '>' +
                    '<span>' + D.cards[id].title + '</span></label><div><button type="button" data-card="' + id + '" data-dash-move="-1" aria-label="Move ' + D.cards[id].title + ' up"' + (index <= 0 ? ' disabled' : '') + '>↑</button>' +
                    '<button type="button" data-card="' + id + '" data-dash-move="1" aria-label="Move ' + D.cards[id].title + ' down"' + (index < 0 || index === this.layout.cards.length - 1 ? ' disabled' : '') + '>↓</button></div></div>';
            }).join('');
        }
        status(id) { return D.state(this.entries[id], D.feeds[id].maxAge); }
        badge(id) {
            const status = this.status(id);
            return '<span class="dash-state" data-feed-state="' + status.code + '">' + status.label + '</span>';
        }
        watchlist() {
            const saved = read('nexus_watchlist', []);
            return Array.isArray(saved) ? [...new Set(saved.map(item => typeof item === 'string' ? item : item?.id).filter(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id)))].slice(0,25) : [];
        }
        async refresh(force = false) {
            if (this.busy) return;
            this.busy = true; this.lastAttempt = Date.now();
            const button = document.getElementById('dash-refresh');
            button.disabled = true; button.textContent = '↻ Checking…';
            document.getElementById('dash-refresh-status').textContent = 'Checking sources independently…';
            for (const id of Object.keys(D.feeds)) this.entries[id] = { ...this.entries[id], loading:true, checkedAt:this.lastAttempt };
            this.render();
            const set = (id, data, sourceAt) => {
                this.entries[id] = {data, sourceAt, lastSuccess:Date.now(), checkedAt:this.lastAttempt, loading:false, saved:false, error:null};
                this.render(); this.saveSnapshot();
            };
            const fail = (id, message) => {
                this.entries[id] = {...this.entries[id], loading:false, error:message, checkedAt:Date.now()};
                this.render();
            };
            const json = (url, ttl = 60000) => NexusData.json(url, {ttl, force, timeout:20000});
            const quotes = (async () => {
                try {
                    const rows = await json('/api/coinpaprika?endpoint=/v1/tickers');
                    if (!Array.isArray(rows)) throw new Error('Price data unavailable');
                    const ids = new Set(['btc-bitcoin','eth-ethereum',...this.watchlist()]);
                    const selected = {};
                    for (const row of rows) {
                        if (!ids.has(row.id)) continue;
                        const price = D.number(row.quotes?.USD?.price);
                        if (!(price > 0)) continue;
                        selected[row.id] = {id:row.id, symbol:String(row.symbol || ''), price, change:D.number(row.quotes?.USD?.percent_change_24h), sourceAt:Date.parse(row.last_updated)};
                    }
                    if (!selected['btc-bitcoin'] || !selected['eth-ethereum']) throw new Error('BTC / ETH prices missing');
                    const sourceAt = Math.min(selected['btc-bitcoin'].sourceAt, selected['eth-ethereum'].sourceAt);
                    set('quotes', selected, Number.isFinite(sourceAt) ? sourceAt : null);
                } catch { fail('quotes', 'Price refresh failed. Try again shortly.'); }
            })();
            const sentiment = (async () => {
                try {
                    const data = D.fearGreed(await json('https://api.alternative.me/fng/?limit=2', 300000));
                    set('sentiment', data, data.timestamp);
                } catch { fail('sentiment', 'Daily report unavailable.'); }
            })();
            const oi = (async () => {
                try {
                    const raw = await json('/api/binance-futures?endpoint=/futures/data/openInterestHist&symbol=BTCUSDT&period=1h&limit=25', 120000);
                    const data = D.openInterest(raw); set('oi', data, data.timestamp);
                } catch { fail('oi', 'Hourly open-interest history unavailable.'); }
            })();
            const institutional = (async () => {
                try {
                    const data = await json('/api/institutional-dashboard', 300000);
                    for (const [id, key] of [['rwa','totalTvl'],['treasury','totalBtc']]) {
                        const value = D.number(data[id]?.[key]);
                        if (data[id]?.error || value === null || value < 0) {fail(id, 'This source did not return usable data.');continue;}
                        set(id, {value, count:D.number(data[id].count)}, Date.parse(data[id].observedAt));
                    }
                } catch {
                    fail('rwa', 'Institutional source update failed.');
                    fail('treasury', 'Institutional source update failed.');
                }
            })();
            await Promise.allSettled([quotes,sentiment,oi,institutional]);
            this.busy = false; button.disabled = false; button.textContent = '↻ Refresh data';
            const issue = Object.values(this.entries).some(entry => entry.error);
            document.getElementById('dash-refresh-status').textContent = (issue ? 'Some updates failed · ' : 'Last check · ') + utc(Date.now());
            this.render();
        }
        metric(id) {
            const quotes = this.entries.quotes?.data || {};
            if (id === 'btc' || id === 'eth') {
                const value = quotes[id === 'btc' ? 'btc-bitcoin' : 'eth-ethereum'];
                return {feed:'quotes', value:usd(value?.price), detail:pct(value?.change) + (D.number(value?.change) !== null ? ' · 24h' : ''), direction:D.number(value?.change)};
            }
            if (id === 'sentiment') {
                const data = this.entries.sentiment?.data;
                return {feed:id, value:data ? esc(D.number(data.value) ?? '--') + '<small>/100</small>' : '--', detail:data ? esc(data.classification || 'Classification not supplied') + ' · Daily report' : 'Daily report unavailable'};
            }
            if (id === 'oi') {
                const data = this.entries.oi?.data;
                return {feed:id, value:compact(data?.contracts) + (data ? '<small> BTC</small>' : ''), detail:pct(data?.change) + (D.number(data?.change) !== null ? ' · contracts, 24h' : ''), direction:D.number(data?.change)};
            }
            if (id === 'rwa' || id === 'treasury') {
                const data = this.entries[id]?.data;
                return {feed:id, value:data ? (id === 'rwa' ? '$' : '') + compact(data.value) + (id === 'treasury' ? '<small> BTC</small>' : '') : '--',
                    detail:id === 'rwa' ? 'RWA-category protocol TVL' : 'Reported holdings · not live balances'};
            }
            const ids = this.watchlist(), rows = ids.slice(0,3).map(key => {
                const data = quotes[key];
                const old = !data?.sourceAt || Date.now() - data.sourceAt > D.feeds.quotes.maxAge;
                return '<li><strong>' + esc(data?.symbol || key) + '</strong><span>' + usd(data?.price) + '</span><small>' + (old ? 'Time unverified / delayed' : pct(data?.change)) + '</small></li>';
            }).join('');
            return {feed:'quotes', value:ids.length ? String(ids.length) + '<small> followed</small>' : 'Your next pick',
                detail:ids.length ? 'Showing up to 3 of your first 25 saved coins' : 'Add coins in Watchlist to follow them here.', extra:rows ? '<ul class="dash-watchlist">' + rows + '</ul>' : ''};
        }
        renderCards() {
            const container = document.getElementById('dash-cards');
            if (!this.layout.cards.length) {
                container.innerHTML = '<div class="dash-empty"><h3>A clean slate.</h3><p>Use Customize to choose your cards. Your brief and data checks remain below.</p></div>';return;
            }
            container.innerHTML = this.layout.cards.map(id => {
                const def = D.cards[id], metric = this.metric(id), feed = D.feeds[metric.feed], entry = this.entries[metric.feed];
                const direction = metric.direction === null || metric.direction === undefined || metric.direction === 0 ? '' : metric.direction > 0 ? 'dash-up' : 'dash-down';
                return '<article class="dash-card" data-dash-card-id="' + id + '"><div class="dash-card-heading"><span>' + def.title + '</span>' + this.badge(metric.feed) + '</div>' +
                    '<div class="dash-value">' + metric.value + '</div><p class="dash-detail ' + direction + '">' + metric.detail + '</p>' + (metric.extra || '') +
                    '<div class="dash-card-bottom"><small>' + feed.provider + '<br>' + feed.timeLabel + ': ' + utc(entry?.sourceAt) + '</small><button type="button" data-dash-go="' + def.section + '" aria-label="Explore ' + def.title + '">↗</button></div></article>';
            }).join('');
        }
        renderBrief() {
            const quotes = this.entries.quotes?.data, fear = this.entries.sentiment?.data, oi = this.entries.oi?.data;
            const lines = [];
            if (quotes) {
                for (const [id,name] of [['btc-bitcoin','Bitcoin'],['eth-ethereum','Ethereum']]) {
                    const coin = quotes[id]; if (!coin) continue;
                    lines.push({feed:'quotes', title:name + ' · rolling 24h', text:D.number(coin.change) === null ? 'Price change unavailable in this snapshot.' :
                        name + ' ' + (coin.change === 0 ? 'was unchanged' : coin.change > 0 ? 'rose ' + Math.abs(coin.change).toFixed(2) + '%' : 'fell ' + Math.abs(coin.change).toFixed(2) + '%') + ' over 24h. Snapshot price: ' + usd(coin.price) + '.'});
                }
            }
            if (fear) lines.push({feed:'sentiment', title:'Sentiment · daily report', text:'Fear & Greed is ' + fear.value + '/100 (' + (fear.classification || 'classification not supplied') + '). ' +
                (fear.change === null ? 'Previous report unavailable.' : (fear.change > 0 ? '+' : '') + fear.change + ' points versus the previous report.')});
            if (oi) lines.push({feed:'oi', title:'BTC positioning · hourly observations', text:oi.change === null ? 'A matching observation from 24h earlier is missing; no change is estimated.' :
                'Open interest changed ' + pct(oi.change) + ' over 24h, measured in BTC contracts. This is not a price forecast.'});
            document.getElementById('dash-brief-list').innerHTML = lines.length ? lines.map(line => {
                const status = this.status(line.feed), entry = this.entries[line.feed];
                return '<li><div class="dash-brief-title"><strong>' + line.title + '</strong>' + (status.code !== 'fresh' ? this.badge(line.feed) : '') +
                    '</div><p>' + esc(line.text) + '</p><small>' + D.feeds[line.feed].provider + ' · ' + utc(entry.sourceAt) + '</small></li>';
            }).join('') : '<li class="dash-empty">Waiting for source observations. No substitute values are generated.</li>';
        }
        renderHealth() {
            let healthy = 0;
            document.getElementById('dash-health-list').innerHTML = Object.entries(D.feeds).map(([id,def]) => {
                const entry = this.entries[id], status = this.status(id); if (status.code === 'fresh') healthy++;
                return '<div class="dash-health-row"><div><strong>' + def.name + '</strong><a href="' + def.source + '" target="_blank" rel="noopener">' + def.provider + ' ↗</a></div>' +
                    '<div>' + this.badge(id) + '<small>' + (entry?.error || (id === 'treasury' ? 'Disclosure dates vary by company.' : id === 'rwa' ? 'Fetch time, not each protocol’s update time.' : 'Expected within ' + (def.maxAge / 3600000 >= 1 ? def.maxAge / 3600000 + 'h' : def.maxAge / 60000 + 'm') + '.')) + '</small></div>' +
                    '<div><small>' + def.timeLabel + '</small><span>' + utc(entry?.sourceAt) + '</span><small>Last successful check: ' + utc(entry?.lastSuccess) + '</small></div>' +
                    '<button type="button" data-dash-go="' + def.section + '" aria-label="Open panel for ' + def.name + '">Open panel →</button></div>';
            }).join('');
            document.getElementById('dash-health-count').textContent = healthy + '/' + Object.keys(D.feeds).length + ' sources on schedule';
        }
        loadEmbed() {
            const frame = document.getElementById('dash-etf-frame'), asset = this.etfAsset;
            if (frame.dataset.asset !== asset) {
                frame.dataset.asset = asset;
                frame.title = asset.toUpperCase() + ' spot ETF flows — CryptoETF';
                frame.src = 'https://cryptoetf.today/embed/widget?type=flow&assets=' + asset + '&period=1w&theme=dark&cefi=0';
                document.getElementById('dash-etf-source').href = 'https://cryptoetf.today/en/' + (asset === 'btc' ? 'bitcoin' : 'ethereum') + '-etf-flows';
            }
            document.querySelectorAll('[data-dash-etf]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.dashEtf === asset)));
        }
        render() {
            document.getElementById('dash-date').textContent = new Intl.DateTimeFormat('en-US', {weekday:'long', month:'short', day:'numeric', timeZone:'UTC'}).format(new Date()) + ' · UTC';
            this.renderCards(); this.renderBrief(); this.renderHealth();
        }
    }
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('dashboard')) window.nexusDashboard = new Dashboard();
    });
})();

