class NarrativeRadar {
    constructor() {
        this.loaded = false;
        this.results = [];
        this.trendingCoinIds = new Set();
        this.trendingCategoryIds = new Set();
        this.scoreChart = null;
        this.isScanning = false;

    this.narratives = [
    {
        key: 'ai',
        name: 'AI',
        icon: '🤖',
        preferredIds: ['artificial-intelligence', 'ai-agents'],
        keywords: ['artificial intelligence', 'ai']
    },
    {
        key: 'rwa',
        name: 'RWA',
        icon: '🏦',
        preferredIds: ['real-world-assets-rwa'],
        keywords: ['real world assets', 'rwa']
    },
    {
        key: 'depin',
        name: 'DePIN',
        icon: '📡',
        preferredIds: ['depin', 'decentralized-physical-infrastructure-network-depin'],
        keywords: ['depin', 'physical infrastructure']
    },
    {
        key: 'gaming',
        name: 'Gaming',
        icon: '🎮',
        preferredIds: ['gaming', 'gaming-blockchains'],
        keywords: ['gaming', 'gamefi']
    },
    {
        key: 'layer2',
        name: 'Layer 2',
        icon: '🧱',
        preferredIds: ['layer-2'],
        keywords: ['layer 2', 'layer-2', 'l2']
    },
    {
        key: 'meme',
        name: 'Meme',
        icon: '🐸',
        preferredIds: ['meme-token'],
        keywords: ['meme']
    },
    {
        key: 'restaking',
        name: 'Restaking',
        icon: '♻️',
        preferredIds: ['restaking', 'liquid-restaking-tokens'],
        keywords: ['restaking', 'liquid restaking']
    },
    {
        key: 'perpdex',
        name: 'Perp DEX',
        icon: '📈',
        preferredIds: ['decentralized-perpetuals', 'perpetuals'],
        keywords: ['perpetual', 'perps', 'decentralized perpetuals']
    },
    {
        key: 'modular',
        name: 'Modular',
        icon: '🧩',
        preferredIds: ['modular-blockchain'],
        keywords: ['modular blockchain', 'modular']
    }
];

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            sort: document.getElementById('narrative-sort'),
            view: document.getElementById('narrative-view'),
            limit: document.getElementById('narrative-limit'),
            refreshBtn: document.getElementById('narrative-refresh-btn'),
            status: document.getElementById('narrative-status'),
            lastUpdate: document.getElementById('narrative-last-update'),
            leader: document.getElementById('narrative-leader'),
            leaderNote: document.getElementById('narrative-leader-note'),
            bullishCount: document.getElementById('narrative-bullish-count'),
            weakCount: document.getElementById('narrative-weak-count'),
            trendingCount: document.getElementById('narrative-trending-count'),
            insights: document.getElementById('narrative-insights'),
            cards: document.getElementById('narrative-cards'),
            tbody: document.getElementById('narrative-tbody'),
            chart: document.getElementById('narrative-score-chart')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.runScan(true));
        this.els.sort?.addEventListener('change', () => this.render());
        this.els.view?.addEventListener('change', () => this.render());
        this.els.limit?.addEventListener('change', () => this.runScan(true));
    }

    observeSection() {
        // The category scan is independent of the lightweight sector table.
        const panel = document.querySelector('#narrative-radar .narrative-control-panel');
        const check = () => {
            if (!this.loaded && panel?.closest('.page.active') && panel.getBoundingClientRect().top < innerHeight)
                this.runScan();
        };
        if ('IntersectionObserver' in window && panel) {
            this.observer = new IntersectionObserver(entries => {
                if (entries.some(entry=>entry.isIntersecting && entry.intersectionRatio>=0.5)) check();
            }, {threshold:0.5});
            this.observer.observe(panel);
        } else NexusData.activate('narrative-radar',check);
    }

async runScan(force = false) {
    if (this.isScanning) return;
    if (this.loaded && !force) return;

    this.isScanning = true;
    this.loaded = true;
    this.setLoading();

    try {
        const limit = Number(this.els.limit?.value || 15);

        this.setStatus('Loading category map and trending data...');

        const [categoryList, trending] = await Promise.all([
            this.fetchJson('https://api.coingecko.com/api/v3/coins/categories/list').catch(() => []),
            this.fetchJson('https://api.coingecko.com/api/v3/search/trending').catch(() => ({ coins: [], categories: [] }))
        ]);

        this.parseTrending(trending);

        const resolved = this.narratives.map((narrative) => ({
            ...narrative,
            categoryId: this.resolveCategoryId(narrative, categoryList)
        }));

        this.setStatus('Scanning narrative market data...');

        const results = [];
        for (const [index,narrative] of resolved.entries()) {
            if (!document.getElementById('narrative-radar').classList.contains('active')) {this.loaded=false;return;}
            this.setStatus('Scanning '+(index+1)+'/'+resolved.length+' · '+narrative.name+' · available results appear below');
            const data = await this.fetchNarrativeData(narrative, limit);
            if (data?.coins?.length) results.push(data);
            this.results = [...results];
            this.render();
            this.renderSummary();
            this.renderInsights();
            this.renderChart();
            if(index<resolved.length-1)await this.sleep(3500);
        }
        const missing=resolved.length-results.length;
        this.loaded=missing===0;
        this.setStatus(results.length+'/'+resolved.length+' narratives available'+(missing?' · '+missing+' unavailable; excluded from totals and scores.':'.')+' · Custom score, not a probability.');
        if (this.els.lastUpdate) {
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
        }
    } catch (error) {
        this.loaded=false;
        if (error.message?.includes('HTTP 429')) {
            const message='Category scan paused due to rate limits. Retry later. Sector Rotation updates independently.';
            if(this.results.length){this.render();this.setStatus(message);}else this.renderError(message);
        }
        else this.renderError('Narrative data is temporarily unavailable. Please retry shortly.');
    } finally {
        this.isScanning = false;

        if (this.els.refreshBtn) {
            this.els.refreshBtn.disabled = false;
        }
    }
}

async fetchNarrativeData(narrative, limit) {
    const candidateIds = [
        narrative.categoryId,
        ...(narrative.preferredIds || [])
    ].filter(Boolean);

    let coins = [];
    let usedCategoryId = null;

    for (const categoryId of [...new Set(candidateIds)]) {
        const params = new URLSearchParams({
            vs_currency: 'usd',
            category: categoryId,
            order: 'market_cap_desc',
            per_page: String(limit),
            page: '1',
            sparkline: 'false',
            price_change_percentage: '24h,7d'
        });

        const url = `https://api.coingecko.com/api/v3/coins/markets?${params.toString()}`;

        try {
            const result = await this.fetchJson(url);

            if (Array.isArray(result) && result.length > 0) {
                coins = result;
                usedCategoryId = categoryId;
                break;
            }
        } catch (error) {
            if (error.message?.includes('HTTP 429')) throw error;
            console.warn(`[Narrative Radar] ${narrative.name} category failed: ${categoryId}`, error);
            await this.sleep(3000);
        }
    }

    if (!Array.isArray(coins) || !coins.length) {
        return {
            ...narrative,
            categoryId: candidateIds[0] || narrative.categoryId,
            coins: [],
            marketCap: 0,
            volume: 0,
            avg24h: 0,
            avg7d: 0,
            volumeIntensity: 0,
            trendingOverlap: 0,
            score: 0,
            signal: 'No Data',
            signalClass: 'narrative-neutral'
        };
    }

    const marketCap = coins.reduce((sum, coin) => sum + Number(coin.market_cap || 0), 0);
    const volume = coins.reduce((sum, coin) => sum + Number(coin.total_volume || 0), 0);

    const avg24h = this.average(
        coins.map((coin) =>
            Number(coin.price_change_percentage_24h_in_currency ?? coin.price_change_percentage_24h ?? 0)
        )
    );

    const avg7d = this.average(
        coins.map((coin) =>
            Number(coin.price_change_percentage_7d_in_currency ?? 0)
        )
    );

    const volumeIntensity = marketCap > 0 ? (volume / marketCap) * 100 : 0;

    const trendingCoins = coins.filter((coin) => this.trendingCoinIds.has(coin.id)).length;
    const categoryTrending = this.trendingCategoryIds.has(usedCategoryId) ? 1 : 0;
    const trendingOverlap = trendingCoins + categoryTrending;

    const score = this.calculateNarrativeScore({
        avg24h,
        avg7d,
        volumeIntensity,
        trendingOverlap
    });

    const signal = this.getSignal(score, avg24h, avg7d);

    return {
        ...narrative,
        categoryId: usedCategoryId || candidateIds[0],
        coins,
        marketCap,
        volume,
        avg24h,
        avg7d,
        volumeIntensity,
        trendingOverlap,
        score,
        signal: signal.label,
        signalClass: signal.className
    };
}

    parseTrending(trending) {
        this.trendingCoinIds = new Set();
        this.trendingCategoryIds = new Set();

        if (Array.isArray(trending?.coins)) {
            trending.coins.forEach((item) => {
                const id = item?.item?.id;
                if (id) this.trendingCoinIds.add(id);
            });
        }

        if (Array.isArray(trending?.categories)) {
            trending.categories.forEach((item) => {
                const id = item?.id || item?.category_id;
                if (id) this.trendingCategoryIds.add(id);
            });
        }
    }

    resolveCategoryId(narrative, categoryList) {
        if (!Array.isArray(categoryList)) return narrative.preferredIds[0];

        for (const id of narrative.preferredIds) {
            if (categoryList.some((cat) => cat.category_id === id)) return id;
        }

        const found = categoryList.find((cat) => {
            const id = String(cat.category_id || '').toLowerCase();
            const name = String(cat.name || '').toLowerCase();

            return narrative.keywords.some((keyword) =>
                id.includes(keyword.toLowerCase().replace(/\s+/g, '-')) ||
                name.includes(keyword.toLowerCase())
            );
        });

        return found?.category_id || narrative.preferredIds[0];
    }

    calculateNarrativeScore({ avg24h, avg7d, volumeIntensity, trendingOverlap }) {
        const momentum24 = Math.max(-25, Math.min(25, avg24h)) * 1.2;
        const momentum7d = Math.max(-40, Math.min(40, avg7d)) * 0.9;
        const volumeScore = Math.min(25, volumeIntensity * 2);
        const trendScore = Math.min(20, trendingOverlap * 8);

        return Math.round(50 + momentum24 + momentum7d + volumeScore + trendScore);
    }

    getSignal(score, avg24h, avg7d) {
        if (score >= 85 && avg24h > 0 && avg7d > 0) {
            return { label: 'Strong Rotation In', className: 'narrative-strong' };
        }

        if (score >= 65) {
            return { label: 'Bullish Momentum', className: 'narrative-bullish' };
        }

        if (score <= 35) {
            return { label: 'Rotation Out', className: 'narrative-bearish' };
        }

        return { label: 'Neutral / Watch', className: 'narrative-neutral' };
    }

    render() {
        this.renderCards();
        this.renderTable();
    }

    getVisibleResults() {
        const sort = this.els.sort?.value || 'score_desc';
        const view = this.els.view?.value || 'all';

        let data = [...this.results];

        data = data.filter((item) => {
            if (view === 'bullish') return item.score >= 65;
            if (view === 'weak') return item.score <= 45;
            if (view === 'trending') return item.trendingOverlap > 0;
            return true;
        });

        data.sort((a, b) => {
            if (sort === 'change24_desc') return b.avg24h - a.avg24h;
            if (sort === 'change7d_desc') return b.avg7d - a.avg7d;
            if (sort === 'volume_desc') return b.volumeIntensity - a.volumeIntensity;
            if (sort === 'mcap_desc') return b.marketCap - a.marketCap;
            return b.score - a.score;
        });

        return data;
    }

    renderSummary() {
        if (!this.results.length) return;

        const leader = [...this.results].sort((a, b) => b.score - a.score)[0];
        const bullish = this.results.filter((item) => item.score >= 65).length;
        const weak = this.results.filter((item) => item.score <= 45).length;
        const trending = this.results.filter((item) => item.trendingOverlap > 0).length;

        if (this.els.leader) this.els.leader.textContent = leader ? `${leader.icon} ${leader.name}` : '--';
        if (this.els.leaderNote) this.els.leaderNote.textContent = leader ? `${leader.signal} · Score ${leader.score}` : 'Waiting for scan';
        if (this.els.bullishCount) this.els.bullishCount.textContent = bullish;
        if (this.els.weakCount) this.els.weakCount.textContent = weak;
        if (this.els.trendingCount) this.els.trendingCount.textContent = trending;
    }

    renderCards() {
        if (!this.els.cards) return;

        const data = this.getVisibleResults();

        if (!data.length) {
            this.els.cards.innerHTML = '<div class="narrative-empty-note">No narratives match selected filters.</div>';
            return;
        }

        this.els.cards.innerHTML = data.map((item) => {
            const change24Class = item.avg24h >= 0 ? 'positive-change' : 'negative-change';
            const change7Class = item.avg7d >= 0 ? 'positive-change' : 'negative-change';

            return `
                <div class="narrative-card">
                    <div class="narrative-card-top">
                        <div>
                            <strong>${item.icon} ${this.escapeHtml(item.name)}</strong>
                            <span>${this.escapeHtml(item.categoryId || 'category')}</span>
                        </div>
                        <div class="narrative-score ${item.signalClass}">
                            ${item.score}
                        </div>
                    </div>

                    <div class="narrative-card-metrics">
                        <div>
                            <small>24h</small>
                            <b class="${change24Class}">${item.avg24h >= 0 ? '+' : ''}${item.avg24h.toFixed(2)}%</b>
                        </div>
                        <div>
                            <small>7d</small>
                            <b class="${change7Class}">${item.avg7d >= 0 ? '+' : ''}${item.avg7d.toFixed(2)}%</b>
                        </div>
                        <div>
                            <small>Volume / MC</small>
                            <b>${item.volumeIntensity.toFixed(2)}%</b>
                        </div>
                    </div>

                    <div class="narrative-card-footer">
                        <span>${this.escapeHtml(item.signal)}</span>
                        <small>${this.formatCurrency(item.marketCap)} MC</small>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderTable() {
        if (!this.els.tbody) return;

        const rows = this.getVisibleResults()
            .flatMap((narrative) => {
                return narrative.coins.slice(0, 5).map((coin) => ({
                    narrative,
                    coin
                }));
            });

        if (!rows.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        No coin data available for selected filters.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.tbody.innerHTML = rows.map(({ narrative, coin }) => {
            const change24 = Number(coin.price_change_percentage_24h_in_currency ?? coin.price_change_percentage_24h ?? 0);
            const change7 = Number(coin.price_change_percentage_7d_in_currency ?? 0);
            const change24Class = change24 >= 0 ? 'positive-change' : 'negative-change';
            const change7Class = change7 >= 0 ? 'positive-change' : 'negative-change';

            return `
                <tr>
                    <td>
                        <span class="narrative-name-chip">${narrative.icon} ${this.escapeHtml(narrative.name)}</span>
                    </td>
                    <td>
                        <div class="narrative-coin-cell">
                            <img src="${this.escapeHtml(coin.image || '')}" alt="">
                            <div>
                                <strong>${this.escapeHtml(coin.symbol?.toUpperCase() || '')}</strong>
                                <span>${this.escapeHtml(coin.name || '')}</span>
                            </div>
                        </div>
                    </td>
                    <td>${this.formatPrice(coin.current_price)}</td>
                    <td class="${change24Class}">${change24 >= 0 ? '+' : ''}${change24.toFixed(2)}%</td>
                    <td class="${change7Class}">${change7 >= 0 ? '+' : ''}${change7.toFixed(2)}%</td>
                    <td>${this.formatCurrency(coin.market_cap || 0)}</td>
                    <td>${this.formatCurrency(coin.total_volume || 0)}</td>
                    <td>
                        <span class="narrative-signal ${narrative.signalClass}">
                            ${this.escapeHtml(narrative.signal)}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderInsights() {
        if (!this.els.insights) return;

        if (!this.results.length) {
            this.els.insights.innerHTML = '<div class="narrative-empty-note">Narrative insights will appear after scanning.</div>';
            return;
        }

        const sorted = [...this.results].sort((a, b) => b.score - a.score);
        const leader = sorted[0];
        const laggard = sorted[sorted.length - 1];
        const bullish = this.results.filter((item) => item.score >= 65);
        const trending = this.results.filter((item) => item.trendingOverlap > 0);

        const cards = [
            {
                icon: '🚀',
                title: 'Strongest Rotation',
                text: leader ? `${leader.name} leads with score ${leader.score}, ${leader.avg24h.toFixed(2)}% avg 24h and ${leader.avg7d.toFixed(2)}% avg 7d.` : 'No leader detected.'
            },
            {
                icon: '🧊',
                title: 'Weakest Narrative',
                text: laggard ? `${laggard.name} is weakest with score ${laggard.score}. Watch for rotation out risk.` : 'No weak sector detected.'
            },
            {
                icon: '📈',
                title: 'Bullish Breadth',
                text: `${bullish.length} of ${this.results.length} tracked narratives have bullish momentum.`
            },
            {
                icon: '🔥',
                title: 'Trending Overlap',
                text: `${trending.length} narratives overlap with current trending coins/categories.`
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="narrative-insight-card">
                <div class="narrative-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderChart() {
        if (!this.els.chart || typeof Chart === 'undefined') return;

        const ctx = this.els.chart.getContext('2d');
        const sorted = [...this.results].sort((a, b) => b.score - a.score);

        if (this.scoreChart) this.scoreChart.destroy();

        this.scoreChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: sorted.map((item) => item.name),
                datasets: [{
                    label: 'Narrative Alpha Score',
                    data: sorted.map((item) => item.score),
                    backgroundColor: 'rgba(240,185,11,0.65)',
                    borderColor: '#F0B90B',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#EAECEF' }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => `Score: ${context.raw}`
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    },
                    y: {
                        min: 0,
                        max: 120,
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }

    setLoading() {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = true;
        this.setStatus('Preparing narrative scan...');

        if (this.els.cards) {
            this.els.cards.innerHTML = '<div class="narrative-empty-note">Scanning narrative categories...</div>';
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        <div class="loading-spinner"></div>
                        <div style="margin-top:1rem;">Loading category market data...</div>
                    </td>
                </tr>
            `;
        }
    }

    renderError(message) {
        this.setStatus(`Narrative scan failed: ${message}`);

        if (this.els.refreshBtn) this.els.refreshBtn.disabled = this.isScanning;

        if (this.els.cards) {
            this.els.cards.innerHTML = `<div class="narrative-empty-note" style="color:var(--red);">${this.escapeHtml(message)}</div>`;
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center" style="padding:2.5rem;color:var(--red)">
                        Narrative scan failed. Please retry shortly.
                    </td>
                </tr>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = this.isScanning;
    }

async fetchJson(url) {
    const parsed=new URL(url);
    const params=new URLSearchParams(parsed.search);
    params.set('endpoint',parsed.pathname);
    return NexusData.json('/api/coingecko?'+params,{ttl:120000,timeout:15000});
}

    average(values) {
        const clean = values.filter((value) => Number.isFinite(value));
        if (!clean.length) return 0;
        return clean.reduce((sum, value) => sum + value, 0) / clean.length;
    }

    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    formatCurrency(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e12) return `$${(numeric / 1e12).toFixed(2)}T`;
        if (numeric >= 1e9) return `$${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `$${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `$${(numeric / 1e3).toFixed(1)}K`;

        return `$${numeric.toFixed(0)}`;
    }

    formatPrice(value) {
        const numeric = Number(value || 0);

        if (numeric >= 100) return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
        if (numeric >= 1) return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;

        return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 8 })}`;
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}


// ============================================
// ETF / RWA / TREASURY DASHBOARD
// ============================================
class InstitutionalDashboard {
    constructor() {
        this.loaded = false;
        this.isLoading = false;
        this.data = null;

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            refreshBtn: document.getElementById('inst-refresh-btn'),
            status: document.getElementById('inst-status'),

            rwaTvl: document.getElementById('inst-rwa-tvl'),
            treasuryBtc: document.getElementById('inst-treasury-btc'),

            rwaTbody: document.getElementById('inst-rwa-tbody'),
            treasuryTbody: document.getElementById('inst-treasury-tbody')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.loadData(true));
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('institutional-dashboard');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.loadData();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'institutional-dashboard') {
                link.addEventListener('click', () => setTimeout(check, 150));
            }
        });

        setTimeout(check, 300);
    }

    async loadData(force = false) {
        if (this.isLoading) return;
        if (this.loaded && !force) return;

        this.isLoading = true;
        this.setStatus('Loading RWA and treasury data... ETF charts load separately.');

        try {
            const response = await fetch('/api/institutional-dashboard', {
                cache: 'no-store',
                signal: AbortSignal.timeout(20000)
            });
            const payload = await response.json().catch(() => null);

            if (!response.ok || !payload) {
                throw new Error(payload?.error || `Institutional API error: ${response.status}`);
            }

            this.data = payload;
            this.render();
            this.loaded = true;

            const rwaStatus = payload.rwa?.protocols?.length ? 'RWA updated' : 'RWA unavailable';
            const treasuryStatus = payload.treasury?.companies?.length ? 'Treasury updated' : 'Treasury unavailable';
            this.setStatus(rwaStatus + ' · ' + treasuryStatus + '. Snapshot fetched: ' + NexusData.stamp(payload.updatedAt) + '. ETF report dates are shown in the charts.');
        } catch (error) {
            this.loaded = false;
            console.error('❌ [Institutional Dashboard]', error);
            this.setStatus('RWA / treasury update failed. Click Refresh Data to retry. ETF charts load independently.' + (this.data ? ' Previous RWA / treasury figures are still shown.' : ''));
        } finally {
            this.isLoading = false;
        }
    }

    render() {
        if (!this.data) return;

        this.renderSummary();
        this.renderRwaTable();
        this.renderTreasuryTable();
    }

    renderSummary() {
        if (this.els.rwaTvl) {
            this.els.rwaTvl.textContent = this.data.rwa?.protocols?.length
                ? this.formatCurrency(this.data.rwa.totalTvl)
                : '--';
        }

        if (this.els.treasuryBtc) {
            this.els.treasuryBtc.textContent = this.data.treasury?.companies?.length
                ? this.formatAmount(this.data.treasury.totalBtc) + ' BTC'
                : '--';
        }
    }

    renderRwaTable() {
        if (!this.els.rwaTbody) return;

        const rows = this.data.rwa?.protocols || [];

        if (!rows.length) {
            this.els.rwaTbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding:2rem;color:var(--text-secondary)">
                        No RWA protocols found.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.rwaTbody.innerHTML = rows.slice(0, 15).map((item) => `
            <tr>
                <td><strong>${this.escapeHtml(item.name)}</strong></td>
                <td>${this.escapeHtml(item.category || 'RWA')}</td>
                <td>${this.formatCurrency(item.tvl)}</td>
                <td class="${item.change_1d >= 0 ? 'positive-change' : 'negative-change'}">
                    ${item.change_1d >= 0 ? '+' : ''}${item.change_1d.toFixed(2)}%
                </td>
                <td class="${item.change_7d >= 0 ? 'positive-change' : 'negative-change'}">
                    ${item.change_7d >= 0 ? '+' : ''}${item.change_7d.toFixed(2)}%
                </td>
                <td>${item.chains?.length || 0}</td>
            </tr>
        `).join('');
    }

    renderTreasuryTable() {
        if (!this.els.treasuryTbody) return;

        const rows = this.data.treasury?.companies || [];
        const total = this.data.treasury?.totalBtc || 0;

        if (!rows.length) {
            this.els.treasuryTbody.innerHTML = `
                <tr>
                    <td colspan="3" class="text-center" style="padding:2rem;color:var(--text-secondary)">
                        Treasury data is currently unavailable from the source.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.treasuryTbody.innerHTML = rows.map((item) => {
            const share = total > 0 ? (item.btc / total) * 100 : 0;

            return `
                <tr>
                    <td><strong>${this.escapeHtml(item.name)}</strong></td>
                    <td>${this.formatAmount(item.btc)} BTC</td>
                    <td>${share.toFixed(1)}%</td>
                </tr>
            `;
        }).join('');
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
    }

    formatCurrency(value) {
        if(value===null||value===undefined||!Number.isFinite(Number(value)))return '--';
        const n = Number(value);
        const sign = n < 0 ? '-' : '';
        const abs = Math.abs(n);

        if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
        if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
        if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
        if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;

        return `${sign}$${abs.toFixed(0)}`;
    }

    formatAmount(value) {
        if(value===null||value===undefined||!Number.isFinite(Number(value)))return '--';
        const n = Number(value);
        return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}


// ============================================
// CEX RESERVES / REAL DEFILLAMA CEX TRANSPARENCY
// ============================================
class CexReserveDashboard {
    constructor() {
        this.loaded = false;
        this.isLoading = false;
        this.data = [];
        this.assetsChart = null;
        this.inflowChart = null;

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            search: document.getElementById('cex-search'),
            sort: document.getElementById('cex-sort'),
            filter: document.getElementById('cex-filter'),
            minAssets: document.getElementById('cex-min-assets'),
            refreshBtn: document.getElementById('cex-refresh-btn'),
            status: document.getElementById('cex-status'),
            lastUpdate: document.getElementById('cex-last-update'),

            totalAssets: document.getElementById('cex-total-assets'),
            totalNote: document.getElementById('cex-total-note'),
            cleanAssets: document.getElementById('cex-clean-assets'),
            inflow24h: document.getElementById('cex-inflow-24h'),
            highRiskCount: document.getElementById('cex-high-risk-count'),

            assetsChart: document.getElementById('cex-assets-chart'),
            inflowChart: document.getElementById('cex-inflow-chart'),
            insights: document.getElementById('cex-insights'),
            riskFlags: document.getElementById('cex-risk-flags'),
            tbody: document.getElementById('cex-tbody')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.loadData(true));
        this.els.search?.addEventListener('input', () => this.render());
        this.els.sort?.addEventListener('change', () => this.render());
        this.els.filter?.addEventListener('change', () => this.render());
        this.els.minAssets?.addEventListener('change', () => this.render());
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('cex-reserves');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.loadData();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'cex-reserves') {
                link.addEventListener('click', () => setTimeout(check, 150));
            }
        });

        setTimeout(check, 300);
    }

async loadData(force = false, retryAttempt = 0) {
    if (this.isLoading) return;
    if (this.loaded && !force) return;

    this.isLoading = true;
    this.setLoading();

    try {
        const url = '/api/defillama-cex-transparency';
        const response = await fetch(url, {
            cache: 'no-store'
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(payload?.error || `CEX Transparency proxy error: ${response.status}`);
        }

        const rows = Array.isArray(payload?.cexs) ? payload.cexs : [];

        if (!rows.length) {
            throw new Error(payload?.error || 'No CEX rows returned.');
        }

        this.data = rows.map((item) => this.enrichCex(item));

        this.loaded = true;
        this.render();

        if (this.els.lastUpdate) {
            this.els.lastUpdate.textContent = 'Snapshot fetched ' + NexusData.stamp(payload.updatedAt);
        }

        this.setStatus(`${this.data.length} exchange reserve rows loaded.`);
    } catch (error) {
        console.error('❌ [CEX Transparency] Error:', error);

        this.loaded = false;

        if (!force && retryAttempt < 2) {
            const delay = retryAttempt === 0 ? 1200 : 2500;

            this.setStatus(`CEX load failed. Retrying in ${delay / 1000}s...`);

            setTimeout(() => {
                this.loadData(false, retryAttempt + 1);
            }, delay);

            return;
        }

        this.renderError('Exchange reserve data is temporarily unavailable. Please retry shortly.');
    } finally {
        this.isLoading = false;

        if (this.els.refreshBtn) {
            this.els.refreshBtn.disabled = false;
        }
    }
}

    enrichCex(item) {
        const fields=['assets','cleanAssets','inflow24h','inflow7d','inflow1m','spotVolume','openInterest24h','avgLeverage'];
        const row={...item};
        fields.forEach(k=>{row[k]=NexusData.number(item[k]);});
        row.cleanRatio=row.assets>0&&row.cleanAssets!==null?row.cleanAssets/row.assets*100:null;
        row.oiToAssets=row.assets>0&&row.openInterest24h!==null?row.openInterest24h/row.assets*100:null;
        const complete=['assets','cleanRatio','inflow24h','inflow7d','inflow1m','oiToAssets','avgLeverage'].every(k=>row[k]!==null);
        row.risk=complete?this.calculateRisk(row):{score:null,label:'Insufficient data',className:'cex-risk-medium'};
        row.signal=complete?this.getSignal({...row,riskScore:row.risk.score}):{label:'Incomplete coverage',className:'cex-neutral'};
        return row;
    }

    calculateRisk({ assets, cleanRatio, inflow24h, inflow7d, inflow1m, oiToAssets, avgLeverage }) {
        let score = 0;

        if (inflow24h <= -250000000) score += 30;
        else if (inflow24h <= -100000000) score += 22;
        else if (inflow24h <= -25000000) score += 12;

        if (inflow7d <= -500000000) score += 28;
        else if (inflow7d <= -150000000) score += 18;
        else if (inflow7d <= -50000000) score += 10;

        if (inflow1m <= -1000000000) score += 20;
        else if (inflow1m <= -300000000) score += 12;

        if (cleanRatio >= 0 && cleanRatio < 75) score += 12;
        if (assets < 500000000) score += 6;

        if (oiToAssets >= 100) score += 18;
        else if (oiToAssets >= 50) score += 10;

        if (avgLeverage >= 2.5) score += 14;
        else if (avgLeverage >= 1.5) score += 8;

        score = Math.max(0, Math.min(100, Math.round(score)));

        if (score >= 70) {
            return { score, label: 'High', className: 'cex-risk-high' };
        }

        if (score >= 40) {
            return { score, label: 'Medium', className: 'cex-risk-mid' };
        }

        return { score, label: 'Low', className: 'cex-risk-low' };
    }

    getSignal({ inflow24h, inflow7d, inflow1m, riskScore, oiToAssets, avgLeverage }) {
        if (riskScore >= 70) {
            return {
                label: 'Reserve Stress',
                className: 'cex-signal-risk'
            };
        }

        if (avgLeverage >= 2 || oiToAssets >= 70) {
            return {
                label: 'Derivatives Heavy',
                className: 'cex-signal-derivatives'
            };
        }

        if (inflow24h > 0 && inflow7d > 0) {
            return {
                label: 'Net Inflow',
                className: 'cex-signal-inflow'
            };
        }

        if (inflow24h < 0 && inflow7d < 0) {
            return {
                label: 'Net Outflow',
                className: 'cex-signal-outflow'
            };
        }

        if (inflow1m > 0) {
            return {
                label: 'Monthly Inflow',
                className: 'cex-signal-inflow'
            };
        }

        return {
            label: 'Stable / Watch',
            className: 'cex-signal-neutral'
        };
    }

    getVisibleData() {
        const query = (this.els.search?.value || '').trim().toLowerCase();
        const sort = this.els.sort?.value || 'assets_desc';
        const filter = this.els.filter?.value || 'all';
        const minAssets = Number(this.els.minAssets?.value || 0);

        let rows = [...this.data];

        if (query) {
            rows = rows.filter((item) =>
                String(item.name || '').toLowerCase().includes(query)
            );
        }

        rows = rows.filter((item) => item.assets >= minAssets);

        rows = rows.filter((item) => {
            if (filter === 'net_inflow') return item.inflow24h > 0;
            if (filter === 'net_outflow') return item.inflow24h < 0;
            if (filter === 'high_risk') return item.risk.score >= 70;
            if (filter === 'derivatives_heavy') return item.signal.label === 'Derivatives Heavy';

            return true;
        });

        rows.sort((a, b) => {
            const key={clean_assets_desc:'cleanAssets',inflow_24h_desc:'inflow24h',inflow_7d_desc:'inflow7d',inflow_1m_desc:'inflow1m'}[sort];
            const av=sort==='risk_desc'?a.risk.score:key?a[key]:a.assets;
            const bv=sort==='risk_desc'?b.risk.score:key?b[key]:b.assets;
            if(av===null)return bv===null?0:1;
            if(bv===null)return -1;
            return bv-av;
        });

        return rows;
    }

    render() {
        const rows = this.getVisibleData();

        this.renderSummary(rows);
        this.renderCharts(rows);
        this.renderInsights(rows);
        this.renderRiskFlags(rows);
        this.renderTable(rows);
    }

    renderSummary(rows) {
        const all=this.data;
        const total=key=>{const known=all.filter(r=>r[key]!==null);return known.length?known.reduce((sum,r)=>sum+r[key],0):null;};
        if(this.els.totalAssets)this.els.totalAssets.textContent=this.formatCurrency(total('assets'));
        if(this.els.cleanAssets)this.els.cleanAssets.textContent=this.formatCurrency(total('cleanAssets'));
        if(this.els.inflow24h)this.els.inflow24h.textContent=this.formatCurrency(total('inflow24h'));
        if(this.els.totalNote)this.els.totalNote.textContent=all.length+' tracked CEXs · totals include available observations only';
        if(this.els.highRiskCount)this.els.highRiskCount.textContent=all.some(r=>r.risk.score!==null)?String(all.filter(r=>r.risk.score>=70).length):'--';
    }

    renderCharts(rows) {
        this.renderAssetsChart(rows);
        this.renderInflowChart(rows);
    }

    renderAssetsChart(rows) {
        if (!this.els.assetsChart || typeof Chart === 'undefined') return;

        const chartRows = [...rows].sort((a, b) => b.assets - a.assets).slice(0, 12);
        const ctx = this.els.assetsChart.getContext('2d');

        if (this.assetsChart) this.assetsChart.destroy();

        this.assetsChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: chartRows.map((item) => item.name),
                datasets: [{
                    label: 'Assets',
                    data: chartRows.map((item) => item.assets),
                    backgroundColor: 'rgba(240,185,11,0.65)',
                    borderColor: '#F0B90B',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#EAECEF' }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => this.formatCurrency(context.raw)
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    },
                    y: {
                        ticks: {
                            color: '#848E9C',
                            callback: (value) => this.formatCurrency(value)
                        },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }

    renderInflowChart(rows) {
        if (!this.els.inflowChart || typeof Chart === 'undefined') return;

        const chartRows = rows.filter(r=>r.inflow24h!==null)
            .sort((a, b) => Math.abs(b.inflow24h) - Math.abs(a.inflow24h))
            .slice(0, 12);

        const ctx = this.els.inflowChart.getContext('2d');

        if (this.inflowChart) this.inflowChart.destroy();

        this.inflowChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: chartRows.map((item) => item.name),
                datasets: [{
                    label: 'Real 24h Inflows',
                    data: chartRows.map((item) => item.inflow24h),
                    backgroundColor: chartRows.map((item) =>
                        item.inflow24h >= 0
                            ? 'rgba(14,203,129,0.65)'
                            : 'rgba(246,70,93,0.65)'
                    ),
                    borderColor: chartRows.map((item) =>
                        item.inflow24h >= 0
                            ? '#0ECB81'
                            : '#F6465D'
                    ),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#EAECEF' }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => this.formatCurrency(context.raw)
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    },
                    y: {
                        ticks: {
                            color: '#848E9C',
                            callback: (value) => this.formatCurrency(value)
                        },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }

    renderInsights(rows) {
        if(!this.els.insights)return;
        const known=rows.filter(r=>r.inflow24h!==null);
        const net=known.length?known.reduce((sum,r)=>sum+r.inflow24h,0):null;
        this.els.insights.innerHTML='<p>Available 24h flow: '+this.formatCurrency(net)+' · '+known.length+'/'+rows.length+' displayed exchanges have flow data.</p>'+
            '<p>Asset values describe tracked wallets, not all exchange liabilities or proof of solvency. Missing fields are shown as --.</p>';
    }

    renderRiskFlags(rows) {
        if (!this.els.riskFlags) return;

        const all = this.data;
        const flags = [];

        const totalAssets = all.reduce((sum, item) => sum + item.assets, 0);
        const largest = [...all].sort((a, b) => b.assets - a.assets)[0];
        const largestDominance = largest && totalAssets > 0
            ? (largest.assets / totalAssets) * 100
            : 0;

        const highRisk = all.filter((item) => item.risk.score >= 70);
        const majorOutflows = all.filter((item) => item.inflow24h <= -100000000);
        const derivativesHeavy = all.filter((item) => item.signal.label === 'Derivatives Heavy');

        if (largestDominance >= 60 && largest) {
            flags.push({
                icon: '🎯',
                title: 'High reserve concentration',
                text: `${largest.name} controls ${largestDominance.toFixed(1)}% of tracked CEX assets.`
            });
        }

        if (majorOutflows.length) {
            flags.push({
                icon: '📤',
                title: 'Large real 24h outflows',
                text: `${majorOutflows.length} exchanges show more than $100M 24h net outflow.`
            });
        }

        if (highRisk.length) {
            flags.push({
                icon: '🚨',
                title: 'High risk CEX profiles',
                text: `${highRisk.length} exchanges have high reserve/leverage stress score.`
            });
        }

        if (derivativesHeavy.length) {
            flags.push({
                icon: '📈',
                title: 'Derivatives-heavy exchanges',
                text: `${derivativesHeavy.length} exchanges show high OI/assets or leverage pressure.`
            });
        }

        if (!flags.length || all.some(r=>r.risk.score===null)) {
            flags.push({icon:'ℹ️',title:'Coverage and model limits',text:'Stress flags use available data and custom thresholds. Missing fields prevent a score; an absent flag does not establish exchange safety.'});
        }

        this.els.riskFlags.innerHTML = flags.map((flag) => `
            <div class="cex-flag-item">
                <div class="cex-flag-icon">${flag.icon}</div>
                <div>
                    <strong>${this.escapeHtml(flag.title)}</strong>
                    <p>${this.escapeHtml(flag.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderTable(rows) {
        if (!this.els.tbody) return;

        if (!rows.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="11" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        No CEX data matches selected filters.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.tbody.innerHTML = rows.map((item) => {
            const inflow24Class = item.inflow24h >= 0 ? 'positive-change' : 'negative-change';
            const inflow7Class = item.inflow7d >= 0 ? 'positive-change' : 'negative-change';
            const inflow1mClass = item.inflow1m >= 0 ? 'positive-change' : 'negative-change';

            return `
                <tr>
                    <td>
                        <div class="cex-exchange-cell">
                            <div>
                                <strong>${this.escapeHtml(item.name)}</strong>
                                <span>Exchange reserves</span>
                            </div>
                        </div>
                    </td>
                    <td>${this.formatCurrency(item.assets)}</td>
                    <td>${item.cleanAssets !== null ? this.formatCurrency(item.cleanAssets) : '--'}</td>
                    <td class="${inflow24Class}">
                        ${item.inflow24h !== null && item.inflow24h >= 0 ? '+' : ''}${this.formatCurrency(item.inflow24h)}
                    </td>
                    <td class="${inflow7Class}">
                        ${item.inflow7d !== null && item.inflow7d >= 0 ? '+' : ''}${this.formatCurrency(item.inflow7d)}
                    </td>
                    <td class="${inflow1mClass}">
                        ${item.inflow1m !== null && item.inflow1m >= 0 ? '+' : ''}${this.formatCurrency(item.inflow1m)}
                    </td>
                    <td>${item.spotVolume !== null ? this.formatCurrency(item.spotVolume) : '--'}</td>
                    <td>${item.openInterest24h !== null ? this.formatCurrency(item.openInterest24h) : '--'}</td>
                    <td>${item.avgLeverage !== null ? `${item.avgLeverage.toFixed(2)}x` : '--'}</td>
                    <td>
                        <span class="cex-risk-pill ${item.risk.className}">
                            ${item.risk.label}${item.risk.score === null ? '' : ' · ' + item.risk.score}
                        </span>
                    </td>
                    <td>
                        <span class="cex-signal ${item.signal.className}">
                            ${this.escapeHtml(item.signal.label)}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    setLoading() {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = true;
        this.setStatus('Loading exchange reserve data...');

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="11" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        <div class="loading-spinner"></div>
                        <div style="margin-top:1rem;">Loading real CEX transparency data...</div>
                    </td>
                </tr>
            `;
        }
    }

    renderError(message) {
        this.setStatus(`CEX source unavailable: ${message}. Previously loaded figures, if any, are stale.`);

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="11" class="text-center" style="padding:2.5rem;color:var(--red)">
                        ${this.escapeHtml(message)}
                    </td>
                </tr>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
    }

    formatCurrency(value) {
        if (value === null || value === undefined || !Number.isFinite(Number(value))) return '--';
        const numeric = Number(value);
        const sign = numeric < 0 ? '-' : '';
        const abs = Math.abs(numeric);

        if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
        if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
        if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
        if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;

        return `${sign}$${abs.toFixed(0)}`;
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}



// ============================================
// FUNDING + OPEN INTEREST HEATMAP
// ============================================
class FundingOiHeatmap {
    constructor() {
        this.loaded = false;
        this.isScanning = false;
        this.results = [];
        this.scoreChart = null;

        this.symbolGroups = {
            majors: [
                'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
                'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'LTCUSDT'
            ],
            top: [
                'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
                'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT',
                'LTCUSDT', 'BCHUSDT', 'TRXUSDT', 'NEARUSDT', 'WLDUSDT',
                'TIAUSDT', 'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT',
                'OPUSDT', 'ARBUSDT', '1000PEPEUSDT', 'WIFUSDT', 'ONDOUSDT',
                'RENDERUSDT'
            ],
            alts: [
                'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT',
                'LINKUSDT', 'DOTUSDT', 'NEARUSDT', 'WLDUSDT', 'TIAUSDT',
                'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT', 'OPUSDT',
                'ARBUSDT', 'ORDIUSDT', 'RENDERUSDT', 'ONDOUSDT', 'JUPUSDT'
            ],
            meme: [
                'DOGEUSDT', '1000PEPEUSDT', '1000SHIBUSDT', 'WIFUSDT',
                '1000BONKUSDT', 'FLOKIUSDT', 'MEMEUSDT', 'PEOPLEUSDT'
            ]
        };

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            symbolGroup: document.getElementById('foi-symbol-group'),
            period: document.getElementById('foi-period'),
            signalFilter: document.getElementById('foi-signal-filter'),
            minScore: document.getElementById('foi-min-score'),
            refreshBtn: document.getElementById('foi-refresh-btn'),
            status: document.getElementById('foi-status'),
            lastUpdate: document.getElementById('foi-last-update'),

            dominantSignal: document.getElementById('foi-dominant-signal'),
            dominantNote: document.getElementById('foi-dominant-note'),
            avgFunding: document.getElementById('foi-avg-funding'),
            avgOi: document.getElementById('foi-avg-oi'),
            crowdedCount: document.getElementById('foi-crowded-count'),

            insights: document.getElementById('foi-insights'),
            tbody: document.getElementById('foi-tbody'),
            chart: document.getElementById('foi-score-chart')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.runScan(true));
        this.els.symbolGroup?.addEventListener('change', () => this.runScan(true));
        this.els.period?.addEventListener('change', () => this.runScan(true));
        this.els.signalFilter?.addEventListener('change', () => this.render());
        this.els.minScore?.addEventListener('change', () => this.render());
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('funding-oi-heatmap');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.runScan();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'funding-oi-heatmap') {
                link.addEventListener('click', () => setTimeout(check, 120));
            }
        });

        setTimeout(check, 300);
    }

    async runScan(force = false) {
        if (this.isScanning) return;
        if (this.loaded && !force) return;

        this.isScanning = true;
        this.loaded = true;
        this.setLoading();

        try {
            const symbols = this.getSymbols();
            const period = this.els.period?.value || '1h';
            const results = [];

            this.setStatus(`Scanning ${symbols.length} Binance Futures symbols...`);

            for (const symbol of symbols) {
                const item = await this.fetchSymbolData(symbol, period);

                if (item) {
                    results.push(item);
                    this.renderPartial(results);
                }

                await this.sleep(220);
            }

            this.results = results.sort((a, b) => b.score - a.score);

            this.render();
            this.renderSummary();
            this.renderInsights();
            this.renderChart();

            if (this.els.lastUpdate) {
                this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
            }

            this.setStatus(`${this.results.length} futures symbols scanned successfully.`);
        } catch (error) {
            console.error('❌ [Funding OI Heatmap] Error:', error);
            this.renderError('Derivatives data is temporarily unavailable. Please retry shortly.');
        } finally {
            this.isScanning = false;

            if (this.els.refreshBtn) {
                this.els.refreshBtn.disabled = false;
            }
        }
    }

    async fetchSymbolData(symbol, period) {
        try {
            const [ticker, oiNow, fundingHistory, oiHist, longShort] = await Promise.all([
                this.fetchBinance('/fapi/v1/ticker/24hr', { symbol }),
                this.fetchBinance('/fapi/v1/openInterest', { symbol }).catch(() => null),
                this.fetchBinance('/fapi/v1/fundingRate', { symbol, limit: 1 }).catch(() => []),
                this.fetchBinance('/futures/data/openInterestHist', { symbol, period, limit: 2 }).catch(() => []),
                this.fetchBinance('/futures/data/topLongShortAccountRatio', { symbol, period, limit: 1 }).catch(() => [])
            ]);

            const price = Number(ticker.lastPrice || 0);
            const priceChange24h = Number(ticker.priceChangePercent || 0);
            const quoteVolume = Number(ticker.quoteVolume || 0);

            const currentOiContracts = Number(oiNow?.openInterest || 0);

            const fundingItem = Array.isArray(fundingHistory) ? fundingHistory[0] : null;
            const fundingRate = Number(fundingItem?.fundingRate || 0);
            const fundingPct = fundingRate * 100;

            const oiChangePct = this.calculateOiChange(oiHist);
            const oiValue = this.getOiValue(oiHist, currentOiContracts, price);

            const ratioItem = Array.isArray(longShort) ? longShort[0] : null;
            const longShortRatio = Number(ratioItem?.longShortRatio || 0);
            const longAccount = Number(ratioItem?.longAccount || 0);
            const shortAccount = Number(ratioItem?.shortAccount || 0);

            const signal = this.getSignal({
                priceChange24h,
                oiChangePct,
                fundingPct,
                longShortRatio
            });

            const score = this.calculateScore({
                priceChange24h,
                oiChangePct,
                fundingPct,
                longShortRatio,
                quoteVolume
            });

            return {
                symbol,
                price,
                priceChange24h,
                quoteVolume,
                currentOiContracts,
                oiValue,
                oiChangePct,
                fundingRate,
                fundingPct,
                longShortRatio,
                longAccount,
                shortAccount,
                score,
                signal: signal.label,
                signalKey: signal.key,
                signalClass: signal.className,
                explanation: signal.explanation
            };
        } catch (error) {
            console.warn(`[Funding OI] ${symbol} skipped:`, error);
            return null;
        }
    }

    calculateOiChange(oiHist) {
        if (!Array.isArray(oiHist) || oiHist.length < 2) return 0;

        const prev = oiHist[0];
        const curr = oiHist[oiHist.length - 1];

        const prevValue = Number(prev.sumOpenInterestValue || prev.sumOpenInterest || 0);
        const currValue = Number(curr.sumOpenInterestValue || curr.sumOpenInterest || 0);

        if (!prevValue || !currValue) return 0;

        return ((currValue - prevValue) / prevValue) * 100;
    }

    getOiValue(oiHist, currentOiContracts, price) {
        if (Array.isArray(oiHist) && oiHist.length) {
            const last = oiHist[oiHist.length - 1];
            const value = Number(last.sumOpenInterestValue || 0);

            if (value > 0) return value;
        }

        return currentOiContracts * price;
    }

    getSignal({ priceChange24h, oiChangePct, fundingPct, longShortRatio }) {
        const highFunding = fundingPct >= 0.05;
        const negativeFunding = fundingPct <= -0.03;
        const oiUp = oiChangePct >= 2;
        const oiDown = oiChangePct <= -2;
        const priceUp = priceChange24h >= 0.5;
        const priceDown = priceChange24h <= -0.5;
        const longHeavy = longShortRatio >= 1.4;
        const shortHeavy = longShortRatio > 0 && longShortRatio <= 0.75;

        if (highFunding && oiUp && longHeavy) {
            return {
                key: 'crowded',
                label: 'Crowded Long Risk',
                className: 'foi-risk',
                explanation: 'Funding is high, OI is rising and top traders are long-heavy.'
            };
        }

        if (negativeFunding && oiUp && shortHeavy) {
            return {
                key: 'crowded',
                label: 'Crowded Short Risk',
                className: 'foi-risk',
                explanation: 'Funding is negative, OI is rising and top traders are short-heavy.'
            };
        }

        if (priceUp && oiUp) {
            return {
                key: 'long_buildup',
                label: 'Long Buildup',
                className: 'foi-bullish',
                explanation: 'Price and OI are both rising. New long exposure may be entering.'
            };
        }

        if (priceDown && oiUp) {
            return {
                key: 'short_buildup',
                label: 'Short Buildup',
                className: 'foi-bearish',
                explanation: 'Price is falling while OI rises. New short exposure may be building.'
            };
        }

        if (priceUp && oiDown) {
            return {
                key: 'flush',
                label: 'Short Squeeze / Closing',
                className: 'foi-squeeze',
                explanation: 'Price is rising while OI falls. Shorts may be closing or getting squeezed.'
            };
        }

        if (priceDown && oiDown) {
            return {
                key: 'flush',
                label: 'Long Flush',
                className: 'foi-flush',
                explanation: 'Price and OI are both falling. Long leverage may be unwinding.'
            };
        }

        return {
            key: 'neutral',
            label: 'Neutral / Watch',
            className: 'foi-neutral',
            explanation: 'No strong positioning imbalance detected.'
        };
    }

    calculateScore({ priceChange24h, oiChangePct, fundingPct, longShortRatio, quoteVolume }) {
        const priceScore = Math.min(25, Math.abs(priceChange24h) * 2);
        const oiScore = Math.min(35, Math.abs(oiChangePct) * 3);
        const fundingScore = Math.min(25, Math.abs(fundingPct) * 500);
        const ratioScore = longShortRatio > 0 ? Math.min(15, Math.abs(longShortRatio - 1) * 20) : 0;
        const volumeScore = quoteVolume >= 500000000 ? 8 : quoteVolume >= 100000000 ? 4 : 0;

        return Math.round(priceScore + oiScore + fundingScore + ratioScore + volumeScore);
    }

    render() {
        this.renderTable();
        this.renderSummary();
        this.renderInsights();
        this.renderChart();
    }

    renderPartial(results) {
        const oldResults = this.results;
        this.results = results;
        this.renderTable();
        this.results = oldResults;
    }

    getVisibleResults() {
        const signalFilter = this.els.signalFilter?.value || 'all';
        const minScore = Number(this.els.minScore?.value || 0);

        return [...this.results]
            .filter((item) => {
                if (item.score < minScore) return false;
                if (signalFilter === 'all') return true;
                return item.signalKey === signalFilter;
            })
            .sort((a, b) => b.score - a.score);
    }

    renderSummary() {
        if (!this.results.length) return;

        const avgFunding = this.average(this.results.map((item) => item.fundingPct));
        const avgOi = this.average(this.results.map((item) => item.oiChangePct));
        const crowded = this.results.filter((item) => item.signalKey === 'crowded').length;
        const signalCounts = this.countSignals(this.results);
        const dominant = signalCounts[0];

        if (this.els.dominantSignal) {
            this.els.dominantSignal.textContent = dominant ? dominant.label : '--';
        }

        if (this.els.dominantNote) {
            this.els.dominantNote.textContent = dominant
                ? `${dominant.count} symbols · strongest market positioning theme`
                : 'Waiting for scan';
        }

        if (this.els.avgFunding) {
            this.els.avgFunding.textContent = `${avgFunding >= 0 ? '+' : ''}${avgFunding.toFixed(4)}%`;
            this.els.avgFunding.className = avgFunding >= 0 ? 'foi-positive' : 'foi-negative';
        }

        if (this.els.avgOi) {
            this.els.avgOi.textContent = `${avgOi >= 0 ? '+' : ''}${avgOi.toFixed(2)}%`;
            this.els.avgOi.className = avgOi >= 0 ? 'foi-positive' : 'foi-negative';
        }

        if (this.els.crowdedCount) {
            this.els.crowdedCount.textContent = crowded;
        }
    }

    countSignals(items) {
        const map = {};

        items.forEach((item) => {
            if (!map[item.signal]) {
                map[item.signal] = {
                    label: item.signal,
                    count: 0
                };
            }

            map[item.signal].count += 1;
        });

        return Object.values(map).sort((a, b) => b.count - a.count);
    }

    renderInsights() {
        if (!this.els.insights) return;

        if (!this.results.length) {
            this.els.insights.innerHTML = '<div class="foi-empty-note">Insights will appear after scanning futures data.</div>';
            return;
        }

        const strongest = [...this.results].sort((a, b) => b.score - a.score)[0];
        const highestFunding = [...this.results].sort((a, b) => b.fundingPct - a.fundingPct)[0];
        const lowestFunding = [...this.results].sort((a, b) => a.fundingPct - b.fundingPct)[0];
        const largestOiRise = [...this.results].sort((a, b) => b.oiChangePct - a.oiChangePct)[0];

        const cards = [
            {
                icon: '🔥',
                title: 'Strongest Setup',
                text: strongest
                    ? `${strongest.symbol} leads with score ${strongest.score}: ${strongest.signal}.`
                    : 'No strong setup detected.'
            },
            {
                icon: '💸',
                title: 'Highest Funding',
                text: highestFunding
                    ? `${highestFunding.symbol} has the highest funding at ${highestFunding.fundingPct.toFixed(4)}%.`
                    : 'Funding data unavailable.'
            },
            {
                icon: '🧊',
                title: 'Most Negative Funding',
                text: lowestFunding
                    ? `${lowestFunding.symbol} has the lowest funding at ${lowestFunding.fundingPct.toFixed(4)}%.`
                    : 'Funding data unavailable.'
            },
            {
                icon: '📈',
                title: 'Largest OI Expansion',
                text: largestOiRise
                    ? `${largestOiRise.symbol} OI changed ${largestOiRise.oiChangePct >= 0 ? '+' : ''}${largestOiRise.oiChangePct.toFixed(2)}%.`
                    : 'OI history unavailable.'
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="foi-insight-card">
                <div class="foi-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderTable() {
        if (!this.els.tbody) return;

        const rows = this.getVisibleResults();

        if (!rows.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        No futures data matches selected filters.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.tbody.innerHTML = rows.map((item) => {
            const priceClass = item.priceChange24h >= 0 ? 'positive-change' : 'negative-change';
            const oiClass = item.oiChangePct >= 0 ? 'positive-change' : 'negative-change';
            const fundingClass = item.fundingPct >= 0 ? 'positive-change' : 'negative-change';

            return `
                <tr>
                    <td>
                        <strong>${this.escapeHtml(item.symbol)}</strong>
                    </td>
                    <td>${this.formatPrice(item.price)}</td>
                    <td class="${priceClass}">
                        ${item.priceChange24h >= 0 ? '+' : ''}${item.priceChange24h.toFixed(2)}%
                    </td>
                    <td>${this.formatCurrency(item.oiValue)}</td>
                    <td class="${oiClass}">
                        ${item.oiChangePct >= 0 ? '+' : ''}${item.oiChangePct.toFixed(2)}%
                    </td>
                    <td class="${fundingClass}">
                        ${item.fundingPct >= 0 ? '+' : ''}${item.fundingPct.toFixed(4)}%
                    </td>
                    <td>
                        <span class="foi-ratio-pill">
                            ${item.longShortRatio ? item.longShortRatio.toFixed(2) : '--'}
                        </span>
                    </td>
                    <td>
                        <div class="foi-score-cell">
                            <div class="foi-score-bar">
                                <span style="width:${Math.min(item.score, 100)}%"></span>
                            </div>
                            <small>${item.score}</small>
                        </div>
                    </td>
                    <td>
                        <span class="foi-signal ${item.signalClass}" title="${this.escapeHtml(item.explanation)}">
                            ${this.escapeHtml(item.signal)}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderChart() {
        if (!this.els.chart || typeof Chart === 'undefined') return;

        const rows = [...this.results].sort((a, b) => b.score - a.score).slice(0, 15);
        const ctx = this.els.chart.getContext('2d');

        if (this.scoreChart) this.scoreChart.destroy();

        this.scoreChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: rows.map((item) => item.symbol.replace('USDT', '')),
                datasets: [{
                    label: 'Positioning Score',
                    data: rows.map((item) => item.score),
                    backgroundColor: 'rgba(240,185,11,0.65)',
                    borderColor: '#F0B90B',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#EAECEF' }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => `Score: ${context.raw}`
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    },
                    y: {
                        beginAtZero: true,
                        max: 110,
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }

    setLoading() {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = true;
        this.setStatus('Preparing futures positioning scan...');

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        <div class="loading-spinner"></div>
                        <div style="margin-top:1rem;">Loading Binance Futures data...</div>
                    </td>
                </tr>
            `;
        }
    }

    renderError(message) {
        this.setStatus(`Funding + OI scan failed: ${message}`);

        if (this.els.refreshBtn) {
            this.els.refreshBtn.disabled = false;
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center" style="padding:2.5rem;color:var(--red)">
                        ${this.escapeHtml(message)}
                    </td>
                </tr>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
    }

    getSymbols() {
        const group = this.els.symbolGroup?.value || 'top';
        return this.symbolGroups[group] || this.symbolGroups.top;
    }

    async fetchBinance(endpoint, params = {}) {
        const search = new URLSearchParams();
        search.set('endpoint', endpoint);

        Object.entries(params).forEach(([key, value]) => {
            search.set(key, String(value));
        });

        const response = await fetch(`/api/binance-futures?${search.toString()}`);
        const data = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(data?.error || `Binance proxy error: ${response.status}`);
        }

        return data;
    }

    average(values) {
        const clean = values.filter((value) => Number.isFinite(value));
        if (!clean.length) return 0;

        return clean.reduce((sum, value) => sum + value, 0) / clean.length;
    }

    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    formatCurrency(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e12) return `$${(numeric / 1e12).toFixed(2)}T`;
        if (numeric >= 1e9) return `$${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `$${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `$${(numeric / 1e3).toFixed(1)}K`;

        return `$${numeric.toFixed(0)}`;
    }

    formatPrice(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1000) {
            return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
        }

        if (numeric >= 1) {
            return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
        }

        return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 8 })}`;
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

// ============================================
// PORTFOLIO RISK ANALYZER
// ============================================
class PortfolioRiskAnalyzer {
    constructor() {
        this.narrativeChart = null;
        this.concentrationChart = null;

        this.narrativeMap = {
            stable: ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'PYUSD', 'LUSD', 'FRAX'],
            bitcoin: ['BTC', 'WBTC'],
            ethereum: ['ETH', 'WETH', 'STETH', 'WSTETH'],
            l1: ['SOL', 'BNB', 'AVAX', 'APT', 'SUI', 'SEI', 'TIA', 'ATOM', 'NEAR', 'DOT', 'ADA', 'XRP', 'TRX'],
            l2: ['ARB', 'OP', 'STRK', 'ZK', 'MANTA', 'METIS', 'IMX'],
            defi: ['UNI', 'AAVE', 'MKR', 'LDO', 'CRV', 'CVX', 'SNX', 'COMP', 'BAL', 'PENDLE', 'ENA', 'ONDO', 'JUP'],
            ai: ['RNDR', 'RENDER', 'FET', 'AGIX', 'OCEAN', 'TAO', 'ARKM', 'WLD', 'AI'],
            meme: ['DOGE', 'SHIB', 'PEPE', 'FLOKI', 'BONK', 'WIF', 'MEME', 'TURBO'],
            rwa: ['ONDO', 'PENDLE', 'MKR', 'CFG', 'POLYX'],
            gaming: ['GALA', 'AXS', 'SAND', 'MANA', 'IMX', 'RON']
        };

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            mode: document.getElementById('pra-risk-mode'),
            stables: document.getElementById('pra-stables'),
            refreshBtn: document.getElementById('pra-refresh-btn'),
            status: document.getElementById('pra-status'),
            lastUpdate: document.getElementById('pra-last-update'),

            riskScore: document.getElementById('pra-risk-score'),
            riskLabel: document.getElementById('pra-risk-label'),
            totalValue: document.getElementById('pra-total-value'),
            topPosition: document.getElementById('pra-top-position'),
            topPositionNote: document.getElementById('pra-top-position-note'),
            stableBuffer: document.getElementById('pra-stable-buffer'),

            narrativeChart: document.getElementById('pra-narrative-chart'),
            concentrationChart: document.getElementById('pra-concentration-chart'),
            insights: document.getElementById('pra-insights'),
            flags: document.getElementById('pra-flags'),
            tbody: document.getElementById('pra-tbody')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.analyze());
        this.els.mode?.addEventListener('change', () => this.analyze());
        this.els.stables?.addEventListener('change', () => this.analyze());

        window.addEventListener('storage', (event) => {
            if (['portfolio', 'prices'].includes(event.key)) {
                this.analyze();
            }
        });
    }

observeSection() {
    const check = () => {
        const portfolioSection = document.getElementById('portfolio');

        if (portfolioSection && portfolioSection.classList.contains('active')) {
            this.analyze();
        }
    };

    document.querySelectorAll('.sidebar-link').forEach((link) => {
        if (link.dataset.section === 'portfolio') {
            link.addEventListener('click', () => setTimeout(check, 250));
        }
    });

    setTimeout(check, 500);
}

    analyze() {
        const positions = this.getPositions();

        if (!positions.length) {
            this.renderEmpty();
            return;
        }

        const metrics = this.calculateMetrics(positions);

        this.renderSummary(metrics);
        this.renderCharts(metrics);
        this.renderInsights(metrics);
        this.renderFlags(metrics);
        this.renderTable(metrics);

        if (this.els.lastUpdate) {
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
        }

        if (this.els.status) {
            this.els.status.textContent = `${positions.length} portfolio positions analyzed.`;
        }
    }

    getPositions() {
        let portfolio = {};
        let prices = {};

        try {
            portfolio = JSON.parse(localStorage.getItem('portfolio') || '{}');
            prices = JSON.parse(localStorage.getItem('prices') || '{}');
        } catch {
            portfolio = {};
            prices = {};
        }

        return Object.entries(portfolio)
            .map(([coinId, amount]) => {
                const priceObj = prices[coinId] || {};
                const price = Number(priceObj.usd || 0);
                const qty = Number(amount || 0);
                const value = qty * price;
                const symbol = this.extractSymbol(coinId);
                const name = this.formatCoinName(coinId);
                const narrative = this.classifyNarrative(symbol);

                return {
                    coinId,
                    symbol,
                    name,
                    amount: qty,
                    price,
                    value,
                    change24h: Number(priceObj.usd_24h_change || 0),
                    change7d: Number(priceObj.usd_7d_change || 0),
                    narrative
                };
            })
            .filter((item) => item.amount > 0 && item.value > 0)
            .sort((a, b) => b.value - a.value);
    }

    calculateMetrics(positions) {
        const totalValue = positions.reduce((sum, item) => sum + item.value, 0);

        const enriched = positions.map((item) => ({
            ...item,
            allocation: totalValue > 0 ? (item.value / totalValue) * 100 : 0
        }));

        const top = enriched[0] || null;
        const topAllocation = top?.allocation || 0;

        const stableSymbols = this.getStableSymbols();
        const stableValue = enriched
            .filter((item) => stableSymbols.includes(item.symbol))
            .reduce((sum, item) => sum + item.value, 0);

        const stableRatio = totalValue > 0 ? (stableValue / totalValue) * 100 : 0;

        const narrativeExposure = {};

        enriched.forEach((item) => {
            if (!narrativeExposure[item.narrative]) {
                narrativeExposure[item.narrative] = 0;
            }

            narrativeExposure[item.narrative] += item.value;
        });

        const narrativeRows = Object.entries(narrativeExposure)
            .map(([name, value]) => ({
                name,
                value,
                percent: totalValue > 0 ? (value / totalValue) * 100 : 0
            }))
            .sort((a, b) => b.value - a.value);

        const highBetaValue = enriched
            .filter((item) => ['Meme', 'AI', 'Gaming', 'L1 / High Beta'].includes(item.narrative))
            .reduce((sum, item) => sum + item.value, 0);

        const highBetaRatio = totalValue > 0 ? (highBetaValue / totalValue) * 100 : 0;

        const negative24hCount = enriched.filter((item) => item.change24h < 0).length;
        const negative7dCount = enriched.filter((item) => item.change7d < 0).length;
        const avg24h = this.average(enriched.map((item) => item.change24h));
        const avg7d = this.average(enriched.map((item) => item.change7d));

        const risk = this.calculateRiskScore({
            topAllocation,
            stableRatio,
            highBetaRatio,
            negative24hCount,
            negative7dCount,
            positionCount: enriched.length,
            avg24h,
            avg7d
        });

        return {
            positions: enriched,
            totalValue,
            top,
            topAllocation,
            stableValue,
            stableRatio,
            narrativeRows,
            highBetaValue,
            highBetaRatio,
            negative24hCount,
            negative7dCount,
            avg24h,
            avg7d,
            risk
        };
    }

    calculateRiskScore({
        topAllocation,
        stableRatio,
        highBetaRatio,
        negative24hCount,
        negative7dCount,
        positionCount,
        avg24h,
        avg7d
    }) {
        const mode = this.els.mode?.value || 'balanced';
        let score = 0;

        if (topAllocation >= 60) score += 35;
        else if (topAllocation >= 40) score += 25;
        else if (topAllocation >= 25) score += 15;
        else score += 5;

        if (stableRatio < 3) score += 20;
        else if (stableRatio < 10) score += 12;
        else if (stableRatio > 60) score += 8;

        if (highBetaRatio >= 60) score += 25;
        else if (highBetaRatio >= 35) score += 16;
        else if (highBetaRatio >= 20) score += 8;

        if (positionCount < 3) score += 12;
        else if (positionCount > 18) score += 8;

        score += Math.min(15, negative24hCount * 2);
        score += Math.min(15, negative7dCount * 2);

        if (avg24h < -5) score += 8;
        if (avg7d < -12) score += 10;

        if (mode === 'conservative') score += 10;
        if (mode === 'aggressive') score -= 8;

        score = Math.max(0, Math.min(100, Math.round(score)));

        if (score >= 75) {
            return { score, label: 'High Risk', className: 'pra-risk-high' };
        }

        if (score >= 45) {
            return { score, label: 'Medium Risk', className: 'pra-risk-mid' };
        }

        return { score, label: 'Low Risk', className: 'pra-risk-low' };
    }

    renderSummary(metrics) {
        if (this.els.riskScore) {
            this.els.riskScore.textContent = `${metrics.risk.score}/100`;
            this.els.riskScore.className = metrics.risk.className;
        }

        if (this.els.riskLabel) {
            this.els.riskLabel.textContent = metrics.risk.label;
        }

        if (this.els.totalValue) {
            this.els.totalValue.textContent = this.formatCurrency(metrics.totalValue);
        }

        if (this.els.topPosition) {
            this.els.topPosition.textContent = metrics.top
                ? `${metrics.top.symbol} · ${metrics.topAllocation.toFixed(1)}%`
                : '--';
        }

        if (this.els.topPositionNote) {
            this.els.topPositionNote.textContent = metrics.top
                ? `${this.formatCurrency(metrics.top.value)} position value`
                : 'Concentration';
        }

        if (this.els.stableBuffer) {
            this.els.stableBuffer.textContent = `${metrics.stableRatio.toFixed(1)}%`;
        }
    }

    renderCharts(metrics) {
        this.renderNarrativeChart(metrics);
        this.renderConcentrationChart(metrics);
    }

    renderNarrativeChart(metrics) {
        if (!this.els.narrativeChart || typeof Chart === 'undefined') return;

        const ctx = this.els.narrativeChart.getContext('2d');

        if (this.narrativeChart) this.narrativeChart.destroy();

        this.narrativeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: metrics.narrativeRows.map((item) => item.name),
                datasets: [{
                    data: metrics.narrativeRows.map((item) => item.value),
                    backgroundColor: [
                        '#F0B90B', '#0ECB81', '#3B82F6', '#F6465D',
                        '#8B5CF6', '#EC4899', '#14B8A6', '#F59E0B',
                        '#64748B', '#22C55E'
                    ],
                    borderColor: '#1E2328',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: '#848E9C', font: { size: 11 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = Number(context.raw || 0);
                                const pct = metrics.totalValue > 0 ? (value / metrics.totalValue) * 100 : 0;
                                return `${context.label}: ${this.formatCurrency(value)} (${pct.toFixed(1)}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    renderConcentrationChart(metrics) {
        if (!this.els.concentrationChart || typeof Chart === 'undefined') return;

        const rows = metrics.positions.slice(0, 10);
        const ctx = this.els.concentrationChart.getContext('2d');

        if (this.concentrationChart) this.concentrationChart.destroy();

        this.concentrationChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: rows.map((item) => item.symbol),
                datasets: [{
                    label: 'Allocation %',
                    data: rows.map((item) => item.allocation),
                    backgroundColor: 'rgba(240,185,11,0.65)',
                    borderColor: '#F0B90B',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#EAECEF' }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.04)' }
                    },
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: { color: '#848E9C' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    }

    renderInsights(metrics) {
        if (!this.els.insights) return;

        const dominantNarrative = metrics.narrativeRows[0];
        const top = metrics.top;

        const cards = [
            {
                icon: '🎯',
                title: 'Main Concentration',
                text: top
                    ? `${top.symbol} is ${metrics.topAllocation.toFixed(1)}% of portfolio value.`
                    : 'No concentration detected.'
            },
            {
                icon: '🧭',
                title: 'Dominant Narrative',
                text: dominantNarrative
                    ? `${dominantNarrative.name} controls ${dominantNarrative.percent.toFixed(1)}% of the portfolio.`
                    : 'No narrative exposure found.'
            },
            {
                icon: '🛡️',
                title: 'Stablecoin Buffer',
                text: `Stable buffer is ${metrics.stableRatio.toFixed(1)}%.`
            },
            {
                icon: '📉',
                title: 'Momentum Pressure',
                text: `${metrics.negative24hCount} assets are negative on 24h, ${metrics.negative7dCount} assets are negative on 7d.`
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="pra-insight-card">
                <div class="pra-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderFlags(metrics) {
        if (!this.els.flags) return;

        const flags = [];

        if (metrics.topAllocation >= 50 && metrics.top) {
            flags.push({
                icon: '🚨',
                title: 'High concentration risk',
                text: `${metrics.top.symbol} is above 50% of portfolio value.`
            });
        }

        if (metrics.stableRatio < 5) {
            flags.push({
                icon: '🛡️',
                title: 'Low defensive buffer',
                text: 'Stablecoin ratio is below 5%, so drawdown protection is limited.'
            });
        }

        if (metrics.highBetaRatio >= 40) {
            flags.push({
                icon: '🎲',
                title: 'High beta exposure',
                text: `${metrics.highBetaRatio.toFixed(1)}% of portfolio is in high-beta narratives.`
            });
        }

        if (metrics.negative7dCount >= Math.ceil(metrics.positions.length / 2)) {
            flags.push({
                icon: '📉',
                title: 'Broad weakness',
                text: 'More than half of positions are negative on 7d momentum.'
            });
        }

        if (metrics.positions.length < 3) {
            flags.push({
                icon: '🧺',
                title: 'Low diversification',
                text: 'Portfolio has fewer than 3 priced positions.'
            });
        }

        if (!flags.length) {
            flags.push({
                icon: '✅',
                title: 'No major red flag',
                text: 'No extreme concentration, low buffer, or broad weakness detected.'
            });
        }

        this.els.flags.innerHTML = flags.map((flag) => `
            <div class="pra-flag-item">
                <div class="pra-flag-icon">${flag.icon}</div>
                <div>
                    <strong>${this.escapeHtml(flag.title)}</strong>
                    <p>${this.escapeHtml(flag.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderTable(metrics) {
        if (!this.els.tbody) return;

        this.els.tbody.innerHTML = metrics.positions.map((item) => {
            const change24Class = item.change24h >= 0 ? 'positive-change' : 'negative-change';
            const change7Class = item.change7d >= 0 ? 'positive-change' : 'negative-change';
            const riskTag = this.getPositionRiskTag(item);

            return `
                <tr>
                    <td>
                        <div class="pra-asset-cell">
                            <strong>${this.escapeHtml(item.symbol)}</strong>
                            <span>${this.escapeHtml(item.name)}</span>
                        </div>
                    </td>
                    <td>${this.formatAmount(item.amount)}</td>
                    <td>${this.formatPrice(item.price)}</td>
                    <td>${this.formatCurrency(item.value)}</td>
                    <td>${item.allocation.toFixed(1)}%</td>
                    <td class="${change24Class}">
                        ${item.change24h >= 0 ? '+' : ''}${item.change24h.toFixed(2)}%
                    </td>
                    <td class="${change7Class}">
                        ${item.change7d >= 0 ? '+' : ''}${item.change7d.toFixed(2)}%
                    </td>
                    <td>
                        <span class="pra-narrative-chip">${this.escapeHtml(item.narrative)}</span>
                    </td>
                    <td>
                        <span class="pra-position-risk ${riskTag.className}">
                            ${riskTag.label}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    getPositionRiskTag(item) {
        if (item.allocation >= 40) return { label: 'Concentrated', className: 'pra-pos-high' };
        if (item.narrative === 'Meme') return { label: 'High Beta', className: 'pra-pos-high' };
        if (item.change7d <= -15) return { label: 'Weak 7D', className: 'pra-pos-mid' };
        if (item.narrative === 'Stablecoin') return { label: 'Defensive', className: 'pra-pos-low' };

        return { label: 'Normal', className: 'pra-pos-neutral' };
    }

    renderEmpty() {
        if (this.els.status) this.els.status.textContent = 'No priced portfolio positions found.';
        if (this.els.riskScore) this.els.riskScore.textContent = '--';
        if (this.els.riskLabel) this.els.riskLabel.textContent = 'Add assets in Portfolio Tracker first.';
        if (this.els.totalValue) this.els.totalValue.textContent = '$0';
        if (this.els.topPosition) this.els.topPosition.textContent = '--';
        if (this.els.topPositionNote) this.els.topPositionNote.textContent = 'Concentration';
        if (this.els.stableBuffer) this.els.stableBuffer.textContent = '--';

        if (this.els.insights) {
            this.els.insights.innerHTML = '<div class="pra-empty-note">No priced portfolio data found. Add assets in Portfolio Tracker and refresh prices first.</div>';
        }

        if (this.els.flags) {
            this.els.flags.innerHTML = '<div class="pra-empty-note">Risk flags will appear after analysis.</div>';
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        No priced portfolio data found.
                    </td>
                </tr>
            `;
        }

        if (this.narrativeChart) {
            this.narrativeChart.destroy();
            this.narrativeChart = null;
        }

        if (this.concentrationChart) {
            this.concentrationChart.destroy();
            this.concentrationChart = null;
        }
    }

    classifyNarrative(symbol) {
        const upper = String(symbol || '').toUpperCase();

        for (const [key, list] of Object.entries(this.narrativeMap)) {
            if (list.includes(upper)) {
                return this.getNarrativeLabel(key);
            }
        }

        return 'Other';
    }

    getNarrativeLabel(key) {
        const labels = {
            stable: 'Stablecoin',
            bitcoin: 'Bitcoin',
            ethereum: 'Ethereum',
            l1: 'L1 / High Beta',
            l2: 'Layer 2',
            defi: 'DeFi',
            ai: 'AI',
            meme: 'Meme',
            rwa: 'RWA',
            gaming: 'Gaming'
        };

        return labels[key] || 'Other';
    }

    getStableSymbols() {
        const raw = this.els.stables?.value || '';
        const fromInput = raw
            .split(',')
            .map((item) => item.trim().toUpperCase())
            .filter(Boolean);

        return fromInput.length ? fromInput : this.narrativeMap.stable;
    }

    extractSymbol(coinId) {
        if (!coinId) return '';

        if (coinId.includes('-')) {
            return coinId.split('-')[0].toUpperCase();
        }

        return coinId.toUpperCase().substring(0, 10);
    }

    formatCoinName(coinId) {
        if (!coinId) return 'Unknown';

        if (coinId.includes('-')) {
            const parts = coinId.split('-');
            const name = parts.slice(1).join(' ');

            return name
                .split(' ')
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(' ');
        }

        return coinId.charAt(0).toUpperCase() + coinId.slice(1);
    }

    average(values) {
        const clean = values.filter((value) => Number.isFinite(value));

        if (!clean.length) return 0;

        return clean.reduce((sum, value) => sum + value, 0) / clean.length;
    }

    formatCurrency(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e9) return `$${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `$${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `$${(numeric / 1e3).toFixed(1)}K`;

        return `$${numeric.toFixed(2)}`;
    }

    formatPrice(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1000) return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
        if (numeric >= 1) return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;

        return `$${numeric.toLocaleString('en-US', { maximumFractionDigits: 8 })}`;
    }

    formatAmount(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e9) return `${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `${(numeric / 1e3).toFixed(2)}K`;

        return numeric.toLocaleString('en-US', { maximumFractionDigits: 6 });
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}


// 1. AUTO TA SCREENER
class TAScreener {
    constructor() {
        this.loaded = false;
        this.results = [];
        this.signalChart = null;

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            market: document.getElementById('ta-market'),
            timeframe: document.getElementById('ta-timeframe'),
            limit: document.getElementById('ta-limit'),
            filter: document.getElementById('ta-filter'),
            sort: document.getElementById('ta-sort'),
            search: document.getElementById('ta-search'),
            refreshBtn: document.getElementById('ta-refresh-btn'),
            tbody: document.getElementById('ta-tbody'),
            status: document.getElementById('ta-scan-status'),
            lastUpdate: document.getElementById('ta-last-update'),
            totalPairs: document.getElementById('ta-total-pairs'),
            bullishCount: document.getElementById('ta-bullish-count'),
            bearishCount: document.getElementById('ta-bearish-count'),
            highConviction: document.getElementById('ta-high-conviction'),
            insights: document.getElementById('ta-insights'),
            chart: document.getElementById('ta-signal-chart')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.runScan(true));
        this.els.filter?.addEventListener('change', () => this.render());
        this.els.sort?.addEventListener('change', () => this.render());
        this.els.search?.addEventListener('input', () => this.render());

        this.els.market?.addEventListener('change', () => this.runScan(true));
        this.els.timeframe?.addEventListener('change', () => this.runScan(true));
        this.els.limit?.addEventListener('change', () => this.runScan(true));
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('ta-screener');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.runScan();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'ta-screener') {
                link.addEventListener('click', () => setTimeout(check, 120));
            }
        });

        setTimeout(check, 300);
    }

    getApiConfig() {
        const market = this.els.market?.value || 'futures';

        if (market === 'spot') {
            return {
                name: 'Binance Spot',
                tickerUrl: 'https://api.binance.com/api/v3/ticker/24hr',
                klinesUrl: 'https://api.binance.com/api/v3/klines',
                tradingViewSuffix: ''
            };
        }

        return {
            name: 'Binance Futures',
            tickerUrl: 'https://fapi.binance.com/fapi/v1/ticker/24hr',
            klinesUrl: 'https://fapi.binance.com/fapi/v1/klines',
            tradingViewSuffix: '.P'
        };
    }

    async runScan() {
        this.loaded = true;
        this.setLoading();

        const api = this.getApiConfig();
        const timeframe = this.els.timeframe?.value || '4h';
        const limit = Number(this.els.limit?.value || 30);

        try {
            if (this.els.status) {
                this.els.status.textContent = `Fetching top ${limit} USDT pairs from ${api.name}...`;
            }

            const tickerResponse = await fetch(api.tickerUrl);
            if (!tickerResponse.ok) throw new Error(`Ticker API error: ${tickerResponse.status}`);

            const tickers = await tickerResponse.json();
            if (!Array.isArray(tickers)) throw new Error('Unexpected ticker response');

            const topPairs = tickers
                .filter((ticker) => this.isValidUsdtPair(ticker.symbol))
                .sort((a, b) => Number(b.quoteVolume || 0) - Number(a.quoteVolume || 0))
                .slice(0, limit);

            if (this.els.status) {
                this.els.status.textContent = `Calculating RSI, MACD, EMA trend and volume profile on ${timeframe} candles...`;
            }

            const batches = this.chunk(topPairs, 6);
            const results = [];

            for (const batch of batches) {
                const batchResults = await Promise.all(
                    batch.map((ticker) => this.analyzePair(ticker, api, timeframe).catch((error) => {
                        console.warn(`[TA Screener] ${ticker.symbol} skipped:`, error);
                        return null;
                    }))
                );

                results.push(...batchResults.filter(Boolean));
            }

            this.results = results;

            this.render();
            this.renderSummary(results);
            this.renderInsights(results);
            this.renderSignalChart(results);

            if (this.els.status) {
                this.els.status.textContent = `${results.length} pairs scanned successfully.`;
            }

            if (this.els.lastUpdate) {
                this.els.lastUpdate.textContent = `Last Scan: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
            }

            if (this.els.refreshBtn) {
                this.els.refreshBtn.disabled = false;
            }
        } catch (error) {
            console.error('❌ [TA Screener] Error:', error);
            this.renderError('Market data is temporarily unavailable. Please retry shortly.');
        }
    }

    async analyzePair(ticker, api, timeframe) {
        const symbol = ticker.symbol;
        const url = `${api.klinesUrl}?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(timeframe)}&limit=120`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`Kline API error: ${response.status}`);

        const rawKlines = await response.json();
        if (!Array.isArray(rawKlines)) return null;
        const klines = rawKlines.filter(k => Number(k[6]) < Date.now() && [2,3,4,5].every(i => Number.isFinite(Number(k[i]))));
        if (klines.length < 60) return null;

        const closes = klines.map((kline) => Number(kline[4]));
        const highs = klines.map((kline) => Number(kline[2]));
        const lows = klines.map((kline) => Number(kline[3]));
        const volumes = klines.map((kline) => Number(kline[5]));

        const currentPrice = closes.at(-1);
        const previousPrice = closes.at(-2);

        const rsi = this.calculateRSI(closes, 14);
        const macd = this.calculateMACD(closes);
        const ema20 = this.calculateEMA(closes, 20);
        const ema50 = this.calculateEMA(closes, 50);
        const atr = this.calculateATR(highs, lows, closes, 14);

        const volumeAvg = this.average(volumes.slice(-21, -1));
        const volumeRatio = volumeAvg > 0 ? volumes.at(-1) / volumeAvg : 0;

        const change24h = Number(ticker.priceChangePercent || 0);
        const quoteVolume = Number(ticker.quoteVolume || 0);
        const priceChange = previousPrice ? ((currentPrice - previousPrice) / previousPrice) * 100 : 0;

        const trend = this.getTrend(currentPrice, ema20, ema50);
        const bias = this.calculateBias({ rsi, macd, trend, change24h, volumeRatio, priceChange });
        const setup = this.getSetup({ rsi, macd, trend, volumeRatio, bias, priceChange });
        const risk = atr > 0 ? (atr / currentPrice) * 100 : 0;

        return {
            symbol,
            base: symbol.replace('USDT', ''),
            price: currentPrice,
            change24h,
            quoteVolume,
            rsi,
            macd,
            ema20,
            ema50,
            trend,
            volumeRatio,
            priceChange,
            risk,
            bias,
            setup,
            chartUrl: `https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}${api.tradingViewSuffix}`
        };
    }

    calculateBias(data) {
        let bull = 0;
        let bear = 0;

        if (data.rsi <= 30) bull += 24;
        else if (data.rsi >= 70) bear += 24;
        else if (data.rsi > 50 && data.rsi < 65) bull += 10;
        else if (data.rsi < 50 && data.rsi > 35) bear += 10;

        if (data.macd.histogram > 0 && data.macd.macd > data.macd.signal) bull += 24;
        if (data.macd.histogram < 0 && data.macd.macd < data.macd.signal) bear += 24;

        if (data.trend.state === 'Bullish') bull += 24;
        else if (data.trend.state === 'Bearish') bear += 24;
        else {
            bull += 6;
            bear += 6;
        }

        if (data.change24h > 0) bull += 10;
        if (data.change24h < 0) bear += 10;

        if (data.volumeRatio >= 1.5) {
            if (bull >= bear) bull += 12;
            else bear += 12;
        }

        if (data.priceChange > 0) bull += 6;
        if (data.priceChange < 0) bear += 6;

        const side = bull > bear + 12 ? 'BUY' : bear > bull + 12 ? 'SELL' : 'NEUTRAL';
        const confidence = Math.min(100, Math.round((Math.max(bull, bear) / 100) * 100));

        let label = 'Neutral';
        let className = 'ta-neutral';

        if (side === 'BUY' && confidence >= 70) {
            label = 'Strong Buy';
            className = 'ta-buy-strong';
        } else if (side === 'BUY') {
            label = 'Buy Watch';
            className = 'ta-buy';
        } else if (side === 'SELL' && confidence >= 70) {
            label = 'Strong Sell';
            className = 'ta-sell-strong';
        } else if (side === 'SELL') {
            label = 'Sell Watch';
            className = 'ta-sell';
        }

        return {
            side,
            confidence,
            label,
            className,
            bull,
            bear
        };
    }

    getSetup(data) {
        if (data.rsi <= 32 && data.macd.histogram > 0) return 'Oversold Reversal';
        if (data.trend.state === 'Bullish' && data.macd.histogram > 0 && data.volumeRatio >= 1.3) return 'Trend Continuation';
        if (data.rsi >= 68 && data.macd.histogram < 0) return 'Overbought Rejection';
        if (data.trend.state === 'Bearish' && data.macd.histogram < 0 && data.volumeRatio >= 1.3) return 'Bearish Momentum';
        if (data.volumeRatio >= 2 && Math.abs(data.priceChange) >= 1) return 'Volume Expansion';
        if (data.bias.side === 'BUY') return 'Bullish Watchlist';
        if (data.bias.side === 'SELL') return 'Bearish Watchlist';

        return 'No Clear Edge';
    }

    getTrend(price, ema20, ema50) {
        if (ema20 > ema50 && price > ema20) {
            return {
                state: 'Bullish',
                label: 'Bullish EMA Stack',
                className: 'ta-trend-up'
            };
        }

        if (ema20 < ema50 && price < ema20) {
            return {
                state: 'Bearish',
                label: 'Bearish EMA Stack',
                className: 'ta-trend-down'
            };
        }

        return {
            state: 'Range',
            label: 'Range / Transition',
            className: 'ta-trend-range'
        };
    }

    calculateRSI(closes, period = 14) {
        if (closes.length <= period) return 50;

        let gains = 0;
        let losses = 0;

        for (let i = 1; i <= period; i++) {
            const diff = closes[i] - closes[i - 1];

            if (diff >= 0) gains += diff;
            else losses -= diff;
        }

        let avgGain = gains / period;
        let avgLoss = losses / period;

        for (let i = period + 1; i < closes.length; i++) {
            const diff = closes[i] - closes[i - 1];
            const gain = diff > 0 ? diff : 0;
            const loss = diff < 0 ? Math.abs(diff) : 0;

            avgGain = ((avgGain * (period - 1)) + gain) / period;
            avgLoss = ((avgLoss * (period - 1)) + loss) / period;
        }

        if (avgLoss === 0) return 100;

        const rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    }

    calculateEMA(values, period) {
        const series = this.calculateEMASeries(values, period);
        return series.length ? series.at(-1) : 0;
    }

    calculateEMASeries(values, period) {
        if (!values || values.length < period) return [];

        const multiplier = 2 / (period + 1);
        const result = new Array(period - 1).fill(null);

        let ema = this.average(values.slice(0, period));
        result.push(ema);

        for (let i = period; i < values.length; i++) {
            ema = ((values[i] - ema) * multiplier) + ema;
            result.push(ema);
        }

        return result;
    }

    calculateMACD(closes) {
        const ema12 = this.calculateEMASeries(closes, 12);
        const ema26 = this.calculateEMASeries(closes, 26);
        const macdLine = [];

        for (let i = 0; i < closes.length; i++) {
            if (
                ema12[i] === null ||
                ema26[i] === null ||
                ema12[i] === undefined ||
                ema26[i] === undefined
            ) {
                macdLine.push(null);
            } else {
                macdLine.push(ema12[i] - ema26[i]);
            }
        }

        const cleanMacd = macdLine.filter((value) => value !== null);
        const signalSeries = this.calculateEMASeries(cleanMacd, 9).filter((value) => value !== null);

        const macd = cleanMacd.at(-1) || 0;
        const signal = signalSeries.at(-1) || 0;

        return {
            macd,
            signal,
            histogram: macd - signal
        };
    }

    calculateATR(highs, lows, closes, period = 14) {
        if (highs.length <= period) return 0;

        const trueRanges = [];

        for (let i = 1; i < highs.length; i++) {
            trueRanges.push(Math.max(
                highs[i] - lows[i],
                Math.abs(highs[i] - closes[i - 1]),
                Math.abs(lows[i] - closes[i - 1])
            ));
        }

        return this.average(trueRanges.slice(-period));
    }

    render() {
        if (!this.els.tbody) return;

        const visible = this.getFilteredResults();

        if (!visible.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center" style="padding: 2rem; color: var(--text-muted);">
                        No pairs match the selected filter.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.tbody.innerHTML = visible.map((item) => {
            const rsiClass = item.rsi <= 30 ? 'positive-change' : item.rsi >= 70 ? 'negative-change' : '';
            const changeClass = item.change24h >= 0 ? 'positive-change' : 'negative-change';
            const macdClass = item.macd.histogram >= 0 ? 'positive-change' : 'negative-change';

            return `
                <tr>
                    <td>
                        <div class="ta-pair-cell">
                            <strong>${this.escapeHtml(item.base)}</strong>
                            <span>${this.escapeHtml(item.symbol)}</span>
                        </div>
                    </td>

                    <td class="mono">${this.formatPrice(item.price)}</td>

                    <td class="${changeClass} mono">
                        ${item.change24h >= 0 ? '+' : ''}${item.change24h.toFixed(2)}%
                    </td>

                    <td class="${rsiClass} mono">
                        <strong>${item.rsi.toFixed(1)}</strong>
                    </td>

                    <td class="${macdClass} mono">
                        ${item.macd.histogram >= 0 ? '+' : ''}${this.formatCompactNumber(item.macd.histogram)}
                    </td>

                    <td>
                        <span class="ta-trend-pill ${item.trend.className}">
                            ${item.trend.label}
                        </span>
                    </td>

                    <td>
                        <div class="ta-volume-cell">
                            <strong>${item.volumeRatio.toFixed(2)}x</strong>
                            <span>${this.formatVolume(item.quoteVolume)}</span>
                        </div>
                    </td>

                    <td>
                        <div class="ta-score-wrap">
                            <div class="ta-score-bar">
                                <span style="width:${item.bias.confidence}%"></span>
                            </div>
                            <strong>${item.bias.confidence}</strong>
                        </div>
                    </td>

                    <td>
                        <span class="ta-signal-pill ${item.bias.className}">
                            ${item.bias.label}
                        </span>
                        <small>${this.escapeHtml(item.setup)}</small>
                    </td>

                    <td>
                        <a class="ta-chart-link" href="${item.chartUrl}" target="_blank" rel="noopener">Chart</a>
                    </td>
                </tr>
            `;
        }).join('');
    }

    getFilteredResults() {
        const filter = this.els.filter?.value || 'all';
        const sort = this.els.sort?.value || 'confidence_desc';
        const query = (this.els.search?.value || '').trim().toLowerCase();

        let data = [...this.results];

        if (query) {
            data = data.filter((item) =>
                item.symbol.toLowerCase().includes(query) ||
                item.base.toLowerCase().includes(query)
            );
        }

        data = data.filter((item) => {
            if (filter === 'buy') return item.bias.side === 'BUY';
            if (filter === 'sell') return item.bias.side === 'SELL';
            if (filter === 'high') return item.bias.confidence >= 70;
            if (filter === 'oversold') return item.rsi <= 30;
            if (filter === 'overbought') return item.rsi >= 70;
            if (filter === 'volume') return item.volumeRatio >= 1.5;

            return true;
        });

        data.sort((a, b) => {
            if (sort === 'rsi_low') return a.rsi - b.rsi;
            if (sort === 'rsi_high') return b.rsi - a.rsi;
            if (sort === 'volume_desc') return b.volumeRatio - a.volumeRatio;
            if (sort === 'change_desc') return b.change24h - a.change24h;
            if (sort === 'change_asc') return a.change24h - b.change24h;

            return b.bias.confidence - a.bias.confidence;
        });

        return data;
    }

    renderSummary(results) {
        const bullish = results.filter((item) => item.bias.side === 'BUY').length;
        const bearish = results.filter((item) => item.bias.side === 'SELL').length;
        const high = results.filter((item) => item.bias.confidence >= 70).length;

        if (this.els.totalPairs) this.els.totalPairs.textContent = results.length;
        if (this.els.bullishCount) this.els.bullishCount.textContent = bullish;
        if (this.els.bearishCount) this.els.bearishCount.textContent = bearish;
        if (this.els.highConviction) this.els.highConviction.textContent = high;
    }

    renderInsights(results) {
        if (!this.els.insights) return;

        if (!results.length) {
            this.els.insights.innerHTML = '<div class="ta-empty-note">Run a scan to generate market insights.</div>';
            return;
        }

        const bullish = results.filter((item) => item.bias.side === 'BUY').length;
        const bearish = results.filter((item) => item.bias.side === 'SELL').length;
        const neutral = results.length - bullish - bearish;
        const avgRsi = this.average(results.map((item) => item.rsi));
        const volumeLeaders = results.filter((item) => item.volumeRatio >= 1.5).length;

        const topBuy = [...results]
            .filter((item) => item.bias.side === 'BUY')
            .sort((a, b) => b.bias.confidence - a.bias.confidence)[0];

        const topSell = [...results]
            .filter((item) => item.bias.side === 'SELL')
            .sort((a, b) => b.bias.confidence - a.bias.confidence)[0];

        const breadthLabel = bullish > bearish
            ? 'Bullish breadth is leading.'
            : bearish > bullish
                ? 'Bearish breadth is leading.'
                : 'Market breadth is balanced.';

        const highest = topBuy
            ? `${topBuy.symbol}: ${topBuy.bias.label} / ${topBuy.bias.confidence}`
            : topSell
                ? `${topSell.symbol}: ${topSell.bias.label} / ${topSell.bias.confidence}`
                : 'No high-confluence setup yet.';

        const cards = [
            {
                icon: '🧭',
                title: 'Market Breadth',
                text: `${breadthLabel} Buy: ${bullish}, Sell: ${bearish}, Neutral: ${neutral}.`
            },
            {
                icon: '🌡️',
                title: 'Average RSI',
                text: `Average RSI across scanned pairs is ${avgRsi.toFixed(1)}.`
            },
            {
                icon: '⚡',
                title: 'Volume Expansion',
                text: `${volumeLeaders} pairs show volume above 1.5x their recent average.`
            },
            {
                icon: '🎯',
                title: 'Highest Confluence',
                text: highest
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="ta-insight-card">
                <div class="ta-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderSignalChart(results) {
        if (!this.els.chart || typeof Chart === 'undefined') return;

        const ctx = this.els.chart.getContext('2d');

        const buy = results.filter((item) => item.bias.side === 'BUY').length;
        const sell = results.filter((item) => item.bias.side === 'SELL').length;
        const neutral = Math.max(0, results.length - buy - sell);

        if (this.signalChart) this.signalChart.destroy();

        this.signalChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Buy Watch', 'Sell Watch', 'Neutral'],
                datasets: [{
                    data: [buy, sell, neutral],
                    backgroundColor: ['#0ECB81', '#F6465D', '#64748B'],
                    borderColor: '#161A1E',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#EAECEF',
                            boxWidth: 10,
                            padding: 14
                        }
                    }
                }
            }
        });
    }

    setLoading() {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = true;
        if (this.els.status) this.els.status.textContent = 'Preparing scan...';

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center" style="padding: 3rem;">
                        <div class="loading-spinner"></div>
                        <div style="margin-top: 1rem; color: var(--text-muted);">
                            Running RSI, MACD, EMA trend and volume analysis...
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    renderError(message) {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = false;

        if (this.els.status) {
            this.els.status.textContent = `Scan failed: ${message}`;
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center" style="padding: 2rem; color: var(--red);">
                        Scan failed. Market data may be temporarily unavailable or blocked by the browser/network.
                    </td>
                </tr>
            `;
        }
    }

    isValidUsdtPair(symbol) {
        if (!symbol || !symbol.endsWith('USDT')) return false;

        const blocked = ['UPUSDT', 'DOWNUSDT', 'BULLUSDT', 'BEARUSDT'];

        return !blocked.some((suffix) => symbol.endsWith(suffix));
    }

    chunk(array, size) {
        const chunks = [];

        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }

        return chunks;
    }

    average(values) {
        const clean = values.filter((value) => Number.isFinite(value));

        if (!clean.length) return 0;

        return clean.reduce((sum, value) => sum + value, 0) / clean.length;
    }

    formatPrice(price) {
        if (price >= 100) {
            return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
        }

        if (price >= 1) {
            return `$${price.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
        }

        return `$${price.toLocaleString('en-US', { maximumFractionDigits: 8 })}`;
    }

    formatVolume(value) {
        if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
        if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
        if (value >= 1e3) return `$${(value / 1e3).toFixed(2)}K`;

        return `$${Number(value || 0).toFixed(0)}`;
    }

    formatCompactNumber(value) {
        const numeric = Number(value || 0);
        const abs = Math.abs(numeric);

        if (abs >= 100) return numeric.toFixed(2);
        if (abs >= 1) return numeric.toFixed(4);

        return numeric.toFixed(6);
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

// 2. OPTIONS MAX PAIN RADAR
class MaxPainRadar {
    constructor() {
        this.loaded = false;
        this.rawOptions = [];
        this.expirySummaries = [];
        this.selectedSummary = null;
        this.spotPrice = 0;
        this.painChart = null;
        this.oiChart = null;

        this.cacheElements();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            asset: document.getElementById('maxpain-asset'),
            expiry: document.getElementById('maxpain-expiry'),
            minOi: document.getElementById('maxpain-min-oi'),
            strikeSort: document.getElementById('maxpain-strike-sort'),
            refreshBtn: document.getElementById('maxpain-refresh-btn'),
            status: document.getElementById('maxpain-status'),
            lastUpdate: document.getElementById('maxpain-last-update'),

            price: document.getElementById('maxpain-price'),
            spot: document.getElementById('maxpain-spot'),
            distance: document.getElementById('maxpain-distance'),
            expiryLabel: document.getElementById('maxpain-expiry-label'),
            pcr: document.getElementById('maxpain-pcr'),
            pcrLabel: document.getElementById('maxpain-pcr-label'),
            expiryOi: document.getElementById('maxpain-expiry-oi'),
            daysLeft: document.getElementById('maxpain-days-left'),
            totalOi: document.getElementById('maxpain-total-oi'),

            insights: document.getElementById('maxpain-insights'),
            expiryTbody: document.getElementById('maxpain-expiry-tbody'),
            strikeTbody: document.getElementById('maxpain-strike-tbody'),

            painChart: document.getElementById('maxpain-pain-chart'),
            oiChart: document.getElementById('maxpain-oi-chart')
        };
    }

    bindEvents() {
        this.els.refreshBtn?.addEventListener('click', () => this.fetchDeribitData(true));

        this.els.asset?.addEventListener('change', () => {
            this.loaded = false;
            this.fetchDeribitData(true);
        });

        this.els.expiry?.addEventListener('change', () => this.renderSelectedExpiry());
        this.els.minOi?.addEventListener('input', () => this.renderStrikeTable());
        this.els.strikeSort?.addEventListener('change', () => this.renderStrikeTable());
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('max-pain');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.fetchDeribitData();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'max-pain') {
                link.addEventListener('click', () => setTimeout(check, 120));
            }
        });

        setTimeout(check, 300);
    }

    async fetchDeribitData(force = false) {
        if (this.loaded && !force) return;

        this.loaded = true;
        this.setLoading();

        const asset = this.els.asset?.value || 'BTC';
        const requestId = this.requestId = (this.requestId || 0) + 1;

        try {
            this.setStatus(`Fetching ${asset} options data from Deribit...`);

            const response = await fetch(`https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=${asset}&kind=option`);

            if (!response.ok) {
                throw new Error(`Deribit API error: ${response.status}`);
            }

            const data = await response.json();

            if (!data.result || !Array.isArray(data.result) || data.result.length === 0) {
                throw new Error(`No options data returned for ${asset}`);
            }

            const index = await NexusData.json(`https://www.deribit.com/api/v2/public/get_index_price?index_name=${asset.toLowerCase()}_usd`, {ttl:30000});
            if (requestId !== this.requestId) return;
            this.spotPrice = NexusData.number(index.result?.index_price);
            if (!(this.spotPrice > 0)) throw new Error('Deribit index price unavailable');
            this.rawOptions = this.parseOptions(data.result, asset);

            if (!this.rawOptions.length) {
                throw new Error(`No valid option instruments found for ${asset}`);
            }

            this.expirySummaries = this.buildExpirySummaries(this.rawOptions);
            this.populateExpirySelect();

            this.renderExpiryTable();
            this.renderSelectedExpiry();

            if (this.els.lastUpdate) {
                this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
            }

            this.setStatus(`${asset} options data loaded successfully. ${this.rawOptions.length} contracts analyzed.`);
        } catch (error) {
            if (requestId !== this.requestId) return;
            this.loaded = false;
            console.error('❌ [Max Pain] Error:', error);
            this.renderError('Options data is temporarily unavailable. Please retry shortly.');
        } finally {
            if (requestId === this.requestId && this.els.refreshBtn) this.els.refreshBtn.disabled = false;
        }
    }

    parseOptions(options, asset) {
        return options.map((option) => {
            const parts = String(option.instrument_name || '').split('-');

            if (parts.length !== 4) return null;

            const expiryCode = parts[1];
            const strike = Number(parts[2]);
            const type = parts[3];
            const openInterest = Number(option.open_interest || 0);
            const volume = Number(option.volume || 0);
            const markPrice = Number(option.mark_price || 0);
            const underlyingPrice = Number(option.underlying_price || 0);

            if (!strike || !['C', 'P'].includes(type)) return null;

            return {
                asset,
                instrument: option.instrument_name,
                expiryCode,
                expiryDate: this.parseExpiryDate(expiryCode),
                strike,
                type,
                openInterest,
                volume,
                markPrice,
                underlyingPrice
            };
        }).filter(Boolean);
    }

    buildExpirySummaries(options) {
        const grouped = {};

        options.forEach((option) => {
            if (!grouped[option.expiryCode]) grouped[option.expiryCode] = [];
            grouped[option.expiryCode].push(option);
        });

        return Object.entries(grouped).map(([expiryCode, expiryOptions]) => {
            const strikesMap = {};
            let callOi = 0;
            let putOi = 0;
            let totalVolume = 0;

            expiryOptions.forEach((option) => {
                if (!strikesMap[option.strike]) {
                    strikesMap[option.strike] = {
                        strike: option.strike,
                        callOi: 0,
                        putOi: 0,
                        combinedOi: 0,
                        pain: 0
                    };
                }

                if (option.type === 'C') {
                    strikesMap[option.strike].callOi += option.openInterest;
                    callOi += option.openInterest;
                } else {
                    strikesMap[option.strike].putOi += option.openInterest;
                    putOi += option.openInterest;
                }

                strikesMap[option.strike].combinedOi += option.openInterest;
                totalVolume += option.volume;
            });

            const strikes = Object.values(strikesMap).sort((a, b) => a.strike - b.strike);
            const maxPainData = this.calculateTrueMaxPain(expiryOptions, strikes);

            strikes.forEach((strikeRow) => {
                const painPoint = maxPainData.painCurve.find((point) => point.strike === strikeRow.strike);
                strikeRow.pain = painPoint ? painPoint.pain : 0;
            });

            const expiryDate = this.parseExpiryDate(expiryCode);
            const daysLeft = this.getDaysLeft(expiryDate);
            const totalOi = callOi + putOi;
            const pcr = callOi > 0 ? putOi / callOi : 0;
            const topStrike = [...strikes].sort((a, b) => b.combinedOi - a.combinedOi)[0];

            return {
                expiryCode,
                expiryDate,
                expiryLabel: this.formatExpiryLabel(expiryCode, expiryDate),
                daysLeft,
                options: expiryOptions,
                strikes,
                maxPain: maxPainData.maxPain,
                minPain: maxPainData.minPain,
                painCurve: maxPainData.painCurve,
                callOi,
                putOi,
                totalOi,
                totalVolume,
                pcr,
                topStrike
            };
        }).sort((a, b) => a.expiryDate - b.expiryDate);
    }

    calculateTrueMaxPain(options, strikes) {
        let maxPain = 0;
        let minPain = Infinity;

        const painCurve = strikes.map((candidate) => {
            let totalPain = 0;
            const expiryPrice = candidate.strike;

            options.forEach((option) => {
                if (option.type === 'C') {
                    totalPain += Math.max(0, expiryPrice - option.strike) * option.openInterest;
                } else {
                    totalPain += Math.max(0, option.strike - expiryPrice) * option.openInterest;
                }
            });

            if (totalPain < minPain) {
                minPain = totalPain;
                maxPain = expiryPrice;
            }

            return {
                strike: expiryPrice,
                pain: totalPain
            };
        });

        return {
            maxPain,
            minPain,
            painCurve
        };
    }

    populateExpirySelect() {
        if (!this.els.expiry) return;

        const previous = this.els.expiry.value;

        this.els.expiry.innerHTML = `
            <option value="auto">Highest OI Expiry</option>
            <option value="nearest">Nearest Expiry</option>
        `;

        this.expirySummaries.forEach((summary) => {
            const option = document.createElement('option');
            option.value = summary.expiryCode;
            option.textContent = `${summary.expiryLabel} · OI ${this.formatOi(summary.totalOi)}`;
            this.els.expiry.appendChild(option);
        });

        const stillExists = [...this.els.expiry.options].some((option) => option.value === previous);

        if (stillExists) {
            this.els.expiry.value = previous;
        } else {
            this.els.expiry.value = 'auto';
        }
    }

    renderSelectedExpiry() {
        const selected = this.getSelectedSummary();

        if (!selected) return;

        this.selectedSummary = selected;

        const distancePct = this.spotPrice > 0
            ? ((this.spotPrice - selected.maxPain) / this.spotPrice) * 100
            : 0;

        const distanceLabel = distancePct >= 0
            ? `${Math.abs(distancePct).toFixed(2)}% above max pain`
            : `${Math.abs(distancePct).toFixed(2)}% below max pain`;

        if (this.els.price) this.els.price.textContent = this.formatCurrency(selected.maxPain, 0);
        if (this.els.spot) this.els.spot.textContent = this.formatCurrency(this.spotPrice, 2);
        if (this.els.distance) {
            this.els.distance.textContent = `Spot is ${distanceLabel}`;
            this.els.distance.className = distancePct >= 0 ? 'maxpain-positive' : 'maxpain-negative';
        }
        if (this.els.expiryLabel) this.els.expiryLabel.textContent = `Expiry: ${selected.expiryLabel}`;
        if (this.els.pcr) this.els.pcr.textContent = selected.pcr.toFixed(2);
        if (this.els.pcrLabel) {
            this.els.pcrLabel.textContent = this.getPcrLabel(selected.pcr);
            this.els.pcrLabel.className = this.getPcrClass(selected.pcr);
        }
        if (this.els.expiryOi) this.els.expiryOi.textContent = this.formatOi(selected.totalOi);
        if (this.els.daysLeft) this.els.daysLeft.textContent = `Days left: ${selected.daysLeft}`;

        this.renderInsights();
        this.renderStrikeTable();
        this.renderPainChart();
        this.renderOiChart();
    }

    getSelectedSummary() {
        if (!this.expirySummaries.length) return null;

        const selected = this.els.expiry?.value || 'auto';

        if (selected === 'nearest') {
            return this.expirySummaries.find((item) => item.daysLeft >= 0) || this.expirySummaries[0];
        }

        if (selected === 'auto') {
            return [...this.expirySummaries].sort((a, b) => b.totalOi - a.totalOi)[0];
        }

        return this.expirySummaries.find((item) => item.expiryCode === selected) || this.expirySummaries[0];
    }

    renderExpiryTable() {
        if (!this.els.expiryTbody) return;

        if (!this.expirySummaries.length) {
            this.els.expiryTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem; color: var(--text-muted);">
                        No expiry data found.
                    </td>
                </tr>
            `;
            return;
        }

        const totalOi = this.expirySummaries.reduce((sum, item) => sum + item.totalOi, 0);

        if (this.els.totalOi) {
            this.els.totalOi.textContent = `Total OI: ${this.formatOi(totalOi)}`;
        }

        this.els.expiryTbody.innerHTML = this.expirySummaries.map((item) => {
            const pcrClass = this.getPcrClass(item.pcr);

            return `
                <tr>
                    <td>
                        <strong>${this.escapeHtml(item.expiryLabel)}</strong>
                        <span class="maxpain-subtext">${this.escapeHtml(item.expiryCode)}</span>
                    </td>
                    <td>${item.daysLeft}</td>
                    <td>${this.formatCurrency(item.maxPain, 0)}</td>
                    <td class="positive-change">${this.formatOi(item.callOi)}</td>
                    <td class="negative-change">${this.formatOi(item.putOi)}</td>
                    <td class="${pcrClass}">${item.pcr.toFixed(2)}</td>
                    <td>
                        <button class="maxpain-select-expiry" data-expiry="${this.escapeHtml(item.expiryCode)}">View</button>
                    </td>
                </tr>
            `;
        }).join('');

        this.els.expiryTbody.querySelectorAll('.maxpain-select-expiry').forEach((button) => {
            button.addEventListener('click', () => {
                if (this.els.expiry) {
                    this.els.expiry.value = button.dataset.expiry;
                }

                this.renderSelectedExpiry();
            });
        });
    }

    renderStrikeTable() {
        if (!this.els.strikeTbody || !this.selectedSummary) return;

        const minOi = Number(this.els.minOi?.value || 0);
        const sort = this.els.strikeSort?.value || 'combined_desc';

        let rows = this.selectedSummary.strikes
            .filter((row) => row.combinedOi >= minOi)
            .map((row) => {
                const distance = this.spotPrice > 0 ? ((row.strike - this.spotPrice) / this.spotPrice) * 100 : 0;
                const callShare = row.combinedOi > 0 ? (row.callOi / row.combinedOi) * 100 : 0;

                return {
                    ...row,
                    distance,
                    callShare
                };
            });

        rows.sort((a, b) => {
            if (sort === 'strike_asc') return a.strike - b.strike;
            if (sort === 'call_desc') return b.callOi - a.callOi;
            if (sort === 'put_desc') return b.putOi - a.putOi;
            if (sort === 'pain_asc') return a.pain - b.pain;

            return b.combinedOi - a.combinedOi;
        });

        rows = rows.slice(0, 40);

        if (!rows.length) {
            this.els.strikeTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem; color: var(--text-muted);">
                        No strikes match your filter.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.strikeTbody.innerHTML = rows.map((row) => {
            const distanceClass = row.distance >= 0 ? 'maxpain-positive' : 'maxpain-negative';

            return `
                <tr>
                    <td>
                        <strong>${this.formatCurrency(row.strike, 0)}</strong>
                        ${row.strike === this.selectedSummary.maxPain ? '<span class="maxpain-badge">MAX PAIN</span>' : ''}
                    </td>
                    <td class="positive-change">${this.formatOi(row.callOi)}</td>
                    <td class="negative-change">${this.formatOi(row.putOi)}</td>
                    <td>${this.formatOi(row.combinedOi)}</td>
                    <td>
                        <div class="maxpain-share-cell">
                            <div class="maxpain-share-bar">
                                <span style="width:${Math.min(row.callShare, 100).toFixed(2)}%"></span>
                            </div>
                            <small>${row.callShare.toFixed(1)}%</small>
                        </div>
                    </td>
                    <td class="${distanceClass}">${row.distance >= 0 ? '+' : ''}${row.distance.toFixed(2)}%</td>
                    <td>${this.formatPain(row.pain)}</td>
                </tr>
            `;
        }).join('');
    }

    renderInsights() {
        if (!this.els.insights || !this.selectedSummary) return;

        const summary = this.selectedSummary;
        const topStrike = summary.topStrike;
        const distancePct = this.spotPrice > 0 ? ((this.spotPrice - summary.maxPain) / this.spotPrice) * 100 : 0;
        const topShare = topStrike && summary.totalOi > 0 ? (topStrike.combinedOi / summary.totalOi) * 100 : 0;

        const directionText = distancePct >= 0
            ? `Spot is ${Math.abs(distancePct).toFixed(2)}% above max pain. If expiry gets closer, downside magnet risk may increase.`
            : `Spot is ${Math.abs(distancePct).toFixed(2)}% below max pain. If expiry gets closer, upside magnet risk may increase.`;

        const pcrText = summary.pcr > 1.2
            ? 'Put OI is elevated versus calls. Market positioning is more defensive.'
            : summary.pcr < 0.8
                ? 'Call OI is dominant versus puts. Positioning is more bullish/speculative.'
                : 'Put/Call ratio is balanced. No extreme options skew visible.';

        const cards = [
            {
                icon: '🧲',
                title: 'Max Pain Magnet',
                text: directionText
            },
            {
                icon: '⚖️',
                title: 'Put / Call Ratio',
                text: pcrText
            },
            {
                icon: '🧱',
                title: 'Largest OI Wall',
                text: topStrike
                    ? `${this.formatCurrency(topStrike.strike, 0)} has the largest combined OI with ${this.formatOi(topStrike.combinedOi)} contracts.`
                    : 'No dominant strike wall detected.'
            },
            {
                icon: '⏳',
                title: 'Expiry Pressure',
                text: `${summary.expiryLabel} expires in ${summary.daysLeft} day(s). The top strike holds ${topShare.toFixed(1)}% of selected expiry OI.`
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="maxpain-insight-card">
                <div class="maxpain-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderPainChart() {
        if (!this.els.painChart || typeof Chart === 'undefined' || !this.selectedSummary) return;

        const ctx = this.els.painChart.getContext('2d');

        const curve = this.compressCurve(this.selectedSummary.painCurve, 35);
        const labels = curve.map((point) => this.formatCurrency(point.strike, 0));
        const values = curve.map((point) => point.pain);

        if (this.painChart) this.painChart.destroy();

        this.painChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Estimated Option Payout',
                    data: values,
                    borderColor: '#F0B90B',
                    backgroundColor: 'rgba(240,185,11,0.12)',
                    borderWidth: 2,
                    pointRadius: 2,
                    tension: 0.25,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => `Pain: ${this.formatPain(context.raw)}`
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: '#848E9C',
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 8
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.04)'
                        }
                    },
                    y: {
                        ticks: {
                            color: '#848E9C',
                            callback: (value) => this.formatPain(value)
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.05)'
                        }
                    }
                }
            }
        });
    }

    renderOiChart() {
        if (!this.els.oiChart || typeof Chart === 'undefined' || !this.selectedSummary) return;

        const ctx = this.els.oiChart.getContext('2d');

        const topRows = [...this.selectedSummary.strikes]
            .sort((a, b) => b.combinedOi - a.combinedOi)
            .slice(0, 16)
            .sort((a, b) => a.strike - b.strike);

        const labels = topRows.map((row) => this.formatCurrency(row.strike, 0));

        if (this.oiChart) this.oiChart.destroy();

        this.oiChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Call OI',
                        data: topRows.map((row) => row.callOi),
                        backgroundColor: 'rgba(14,203,129,0.75)',
                        borderColor: '#0ECB81',
                        borderWidth: 1
                    },
                    {
                        label: 'Put OI',
                        data: topRows.map((row) => row.putOi),
                        backgroundColor: 'rgba(246,70,93,0.75)',
                        borderColor: '#F6465D',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: {
                            color: '#EAECEF'
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => `${context.dataset.label}: ${this.formatOi(context.raw)}`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        ticks: {
                            color: '#848E9C',
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 8
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.04)'
                        }
                    },
                    y: {
                        stacked: true,
                        ticks: {
                            color: '#848E9C',
                            callback: (value) => this.formatOi(value)
                        },
                        grid: {
                            color: 'rgba(255,255,255,0.05)'
                        }
                    }
                }
            }
        });
    }

    getUnderlyingPrice(rawOptions) {
        const candidates = rawOptions
            .map((item) => Number(item.underlying_price || item.estimated_delivery_price || 0))
            .filter((value) => Number.isFinite(value) && value > 0);

        if (!candidates.length) return 0;

        return candidates[0];
    }

    parseExpiryDate(code) {
        const match = String(code).match(/^(\d{1,2})([A-Z]{3})(\d{2})$/);

        if (!match) return new Date();

        const day = Number(match[1]);
        const monthMap = {
            JAN: 0,
            FEB: 1,
            MAR: 2,
            APR: 3,
            MAY: 4,
            JUN: 5,
            JUL: 6,
            AUG: 7,
            SEP: 8,
            OCT: 9,
            NOV: 10,
            DEC: 11
        };

        const month = monthMap[match[2]];
        const year = 2000 + Number(match[3]);

        return new Date(Date.UTC(year, month, day, 8, 0, 0));
    }

    getDaysLeft(date) {
        const diff = date.getTime() - Date.now();
        return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }

    formatExpiryLabel(code, date) {
        return date.toLocaleDateString('en-US', {timeZone:'UTC',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    compressCurve(curve, maxPoints) {
        if (!curve || curve.length <= maxPoints) return curve || [];

        const step = Math.ceil(curve.length / maxPoints);
        const compressed = [];

        for (let i = 0; i < curve.length; i += step) {
            compressed.push(curve[i]);
        }

        const last = curve[curve.length - 1];

        if (compressed[compressed.length - 1] !== last) {
            compressed.push(last);
        }

        return compressed;
    }

    setLoading() {
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = true;
        this.setStatus('Loading options chain...');

        if (this.els.expiryTbody) {
            this.els.expiryTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem;">
                        <div class="loading-spinner"></div>
                        <div style="margin-top: 1rem; color: var(--text-muted);">
                            Loading expiry chain...
                        </div>
                    </td>
                </tr>
            `;
        }

        if (this.els.strikeTbody) {
            this.els.strikeTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem;">
                        <div class="loading-spinner"></div>
                        <div style="margin-top: 1rem; color: var(--text-muted);">
                            Calculating strike-level max pain...
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    renderError(message) {
        this.setStatus(`Error: ${message}`);

        if (this.els.price) this.els.price.textContent = '$--';
        if (this.els.spot) this.els.spot.textContent = '$--';
        if (this.els.pcr) this.els.pcr.textContent = '--';
        if (this.els.expiryOi) this.els.expiryOi.textContent = '--';

        if (this.els.insights) {
            this.els.insights.innerHTML = `
                <div class="maxpain-empty-note" style="color: var(--red);">
                    ${this.escapeHtml(message)}
                </div>
            `;
        }

        if (this.els.expiryTbody) {
            this.els.expiryTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem; color: var(--red);">
                        Could not load options data.
                    </td>
                </tr>
            `;
        }

        if (this.els.strikeTbody) {
            this.els.strikeTbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center" style="padding: 2rem; color: var(--red);">
                        No strike data available.
                    </td>
                </tr>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
    }

    getPcrLabel(pcr) {
        if (pcr >= 1.3) return 'Sentiment: Defensive / Put-heavy';
        if (pcr <= 0.75) return 'Sentiment: Bullish / Call-heavy';
        return 'Sentiment: Balanced';
    }

    getPcrClass(pcr) {
        if (pcr >= 1.3) return 'maxpain-negative';
        if (pcr <= 0.75) return 'maxpain-positive';
        return 'maxpain-neutral';
    }

    formatCurrency(value, digits = 2) {
        const numeric = Number(value || 0);

        return `$${numeric.toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: digits
        })}`;
    }

    formatOi(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e6) return `${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `${(numeric / 1e3).toFixed(2)}K`;

        return numeric.toFixed(2);
    }

    formatPain(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e9) return `${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `${(numeric / 1e3).toFixed(2)}K`;

        return numeric.toFixed(0);
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}
// 3. SMART MONEY WALLET TRACKER
class WalletTracker {
    constructor() {
        this.apiKey = 'freekey';
        this.storageKey = 'alphaNexus.trackedWallets';
        this.assets = [];
        this.snapshotStorageKey = 'alphaNexus.walletSnapshots';

this.categoryMap = {
    stable: ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'PYUSD', 'LUSD', 'FRAX'],
    bluechip: ['ETH', 'WETH', 'BTC', 'WBTC', 'BNB', 'SOL', 'MATIC', 'POL', 'AVAX', 'LINK'],
    defi: ['UNI', 'AAVE', 'MKR', 'LDO', 'CRV', 'CVX', 'SNX', 'COMP', 'BAL', 'PENDLE', 'ENA', 'ONDO'],
    l2: ['ARB', 'OP', 'STRK', 'ZK', 'MANTA', 'METIS', 'IMX'],
    meme: ['PEPE', 'DOGE', 'SHIB', 'FLOKI', 'BONK', 'WIF', 'MEME', 'TURBO'],
    ai: ['RNDR', 'RENDER', 'FET', 'AGIX', 'OCEAN', 'TAO', 'ARKM', 'WLD', 'AI']
};
        this.operations = [];
        this.totalUsd = 0;
        this.currentAddress = '';
        this.currentChain = 'eth';
        this.allocationChart = null;

this.chains = {
    eth: {
        name: 'Ethereum',
        native: 'ETH',
        provider: 'ethplorer',
        baseUrl: 'https://api.ethplorer.io',
        explorerAddress: 'https://etherscan.io/address/',
        explorerTx: 'https://etherscan.io/tx/'
    },
    bnb: {
        name: 'BNB Chain',
        native: 'BNB',
        provider: 'ethplorer',
        baseUrl: 'https://api.binplorer.com',
        explorerAddress: 'https://bscscan.com/address/',
        explorerTx: 'https://bscscan.com/tx/'
    },
    polygon: {
        name: 'Polygon',
        native: 'POL',
        provider: 'etherscan',
        chainId: '137',
        explorerAddress: 'https://polygonscan.com/address/',
        explorerTx: 'https://polygonscan.com/tx/'
    },
    arbitrum: {
        name: 'Arbitrum One',
        native: 'ETH',
        provider: 'etherscan',
        chainId: '42161',
        explorerAddress: 'https://arbiscan.io/address/',
        explorerTx: 'https://arbiscan.io/tx/'
    },
    optimism: {
        name: 'Optimism',
        native: 'ETH',
        provider: 'etherscan',
        chainId: '10',
        explorerAddress: 'https://optimistic.etherscan.io/address/',
        explorerTx: 'https://optimistic.etherscan.io/tx/'
    },
    base: {
        name: 'Base',
        native: 'ETH',
        provider: 'etherscan',
        chainId: '8453',
        explorerAddress: 'https://basescan.org/address/',
        explorerTx: 'https://basescan.org/tx/'
    },
    avalanche: {
        name: 'Avalanche C-Chain',
        native: 'AVAX',
        provider: 'etherscan',
        chainId: '43114',
        explorerAddress: 'https://snowtrace.io/address/',
        explorerTx: 'https://snowtrace.io/tx/'
    },
    linea: {
        name: 'Linea',
        native: 'ETH',
        provider: 'ethplorer',
        baseUrl: 'https://api.lineaplorer.build',
        explorerAddress: 'https://lineascan.build/address/',
        explorerTx: 'https://lineascan.build/tx/'
    },
    blast: {
        name: 'Blast',
        native: 'ETH',
        provider: 'ethplorer',
        baseUrl: 'https://api.blastplorer.info',
        explorerAddress: 'https://blastscan.io/address/',
        explorerTx: 'https://blastscan.io/tx/'
    }
};

        this.cacheElements();
        this.bindEvents();
        this.renderSavedWallets();
        this.updateChainBadge();
    }

    cacheElements() {
        this.els = {
            chain: document.getElementById('wallet-chain'),
            address: document.getElementById('wallet-address'),
            label: document.getElementById('wallet-label'),
            scanBtn: document.getElementById('scan-wallet-btn'),
            saveBtn: document.getElementById('save-wallet-btn'),
            clearBtn: document.getElementById('clear-wallet-btn'),
            exportBtn: document.getElementById('export-wallet-btn'),
            status: document.getElementById('wallet-status'),
            updated: document.getElementById('wallet-last-updated'),
            savedList: document.getElementById('saved-wallets-list'),
            tbody: document.getElementById('wallet-tbody'),
            totalUsd: document.getElementById('wallet-total-usd'),
            nativeBalance: document.getElementById('wallet-native-balance'),
            tokenCount: document.getElementById('wallet-token-count'),
            pricedCount: document.getElementById('wallet-priced-count'),
            activityCount: document.getElementById('wallet-activity-count'),
            lastActivity: document.getElementById('wallet-last-activity'),
            score: document.getElementById('wallet-score'),
            scoreLabel: document.getElementById('wallet-score-label'),
            topHolding: document.getElementById('wallet-top-holding'),
            chainBadge: document.getElementById('wallet-chain-badge'),
            insights: document.getElementById('wallet-insights'),
            minValue: document.getElementById('wallet-min-value'),
            sort: document.getElementById('wallet-sort'),
            activityList: document.getElementById('wallet-activity-list'),
            allocationCanvas: document.getElementById('wallet-allocation-chart'),
            allocationCanvas: document.getElementById('wallet-allocation-chart'),

dnaTags: document.getElementById('wallet-dna-tags'),
riskMatrix: document.getElementById('wallet-risk-matrix'),
snapshotDelta: document.getElementById('wallet-snapshot-delta'),
categoryBreakdown: document.getElementById('wallet-category-breakdown'),
topOpportunity: document.getElementById('wallet-top-opportunity'),
riskFlags: document.getElementById('wallet-risk-flags')
            
        };
    }

    bindEvents() {
        this.els.scanBtn?.addEventListener('click', () => this.scanWallet());

        this.els.address?.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') this.scanWallet();
        });

        this.els.chain?.addEventListener('change', () => {
            this.currentChain = this.els.chain.value;
            this.updateChainBadge();
        });

        this.els.saveBtn?.addEventListener('click', () => this.saveCurrentWallet());
        this.els.clearBtn?.addEventListener('click', () => this.clearView());
        this.els.exportBtn?.addEventListener('click', () => this.exportHoldingsCsv());
        this.els.minValue?.addEventListener('input', () => this.renderHoldings());
        this.els.sort?.addEventListener('change', () => this.renderHoldings());
        this.els.savedList?.addEventListener('click', (event) => this.handleSavedWalletClick(event));
    }

    updateChainBadge() {
        const chain = this.getChain();
        if (this.els.chainBadge) this.els.chainBadge.textContent = chain.name;
    }

    getChain() {
        return this.chains[this.els.chain?.value || this.currentChain] || this.chains.eth;
    }

    async scanWallet(addressOverride = null, chainOverride = null) {
        const address = (addressOverride || this.els.address?.value || '').trim();

        if (chainOverride && this.els.chain) this.els.chain.value = chainOverride;

        this.currentChain = this.els.chain?.value || 'eth';
        const chain = this.getChain();

        if (!this.isEvmAddress(address)) {
            alert('Please enter a valid EVM wallet address. It must start with 0x and contain 42 characters.');
            return;
        }

        this.currentAddress = address;

        const previousSnapshot = this.getLatestSnapshot(address, this.currentChain);

        if (this.els.address) this.els.address.value = address;

        this.setLoading(`Scanning ${this.shortAddress(address)} on ${chain.name}...`);

        try {
const { info, history } = await this.fetchWalletByProvider(address, chain, this.currentChain);

if (info.error) {
    throw new Error(info.error.message || info.error || 'Address info request failed');
}

            const parsed = this.parseAddressInfo(info, chain);

            this.assets = parsed.assets;
            this.totalUsd = parsed.totalUsd;
            this.operations = Array.isArray(history.operations) ? history.operations : [];

            this.renderSummary(parsed, info);
            this.renderHoldings();
            this.renderAllocationChart();
this.renderInsights(parsed, info);
this.renderActivity();
this.renderIntelligenceLayer(parsed, info, previousSnapshot);
this.saveWalletSnapshot(address, this.currentChain, parsed);
this.updateSavedWalletSnapshot(address, this.currentChain, this.totalUsd);

            if (this.els.status) {
                this.els.status.innerHTML = `Analysis complete for <a href="${chain.explorerAddress}${address}" target="_blank" rel="noopener">${this.shortAddress(address)}</a>`;
            }

            if (this.els.updated) {
                this.els.updated.textContent = `Last update: ${new Date().toLocaleTimeString('en-GB', {timeZone:'UTC'}) + ' UTC'}`;
            }

            console.log(`✅ [Wallet] ${address} scanned on ${chain.name}`);
        } catch (error) {
            console.error('❌ [Wallet] Error:', error);
            this.renderError('Wallet data could not be fetched. Check the address and network, then retry.');
        }
    }

    async fetchJson(url) {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        return response.json();
    }
async fetchWalletByProvider(address, chain, chainKey) {
    if (chain.provider === 'etherscan') {
        const data = await this.fetchJson(`/api/etherscan-wallet?chain=${encodeURIComponent(chainKey)}&address=${encodeURIComponent(address)}`);

        if (data.error) {
            throw new Error(data.error);
        }

        return {
            info: data,
            history: {
                operations: Array.isArray(data.operations) ? data.operations : []
            }
        };
    }

    const [info, history] = await Promise.all([
        this.fetchJson(`${chain.baseUrl}/getAddressInfo/${address}?apiKey=${this.apiKey}&showETHTotals=true&showTxsCount=true`),
        this.fetchJson(`${chain.baseUrl}/getAddressHistory/${address}?apiKey=${this.apiKey}&limit=30`).catch(() => ({ operations: [] }))
    ]);

    return {
        info,
        history
    };
}
    parseAddressInfo(data, chain) {
        const assets = [];
        let totalUsd = 0;
        let nativeBalance = 0;
        let nativeValue = 0;

        if (data.ETH && Number(data.ETH.balance) > 0) {
            const price = data.ETH.price?.rate ? Number(data.ETH.price.rate) : 0;

            nativeBalance = Number(data.ETH.balance) || 0;
            nativeValue = nativeBalance * price;
            totalUsd += nativeValue;

            assets.push({
                address: 'native',
                symbol: chain.native,
                name: `${chain.name} Native Asset`,
                balance: nativeBalance,
                price,
                value: nativeValue,
                change24h: NexusData.number(data.ETH.price?.diff),
                decimals: 18,
                type: 'native'
            });
        }

        if (Array.isArray(data.tokens)) {
            data.tokens.forEach((item) => {
                const token = item.tokenInfo || {};
                const decimals = Number(token.decimals || 0);
                const divisor = decimals > 0 ? Math.pow(10, decimals) : 1;
const rawBalanceValue = item.rawBalance ?? item.balance ?? 0;
const rawBalance = Number(rawBalanceValue);
const balance = decimals > 0 ? rawBalance / divisor : Number(item.balance || rawBalance || 0);

                const price = token.price?.rate ? Number(token.price.rate) : 0;
                const value = balance * price;

                if (!balance || balance <= 0) return;

                totalUsd += value;

                assets.push({
                    address: token.address || '',
                    symbol: token.symbol || 'UNKNOWN',
                    name: token.name || token.symbol || 'Unknown Token',
                    balance,
                    price,
                    value,
                    change24h: NexusData.number(token.price?.diff),
                    decimals,
                    type: 'token'
                });
            });
        }

        assets.sort((a, b) => b.value - a.value);

        return {
            assets,
            totalUsd,
            nativeBalance,
            nativeValue,
            pricedCount: assets.filter((asset) => asset.price > 0).length,
            unpricedCount: assets.filter((asset) => asset.price <= 0).length
        };
    }

    renderSummary(parsed, rawInfo) {
        const tokenCount = parsed.assets.length;
        const recentCount = this.operations.length;
        const lastOperation = this.operations[0];
        const score = this.calculateWalletScore(parsed, rawInfo);

        if (this.els.totalUsd) this.els.totalUsd.textContent = parsed.pricedCount ? this.formatCurrency(parsed.totalUsd) + (parsed.unpricedCount ? ' (priced subtotal)' : '') : '--';
        if (this.els.nativeBalance) this.els.nativeBalance.textContent = `Native: ${this.formatAmount(parsed.nativeBalance)} ${this.getChain().native}`;
        if (this.els.tokenCount) this.els.tokenCount.textContent = tokenCount;
        if (this.els.pricedCount) this.els.pricedCount.textContent = `Priced assets: ${parsed.pricedCount} · Unpriced: ${parsed.unpricedCount}`;
        if (this.els.activityCount) this.els.activityCount.textContent = recentCount;
        if (this.els.lastActivity) this.els.lastActivity.textContent = `Last activity: ${lastOperation?.timestamp ? this.formatDate(lastOperation.timestamp) : '--'}`;
        if (this.els.score) this.els.score.textContent = `${score.value}/100`;
        if (this.els.scoreLabel) {
            this.els.scoreLabel.textContent = score.label;
            this.els.scoreLabel.className = score.className;
        }
    }

    renderHoldings() {
        if (!this.els.tbody) return;

        const minValue = Number(this.els.minValue?.value || 0);
        const sortMode = this.els.sort?.value || 'value_desc';

        let visibleAssets = this.assets.filter((asset) => asset.value >= minValue || asset.price === 0);

        visibleAssets.sort((a, b) => {
            switch (sortMode) {
                case 'value_asc':
                    return a.value - b.value;
                case 'symbol_asc':
                    return a.symbol.localeCompare(b.symbol);
                case 'change_desc':
                    return b.change24h - a.change24h;
                case 'change_asc':
                    return a.change24h - b.change24h;
                case 'value_desc':
                default:
                    return b.value - a.value;
            }
        });

        if (!visibleAssets.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding: 2rem; color: var(--text-muted);">
                        No holdings match your filter.
                    </td>
                </tr>
            `;
            return;
        }

        this.els.tbody.innerHTML = visibleAssets.map((asset) => {
            const allocation = this.totalUsd > 0 ? (asset.value / this.totalUsd) * 100 : 0;
            const changeClass = asset.change24h >= 0 ? 'positive-change' : 'negative-change';
            const changeSymbol = asset.change24h >= 0 ? '+' : '';

            return `
                <tr>
                    <td>
                        <div class="wallet-token-cell">
                            <div class="wallet-token-icon">${this.escapeHtml(asset.symbol.slice(0, 1).toUpperCase())}</div>
                            <div>
                                <strong>${this.escapeHtml(asset.symbol)}</strong>
                                <span>${this.escapeHtml(asset.name)}</span>
                            </div>
                        </div>
                    </td>
                    <td>${this.formatAmount(asset.balance)}</td>
                    <td>${asset.price > 0 ? this.formatCurrency(asset.price, 6) : '<span class="wallet-muted">Unpriced</span>'}</td>
                    <td class="${changeClass}">${asset.price > 0 && asset.change24h !== null ? `${changeSymbol}${asset.change24h.toFixed(2)}%` : '--'}</td>
                    <td>
                        <div class="wallet-allocation-cell">
                            <div class="wallet-progress">
                                <span style="width:${Math.min(allocation, 100).toFixed(2)}%"></span>
                            </div>
                            <small>${allocation.toFixed(1)}%</small>
                        </div>
                    </td>
                    <td>${asset.price > 0 ? this.formatCurrency(asset.value) : 'Unpriced'}</td>
                </tr>
            `;
        }).join('');
    }

    renderAllocationChart() {
        if (!this.els.allocationCanvas || typeof Chart === 'undefined') return;

        const ctx = this.els.allocationCanvas.getContext('2d');
        const topAssets = this.assets
            .filter((asset) => asset.value > 0)
            .slice(0, 6);

        const otherValue = this.assets
            .filter((asset) => asset.value > 0)
            .slice(6)
            .reduce((sum, asset) => sum + asset.value, 0);

        const labels = topAssets.map((asset) => asset.symbol);
        const values = topAssets.map((asset) => asset.value);

        if (otherValue > 0) {
            labels.push('OTHER');
            values.push(otherValue);
        }

        if (this.allocationChart) {
            this.allocationChart.destroy();
        }

        if (!values.length) {
            if (this.els.topHolding) this.els.topHolding.textContent = 'Top: --';
            return;
        }

        if (this.els.topHolding) {
            this.els.topHolding.textContent = `Top: ${labels[0]} ${((values[0] / this.totalUsd) * 100).toFixed(1)}%`;
        }

        this.allocationChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: [
                        '#F0B90B',
                        '#0ECB81',
                        '#3B82F6',
                        '#A855F7',
                        '#F97316',
                        '#F6465D',
                        '#64748B'
                    ],
                    borderColor: '#161A1E',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#EAECEF',
                            boxWidth: 10,
                            padding: 14
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = context.raw || 0;
                                const percentage = this.totalUsd > 0 ? (value / this.totalUsd) * 100 : 0;
                                return `${context.label}: ${this.formatCurrency(value)} (${percentage.toFixed(1)}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    renderInsights(parsed, rawInfo) {
        if (!this.els.insights) return;

        const insights = [];
        const topAsset = this.assets.find((asset) => asset.value > 0);
        const stableSymbols = ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'PYUSD'];
        const stableValue = this.assets
            .filter((asset) => stableSymbols.includes(asset.symbol.toUpperCase()))
            .reduce((sum, asset) => sum + asset.value, 0);

        const stableRatio = this.totalUsd > 0 ? (stableValue / this.totalUsd) * 100 : 0;
        const topRatio = topAsset && this.totalUsd > 0 ? (topAsset.value / this.totalUsd) * 100 : 0;
        const txCount = Number(rawInfo.countTxs || rawInfo.txCount || 0);

        if (topAsset) {
            insights.push({
                icon: topRatio > 60 ? '⚠️' : '👑',
                title: 'Top Holding',
                text: `${topAsset.symbol} represents ${topRatio.toFixed(1)}% of the visible portfolio.`
            });
        }

        insights.push({
            icon: stableRatio >= 35 ? '🛡️' : '🔥',
            title: 'Stablecoin Exposure',
            text: `${stableRatio.toFixed(1)}% of the wallet value is currently in major stablecoins.`
        });

        insights.push({
            icon: parsed.unpricedCount > 0 ? '🧩' : '✅',
            title: 'Pricing Coverage',
            text: `${parsed.pricedCount} assets priced, ${parsed.unpricedCount} assets without reliable USD pricing.`
        });

        insights.push({
            icon: this.operations.length >= 10 ? '⚡' : '🕰️',
            title: 'Recent Activity',
            text: `${this.operations.length} recent token operations loaded. Historical tx count: ${txCount || 'N/A'}.`
        });

        this.els.insights.innerHTML = insights.map((item) => `
            <div class="wallet-insight-card">
                <div class="wallet-insight-icon">${item.icon}</div>
                <div>
                    <strong>${this.escapeHtml(item.title)}</strong>
                    <p>${this.escapeHtml(item.text)}</p>
                </div>
            </div>
        `).join('');
    }

    renderActivity() {
        if (!this.els.activityList) return;

        if (!this.operations.length) {
            this.els.activityList.innerHTML = `
                <div class="wallet-empty-note">
                    No recent operations found, or this chain endpoint did not return activity data.
                </div>
            `;
            return;
        }

        const chain = this.getChain();

        this.els.activityList.innerHTML = this.operations.slice(0, 12).map((operation) => {
            const tokenSymbol = operation.tokenInfo?.symbol || operation.symbol || 'TOKEN';
            const tokenName = operation.tokenInfo?.name || tokenSymbol;
            const txHash = operation.transactionHash || operation.hash || '';
            const from = operation.from || '--';
            const to = operation.to || '--';
            const timestamp = operation.timestamp;
            const type = operation.type || operation.operation || 'transfer';

            let amount = operation.value || operation.amount || operation.rawValue || 0;
            const decimals = Number(operation.tokenInfo?.decimals || 0);

            if (decimals > 0 && Number(amount) > 0) {
                amount = Number(amount) / Math.pow(10, decimals);
            }

            const directionClass = to.toLowerCase?.() === this.currentAddress.toLowerCase()
                ? 'wallet-flow-in'
                : 'wallet-flow-out';

            const directionLabel = directionClass === 'wallet-flow-in' ? 'IN' : 'OUT';

            return `
                <div class="wallet-activity-item">
                    <div class="wallet-flow-badge ${directionClass}">${directionLabel}</div>

                    <div class="wallet-activity-main">
                        <strong>${this.escapeHtml(type)} · ${this.escapeHtml(tokenSymbol)}</strong>
                        <span>${this.escapeHtml(tokenName)} · ${this.formatAmount(amount)}</span>

                        <div class="wallet-activity-addresses">
                            <small>From: ${this.shortAddress(from)}</small>
                            <small>To: ${this.shortAddress(to)}</small>
                        </div>
                    </div>

                    <div class="wallet-activity-side">
                        <span>${this.formatDate(timestamp)}</span>
                        ${txHash ? `<a href="${chain.explorerTx}${txHash}" target="_blank" rel="noopener">${this.shortHash(txHash)}</a>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

renderIntelligenceLayer(parsed, rawInfo, previousSnapshot) {
    const metrics = this.getWalletIntelligenceMetrics(parsed, rawInfo);

    this.renderWalletDna(metrics);
    this.renderRiskMatrix(metrics);
    this.renderSnapshotDelta(parsed, previousSnapshot);
    this.renderCategoryBreakdown(metrics);
    this.renderAlphaCandidates(metrics);
    this.renderRiskFlags(metrics);
}

getWalletIntelligenceMetrics(parsed, rawInfo) {
    const assets = parsed.assets || [];
    const totalUsd = parsed.totalUsd || 0;
    const topAsset = assets.find((asset) => asset.value > 0);
    const topRatio = topAsset && totalUsd > 0 ? (topAsset.value / totalUsd) * 100 : 0;

    const categories = {
        stable: 0,
        bluechip: 0,
        defi: 0,
        l2: 0,
        meme: 0,
        ai: 0,
        other: 0
    };

    assets.forEach((asset) => {
        const category = this.classifyAsset(asset.symbol);
        categories[category] += asset.value || 0;
    });

    const categoryPercent = {};

    Object.keys(categories).forEach((key) => {
        categoryPercent[key] = totalUsd > 0 ? (categories[key] / totalUsd) * 100 : 0;
    });

    const pricedAssets = assets.filter((asset) => asset.price > 0);
    const unpricedAssets = assets.filter((asset) => asset.price <= 0);
    const positiveMomentumAssets = assets
        .filter((asset) => asset.price > 0 && asset.change24h > 0 && asset.value > 10)
        .map((asset) => ({
            ...asset,
            allocation: totalUsd > 0 ? (asset.value / totalUsd) * 100 : 0,
            alphaScore: (asset.change24h || 0) * Math.max(1, totalUsd > 0 ? (asset.value / totalUsd) * 100 : 0)
        }))
        .sort((a, b) => b.alphaScore - a.alphaScore);

    const nativeAsset = assets.find((asset) => asset.type === 'native');
    const nativeValue = nativeAsset?.value || 0;
    const nativeBalance = parsed.nativeBalance || nativeAsset?.balance || 0;

    const txCount = Number(rawInfo.countTxs || rawInfo.txCount || 0);
    const activityCount = this.operations.length;

    const uniqueCounterparties = new Set();

    this.operations.forEach((operation) => {
        if (operation.from) uniqueCounterparties.add(operation.from.toLowerCase());
        if (operation.to) uniqueCounterparties.add(operation.to.toLowerCase());
    });

    return {
        assets,
        totalUsd,
        topAsset,
        topRatio,
        categories,
        categoryPercent,
        pricedAssets,
        unpricedAssets,
        positiveMomentumAssets,
        nativeAsset,
        nativeValue,
        nativeBalance,
        txCount,
        activityCount,
        uniqueCounterpartyCount: uniqueCounterparties.size,
        tokenCount: assets.length,
        pricedCount: pricedAssets.length,
        unpricedCount: unpricedAssets.length,
        unpricedRatio: assets.length > 0 ? (unpricedAssets.length / assets.length) * 100 : 0,
        stableRatio: categoryPercent.stable,
        bluechipRatio: categoryPercent.bluechip,
        defiRatio: categoryPercent.defi,
        memeRatio: categoryPercent.meme,
        aiRatio: categoryPercent.ai
    };
}

classifyAsset(symbol) {
    const upper = String(symbol || '').toUpperCase();

    for (const [category, list] of Object.entries(this.categoryMap)) {
        if (list.includes(upper)) return category;
    }

    return 'other';
}

renderWalletDna(metrics) {
    if (!this.els.dnaTags) return;

    const tags = [];

    if (metrics.totalUsd >= 1000000) tags.push({ icon: '🐋', label: 'Whale Wallet', type: 'gold' });
    else if (metrics.totalUsd >= 100000) tags.push({ icon: '💼', label: 'Large Wallet', type: 'green' });

    if (metrics.stableRatio >= 45) tags.push({ icon: '🛡️', label: 'Stable-heavy', type: 'blue' });
    if (metrics.defiRatio >= 25) tags.push({ icon: '💧', label: 'DeFi-native', type: 'green' });
    if (metrics.bluechipRatio >= 40) tags.push({ icon: '👑', label: 'Bluechip-biased', type: 'gold' });
    if (metrics.memeRatio >= 15) tags.push({ icon: '🎲', label: 'High-beta / Meme exposed', type: 'red' });
    if (metrics.aiRatio >= 15) tags.push({ icon: '🤖', label: 'AI narrative exposed', type: 'blue' });

    if (metrics.topRatio >= 60) tags.push({ icon: '⚠️', label: 'Concentrated', type: 'red' });
    if (metrics.tokenCount >= 25) tags.push({ icon: '🧺', label: 'Diversified', type: 'blue' });
    if (metrics.activityCount >= 15) tags.push({ icon: '⚡', label: 'Recently active', type: 'green' });
    if (metrics.activityCount === 0 && metrics.txCount > 0) tags.push({ icon: '🕰️', label: 'Quiet recently', type: 'gray' });

    if (!tags.length) {
        tags.push({ icon: '🧬', label: 'Neutral profile', type: 'gray' });
    }

    this.els.dnaTags.innerHTML = tags.map((tag) => `
        <div class="wallet-dna-tag wallet-dna-${tag.type}">
            <span>${tag.icon}</span>
            <strong>${this.escapeHtml(tag.label)}</strong>
        </div>
    `).join('');
}

renderRiskMatrix(metrics) {
    if (!this.els.riskMatrix) return;

    const riskRows = [
        {
            label: 'Concentration',
            value: `${metrics.topRatio.toFixed(1)}%`,
            level: metrics.topRatio >= 60 ? 'High' : metrics.topRatio >= 35 ? 'Medium' : 'Low',
            score: metrics.topRatio
        },
        {
            label: 'Unpriced Assets',
            value: `${metrics.unpricedRatio.toFixed(1)}%`,
            level: metrics.unpricedRatio >= 35 ? 'High' : metrics.unpricedRatio >= 15 ? 'Medium' : 'Low',
            score: metrics.unpricedRatio
        },
        {
            label: 'Stablecoin Buffer',
            value: `${metrics.stableRatio.toFixed(1)}%`,
            level: metrics.stableRatio >= 20 ? 'Healthy' : metrics.stableRatio >= 5 ? 'Thin' : 'Low',
            score: metrics.stableRatio
        },
        {
            label: 'Recent Activity',
            value: `${metrics.activityCount}`,
            level: metrics.activityCount >= 15 ? 'High' : metrics.activityCount >= 5 ? 'Medium' : 'Low',
            score: Math.min(100, metrics.activityCount * 5)
        }
    ];

    this.els.riskMatrix.innerHTML = riskRows.map((row) => {
        const tone = this.getRiskTone(row.level);

        return `
            <div class="wallet-risk-row">
                <div>
                    <strong>${this.escapeHtml(row.label)}</strong>
                    <span>${this.escapeHtml(row.level)}</span>
                </div>

                <div class="wallet-risk-meter">
                    <div class="wallet-risk-bar">
                        <span class="${tone}" style="width:${Math.min(row.score, 100).toFixed(2)}%"></span>
                    </div>
                    <small>${this.escapeHtml(row.value)}</small>
                </div>
            </div>
        `;
    }).join('');
}

getRiskTone(level) {
    const normalized = String(level).toLowerCase();

    if (normalized.includes('high')) return 'risk-high';
    if (normalized.includes('medium') || normalized.includes('thin')) return 'risk-mid';
    if (normalized.includes('healthy')) return 'risk-good';

    return 'risk-low';
}

renderSnapshotDelta(parsed, previousSnapshot) {
    if (!this.els.snapshotDelta) return;

    if (!previousSnapshot) {
        this.els.snapshotDelta.innerHTML = `
            <div class="wallet-snapshot-main">
                <strong>First snapshot saved</strong>
                <span>No previous scan found for this wallet and chain.</span>
            </div>
        `;
        return;
    }

    const currentValue = parsed.totalUsd || 0;
    const previousValue = previousSnapshot.totalUsd || 0;
    const diff = currentValue - previousValue;
    const diffPct = previousValue > 0 ? (diff / previousValue) * 100 : 0;
    const diffClass = diff >= 0 ? 'positive-change' : 'negative-change';
    const diffSymbol = diff >= 0 ? '+' : '';

    const previousDate = new Date(previousSnapshot.timestamp).toLocaleString('en-US');

    this.els.snapshotDelta.innerHTML = `
        <div class="wallet-snapshot-main">
            <strong class="${diffClass}">
                ${diffSymbol}${this.formatCurrency(diff)} / ${diffSymbol}${diffPct.toFixed(2)}%
            </strong>
            <span>Compared with previous scan: ${previousDate}</span>
        </div>

        <div class="wallet-snapshot-meta">
            <div>
                <small>Previous Value</small>
                <b>${this.formatCurrency(previousValue)}</b>
            </div>
            <div>
                <small>Current Value</small>
                <b>${this.formatCurrency(currentValue)}</b>
            </div>
            <div>
                <small>Token Count</small>
                <b>${previousSnapshot.tokenCount || 0} → ${parsed.assets.length}</b>
            </div>
        </div>
    `;
}

renderCategoryBreakdown(metrics) {
    if (!this.els.categoryBreakdown) return;

    const rows = Object.entries(metrics.categories)
        .map(([category, value]) => ({
            category,
            value,
            percent: metrics.totalUsd > 0 ? (value / metrics.totalUsd) * 100 : 0
        }))
        .filter((item) => item.value > 0)
        .sort((a, b) => b.value - a.value);

    if (!rows.length) {
        this.els.categoryBreakdown.innerHTML = '<div class="wallet-empty-note">No category exposure found.</div>';
        return;
    }

    this.els.categoryBreakdown.innerHTML = rows.map((item) => `
        <div class="wallet-category-row">
            <div>
                <strong>${this.getCategoryLabel(item.category)}</strong>
                <span>${this.formatCurrency(item.value)}</span>
            </div>

            <div class="wallet-category-meter">
                <div class="wallet-category-bar">
                    <span style="width:${Math.min(item.percent, 100).toFixed(2)}%"></span>
                </div>
                <small>${item.percent.toFixed(1)}%</small>
            </div>
        </div>
    `).join('');
}

getCategoryLabel(category) {
    const labels = {
        stable: 'Stablecoins',
        bluechip: 'Bluechips',
        defi: 'DeFi',
        l2: 'Layer 2',
        meme: 'Meme / High Beta',
        ai: 'AI',
        other: 'Other'
    };

    return labels[category] || category;
}

renderAlphaCandidates(metrics) {
    if (!this.els.topOpportunity) return;

    const candidates = metrics.positiveMomentumAssets.slice(0, 5);

    if (!candidates.length) {
        this.els.topOpportunity.innerHTML = `
            <div class="wallet-empty-note">
                No positive momentum holdings found in this scan.
            </div>
        `;
        return;
    }

    this.els.topOpportunity.innerHTML = candidates.map((asset, index) => `
        <div class="wallet-alpha-item">
            <div class="wallet-alpha-rank">${index + 1}</div>

            <div class="wallet-alpha-main">
                <strong>${this.escapeHtml(asset.symbol)}</strong>
                <span>${this.escapeHtml(asset.name)}</span>
            </div>

            <div class="wallet-alpha-side">
                <b class="positive-change">+${asset.change24h.toFixed(2)}%</b>
                <small>${asset.allocation.toFixed(1)}% alloc.</small>
            </div>
        </div>
    `).join('');
}

renderRiskFlags(metrics) {
    if (!this.els.riskFlags) return;

    const flags = [];

    if (metrics.topRatio >= 60 && metrics.topAsset) {
        flags.push({
            icon: '🎯',
            title: 'High concentration',
            text: `${metrics.topAsset.symbol} controls ${metrics.topRatio.toFixed(1)}% of wallet value.`
        });
    }

    if (metrics.unpricedRatio >= 25) {
        flags.push({
            icon: '🧩',
            title: 'Many unpriced tokens',
            text: `${metrics.unpricedCount} assets do not have reliable USD pricing.`
        });
    }

    if (metrics.nativeBalance > 0 && metrics.nativeBalance < 0.01) {
        flags.push({
            icon: '⛽',
            title: 'Low native gas balance',
            text: `Native balance is only ${this.formatAmount(metrics.nativeBalance)} ${this.getChain().native}.`
        });
    }

    if (metrics.memeRatio >= 20) {
        flags.push({
            icon: '🎲',
            title: 'High-beta exposure',
            text: `${metrics.memeRatio.toFixed(1)}% of value is in meme/high-beta assets.`
        });
    }

    if (metrics.activityCount === 0) {
        flags.push({
            icon: '🕰️',
            title: 'No recent token flow',
            text: 'No recent token operation was returned by the endpoint.'
        });
    }

    if (!flags.length) {
        flags.push({
            icon: '✅',
            title: 'No major red flag',
            text: 'No strong concentration, pricing, or activity risk detected.'
        });
    }

    this.els.riskFlags.innerHTML = flags.map((flag) => `
        <div class="wallet-flag-item">
            <div class="wallet-flag-icon">${flag.icon}</div>
            <div>
                <strong>${this.escapeHtml(flag.title)}</strong>
                <p>${this.escapeHtml(flag.text)}</p>
            </div>
        </div>
    `).join('');
}

getLatestSnapshot(address, chainKey) {
    const key = `${chainKey}:${address.toLowerCase()}`;
    const allSnapshots = this.getWalletSnapshots();
    const snapshots = allSnapshots[key] || [];

    if (!snapshots.length) return null;

    return snapshots[snapshots.length - 1];
}

saveWalletSnapshot(address, chainKey, parsed) {
    const key = `${chainKey}:${address.toLowerCase()}`;
    const allSnapshots = this.getWalletSnapshots();

    if (!allSnapshots[key]) allSnapshots[key] = [];

    const topAsset = parsed.assets.find((asset) => asset.value > 0);

    allSnapshots[key].push({
        timestamp: new Date().toISOString(),
        totalUsd: parsed.totalUsd || 0,
        tokenCount: parsed.assets.length,
        pricedCount: parsed.pricedCount || 0,
        topSymbol: topAsset?.symbol || null,
        topValue: topAsset?.value || 0
    });

    allSnapshots[key] = allSnapshots[key].slice(-30);

    localStorage.setItem(this.snapshotStorageKey, JSON.stringify(allSnapshots));
}

getWalletSnapshots() {
    try {
        return JSON.parse(localStorage.getItem(this.snapshotStorageKey) || '{}');
    } catch {
        return {};
    }
}
    
    calculateWalletScore(parsed, rawInfo) {
        let score = 0;

        const total = parsed.totalUsd;
        const assets = parsed.assets.length;
        const priced = parsed.pricedCount;
        const recentOps = this.operations.length;
        const txCount = Number(rawInfo.countTxs || rawInfo.txCount || 0);

        if (total >= 1000000) score += 35;
        else if (total >= 250000) score += 28;
        else if (total >= 50000) score += 20;
        else if (total >= 10000) score += 12;
        else if (total > 0) score += 6;

        if (assets >= 30) score += 20;
        else if (assets >= 15) score += 15;
        else if (assets >= 6) score += 10;
        else if (assets > 0) score += 5;

        if (priced >= 10) score += 15;
        else if (priced >= 5) score += 10;
        else if (priced > 0) score += 5;

        if (recentOps >= 20) score += 15;
        else if (recentOps >= 10) score += 10;
        else if (recentOps >= 3) score += 6;

        if (txCount >= 1000) score += 15;
        else if (txCount >= 250) score += 10;
        else if (txCount >= 50) score += 5;

        score = Math.min(100, score);

        if (score >= 80) {
            return {
                value: score,
                label: 'Institutional-grade / whale-like',
                className: 'wallet-score-high'
            };
        }

        if (score >= 60) {
            return {
                value: score,
                label: 'Strong active wallet',
                className: 'wallet-score-good'
            };
        }

        if (score >= 35) {
            return {
                value: score,
                label: 'Moderate on-chain footprint',
                className: 'wallet-score-mid'
            };
        }

        return {
            value: score,
            label: 'Low footprint / early wallet',
            className: 'wallet-score-low'
        };
    }

    saveCurrentWallet() {
        if (!this.currentAddress || !this.isEvmAddress(this.currentAddress)) {
            alert('Scan a wallet before saving it.');
            return;
        }

        const wallets = this.getSavedWallets();
        const key = `${this.currentChain}:${this.currentAddress.toLowerCase()}`;

        const existingIndex = wallets.findIndex((wallet) => wallet.key === key);

        const item = {
            key,
            chain: this.currentChain,
            address: this.currentAddress,
            label: this.els.label?.value?.trim() || this.shortAddress(this.currentAddress),
            lastTotal: this.totalUsd,
            updatedAt: new Date().toISOString()
        };

        if (existingIndex >= 0) {
            wallets[existingIndex] = item;
        } else {
            wallets.unshift(item);
        }

        localStorage.setItem(this.storageKey, JSON.stringify(wallets.slice(0, 20)));
        this.renderSavedWallets();
    }

    updateSavedWalletSnapshot(address, chainKey, totalUsd) {
        const wallets = this.getSavedWallets();
        const key = `${chainKey}:${address.toLowerCase()}`;
        const wallet = wallets.find((item) => item.key === key);

        if (!wallet) return;

        wallet.lastTotal = totalUsd;
        wallet.updatedAt = new Date().toISOString();

        localStorage.setItem(this.storageKey, JSON.stringify(wallets));
        this.renderSavedWallets();
    }

    getSavedWallets() {
        try {
            return JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        } catch {
            return [];
        }
    }

    renderSavedWallets() {
        if (!this.els.savedList) return;

        const wallets = this.getSavedWallets();

        if (!wallets.length) {
            this.els.savedList.innerHTML = '<div class="wallet-empty-note">No saved wallets yet.</div>';
            return;
        }

        this.els.savedList.innerHTML = wallets.map((wallet) => {
            const chainName = this.chains[wallet.chain]?.name || wallet.chain;

            return `
                <div class="saved-wallet-item" data-address="${this.escapeHtml(wallet.address)}" data-chain="${this.escapeHtml(wallet.chain)}">
                    <div>
                        <strong>${this.escapeHtml(wallet.label || this.shortAddress(wallet.address))}</strong>
                        <span>${chainName} · ${this.shortAddress(wallet.address)}</span>
                    </div>

                    <div class="saved-wallet-actions">
                        <small>${this.formatCurrency(wallet.lastTotal || 0)}</small>
                        <button data-action="load">Scan</button>
                        <button data-action="remove">×</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    handleSavedWalletClick(event) {
        const button = event.target.closest('button');
        const item = event.target.closest('.saved-wallet-item');

        if (!button || !item) return;

        const action = button.dataset.action;
        const address = item.dataset.address;
        const chain = item.dataset.chain;

        if (action === 'load') {
            this.scanWallet(address, chain);
            return;
        }

        if (action === 'remove') {
            const key = `${chain}:${address.toLowerCase()}`;
            const wallets = this.getSavedWallets().filter((wallet) => wallet.key !== key);

            localStorage.setItem(this.storageKey, JSON.stringify(wallets));
            this.renderSavedWallets();
        }
    }

    exportHoldingsCsv() {
        if (!this.assets.length) {
            alert('No wallet holdings to export. Scan a wallet first.');
            return;
        }

        const rows = [
            ['chain', 'wallet', 'symbol', 'name', 'balance', 'price_usd', 'value_usd', 'change_24h_pct'],
            ...this.assets.map((asset) => [
                this.getChain().name,
                this.currentAddress,
                asset.symbol,
                asset.name,
                asset.balance,
                asset.price,
                asset.value,
                asset.change24h
            ])
        ];

        const csv = rows
            .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csv], {
            type: 'text/csv;charset=utf-8;'
        });

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');

        a.href = url;
        a.download = `wallet_holdings_${this.currentAddress.slice(0, 8)}.csv`;
        a.click();

        URL.revokeObjectURL(url);
    }

    clearView() {
        this.assets = [];
        this.operations = [];
        this.totalUsd = 0;
        this.currentAddress = '';

        if (this.els.address) this.els.address.value = '';
        if (this.els.label) this.els.label.value = '';
        if (this.els.status) this.els.status.textContent = 'Enter a wallet address to start analysis.';
        if (this.els.updated) this.els.updated.textContent = 'Last update: --';
        if (this.els.totalUsd) this.els.totalUsd.textContent = '$--';
        if (this.els.nativeBalance) this.els.nativeBalance.textContent = 'Native: --';
        if (this.els.tokenCount) this.els.tokenCount.textContent = '--';
        if (this.els.pricedCount) this.els.pricedCount.textContent = 'Priced assets: --';
        if (this.els.activityCount) this.els.activityCount.textContent = '--';
        if (this.els.lastActivity) this.els.lastActivity.textContent = 'Last activity: --';
        if (this.els.score) this.els.score.textContent = '--';
        if (this.els.scoreLabel) this.els.scoreLabel.textContent = 'Scan required';
        if (this.els.topHolding) this.els.topHolding.textContent = 'Top: --';
        

        if (this.els.insights) {
            this.els.insights.innerHTML = '<div class="wallet-empty-note">Signals will appear after scanning a wallet.</div>';
        }

        if (this.els.activityList) {
            this.els.activityList.innerHTML = '<div class="wallet-empty-note">Recent transactions will appear here after scanning.</div>';
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding: 2rem; color: var(--text-muted);">
                        Enter a wallet address to scan its tokens.
                    </td>
                </tr>
            `;
        }
if (this.els.dnaTags) {
    this.els.dnaTags.innerHTML = '<div class="wallet-empty-note">Wallet profile will appear after scanning.</div>';
}

if (this.els.riskMatrix) {
    this.els.riskMatrix.innerHTML = '<div class="wallet-empty-note">Risk matrix will appear after scanning.</div>';
}

if (this.els.snapshotDelta) {
    this.els.snapshotDelta.innerHTML = '<div class="wallet-empty-note">No previous snapshot yet.</div>';
}

if (this.els.categoryBreakdown) {
    this.els.categoryBreakdown.innerHTML = '<div class="wallet-empty-note">Category exposure will appear after scanning.</div>';
}

if (this.els.topOpportunity) {
    this.els.topOpportunity.innerHTML = '<div class="wallet-empty-note">Potential alpha candidates will appear after scanning.</div>';
}

if (this.els.riskFlags) {
    this.els.riskFlags.innerHTML = '<div class="wallet-empty-note">Risk flags will appear after scanning.</div>';
}
        if (this.allocationChart) {
            this.allocationChart.destroy();
            this.allocationChart = null;
        }
    }

    setLoading(message) {
        if (this.els.status) this.els.status.textContent = message;
        if (this.els.totalUsd) this.els.totalUsd.textContent = 'Calculating...';

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding: 2rem;">
                        <div class="loading-spinner"></div>
                        <div style="margin-top: 1rem; color: var(--text-muted);">
                            Querying wallet balances and token flows...
                        </div>
                    </td>
                </tr>
            `;
        }

        if (this.els.activityList) {
            this.els.activityList.innerHTML = '<div class="wallet-empty-note">Loading recent operations...</div>';
        }
    }

    renderError(message) {
        if (this.els.status) this.els.status.textContent = `Error: ${message}`;
        if (this.els.totalUsd) this.els.totalUsd.textContent = '$--';

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding: 2rem; color: var(--red);">
                        ${this.escapeHtml(message)} API limit may be reached.
                    </td>
                </tr>
            `;
        }

        if (this.els.activityList) {
            this.els.activityList.innerHTML = '<div class="wallet-empty-note">Could not load recent operations.</div>';
        }
    }

    isEvmAddress(address) {
        return /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    shortAddress(address) {
        if (!address || address.length < 12) return address || '--';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    shortHash(hash) {
        if (!hash || hash.length < 14) return hash || '--';
        return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
    }

    formatCurrency(value, maxDigits = 2) {
        const numeric = Number(value || 0);

        if (Math.abs(numeric) > 0 && Math.abs(numeric) < 0.01) {
            return `$${numeric.toLocaleString('en-US', {
                maximumFractionDigits: 8
            })}`;
        }

        return `$${numeric.toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: maxDigits
        })}`;
    }

    formatAmount(value) {
        const numeric = Number(value || 0);

        if (numeric === 0) return '0';

        if (Math.abs(numeric) < 1) {
            return numeric.toLocaleString('en-US', {
                maximumFractionDigits: 8
            });
        }

        if (Math.abs(numeric) < 1000) {
            return numeric.toLocaleString('en-US', {
                maximumFractionDigits: 4
            });
        }

        return numeric.toLocaleString('en-US', {
            maximumFractionDigits: 2
        });
    }

    formatDate(timestamp) {
        if (!timestamp) return '--';
        return new Date(Number(timestamp) * 1000).toLocaleString('en-US');
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}


NexusApp.mount("narrative-radar","NarrativeRadar",()=>{window.narrativeRadar=new NarrativeRadar();},["chart"]);
NexusApp.mount("funding-oi-heatmap","FundingOiHeatmap",()=>{window.fundingOiHeatmap=new FundingOiHeatmap();},["chart"]);
NexusApp.mount("portfolio","PortfolioRiskAnalyzer",()=>{window.portfolioRiskAnalyzer=new PortfolioRiskAnalyzer();},["chart"]);
NexusApp.mount("cex-reserves","CexReserveDashboard",()=>{window.cexReserveDashboard=new CexReserveDashboard();},["chart"]);
NexusApp.mount("institutional-dashboard","InstitutionalDashboard",()=>{window.institutionalDashboard=new InstitutionalDashboard();},[]);
NexusApp.mount("ta-screener","TAScreener",()=>{window.taScreener=new TAScreener();},["chart"]);
NexusApp.mount("max-pain","MaxPainRadar",()=>{window.maxPainRadar=new MaxPainRadar();},["chart"]);
NexusApp.mount("wallet-tracker","WalletTracker",()=>{window.walletTracker=new WalletTracker();},["chart"]);