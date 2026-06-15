// ============================================================
// CoinPaprika API — Vercel Serverless Proxy üzerinden
// ============================================================
async function cpFetch(url) {
    let fetchUrl = url;

    // İstek Coinpaprika'ya gidiyorsa kendi Vercel Proxy adresimize yönlendir
    if (url.includes('api.coinpaprika.com')) {
        const urlObj = new URL(url);
        // Parametreleri (varsa) yakala
        const searchParams = urlObj.search ? urlObj.search.replace('?', '&') : '';
        // Kendi api endpoint'imize yönlendir: /api/coinpaprika?endpoint=/v1/tickers&limit=100
        fetchUrl = `/api/coinpaprika?endpoint=${urlObj.pathname}${searchParams}`;
    }

    const response = await fetch(fetchUrl);
    if (!response.ok) throw new Error(`API error: ${response.status}`);
    return response.json();
}

// Coin logo helper
function coinLogo(id) {
    return `https://static.coinpaprika.com/coin/${id}/logo.png`;
}

// Modal elements
const modal = document.getElementById("postModal");
const modalTitle = document.getElementById("modalTitle");
const modalContent = document.getElementById("modalContent");
const modalDate = document.getElementById("modalDate");
const addAssetModal = document.getElementById("addAssetModal");
const addAssetBtn = document.getElementById("addAssetBtn");
const closeModalBtns = document.getElementsByClassName("close-modal");

// Modal işleyişi
if (addAssetBtn) {
    addAssetBtn.addEventListener('click', () => {
        if (addAssetModal) {
            addAssetModal.style.display = 'block';
        }
    });
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === addAssetModal) {
        addAssetModal.style.display = 'none';
    }
});

// Close button functionality
Array.from(closeModalBtns).forEach(btn => {
    btn.addEventListener('click', () => {
        addAssetModal.style.display = 'none';
    });
});

// Theme management
// script.js dosyasındaki initTheme fonksiyonunu güncelle:
function initTheme() {
    document.documentElement.setAttribute('data-theme', 'dark');
    // Coingecko widget için karanlık tema
    updateCoinGeckoWidget('dark');
}

// Coingecko widget'ını tema değişikliğine göre güncelle
function updateCoinGeckoWidget(theme) {
    const widget = document.querySelector('coingecko-coin-price-marquee-widget');
    if (widget) {
        widget.setAttribute('background-color', '#0f172a'); // Karanlık tema için arkaplan rengi
    }
}

// Newsletter form handler
const newsletterForm = document.getElementById("newsletterForm");
if (newsletterForm) {
    newsletterForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const email = document.getElementById("emailInput").value;
        alert("Thanks for subscribing! We'll keep you updated.");
        newsletterForm.reset();
    });
}

function initTradingViewWidget() {
    const container = document.getElementById("tradingview-advanced");
    if (container) {
        new TradingView.widget({
            "width": "100%",
            "height": 400,
            "symbol": "BINANCE:BTCUSDT",
            "interval": "D",
            "timezone": "Etc/UTC",
            "theme": "dark", // Her zaman karanlık tema kullan
            "style": "1",
            "locale": "en",
            "toolbar_bg": "#1e293b", // Karanlık tema için uygun renk
            "enable_publishing": false,
            "allow_symbol_change": true,
            "container_id": "tradingview-advanced"
        });
    }
}

// Fear & Greed Index
async function fetchFearGreedIndex() {
    try {
        const response = await fetch('https://api.alternative.me/fng/');
        const data = await response.json();
        const value = data.data[0].value;
        const classification = data.data[0].value_classification;

        const widget = document.querySelector('.fear-greed-widget');
        if (widget) {
            widget.innerHTML = `
                <div class="fear-greed-content" style="text-align: center;">
                    <h3>Crypto Fear & Greed Index</h3>
                    <div class="fear-greed-value" style="font-size: 2rem; margin: 1rem 0; font-weight: bold;">
                        ${value}
                    </div>
                    <div class="fear-greed-label" style="font-size: 1.2rem; color: ${getFearGreedColor(value)};">
                        ${classification}
                    </div>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error fetching Fear & Greed Index:', error);
        const widget = document.querySelector('.fear-greed-widget');
        if (widget) {
            widget.innerHTML = 'Failed to load Fear & Greed Index';
        }
    }
}

function getFearGreedColor(value) {
    if (value >= 80) return '#27ae60'; // Extreme Greed
    if (value >= 60) return '#2ecc71'; // Greed
    if (value >= 40) return '#f1c40f'; // Neutral
    if (value >= 20) return '#e67e22'; // Fear
    return '#e74c3c'; // Extreme Fear
}

// Scroll to top functionality
window.addEventListener('scroll', function () {
    const scrollBtn = document.getElementById('scrollToTop');
    if (scrollBtn) {
        if (window.scrollY > 300) {
            scrollBtn.classList.add('visible');
        } else {
            scrollBtn.classList.remove('visible');
        }
    }
});

if (document.getElementById('scrollToTop')) {
    document.getElementById('scrollToTop').addEventListener('click', function () {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

// Market Overview Class
class MarketOverview {
    constructor() {
        // Configuration
        this.config = {
            apiBase: 'https://api.coinpaprika.com/v1',
            perPage: 15,
            currentPage: 1,
            totalPages: 5,
            currentView: 'overview',
            currentTimeframe: 'D',
            currentPair: 'BINANCE:BTCUSDT',
            fearGreedHistoryDays: 30
        };

        // State variables
        this.marketData = [];
        this.trendingCoins = [];
        this.fearGreedHistory = [];
        this.tradingViewWidget = null;
        this.fearGreedChart = null;

        // Initialize everything
        this.initializeElements();
        this.initializeEventListeners();
        this.initializeTradingViewWidget();
        this.loadGlobalMarketData();
        this.loadMarketData();
        this.loadFearGreedIndex();
        this.loadFearGreedHistory();
        this.loadTopGainersLosers();
        this.generateMarketInsights();
    }

    initializeElements() {
        // Elements for global market data
        this.btcDominanceEl = document.getElementById('btc-dominance');
        this.globalMcapEl = document.getElementById('global-mcap');
        this.globalVolumeEl = document.getElementById('global-volume');
        this.fearGreedValueEl = document.getElementById('fear-greed-value');
        this.fearGreedLabelEl = document.getElementById('fear-greed-label');

        // View option buttons
        this.viewOptions = document.querySelectorAll('.view-option');

        // Chart controls
        this.chartPairSelect = document.getElementById('chart-pair-select');
        this.timeframeButtons = document.querySelectorAll('.timeframe-btn');

        // Market table elements
        this.marketTableBody = document.getElementById('market-table-body');
        this.marketTableTitle = document.getElementById('market-table-title');
        this.marketSearchInput = document.getElementById('market-search');
        this.marketSortSelect = document.getElementById('market-sort');
        this.marketLoading = document.getElementById('market-loading');

        // Pagination elements
        this.prevPageBtn = document.getElementById('prev-page');
        this.nextPageBtn = document.getElementById('next-page');
        this.pageInfoEl = document.getElementById('page-info');

        // Market insights container
        this.marketInsightsContainer = document.getElementById('market-insights');
    }

    initializeEventListeners() {
        // View option buttons
        this.viewOptions.forEach(option => {
            option.addEventListener('click', () => {
                this.handleViewChange(option.dataset.view);
            });
        });

        // Chart pair selection
        if (this.chartPairSelect) {
            this.chartPairSelect.addEventListener('change', () => {
                this.handleChartPairChange();
            });
        }

        // Timeframe buttons
        this.timeframeButtons.forEach(button => {
            button.addEventListener('click', () => {
                this.handleTimeframeChange(button.dataset.timeframe);
            });
        });

        // Market search
        if (this.marketSearchInput) {
            this.marketSearchInput.addEventListener('input', this.debounce(() => {
                this.handleMarketSearch();
            }, 300));
        }

        // Market sort
        if (this.marketSortSelect) {
            this.marketSortSelect.addEventListener('change', () => {
                this.handleMarketSort();
            });
        }

        // Pagination buttons
        if (this.prevPageBtn) {
            this.prevPageBtn.addEventListener('click', () => {
                this.handlePageChange(this.config.currentPage - 1);
            });
        }

        if (this.nextPageBtn) {
            this.nextPageBtn.addEventListener('click', () => {
                this.handlePageChange(this.config.currentPage + 1);
            });
        }
    }

    initializeTradingViewWidget() {
        // Destroy previous instance if exists
        if (this.tradingViewWidget) {
            this.tradingViewWidget.remove();
            this.tradingViewWidget = null;
        }

        const tradingviewChartEl = document.getElementById('tradingview-chart');
        if (!tradingviewChartEl) return;

        // Create new widget with updated options
        this.tradingViewWidget = new TradingView.widget({
            "width": "100%",
            "height": "100%",
            "symbol": this.config.currentPair,
            "interval": this.config.currentTimeframe,
            "timezone": "Etc/UTC",
            "theme": "dark", // Her zaman karanlık tema kullan
            "style": "1",
            "locale": "en",
            "toolbar_bg": "#1e293b", // Karanlık tema için uygun renk
            "enable_publishing": false,
            "hide_top_toolbar": false, // Üst araç çubuğunu göster
            "hide_side_toolbar": false, // Yan araç çubuğunu göster
            "allow_symbol_change": true, // Sembol değişimine izin ver
            "show_popup_button": true, // Özellikler popup butonunu göster
            "withdateranges": true, // Tarih aralıklarını göster
            "save_image": true, // Resim kaydetme özelliğini etkinleştir
            "container_id": "tradingview-chart"
        });
    }

    initializeFearGreedChart() {
        // Get the canvas element
        const canvasEl = document.getElementById('fear-greed-chart');
        if (!canvasEl) return;

        const ctx = canvasEl.getContext('2d');

        // Prepare data
        const labels = this.fearGreedHistory.map(item => item.date);
        const values = this.fearGreedHistory.map(item => item.value);
        const colors = values.map(value => this.getFearGreedColor(value, 0.8));

        // Destroy previous chart if exists
        if (this.fearGreedChart) {
            this.fearGreedChart.destroy();
        }

        // Create the chart
        this.fearGreedChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Fear & Greed Index',
                    data: values,
                    backgroundColor: colors,
                    borderColor: this.getFearGreedColor(values[0], 1),
                    borderWidth: 2,
                    tension: 0.3,
                    fill: false,
                    pointBackgroundColor: colors,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            stepSize: 25
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            title: function (tooltipItems) {
                                return tooltipItems[0].label;
                            },
                            label: function (context) {
                                const value = context.raw;
                                let classification = '';

                                if (value >= 80) classification = 'Extreme Greed';
                                else if (value >= 60) classification = 'Greed';
                                else if (value >= 40) classification = 'Neutral';
                                else if (value >= 20) classification = 'Fear';
                                else classification = 'Extreme Fear';

                                return `Value: ${value} (${classification})`;
                            }
                        }
                    }
                }
            }
        });
    }

    async loadGlobalMarketData() {
        try {
            const data = await cpFetch(`${this.config.apiBase}/global`);

            if (this.btcDominanceEl)
                this.btcDominanceEl.textContent = (data.bitcoin_dominance_percentage || 0).toFixed(1) + '%';
            if (this.globalMcapEl)
                this.globalMcapEl.textContent = this.formatLargeNumber(data.market_cap_usd || 0);
            if (this.globalVolumeEl)
                this.globalVolumeEl.textContent = this.formatLargeNumber(data.volume_24h_usd || 0);

        } catch (error) {
            console.error('Error loading global market data:', error);
            if (this.btcDominanceEl) this.btcDominanceEl.textContent = '---%';
            if (this.globalMcapEl)   this.globalMcapEl.textContent   = '$---B';
            if (this.globalVolumeEl) this.globalVolumeEl.textContent = '$---B';
        }
    }

    async loadMarketData() {
        if (!this.marketTableBody || !this.marketLoading) return;
        try {
            this.showLoading(true);
            const searchTerm = this.marketSearchInput?.value.trim();
            const limit = this.config.perPage;

            // CoinPaprika top 250 ticker
            let allData = await cpFetch(`${this.config.apiBase}/tickers?limit=250`);
            if (!Array.isArray(allData)) throw new Error('Unexpected API response format');

            let data;
            if (searchTerm) {
                const filtered = allData.filter(c =>
                    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    c.symbol.toLowerCase().includes(searchTerm.toLowerCase())
                );
                this.config.totalPages = Math.max(1, Math.ceil(filtered.length / limit));
                const start = (this.config.currentPage - 1) * limit;
                data = filtered.slice(start, start + limit);
            } else {
                this.config.totalPages = Math.ceil(allData.length / limit);
                const start = (this.config.currentPage - 1) * limit;
                data = allData.slice(start, start + limit);
            }

            this.marketData = data.map(coin => ({
                id:     coin.id,
                name:   coin.name,
                symbol: coin.symbol.toUpperCase(),
                current_price: coin.quotes?.USD?.price || 0,
                price_change_percentage_24h: coin.quotes?.USD?.percent_change_24h || 0,
                market_cap: coin.quotes?.USD?.market_cap || 0,
                image: coinLogo(coin.id),
                sparkline_in_7d: { price: [] }
            }));

            this.renderMarketTable();
            this.updatePagination();
            this.showLoading(false);

        } catch (error) {
            console.error('Error loading market data:', error);
            this.showLoading(false);
            if (this.marketTableBody) {
                this.marketTableBody.innerHTML = `
                <tr><td colspan="7" class="text-center">
                    <p>Error loading market data. Please try again later.</p>
                    <p>Details: ${error.message}</p>
                </td></tr>`;
            }
        }
    }

async loadFearGreedIndex() {
        if (!this.fearGreedValueEl || !this.fearGreedLabelEl) return;

        try {
            const response = await fetch('https://api.alternative.me/fng/');
            if (!response.ok) {
                throw new Error('Failed to fetch fear and greed data');
            }

            const data = await response.json();

            if (data && data.data && data.data.length > 0) {
                const fearGreedData = data.data[0];
                const value = parseInt(fearGreedData.value);
                const classification = fearGreedData.value_classification;

                // Update UI elements
                this.fearGreedValueEl.textContent = value;
                this.fearGreedLabelEl.textContent = classification;

                // Set appropriate color based on value
                this.fearGreedValueEl.style.color = this.getFearGreedTextColor(value);
                this.fearGreedLabelEl.style.color = this.getFearGreedTextColor(value);
            }
        } catch (error) {
            console.error('Error loading Fear & Greed Index:', error);
            this.fearGreedValueEl.textContent = '---';
            this.fearGreedLabelEl.textContent = 'Unavailable';
        }
    }

    async loadTopGainersLosers() {
        try {
            const data = await cpFetch(`${this.config.apiBase}/tickers?limit=100`);

            const toCard = c => ({
                name:   c.name,
                symbol: c.symbol.toUpperCase(),
                image:  coinLogo(c.id),
                current_price: c.quotes?.USD?.price || 0,
                price_change_percentage_24h: c.quotes?.USD?.percent_change_24h || 0
            });

            const gainers = [...data]
                .sort((a, b) => (b.quotes?.USD?.percent_change_24h || 0) - (a.quotes?.USD?.percent_change_24h || 0))
                .slice(0, 5).map(toCard);
            const losers = [...data]
                .sort((a, b) => (a.quotes?.USD?.percent_change_24h || 0) - (b.quotes?.USD?.percent_change_24h || 0))
                .slice(0, 5).map(toCard);

            this.renderTopGainers(gainers);
            this.renderTopLosers(losers);
        } catch (error) {
            console.error('Error loading top gainers/losers:', error);
            this.renderErrorMessage('top-gainers-list');
            this.renderErrorMessage('top-losers-list');
        }
    }

    renderTopGainers(data) {
        const container = document.getElementById('top-gainers-list');
        if (!container) return;

        container.innerHTML = '';

        data.forEach(coin => {
            const percentChange = coin.price_change_percentage_24h || 0;
            const priceUsd = coin.current_price || 0;

            const coinItem = document.createElement('div');
            coinItem.className = 'coin-item';

            coinItem.innerHTML = `
            <div class="coin-info">
                <img src="${coin.image}" alt="${coin.name}" class="coin-logo-small">
                <div>
                    <span class="coin-name-small">${coin.name}</span>
                    <span class="coin-symbol-small">${coin.symbol.toUpperCase()}</span>
                </div>
            </div>
            <div class="coin-data">
                <span class="coin-price">$${this.formatNumber(priceUsd)}</span>
                <span class="coin-change positive-change">+${percentChange.toFixed(2)}%</span>
            </div>
        `;

            container.appendChild(coinItem);
        });
    }

    renderTopLosers(data) {
        const container = document.getElementById('top-losers-list');
        if (!container) return;

        container.innerHTML = '';

        data.forEach(coin => {
            const percentChange = coin.price_change_percentage_24h || 0;
            const priceUsd = coin.current_price || 0;

            const coinItem = document.createElement('div');
            coinItem.className = 'coin-item';

            coinItem.innerHTML = `
            <div class="coin-info">
                <img src="${coin.image}" alt="${coin.name}" class="coin-logo-small">
                <div>
                    <span class="coin-name-small">${coin.name}</span>
                    <span class="coin-symbol-small">${coin.symbol.toUpperCase()}</span>
                </div>
            </div>
            <div class="coin-data">
                <span class="coin-price">$${this.formatNumber(priceUsd)}</span>
                <span class="coin-change negative-change">${percentChange.toFixed(2)}%</span>
            </div>
        `;

            container.appendChild(coinItem);
        });
    }

    renderErrorMessage(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = `
        <div class="error-message">
            <p>Failed to load data. Please try again later.</p>
        </div>
    `;
    }

    async loadFearGreedHistory() {
        try {
            // Alternatif API'yi 30 günlük veri için sorgula
            const response = await fetch('https://api.alternative.me/fng/?limit=30');
            if (!response.ok) {
                throw new Error('Fear & Greed history data could not be fetched');
            }

            const data = await response.json();

            // API veri yapısını düzenle
            this.fearGreedHistory = data.data.map(item => ({
                date: new Date(item.timestamp * 1000).toISOString().split('T')[0],
                value: parseInt(item.value)
            })).reverse(); // en eski tarih en başta olacak şekilde sırala

            // Grafiği oluştur
            this.initializeFearGreedChart();
        } catch (error) {
            console.error('Error loading Fear & Greed history:', error);
            // Hata durumunda simüle edilmiş veri kullan
            const mockData = this.generateMockFearGreedHistory(this.config.fearGreedHistoryDays);
            this.fearGreedHistory = mockData;
            this.initializeFearGreedChart();
        }
    }

    // UI Rendering Methods
    renderMarketTable() {
        if (!this.marketTableBody) return;

        // Clear existing content
        this.marketTableBody.innerHTML = '';

        // Update title based on current view
        if (this.marketTableTitle) {
            switch (this.config.currentView) {
                case 'trending':
                    this.marketTableTitle.textContent = 'Trending Cryptocurrencies';
                    break;
                case 'defi':
                    this.marketTableTitle.textContent = 'Top DeFi Tokens';
                    break;
                case 'top-coins':
                    this.marketTableTitle.textContent = 'Top Cryptocurrencies';
                    break;
                default:
                    this.marketTableTitle.textContent = 'Top Cryptocurrencies';
            }
        }

        // Show message if no data
        if (!this.marketData || this.marketData.length === 0) {
            this.marketTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center">
                        <p>No data available for this view.</p>
                    </td>
                </tr>
            `;
            return;
        }

        // Render each row
        this.marketData.forEach((coin, index) => {
            const row = document.createElement('tr');

            // Calculate row number based on pagination
            const rowNum = (this.config.currentPage - 1) * this.config.perPage + index + 1;

            // Format price change
            const priceChange24h = coin.price_change_percentage_24h;
            const priceChangeClass = priceChange24h >= 0 ? 'positive-change' : 'negative-change';
            const priceChangeSymbol = priceChange24h >= 0 ? '+' : '';

            // Create sparkline mini chart using SVG
            const sparklineData = coin.sparkline_in_7d?.price || [];
            const miniChartHtml = this.createMiniChartSvg(sparklineData, priceChange24h >= 0);

            row.innerHTML = `
                <td>${rowNum}</td>
                <td>
                    <div class="coin-cell">
                        <img src="${coin.image}" alt="${coin.name}" class="coin-logo">
                        <div>
                            <span class="coin-name">${coin.name}</span>
                            <span class="coin-symbol">${coin.symbol.toUpperCase()}</span>
                        </div>
                    </div>
                </td>
                <td>$${this.formatNumber(coin.current_price)}</td>
                <td class="${priceChangeClass}">
                    ${priceChangeSymbol}${priceChange24h ? priceChange24h.toFixed(2) : '0.00'}%
                </td>
                <td>${this.formatLargeNumber(coin.market_cap)}</td>
                <td>${miniChartHtml}</td>
                <td>
                    <button class="add-to-portfolio" data-coin-id="${coin.id}">+ Add</button>
                </td>
            `;

            this.marketTableBody.appendChild(row);
        });

        // Add event listeners to the "Add" buttons
        const addButtons = this.marketTableBody.querySelectorAll('.add-to-portfolio');
        addButtons.forEach(button => {
            button.addEventListener('click', () => {
                const coinId = button.dataset.coinId;
                this.handleAddToPortfolio(coinId);
            });
        });
    }

    updatePagination() {
        if (!this.pageInfoEl || !this.prevPageBtn || !this.nextPageBtn) return;

        // Update page info text
        this.pageInfoEl.textContent = `Page ${this.config.currentPage} of ${this.config.totalPages}`;

        // Update button states
        this.prevPageBtn.disabled = this.config.currentPage <= 1;
        this.nextPageBtn.disabled = this.config.currentPage >= this.config.totalPages;
    }

    showLoading(isLoading) {
        if (!this.marketLoading || !this.marketTableBody) return;

        if (isLoading) {
            this.marketLoading.style.display = 'flex';
            this.marketTableBody.style.display = 'none';
        } else {
            this.marketLoading.style.display = 'none';
            this.marketTableBody.style.display = 'table-row-group';
        }
    }

    generateMarketInsights() {
        if (!this.marketInsightsContainer) return;

        // Demo insights
        const insights = [
            {
                icon: '📈',
                title: 'BTC Dominance Rising',
                detail: 'Bitcoin dominance has increased by 2.3% in the last week, indicating potential altcoin weakness.'
            },
            {
                icon: '🔍',
                title: 'High Exchange Outflows',
                detail: 'Major exchanges recorded significant BTC outflows in the last 24 hours, suggesting accumulation.'
            },
            {
                icon: '🌊',
                title: 'DeFi TVL Growth',
                detail: 'Total Value Locked (TVL) in DeFi protocols has grown 5.7% this week, with Ethereum leading the recovery.'
            },
            {
                icon: '🚀',
                title: 'Layer 2 Volume Surge',
                detail: 'Arbitrum and Optimism have seen a 35% increase in transaction volume as Ethereum gas fees rise.'
            }
        ];

        // Clear existing content
        this.marketInsightsContainer.innerHTML = '';

        // Add insights to the container
        insights.forEach(insight => {
            const insightEl = document.createElement('div');
            insightEl.className = 'market-insight-item';

            insightEl.innerHTML = `
                <div class="insight-icon">${insight.icon}</div>
                <div class="insight-content">
                    <div class="insight-title">${insight.title}</div>
                    <div class="insight-detail">${insight.detail}</div>
                </div>
            `;

            this.marketInsightsContainer.appendChild(insightEl);
        });
    }

    // Event Handlers
    handleViewChange(view) {
        this.viewOptions.forEach(option => {
            if (option.dataset.view === view) {
                option.classList.add('active');
            } else {
                option.classList.remove('active');
            }
        });

        this.config.currentView = view;
        this.config.currentPage = 1;
        this.loadMarketData();
    }

    handleChartPairChange() {
        this.config.currentPair = this.chartPairSelect.value;
        this.initializeTradingViewWidget();
    }

    handleTimeframeChange(timeframe) {
        this.timeframeButtons.forEach(button => {
            if (button.dataset.timeframe === timeframe) {
                button.classList.add('active');
            } else {
                button.classList.remove('active');
            }
        });

        this.config.currentTimeframe = timeframe;
        this.initializeTradingViewWidget();
    }

    handleMarketSearch() {
        this.config.currentPage = 1;
        this.loadMarketData();
    }

    handleMarketSort() {
        this.loadMarketData();
    }

    handlePageChange(page) {
        this.config.currentPage = page;
        this.loadMarketData();
    }

    handleAddToPortfolio(coinId) {
        const coin = this.marketData.find(c => c.id === coinId);

        if (coin) {
            if (window.portfolioManager) {
                const modal = document.getElementById('addAssetModal');
                const coinSearchInput = document.getElementById('coinSearch');

                if (modal && coinSearchInput) {
                    coinSearchInput.value = `${coin.name} (${coin.symbol.toUpperCase()})`;

                    const selectedCoin = {
                        id: coin.id,
                        name: coin.name,
                        symbol: coin.symbol
                    };

                    window.portfolioManager.selectedCoin = selectedCoin;
                    modal.style.display = 'block';
                }
            } else {
                alert(`Add ${coin.name} to your portfolio - Integration with portfolio manager coming soon!`);
            }
        }
    }

    // Utility Methods
    formatNumber(num) {
        if (num === null || num === undefined) return '0.00';
        if (num < 1) {
            return num.toFixed(6);
        }
        return num.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    formatLargeNumber(num) {
        if (num === null || num === undefined) return '$0';

        if (num >= 1e12) {
            return '$' + (num / 1e12).toFixed(2) + 'T';
        } else if (num >= 1e9) {
            return '$' + (num / 1e9).toFixed(2) + 'B';
        } else if (num >= 1e6) {
            return '$' + (num / 1e6).toFixed(2) + 'M';
        } else {
            return '$' + num.toLocaleString();
        }
    }

    getFearGreedColor(value, alpha = 1) {
        if (value >= 80) return `rgba(39, 174, 96, ${alpha})`;  // Extreme Greed
        if (value >= 60) return `rgba(46, 204, 113, ${alpha})`;  // Greed
        if (value >= 40) return `rgba(241, 196, 15, ${alpha})`;  // Neutral
        if (value >= 20) return `rgba(230, 126, 34, ${alpha})`;  // Fear
        return `rgba(231, 76, 60, ${alpha})`;  // Extreme Fear
    }

    getFearGreedTextColor(value) {
        if (value >= 80) return '#27ae60';  // Extreme Greed
        if (value >= 60) return '#2ecc71';  // Greed
        if (value >= 40) return '#f1c40f';  // Neutral
        if (value >= 20) return '#e67e22';  // Fear
        return '#e74c3c';  // Extreme Fear
    }

    createMiniChartSvg(data, isPositive) {
        if (!data || data.length === 0) {
            return '<div class="mini-chart">No data</div>';
        }

        const width = 80;
        const height = 30;
        const padding = 2;

        const minValue = Math.min(...data);
        const maxValue = Math.max(...data);
        const range = maxValue - minValue;

        const pathData = data.map((value, index) => {
            const x = (index / (data.length - 1)) * (width - 2 * padding) + padding;
            const y = height - padding - ((value - minValue) / range) * (height - 2 * padding);
            return `${index === 0 ? 'M' : 'L'}${x},${y}`;
        }).join(' ');

        const lineColor = isPositive ? 'var(--secondary-color)' : '#ef4444';

        return `
            <svg width="${width}" height="${height}" class="mini-chart">
                <path d="${pathData}" stroke="${lineColor}" stroke-width="1.5" fill="none" />
            </svg>
        `;
    }

    generateMockFearGreedHistory(days) {
        const history = [];
        const today = new Date();

        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(today.getDate() - i);

            const baseValue = 45;
            const variation = Math.sin(i * 0.3) * 20 + Math.random() * 10 - 5;
            let value = Math.round(baseValue + variation);

            value = Math.max(0, Math.min(100, value));

            history.push({
                date: date.toISOString().split('T')[0],
                value: value
            });
        }

        return history;
    }

    debounce(func, delay) {
        let timeout;
        return (...args) => {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), delay);
        };
    }
}

// Portfolio Management
class PortfolioManager {
    constructor() {
        if (window.portfolioManagerInstance) {
            return window.portfolioManagerInstance;
        }

        this.portfolio = JSON.parse(localStorage.getItem('portfolio')) || {};
        this.transactions = JSON.parse(localStorage.getItem('transactions')) || [];
        this.prices = {};
        this.charts = {};
        this.selectedCoin = null;

        setTimeout(() => {
            this.initializeUI();
            this.setupEventListeners();
            this.setupTransactionFilters();
            this.initializeCharts();
            this.refreshPrices();

            setInterval(() => {
                this.refreshPrices();
            }, 60000);
        }, 100);

        window.portfolioManagerInstance = this;
    }

    initializeUI() {
        const modal = document.getElementById('addAssetModal');
        const addAssetBtn = document.getElementById('addAssetBtn');
        const closeModal = document.querySelector('.close-modal');

        if (addAssetBtn && modal && closeModal) {
            addAssetBtn.onclick = () => modal.style.display = 'block';
            closeModal.onclick = () => modal.style.display = 'none';
            window.onclick = (e) => {
                if (e.target === modal) modal.style.display = 'none';
            };
        }

        const importBtn = document.getElementById('importBtn');
        const exportBtn = document.getElementById('exportBtn');
        const refreshBtn = document.getElementById('refreshBtn');

        if (importBtn) importBtn.onclick = () => this.importCSV();
        if (exportBtn) exportBtn.onclick = () => this.exportCSV();
        if (refreshBtn) refreshBtn.onclick = () => this.refreshPrices();
    }

    initializeCharts() {
        if (this.charts.distribution) {
            this.charts.distribution.destroy();
        }
        if (this.charts.performance) {
            this.charts.performance.destroy();
        }

        // Chart.js global dark theme defaults
        if (typeof Chart !== 'undefined') {
            Chart.defaults.color = '#848E9C';
            Chart.defaults.borderColor = '#2B3139';
        }

        const distributionCanvas = document.getElementById('portfolioDistribution');
        const performanceCanvas = document.getElementById('performanceChart');

        if (distributionCanvas) {
            const distributionCtx = distributionCanvas.getContext('2d');
            this.charts.distribution = new Chart(distributionCtx, {
                type: 'doughnut',
                data: {
                    labels: ['No assets yet'],
                    datasets: [{
                        data: [1],
                        backgroundColor: ['#2B3139'],
                        borderColor: ['#1E2328'],
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            position: 'right',
                            labels: { color: '#848E9C', font: { size: 11 } }
                        },
                        title: {
                            display: true,
                            text: 'Portfolio Distribution',
                            color: '#EAECEF',
                            font: { size: 13, weight: '600' }
                        }
                    }
                }
            });
        }

        if (performanceCanvas) {
            const performanceCtx = performanceCanvas.getContext('2d');
            this.charts.performance = new Chart(performanceCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Portfolio Value',
                        data: [],
                        borderColor: '#F0B90B',
                        backgroundColor: 'rgba(240,185,11,0.08)',
                        fill: true,
                        tension: 0.4,
                        pointRadius: 3,
                        pointBackgroundColor: '#F0B90B'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            labels: { color: '#848E9C', font: { size: 11 } }
                        },
                        title: {
                            display: true,
                            text: 'Portfolio Performance',
                            color: '#EAECEF',
                            font: { size: 13, weight: '600' }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return `Value: $${context.raw.toLocaleString()}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { color: '#2B3139' },
                            ticks: { color: '#848E9C', font: { size: 10 } }
                        },
                        y: {
                            beginAtZero: false,
                            grid: { color: '#2B3139' },
                            ticks: {
                                color: '#848E9C',
                                font: { size: 10 },
                                callback: function(value) {
                                    return '$' + value.toLocaleString();
                                }
                            }
                        }
                    }
                }
            });
        }
    }

    async searchCoin(query) {
        try {
            const data = await cpFetch(`https://api.coinpaprika.com/v1/search?q=${encodeURIComponent(query)}&c=currencies&limit=5`);
            return (data.currencies || []).map(a => ({
                id:     a.id,
                name:   a.name,
                symbol: a.symbol,
                thumb:  coinLogo(a.id)
            }));
        } catch (error) {
            console.error('Error searching coins:', error);
            return [];
        }
    }

    async refreshPrices() {
        try {
            const coins = Object.keys(this.portfolio);
            if (coins.length === 0) { this.prices = {}; this.updateUI(); return; }

            console.log('Refreshing prices...', new Date().toLocaleTimeString());

            // CoinPaprika: top 500 ticker tek seferde, sonra eşleştir
            // Bu, hem yeni paprika ID'leri (btc-bitcoin) hem eski (bitcoin) ile uyumlu
            const allTickers = await cpFetch('https://api.coinpaprika.com/v1/tickers?limit=500');

            this.prices = {};
            coins.forEach(coinId => {
                const lower = coinId.toLowerCase();
                const ticker = allTickers.find(t =>
                    t.id === coinId ||
                    t.id.endsWith('-' + lower) ||
                    t.id.replace(/^[a-z0-9]+-/, '') === lower ||
                    t.symbol.toLowerCase() === lower ||
                    t.name.toLowerCase() === lower
                );
                if (ticker?.quotes?.USD) {
                    this.prices[coinId] = {
                        usd: ticker.quotes.USD.price || 0,
                        usd_24h_change: ticker.quotes.USD.percent_change_24h || 0,
                        usd_7d_change:  ticker.quotes.USD.percent_change_7d  || 0,
                        last_updated: new Date().toISOString()
                    };
                }
            });

            this.saveToStorage();
            this.updateUI();
            console.log('Prices updated:', this.prices);

        } catch (error) {
            console.error('Error fetching prices:', error);
            const cachedPrices = localStorage.getItem('prices');
            if (cachedPrices) {
                try { this.prices = JSON.parse(cachedPrices); } catch(e) { this.prices = {}; }
                this.updateUI();
            }
        }
    }

    calculateTotalValue() {
        return Object.entries(this.portfolio).reduce((total, [coinId, amount]) => {
            const price = this.prices[coinId]?.usd || 0;
            return total + (price * amount);
        }, 0);
    }

updateUI() {
        const totalValue = this.calculateTotalValue();
        const totalValueElement = document.getElementById('totalPortfolioValue');
        if (totalValueElement) {
            totalValueElement.textContent = totalValue.toFixed(2);
        }

        // Best ve Worst Performer'ı hesapla
        let bestPerformer = { change: -Infinity };
        let worstPerformer = { change: Infinity };

        Object.entries(this.portfolio).forEach(([coinId, amount]) => {
            const price = this.prices[coinId]?.usd || 0;
            const change24h = this.prices[coinId]?.usd_24h_change || 0;

            if (change24h > bestPerformer.change && amount > 0) {
                bestPerformer = { coinId, change: change24h };
            }
            if (change24h < worstPerformer.change && amount > 0) {
                worstPerformer = { coinId, change: change24h };
            }
        });

        // Best/Worst Performer'ları güncelle
        const bestPerformerElement = document.getElementById('bestPerformer');
        const worstPerformerElement = document.getElementById('worstPerformer');

        if (bestPerformerElement && bestPerformer.coinId) {
            bestPerformerElement.textContent = `${bestPerformer.coinId} (${bestPerformer.change.toFixed(2)}%)`;
        }
        if (worstPerformerElement && worstPerformer.coinId) {
            worstPerformerElement.textContent = `${worstPerformer.coinId} (${worstPerformer.change.toFixed(2)}%)`;
        }

        const tableBody = document.getElementById('assetTableBody');
        if (tableBody) {
            tableBody.innerHTML = '';

            // Portföy boşsa tabloyu temizle
            if (Object.keys(this.portfolio).length === 0) {
                return;
            }

            Object.entries(this.portfolio).forEach(([coinId, amount]) => {
                if (amount <= 0) return; // Skip if amount is 0 or negative

                const price = this.prices[coinId]?.usd || 0;
                const value = price * amount;
                const change24h = this.prices[coinId]?.usd_24h_change || 0;
                const change7d = this.prices[coinId]?.usd_7d_change || 0;

                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${coinId}</td>
                    <td>$${price.toFixed(2)}</td>
                    <td>${amount}</td>
                    <td>$${value.toFixed(2)}</td>
                    <td class="${change24h >= 0 ? 'positive' : 'negative'}">${change24h.toFixed(2)}%</td>
                    <td class="${change7d >= 0 ? 'positive' : 'negative'}">${change7d.toFixed(2)}%</td>
                    <td>
                        <button onclick="portfolioManager.addMoreToAsset('${coinId}')" class="action-btn">Add Asset</button>
                        <button onclick="portfolioManager.deleteAsset('${coinId}')" class="action-btn">Remove Asset</button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        }

        this.updateTransactionHistory();
        this.updateCharts();
    }

    updateCharts() {
        if (!this.charts.distribution || !this.charts.performance) return;

        // Distribution Chart
        const distributionData = Object.entries(this.portfolio)
            .map(([coinId, amount]) => ({
                coinId,
                value: amount * (this.prices[coinId]?.usd || 0)
            }))
            .filter(d => d.value > 0);

        if (distributionData.length > 0) {
            const colors = ['#F0B90B','#0ECB81','#3B82F6','#F6465D','#8B5CF6','#EC4899','#14B8A6','#F59E0B'];
            this.charts.distribution.data.labels = distributionData.map(d => d.coinId);
            this.charts.distribution.data.datasets[0].data = distributionData.map(d => d.value);
            this.charts.distribution.data.datasets[0].backgroundColor = colors.slice(0, distributionData.length);
            this.charts.distribution.data.datasets[0].borderColor = colors.slice(0, distributionData.length).map(c => c + '88');
        } else {
            // No price data yet — show placeholder
            this.charts.distribution.data.labels = ['Loading...'];
            this.charts.distribution.data.datasets[0].data = [1];
            this.charts.distribution.data.datasets[0].backgroundColor = ['#2B3139'];
            this.charts.distribution.data.datasets[0].borderColor = ['#1E2328'];
        }
        this.charts.distribution.update();

        // Performance Chart
        const historicalData = this.calculateHistoricalPerformance();
        this.charts.performance.data.labels = historicalData.labels;
        this.charts.performance.data.datasets[0].data = historicalData.values;
        this.charts.performance.update();
    }

    calculateHistoricalPerformance() {
        // Tüm işlemleri tarih sırasına göre sırala
        const sortedTransactions = [...this.transactions].sort((a, b) =>
            new Date(a.date) - new Date(b.date)
        );

        if (sortedTransactions.length === 0) return { labels: [], values: [] };

        // İlk ve son işlem tarihlerini al
        const firstDate = new Date(sortedTransactions[0].date);
        const lastDate = new Date();

        const dates = [];
        const values = [];

        // Her gün için portföy değerini hesapla
        let currentDate = new Date(firstDate);
        while (currentDate <= lastDate) {
            const dateStr = currentDate.toISOString().split('T')[0];

            // Bu tarihe kadar olan işlemleri al
            const relevantTransactions = sortedTransactions.filter(t =>
                new Date(t.date) <= currentDate
            );

            // Portföy durumunu hesapla
            const portfolioState = {};
            relevantTransactions.forEach(t => {
                if (!portfolioState[t.coinId]) portfolioState[t.coinId] = 0;
                if (t.type === 'buy') portfolioState[t.coinId] += t.amount;
                else if (t.type === 'sell') portfolioState[t.coinId] -= t.amount;
            });

            // O günkü toplam değeri hesapla
            const totalValue = Object.entries(portfolioState).reduce((total, [coinId, amount]) => {
                const price = this.prices[coinId]?.usd || 0;
                if (price && amount > 0) {
                    return total + (price * amount);
                }
                return total;
            }, 0);

            // Sadece değer değişikliği olan günleri ekle
            if (values.length === 0 || values[values.length - 1] !== totalValue) {
                dates.push(dateStr);
                values.push(totalValue);
            }

            // Bir sonraki güne geç
            currentDate.setDate(currentDate.getDate() + 1);
        }

        // Son değeri ekle (bugünün değeri)
        const today = new Date().toISOString().split('T')[0];
        const currentValue = this.calculateTotalValue();
        if (values[values.length - 1] !== currentValue) {
            dates.push(today);
            values.push(currentValue);
        }

        return {
            labels: dates,
            values: values
        };
    }

    async addAsset(coinId, amount, purchasePrice, purchaseDate) {
        if (!coinId || !amount) return;

        this.portfolio[coinId] = (this.portfolio[coinId] || 0) + parseFloat(amount);
        this.transactions.push({
            type: 'buy',
            coinId,
            amount: parseFloat(amount),
            price: purchasePrice,
            date: purchaseDate || new Date().toISOString(),
            timestamp: Date.now()
        });

        this.saveToStorage();
        await this.refreshPrices();
    }

    async deleteAsset(coinId) {
        if (!confirm('Are you sure you want to delete this asset?')) return;

        try {
            // Silme işleminden önce son işlemi ekle
            const amount = this.portfolio[coinId];
            this.transactions.push({
                type: 'sell',
                coinId,
                amount,
                price: this.prices[coinId]?.usd,
                date: new Date().toISOString(),
                timestamp: Date.now()
            });

            // Portföyden varlığı kaldır
            delete this.portfolio[coinId];

            // localStorage'ı güncelle
            this.saveToStorage();

            // Fiyatları ve UI'ı güncelle
            await this.refreshPrices();
            this.updateUI();
            this.updateCharts();

            // Eğer portföyde hiç varlık kalmadıysa sıfırla
            if (Object.keys(this.portfolio).length === 0) {
                this.prices = {};
                document.getElementById('totalPortfolioValue').textContent = '0.00';
                document.getElementById('assetTableBody').innerHTML = '';

                // Grafikleri sıfırla
                if (this.charts.distribution) {
                    this.charts.distribution.data.labels = [];
                    this.charts.distribution.data.datasets[0].data = [];
                    this.charts.distribution.update();
                }

                if (this.charts.performance) {
                    this.charts.performance.data.labels = [];
                    this.charts.performance.data.datasets[0].data = [];
                    this.charts.performance.update();
                }
            }

            console.log('Asset deleted successfully:', coinId);
        } catch (error) {
            console.error('Error deleting asset:', error);
            alert('Error deleting asset. Please try again.');
        }
    }

    async addMoreToAsset(coinId) {
        const additionalAmount = prompt('Enter amount to add:', '0');
        if (additionalAmount === null) return;

        const amount = parseFloat(additionalAmount);
        if (isNaN(amount) || amount <= 0) {
            alert('Please enter a valid positive amount');
            return;
        }

        // Add the new amount to the existing amount
        this.portfolio[coinId] = (this.portfolio[coinId] || 0) + amount;

        // Add a new transaction
        this.transactions.push({
            type: 'buy',
            coinId,
            amount: amount,
            price: this.prices[coinId]?.usd,
            date: new Date().toISOString(),
            timestamp: Date.now()
        });

        // Save changes and refresh UI
        this.saveToStorage();
        await this.refreshPrices();
    }

    editAsset(coinId) {
        const amount = prompt('Enter new amount:', this.portfolio[coinId]);
        if (amount === null) return;

        const newAmount = parseFloat(amount);
        if (isNaN(newAmount) || newAmount < 0) {
            alert('Please enter a valid amount');
            return;
        }
        const difference = newAmount - this.portfolio[coinId];
        this.transactions.push({
            type: difference > 0 ? 'buy' : 'sell',
            coinId,
            amount: Math.abs(difference),
            price: this.prices[coinId]?.usd,
            date: new Date().toISOString(),
            timestamp: Date.now()
        });

        this.portfolio[coinId] = newAmount;
        this.saveToStorage();
        this.refreshPrices();
    }

    setupTransactionFilters() {
        const buttons = document.querySelectorAll('.tx-filter-btn');
        const list = document.getElementById('transactionList');
        if (!list) return;

        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                list.dataset.filter = btn.dataset.filter;
                this.updateTransactionHistory();
            });
        });
    }

    updateTransactionHistory() {
        const container = document.getElementById('transactionList');
        if (!container) return;

        const sorted = [...this.transactions].sort((a, b) =>
            (b.timestamp || new Date(b.date).getTime()) - (a.timestamp || new Date(a.date).getTime())
        );

        // Filter
        const activeFilter = container.dataset.filter || 'all';
        const filtered = activeFilter === 'all'
            ? sorted
            : sorted.filter(t => (t.type || '').toLowerCase() === activeFilter);

        // Empty state
        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="tx-empty">
                    <div class="tx-empty-icon">📋</div>
                    <div class="tx-empty-text">No transactions yet</div>
                    <div class="tx-empty-sub">${activeFilter === 'all' ? 'Add an asset to record your first transaction' : 'No ' + activeFilter + ' transactions found'}</div>
                </div>`;
            return;
        }

        // Render
        container.innerHTML = filtered.map((t, idx) => {
            const type = (t.type || 'buy').toLowerCase();
            const isBuy = type === 'buy';
            const isSell = type === 'sell';
            const isAvg = type === 'average' || type === 'avg';

            const coinName = this.formatCoinName(t.coinId);
            const symbol = this.extractSymbol(t.coinId);
            const amount = parseFloat(t.amount) || 0;
            const price = parseFloat(t.price) || 0;
            const total = amount * price;
            const relativeTime = this.formatRelativeTime(t.date || t.timestamp);
            const fullDate = new Date(t.date || t.timestamp).toLocaleString();

            const typeLabel = isBuy ? 'BUY' : isSell ? 'SELL' : 'AVG';
            const typeClass = isBuy ? 'buy' : isSell ? 'sell' : 'avg';
            const arrow = isBuy ? '↓' : isSell ? '↑' : '⟳';
            const amountPrefix = isBuy ? '+' : isSell ? '−' : '';

            return `
                <div class="tx-item">
                    <div class="tx-left">
                        <div class="tx-icon tx-icon-${typeClass}">${arrow}</div>
                        <div class="tx-info">
                            <div class="tx-row1">
                                <span class="tx-type tx-type-${typeClass}">${typeLabel}</span>
                                <span class="tx-coin">${coinName}</span>
                                <span class="tx-symbol">${symbol}</span>
                            </div>
                            <div class="tx-row2">
                                <span class="tx-date" title="${fullDate}">${relativeTime}</span>
                                <span class="tx-sep">·</span>
                                <span class="tx-price">@ $${this.formatPrice(price)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="tx-right">
                        <div class="tx-amount tx-amount-${typeClass}">${amountPrefix}${this.formatAmount(amount)} ${symbol}</div>
                        <div class="tx-total">$${this.formatPrice(total)}</div>
                    </div>
                </div>`;
        }).join('');
    }

    // Helper: relative time formatting
    formatRelativeTime(dateInput) {
        if (!dateInput) return 'unknown';
        const date = typeof dateInput === 'number' ? new Date(dateInput) : new Date(dateInput);
        const diff = Date.now() - date.getTime();
        const sec = Math.floor(diff / 1000);
        const min = Math.floor(sec / 60);
        const hr  = Math.floor(min / 60);
        const day = Math.floor(hr / 24);
        if (sec < 60)   return 'just now';
        if (min < 60)   return `${min} min ago`;
        if (hr < 24)    return `${hr} hour${hr === 1 ? '' : 's'} ago`;
        if (day < 30)   return `${day} day${day === 1 ? '' : 's'} ago`;
        return date.toLocaleDateString();
    }

    // Helper: prettify coin name
    formatCoinName(coinId) {
        if (!coinId) return 'Unknown';
        // CoinPaprika format "btc-bitcoin" → "Bitcoin"
        if (coinId.includes('-')) {
            const parts = coinId.split('-');
            const name = parts.slice(1).join(' ');
            return name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        }
        return coinId.charAt(0).toUpperCase() + coinId.slice(1);
    }

    // Helper: extract symbol
    extractSymbol(coinId) {
        if (!coinId) return '';
        if (coinId.includes('-')) {
            return coinId.split('-')[0].toUpperCase();
        }
        return coinId.toUpperCase().substring(0, 5);
    }

    // Helper: format price with appropriate decimals
    formatPrice(value) {
        if (!value || isNaN(value)) return '0.00';
        if (value >= 1000) return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (value >= 1)    return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
        return value.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 8 });
    }

    // Helper: format amount
    formatAmount(value) {
        if (!value || isNaN(value)) return '0';
        if (value >= 1)    return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
        return value.toLocaleString(undefined, { maximumFractionDigits: 8 });
    }

    importCSV() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.csv';

        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (event) => {
                const csv = event.target.result;
                const lines = csv.split('\n');

                // Skip header row
                for (let i = 1; i < lines.length; i++) {
                    const [coinId, amount] = lines[i].split(',');
                    if (coinId && amount) {
                        await this.addAsset(coinId.trim(), parseFloat(amount));
                    }
                }
            };
            reader.readAsText(file);
        };

        input.click();
    }

    exportCSV() {
        const csvContent = 'Coin ID,Amount\n' +
            Object.entries(this.portfolio)
                .map(([coinId, amount]) => `${coinId},${amount}`)
                .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'portfolio_export.csv';
        a.click();
        window.URL.revokeObjectURL(url);
    }

    saveToStorage() {
        localStorage.setItem('portfolio', JSON.stringify(this.portfolio));
        localStorage.setItem('transactions', JSON.stringify(this.transactions));
        localStorage.setItem('prices', JSON.stringify(this.prices));       // Fiyatları da kaydedelim
        localStorage.setItem('lastUpdate', new Date().toISOString());     // Son güncelleme zamanını kaydedelim
    }

    setupEventListeners() {
        const searchInput = document.getElementById('coinSearch');
        const searchResults = document.getElementById('searchResults');
        const addAssetForm = document.getElementById('addAssetForm');

        if (!searchInput || !searchResults || !addAssetForm) {
            console.error('Required elements not found');
            return;
        }

        // Coin arama işlevselliği
        searchInput.addEventListener('input', async (e) => {
            const query = e.target.value;
            if (query.length < 2) {
                searchResults.innerHTML = '';
                return;
            }

            try {
                // Eğer selectedCoin zaten ayarlanmışsa, MarketOverview'dan gelmiş olabilir
                if (this.selectedCoin) {
                    // selectedCoin zaten ayarlanmışsa, arama yapmaya gerek yok
                    return;
                }

                const results = await this.searchCoin(query);
                searchResults.innerHTML = results.map(coin => `
                    <div class="search-result-item" data-id="${coin.id}" data-name="${coin.name}" data-symbol="${coin.symbol}">
                        <img src="${coin.thumb}" alt="${coin.name}">
                        <span>${coin.name} (${coin.symbol.toUpperCase()})</span>
                    </div>
                `).join('');

                searchResults.querySelectorAll('.search-result-item').forEach(item => {
                    item.onclick = () => {
                        this.selectedCoin = {
                            id: item.dataset.id,
                            name: item.dataset.name,
                            symbol: item.dataset.symbol
                        };
                        searchInput.value = `${item.dataset.name} (${item.dataset.symbol.toUpperCase()})`;
                        searchResults.innerHTML = '';
                    };
                });
            } catch (error) {
                console.error('Error searching coins:', error);
                searchResults.innerHTML = '<div class="search-result-item">Error searching coins</div>';
            }
        });

        // Form submit olayı
        addAssetForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const amount = document.getElementById('assetAmount')?.value;
            const purchasePrice = document.getElementById('purchasePrice')?.value;
            const purchaseDate = document.getElementById('purchaseDate')?.value;

            if (!this.selectedCoin?.id || !amount) {
                alert('Please select a coin and enter an amount');
                return;
            }

            try {
                await this.addAsset(
                    this.selectedCoin.id,
                    parseFloat(amount),
                    purchasePrice ? parseFloat(purchasePrice) : null,
                    purchaseDate || new Date().toISOString()
                );

                e.target.reset();
                this.selectedCoin = null;

                const modal = document.getElementById('addAssetModal');
                if (modal) modal.style.display = 'none';

                await this.refreshPrices();
            } catch (error) {
                console.error('Error adding asset:', error);
                alert('Error adding asset. Please try again.');
            }
        });
    }
}

// ============================================================================
// CRYPTO TOOLS MODULE (Enhanced with Gas Tracker & Contract Security Scanner)
// ============================================================================

class CryptoTools {
    constructor() {
        this.gasPrices = {};
        this.tokenPrices = { eth: 2500, bnb: 600, matic: 0.5, sol: 170 };
        this.charts = {};

        this.initializeTabNavigation();
        this.initializeGasTracker();
        this.initializeILCalculator();
        this.initializeDCACalculator();
        this.initializePnLCalculator();
        this.initializeSecurityScanner(); // Aktivasyon fonksiyonu eklendi
    }

    // Sekme Geçiş Navigasyonu
    initializeTabNavigation() {
        const tabs = document.querySelectorAll('.tool-tab');
        const panels = document.querySelectorAll('.tool-panel');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTool = tab.dataset.tool;

                // Aktif sekmeyi güncelle
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Aktif paneli güncelle
                panels.forEach(panel => {
                    panel.classList.remove('active');
                    if (panel.id === targetTool) {
                        panel.classList.add('active');
                    }
                });
            });
        });
    }

    // ==========================================
    // GAS FEE TRACKER (DOM Bağlantıları Aktifleştirildi)
    // ==========================================

    async initializeGasTracker() {
        await this.fetchTokenPrices();
        await this.fetchAllGasPrices();

        // Yenileme butonu tetikleyicisi
        const refreshBtn = document.getElementById('refresh-gas');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.fetchAllGasPrices());
        }

        // Her 30 saniyede bir otomatik yenileme
        setInterval(() => this.fetchAllGasPrices(), 30000);
    }

    async fetchTokenPrices() {
        try {
            // CoinPaprika ID'leri
            const [ethD, bnbD, polD, solD] = await Promise.all([
                cpFetch('https://api.coinpaprika.com/v1/tickers/eth-ethereum').catch(() => null),
                cpFetch('https://api.coinpaprika.com/v1/tickers/bnb-binance-coin').catch(() => null),
                cpFetch('https://api.coinpaprika.com/v1/tickers/pol-polygon-ecosystem-token').catch(() => null),
                cpFetch('https://api.coinpaprika.com/v1/tickers/sol-solana').catch(() => null)
            ]);
            this.tokenPrices = {
                eth:   ethD?.quotes?.USD?.price || 2500,
                bnb:   bnbD?.quotes?.USD?.price || 600,
                matic: polD?.quotes?.USD?.price || 0.5,
                sol:   solD?.quotes?.USD?.price || 170
            };
        } catch (error) {
            console.error('Error fetching token prices:', error);
            this.tokenPrices = { eth: 2500, bnb: 600, matic: 0.5, sol: 170 };
        }
    }

    async fetchAllGasPrices() {
        const networks = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base', 'solana'];

        for (const network of networks) {
            await this.fetchGasPrice(network);
        }

        this.updateLastRefreshTime();
    }

    async fetchGasPrice(network) {
        const statusEl = document.getElementById(`${network === 'ethereum' ? 'eth' : network}-status`);

        try {
            let gasData;

            switch (network) {
                case 'ethereum':
                    gasData = await this.fetchEthereumGas();
                    break;
                case 'bsc':
                    gasData = await this.fetchBSCGas();
                    break;
                case 'polygon':
                    gasData = await this.fetchPolygonGas();
                    break;
                case 'arbitrum':
                    gasData = await this.fetchArbitrumGas();
                    break;
                case 'base':
                    gasData = await this.fetchBaseGas();
                    break;
                case 'solana':
                    gasData = await this.fetchSolanaFee();
                    break;
            }

            this.updateGasUI(network, gasData);
            if (statusEl) statusEl.style.color = 'var(--secondary-color)';

        } catch (error) {
            console.error(`Error fetching ${network} gas:`, error);
            if (statusEl) statusEl.style.color = '#ef4444';
            this.updateGasUI(network, this.getDefaultGasData(network));
        }
    }

    async fetchEthereumGas() {
        // Etherscan (key'siz, rate-limited ama çalışır)
        try {
            const r = await fetch('https://api.etherscan.io/api?module=gastracker&action=gasoracle');
            const d = await r.json();
            if (d.status === '1') {
                return {
                    slow:     parseFloat(d.result.SafeGasPrice),
                    standard: parseFloat(d.result.ProposeGasPrice),
                    fast:     parseFloat(d.result.FastGasPrice)
                };
            }
        } catch (e) {}
        // Fallback: makul sabit değerler (beaconcha.in CORS engelliyor)
        return { slow: 8, standard: 12, fast: 18 };
    }

    async fetchBSCGas() {
        try {
            const r = await fetch('https://api.bscscan.com/api?module=gastracker&action=gasoracle');
            const d = await r.json();
            if (d.status === '1') {
                return {
                    slow:     parseFloat(d.result.SafeGasPrice),
                    standard: parseFloat(d.result.ProposeGasPrice),
                    fast:     parseFloat(d.result.FastGasPrice)
                };
            }
        } catch (e) {}
        return { slow: 1, standard: 3, fast: 5 };
    }

    async fetchPolygonGas() {
        try {
            const r = await fetch('https://gasstation.polygon.technology/v2');
            const d = await r.json();
            const safe = d.safeLow?.maxFee ?? d.safeLow ?? 30;
            const std  = d.standard?.maxFee ?? d.standard ?? 50;
            const fast = d.fast?.maxFee    ?? d.fast    ?? 80;
            return {
                slow:     Math.round(safe),
                standard: Math.round(std),
                fast:     Math.round(fast)
            };
        } catch (e) {}
        return { slow: 30, standard: 50, fast: 80 };
    }

    async fetchArbitrumGas() {
        try {
            const r = await fetch('https://api.arbiscan.io/api?module=gastracker&action=gasoracle');
            const d = await r.json();
            if (d.status === '1') {
                return {
                    slow:     parseFloat(d.result.SafeGasPrice),
                    standard: parseFloat(d.result.ProposeGasPrice),
                    fast:     parseFloat(d.result.FastGasPrice)
                };
            }
        } catch (e) {}
        return { slow: 0.01, standard: 0.05, fast: 0.1 };
    }

    async fetchBaseGas() {
        try {
            const r = await fetch('https://api.basescan.org/api?module=gastracker&action=gasoracle');
            const d = await r.json();
            if (d.status === '1') {
                return {
                    slow:     parseFloat(d.result.SafeGasPrice),
                    standard: parseFloat(d.result.ProposeGasPrice),
                    fast:     parseFloat(d.result.FastGasPrice)
                };
            }
        } catch (e) {}
        return { slow: 0.001, standard: 0.003, fast: 0.008 };
    }

    async fetchSolanaFee() {
        // Tüm public Solana RPC'leri browser CORS engelliyor.
        // Solana base fee sabittir (5000 lamport = 0.000005 SOL), priority fee tipik değer.
        return { base: 0.000005, priority: 0.000025 };
    }

    getDefaultGasData(network) {
        const defaults = {
            ethereum: { slow: 15, standard: 20, fast: 30 },
            bsc: { slow: 3, standard: 5, fast: 7 },
            polygon: { slow: 30, standard: 50, fast: 100 },
            arbitrum: { slow: 0.01, standard: 0.1, fast: 0.25 },
            base: { slow: 0.001, standard: 0.005, fast: 0.01 },
            solana: { base: 0.000005, priority: 0.00001 }
        };
        return defaults[network] || { slow: 10, standard: 20, fast: 30 };
    }

    updateGasUI(network, gasData) {
        const prefix = network === 'ethereum' ? 'eth' : network;

        if (network === 'solana') {
            const baseEl = document.getElementById('solana-base');
            const priorityEl = document.getElementById('solana-priority');
            const costEl = document.getElementById('solana-transfer-cost');

            if (baseEl) baseEl.textContent = `${gasData.base} SOL`;
            if (priorityEl) priorityEl.textContent = `${gasData.priority} SOL`;
            if (costEl) {
                const cost = (gasData.base + gasData.priority) * this.tokenPrices.sol;
                costEl.textContent = `$${cost.toFixed(4)}`;
            }
        } else {
            const slowEl = document.getElementById(`${prefix}-slow`);
            const standardEl = document.getElementById(`${prefix}-standard`);
            const fastEl = document.getElementById(`${prefix}-fast`);
            const costEl = document.getElementById(`${prefix}-transfer-cost`);

            if (slowEl) slowEl.textContent = `${gasData.slow} Gwei`;
            if (standardEl) standardEl.textContent = `${gasData.standard} Gwei`;
            if (fastEl) fastEl.textContent = `${gasData.fast} Gwei`;

            if (costEl) {
                const transferCost = this.calculateTransferCost(network, gasData.standard);
                costEl.textContent = `$${transferCost.toFixed(4)}`;
            }
        }
    }

    calculateTransferCost(network, gasPrice) {
        const gasLimit = 21000; 
        const gweiToEth = 1e-9;

        switch (network) {
            case 'ethereum':
            case 'arbitrum':
            case 'base':
                return gasLimit * gasPrice * gweiToEth * this.tokenPrices.eth;
            case 'bsc':
                return gasLimit * gasPrice * gweiToEth * this.tokenPrices.bnb;
            case 'polygon':
                return gasLimit * gasPrice * gweiToEth * this.tokenPrices.matic;
            default:
                return 0;
        }
    }

    updateLastRefreshTime() {
        const el = document.getElementById('gas-last-update');
        if (el) {
            const now = new Date();
            el.textContent = `Last updated: ${now.toLocaleTimeString()}`;
        }
    }

    // ==========================================
    // IMPERMANENT LOSS CALCULATOR
    // ==========================================

    initializeILCalculator() {
        const calcBtn = document.getElementById('calculate-il');
        if (calcBtn) {
            calcBtn.addEventListener('click', () => this.calculateIL());
        }
    }

    calculateIL() {
        const initialPrice = parseFloat(document.getElementById('il-initial-price').value);
        const currentPrice = parseFloat(document.getElementById('il-current-price').value);
        const investment = parseFloat(document.getElementById('il-investment').value);

        if (!initialPrice || !currentPrice || !investment) {
            alert('Please fill in all fields');
            return;
        }

        const priceRatio = currentPrice / initialPrice;
        const ilPercentage = (2 * Math.sqrt(priceRatio) / (1 + priceRatio) - 1) * 100;

        const halfInvestment = investment / 2;
        const initialTokenA = halfInvestment / initialPrice;
        const initialTokenB = halfInvestment;

        const hodlValue = (initialTokenA * currentPrice) + initialTokenB;
        const lpValue = hodlValue * (1 + ilPercentage / 100);
        const ilUsd = hodlValue - lpValue;
        const priceChange = ((currentPrice - initialPrice) / initialPrice) * 100;

        document.getElementById('il-price-change').textContent = `${priceChange.toFixed(2)}%`;
        document.getElementById('il-percentage').textContent = `${ilPercentage.toFixed(2)}%`;
        document.getElementById('il-percentage').className = `result-value highlight ${ilPercentage < 0 ? 'negative' : ''}`;
        document.getElementById('il-usd').textContent = `$${Math.abs(ilUsd).toFixed(2)}`;
        document.getElementById('il-hodl-value').textContent = `$${hodlValue.toFixed(2)}`;
        document.getElementById('il-lp-value').textContent = `$${lpValue.toFixed(2)}`;

        this.drawILChart();
    }

    drawILChart() {
        const ctx = document.getElementById('il-chart');
        if (!ctx) return;

        if (this.charts.il) {
            this.charts.il.destroy();
        }

        const labels = [];
        const ilData = [];

        for (let ratio = 0.1; ratio <= 5; ratio += 0.1) {
            labels.push(ratio.toFixed(1) + 'x');
            const il = (2 * Math.sqrt(ratio) / (1 + ratio) - 1) * 100;
            ilData.push(Math.abs(il));
        }

        this.charts.il = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Impermanent Loss %',
                    data: ilData,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#94a3b8' } }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Price Ratio', color: '#94a3b8' },
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    },
                    y: {
                        title: { display: true, text: 'IL %', color: '#94a3b8' },
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    }
                }
            }
        });
    }

    // ==========================================
    // DCA CALCULATOR
    // ==========================================

    initializeDCACalculator() {
        const calcBtn = document.getElementById('calculate-dca');
        if (calcBtn) {
            calcBtn.addEventListener('click', () => this.calculateDCA());
        }
    }

    calculateDCA() {
        const investmentPerPeriod = parseFloat(document.getElementById('dca-investment').value);
        const frequency = document.getElementById('dca-frequency').value;
        const durationMonths = parseInt(document.getElementById('dca-duration').value);
        const expectedReturn = parseFloat(document.getElementById('dca-expected-return').value);

        if (!investmentPerPeriod || !durationMonths) {
            alert('Please fill in all fields');
            return;
        }

        let purchasesPerMonth;
        switch (frequency) {
            case 'daily': purchasesPerMonth = 30; break;
            case 'weekly': purchasesPerMonth = 4; break;
            case 'biweekly': purchasesPerMonth = 2; break;
            case 'monthly': purchasesPerMonth = 1; break;
        }

        const totalPurchases = purchasesPerMonth * durationMonths;
        const totalInvested = investmentPerPeriod * totalPurchases;

        const monthlyReturn = expectedReturn / 100 / 12;
        let projectedValue = 0;

        const monthlyData = [];
        const investedData = [];
        let runningInvested = 0;

        for (let month = 1; month <= durationMonths; month++) {
            const monthlyInvestment = investmentPerPeriod * purchasesPerMonth;
            runningInvested += monthlyInvestment;

            projectedValue = (projectedValue + monthlyInvestment / 2) * (1 + monthlyReturn) + monthlyInvestment / 2;

            monthlyData.push(projectedValue);
            investedData.push(runningInvested);
        }

        const profit = projectedValue - totalInvested;
        const roi = (profit / totalInvested) * 100;

        document.getElementById('dca-total-invested').textContent = `$${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-projected-value').textContent = `$${projectedValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-profit').textContent = `$${profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-profit').className = `result-value ${profit >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('dca-roi').textContent = `${roi.toFixed(2)}%`;
        document.getElementById('dca-roi').className = `result-value ${roi >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('dca-purchases').textContent = totalPurchases;

        this.drawDCAChart(durationMonths, monthlyData, investedData);
    }

    drawDCAChart(months, projectedData, investedData) {
        const ctx = document.getElementById('dca-chart');
        if (!ctx) return;

        if (this.charts.dca) {
            this.charts.dca.destroy();
        }

        const labels = Array.from({ length: months }, (_, i) => `Month ${i + 1}`);

        this.charts.dca = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Projected Value',
                        data: projectedData,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4
                    },
                    {
                        label: 'Total Invested',
                        data: investedData,
                        borderColor: '#3b82f6',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        fill: true,
                        tension: 0.4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#94a3b8' } }
                },
                scales: {
                    x: {
                        ticks: { color: '#94a3b8', maxRotation: 45 },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    },
                    y: {
                        ticks: {
                            color: '#94a3b8',
                            callback: value => '$' + value.toLocaleString()
                        },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    }
                }
            }
        });
    }

    // ==========================================
    // PROFIT/LOSS CALCULATOR
    // ==========================================

    initializePnLCalculator() {
        const calcBtn = document.getElementById('calculate-pnl');
        if (calcBtn) {
            calcBtn.addEventListener('click', () => this.calculatePnL());
        }

        const investmentInput = document.getElementById('pnl-investment');
        const quantityInput = document.getElementById('pnl-quantity');
        const buyPriceInput = document.getElementById('pnl-buy-price');

        if (investmentInput && buyPriceInput) {
            investmentInput.addEventListener('input', () => {
                const investment = parseFloat(investmentInput.value);
                const buyPrice = parseFloat(buyPriceInput.value);
                if (investment && buyPrice) {
                    quantityInput.value = (investment / buyPrice).toFixed(8);
                }
            });
        }
    }

    calculatePnL() {
        const buyPrice = parseFloat(document.getElementById('pnl-buy-price').value);
        const sellPrice = parseFloat(document.getElementById('pnl-sell-price').value);
        let quantity = parseFloat(document.getElementById('pnl-quantity').value);
        const investment = parseFloat(document.getElementById('pnl-investment').value);
        const feePercent = parseFloat(document.getElementById('pnl-fee').value) || 0;

        if (!buyPrice || !sellPrice) {
            alert('Please enter buy and sell prices');
            return;
        }

        if (!quantity && investment) {
            quantity = investment / buyPrice;
        }

        if (!quantity) {
            alert('Please enter quantity or investment amount');
            return;
        }

        const grossCost = buyPrice * quantity;
        const buyFee = grossCost * (feePercent / 100);
        const totalCost = grossCost + buyFee;

        const grossRevenue = sellPrice * quantity;
        const sellFee = grossRevenue * (feePercent / 100);
        const netRevenue = grossRevenue - sellFee;

        const totalFees = buyFee + sellFee;
        const profitLoss = netRevenue - totalCost;
        const roi = (profitLoss / totalCost) * 100;

        const breakeven = (totalCost / quantity) * (1 + feePercent / 100);
        const target2x = breakeven * 2;
        const target5x = breakeven * 5;
        const target10x = breakeven * 10;

        document.getElementById('pnl-total-cost').textContent = `$${totalCost.toFixed(2)}`;
        document.getElementById('pnl-revenue').textContent = `$${netRevenue.toFixed(2)}`;

        const pnlResult = document.getElementById('pnl-result');
        pnlResult.textContent = `${profitLoss >= 0 ? '+' : ''}$${profitLoss.toFixed(2)}`;
        pnlResult.className = `result-value highlight ${profitLoss >= 0 ? 'positive' : 'negative'}`;

        const roiEl = document.getElementById('pnl-roi');
        roiEl.textContent = `${roi >= 0 ? '+' : ''}${roi.toFixed(2)}%`;
        roiEl.className = `result-value ${roi >= 0 ? 'positive' : 'negative'}`;

        document.getElementById('pnl-fees-paid').textContent = `$${totalFees.toFixed(2)}`;
        document.getElementById('pnl-breakeven').textContent = `$${breakeven.toFixed(4)}`;
        document.getElementById('pnl-2x').textContent = `$${target2x.toFixed(4)}`;
        document.getElementById('pnl-5x').textContent = `$${target5x.toFixed(4)}`;
        document.getElementById('pnl-10x').textContent = `$${target10x.toFixed(4)}`;
    }

    // ==========================================
    // SMART CONTRACT SECURITY SCANNER (GoPlus API Entegrasyonu)
    // ==========================================
    initializeSecurityScanner() {
        const scanBtn = document.getElementById('run-security-scan');
        if (!scanBtn) return;

        scanBtn.addEventListener('click', async () => {
            const chainId = document.getElementById('scan-chain').value;
            const address = document.getElementById('scan-address').value.trim();
            const resultsBox = document.getElementById('security-scan-results');

            if (!address.startsWith('0x') || address.length !== 42) {
                alert('Please enter a valid EVM contract address!');
                return;
            }

            resultsBox.innerHTML = `<h4>Analyzing Contract...</h4><div class="loading-spinner"></div>`;

            try {
                const response = await fetch(`https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${address}`);
                const resData = await response.json();
                
                if (resData.code === 1 && resData.result[address.toLowerCase()]) {
                    const data = resData.result[address.toLowerCase()];
                    
                    const honeypot = data.is_honeypot === "1" ? "⚠️ Honeypot Risk!" : "✅ Safe";
                    const buyTax = data.buy_tax ? (parseFloat(data.buy_tax) * 100).toFixed(1) + '%' : '0%';
                    const sellTax = data.sell_tax ? (parseFloat(data.sell_tax) * 100).toFixed(1) + '%' : '0%';
                    const openSource = data.is_open_source === "1" ? "✅ Verified Source Code" : "⚠️ Unverified Code Structure";

                    resultsBox.innerHTML = `
                        <h4>Scan Findings</h4>
                        <div class="result-row"><span>Honeypot Check:</span><span class="result-value" style="color:${data.is_honeypot === "1" ? '#ef4444' : '#10b981'}">${honeypot}</span></div>
                        <div class="result-row"><span>Slippage Tax (Buy/Sell):</span><span class="result-value">${buyTax} / ${sellTax}</span></div>
                        <div class="result-row"><span>Contract Source:</span><span class="result-value">${openSource}</span></div>
                    `;
                } else {
                    resultsBox.innerHTML = `<h4>Scan Findings</h4><p style="color:#ef4444;">No metadata available for this contract on the chosen network.</p>`;
                }
            } catch (err) {
                resultsBox.innerHTML = `<h4>Scan Findings</h4><p style="color:#ef4444;">Scan API connection failed.</p>`;
            }
        });
    }
}

// Initialize Crypto Tools when DOM is ready
document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('crypto-tools')) {
        window.cryptoTools = new CryptoTools();
    }
});

// ============================================
// ADVANCED ANALYTICS CLASS
// ============================================

class AdvancedAnalytics {
    constructor() {
        this.config = {
            binanceBaseUrl: 'https://fapi.binance.com',
            symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'],
            refreshInterval: 60000, 
            oiHistoryLimit: 24
        };

        this.oiChart = null;
        this.liqChart = null;
        this.fundingData = [];
        this.oiHistory = [];
        this.liquidationData = [];

        this.initializeElements();
        this.initializeEventListeners();
        this.loadAllData();
        this.startAutoRefresh();
    }

    initializeElements() {
        this.fundingTableBody = document.getElementById('funding-table-body');
        this.fundingLastUpdate = document.getElementById('funding-last-update');
        this.refreshFundingBtn = document.getElementById('refresh-funding');

        this.oiSymbolSelect = document.getElementById('oi-symbol-select');
        this.currentOiEl = document.getElementById('current-oi');
        this.oiChangeEl = document.getElementById('oi-change');
        this.oiValueEl = document.getElementById('oi-value');
        this.oiChartCanvas = document.getElementById('oi-chart');
    }

    initializeEventListeners() {
        if (this.refreshFundingBtn) {
            this.refreshFundingBtn.addEventListener('click', () => {
                this.loadFundingRates();
            });
        }

        if (this.oiSymbolSelect) {
            this.oiSymbolSelect.addEventListener('change', () => {
                this.loadOpenInterest(this.oiSymbolSelect.value);
            });
        }
    }

    async loadAllData() {
        await Promise.all([
            this.loadFundingRates(),
            this.loadOpenInterest('BTCUSDT')
        ]);
    }

    startAutoRefresh() {
        setInterval(() => {
            this.loadAllData();
        }, this.config.refreshInterval);
    }

    // ==========================================
    // FUNDING RATES
    // ==========================================

    async loadFundingRates() {
        if (!this.fundingTableBody) return;

        try {
            if (this.refreshFundingBtn) {
                this.refreshFundingBtn.classList.add('loading');
            }

            const fundingPromises = this.config.symbols.map(symbol =>
                this.fetchFundingRate(symbol)
            );

            const results = await Promise.all(fundingPromises);
            this.fundingData = results.filter(r => r !== null);

            this.renderFundingTable();
            this.updateFundingTimestamp();

        } catch (error) {
            console.error('Error loading funding rates:', error);
            this.fundingTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">
                        <p>Error loading funding rates. Please try again.</p>
                    </td>
                </tr>
            `;
        } finally {
            if (this.refreshFundingBtn) {
                this.refreshFundingBtn.classList.remove('loading');
            }
        }
    }

    async fetchFundingRate(symbol) {
        try {
            const fundingResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/fundingRate?symbol=${symbol}&limit=2`
            );
            const fundingData = await fundingResponse.json();

            const markPriceResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/premiumIndex?symbol=${symbol}`
            );
            const markPriceData = await markPriceResponse.json();

            if (fundingData.length > 0 && markPriceData) {
                // Binance API eskiden yeniye sıralar — en son eleman current
                const currentRate  = parseFloat(fundingData[fundingData.length - 1].fundingRate);
                const previousRate = fundingData.length > 1
                    ? parseFloat(fundingData[fundingData.length - 2].fundingRate)
                    : currentRate;

                // Tahmin edilen rate: mark/index premium'dan hesaplanır
                const markPrice  = parseFloat(markPriceData.markPrice);
                const indexPrice = parseFloat(markPriceData.indexPrice);
                const interestRate = parseFloat(markPriceData.interestRate || 0.0001);
                const premium = indexPrice > 0 ? (markPrice - indexPrice) / indexPrice : 0;
                const predictedRate = Math.max(-0.0075, Math.min(0.0075, premium + interestRate));

                const nextFundingTime = parseInt(markPriceData.nextFundingTime);

                return {
                    symbol,
                    currentRate,
                    previousRate,
                    predictedRate,
                    nextFundingTime,
                    annualized: currentRate * 3 * 365 * 100
                };
            }
            return null;
        } catch (error) {
            console.error(`Error fetching funding rate for ${symbol}:`, error);
            return null;
        }
    }

    renderFundingTable() {
        if (!this.fundingTableBody || !this.fundingData.length) return;

        const symbolIcons = {
            'BTCUSDT': 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png',
            'ETHUSDT': 'https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png',
            'SOLUSDT': 'https://s2.coinmarketcap.com/static/img/coins/64x64/5426.png',
            'BNBUSDT': 'https://s2.coinmarketcap.com/static/img/coins/64x64/1839.png'
        };

        this.fundingTableBody.innerHTML = this.fundingData.map(data => {
            const rateClass = data.currentRate > 0.0001 ? 'funding-rate-positive' :
                data.currentRate < -0.0001 ? 'funding-rate-negative' : 'funding-rate-neutral';

            const timeToFunding = this.formatTimeToFunding(data.nextFundingTime);
            const trend = this.calculateTrend(data.currentRate, data.previousRate);

            return `
                <tr>
                    <td>
                        <div class="symbol-cell">
                            <img src="${symbolIcons[data.symbol] || ''}" alt="${data.symbol}">
                            ${data.symbol.replace('USDT', '')}
                        </div>
                    </td>
                    <td class="${rateClass}">${(data.currentRate * 100).toFixed(4)}%</td>
                    <td class="${rateClass}">${(data.predictedRate * 100).toFixed(4)}%</td>
                    <td>${timeToFunding}</td>
                    <td class="${rateClass}">${data.annualized.toFixed(2)}%</td>
                    <td>
                        <div class="funding-trend">
                            ${trend}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    formatTimeToFunding(timestamp) {
        const now = Date.now();
        const diff = timestamp - now;

        if (diff <= 0) return 'Now';

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        return `${hours}h ${minutes}m`;
    }

    calculateTrend(current, previous) {
        const recentRates = [previous, current];
        return recentRates.map((rate, i) => {
            const dotClass = rate > 0.0001 ? 'up' : rate < -0.0001 ? 'down' : 'neutral';
            return `<span class="dot ${dotClass}"></span>`;
        }).join('');
    }

    updateFundingTimestamp() {
        if (this.fundingLastUpdate) {
            const now = new Date();
            this.fundingLastUpdate.textContent = `Updated: ${now.toLocaleTimeString()}`;
        }
    }

    // ==========================================
    // OPEN INTEREST
    // ==========================================

    async loadOpenInterest(symbol) {
        try {
            const oiResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/openInterest?symbol=${symbol}`
            );
            const oiData = await oiResponse.json();

            const priceResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/ticker/price?symbol=${symbol}`
            );
            const priceData = await priceResponse.json();

            const historyResponse = await fetch(
                `${this.config.binanceBaseUrl}/futures/data/openInterestHist?symbol=${symbol}&period=1h&limit=${this.config.oiHistoryLimit}`
            );
            const historyData = await historyResponse.json();

            const currentOI = parseFloat(oiData.openInterest);
            const price = parseFloat(priceData.price);
            const oiValue = currentOI * price;

            let oiChange = 0;
            if (historyData.length > 1) {
                const oldestOI = parseFloat(historyData[0].sumOpenInterest);
                const latestOI = parseFloat(historyData[historyData.length - 1].sumOpenInterest);
                oiChange = ((latestOI - oldestOI) / oldestOI) * 100;
            }

            this.updateOIStats(currentOI, oiChange, oiValue, symbol);
            this.renderOIChart(historyData, symbol);

        } catch (error) {
            console.error('Error loading open interest:', error);
        }
    }

    updateOIStats(oi, change, value, symbol) {
        const unit = symbol.includes('BTC') ? 'BTC' : symbol.includes('ETH') ? 'ETH' : symbol.replace('USDT', '');

        if (this.currentOiEl) {
            this.currentOiEl.textContent = `${this.formatNumber(oi)} ${unit}`;
        }

        if (this.oiChangeEl) {
            const changeClass = change >= 0 ? 'positive-change' : 'negative-change';
            this.oiChangeEl.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
            this.oiChangeEl.className = `stat-value ${changeClass}`;
        }

        if (this.oiValueEl) {
            this.oiValueEl.textContent = this.formatLargeNumber(value);
        }
    }

    renderOIChart(historyData, symbol) {
        if (!this.oiChartCanvas) return;

        const ctx = this.oiChartCanvas.getContext('2d');

        if (this.oiChart) {
            this.oiChart.destroy();
        }

        const labels = historyData.map(item => {
            const date = new Date(item.timestamp);
            return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        });

        const values = historyData.map(item => parseFloat(item.sumOpenInterestValue) / 1e9); 

        this.oiChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Open Interest (Billion USD)',
                    data: values,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: function (context) {
                                return `OI: $${context.raw.toFixed(2)}B`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { maxTicksLimit: 6 }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: {
                            callback: function (value) {
                                return '$' + value.toFixed(1) + 'B';
                            }
                        }
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    }

    // ==========================================
    // UTILITY FUNCTIONS
    // ==========================================

    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(2) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(2) + 'K';
        }
        return num.toFixed(2);
    }

    formatLargeNumber(num) {
        if (num >= 1e12) {
            return '$' + (num / 1e12).toFixed(2) + 'T';
        } else if (num >= 1e9) {
            return '$' + (num / 1e9).toFixed(2) + 'B';
        } else if (num >= 1e6) {
            return '$' + (num / 1e6).toFixed(2) + 'M';
        } else if (num >= 1e3) {
            return '$' + (num / 1e3).toFixed(2) + 'K';
        }
        return '$' + num.toFixed(2);
    }
}

// ============================================
// ALTCOIN SEASON INDEX
// Binance klines — free, no key, CORS open
// ============================================
class AltcoinSeasonIndex {
    constructor() {
        // Top coins (Binance USDT pairs), stablecoins excluded
        this.coins = [
            'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'AVAX', 'DOGE', 'DOT', 'LINK', 'TRX',
            'LTC', 'BCH', 'ATOM', 'UNI', 'XLM', 'NEAR', 'ICP', 'FIL', 'APT', 'ARB',
            'OP', 'INJ', 'SUI', 'SEI', 'TIA', 'AAVE', 'RUNE', 'ALGO', 'VET', 'GRT',
            'FTM', 'SAND', 'MANA', 'AXS', 'EGLD', 'FLOW', 'XTZ', 'CHZ', 'ENA', 'ONDO'
        ];
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        await this.calculate();
        // 1 saatte bir yenile (90 günlük veri sık değişmez)
        this.refreshInterval = setInterval(() => this.calculate(), 60 * 60 * 1000);
    }

    async getPerformance(symbol) {
        try {
            const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}USDT&interval=1d&limit=90`;
            const data = await fetch(url).then(r => r.json());
            if (!Array.isArray(data) || data.length < 2) return null;
            const firstOpen = parseFloat(data[0][1]);   // 90 gün önceki open
            const lastClose = parseFloat(data[data.length - 1][4]); // bugünkü close
            if (!firstOpen || !lastClose) return null;
            return ((lastClose - firstOpen) / firstOpen) * 100;
        } catch (e) {
            return null;
        }
    }

    async calculate() {
        try {
            // BTC performansı
            const btcPerf = await this.getPerformance('BTC');
            if (btcPerf === null) { this.showError(); return; }

            // Tüm altcoin'lerin performansı (paralel, gruplar halinde)
            const results = await Promise.all(
                this.coins.map(sym => this.getPerformance(sym))
            );

            const valid = results.filter(p => p !== null);
            const outperformed = valid.filter(p => p > btcPerf).length;
            const total = valid.length;

            // Index = altcoin'lerin yüzde kaçı BTC'yi geçti
            const index = total > 0 ? Math.round((outperformed / total) * 100) : 50;

            this.render(index, outperformed, total, btcPerf);
        } catch (e) {
            console.error('AltcoinSeasonIndex error:', e);
            this.showError();
        }
    }

    render(index, outperformed, total, btcPerf) {
        const scoreEl = document.getElementById('alt-season-score');
        const statusEl = document.getElementById('alt-season-status');
        const markerEl = document.getElementById('alt-gauge-marker');
        const outperformEl = document.getElementById('alt-outperform');
        const btcPerfEl = document.getElementById('alt-btc-perf');
        const updateEl = document.getElementById('alt-season-update');

        if (scoreEl) scoreEl.textContent = index;

        let status, statusClass;
        if (index >= 75)      { status = '🚀 Altcoin Season'; statusClass = 'alt-season'; }
        else if (index <= 25) { status = '₿ Bitcoin Season';  statusClass = 'btc-season'; }
        else                  { status = '⚖️ Neutral';        statusClass = 'neutral'; }

        if (statusEl) {
            statusEl.textContent = status;
            statusEl.className = 'alt-season-status ' + statusClass;
        }

        if (markerEl) markerEl.style.left = index + '%';
        if (outperformEl) outperformEl.textContent = `${outperformed} / ${total}`;
        if (btcPerfEl) {
            const sign = btcPerf >= 0 ? '+' : '';
            btcPerfEl.textContent = `${sign}${btcPerf.toFixed(1)}%`;
            btcPerfEl.style.color = btcPerf >= 0 ? 'var(--green)' : 'var(--red)';
        }
        if (updateEl) updateEl.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }

    showError() {
        const statusEl = document.getElementById('alt-season-status');
        if (statusEl) {
            statusEl.textContent = 'Data temporarily unavailable';
            statusEl.className = 'alt-season-status neutral';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('altcoin-season')) {
        window.altcoinSeasonIndex = new AltcoinSeasonIndex();
    }
});

// ============================================
// CRYPTO NEWS FEED
// CryptoCompare news API — free, no key, CORS open
// ============================================
class CryptoNewsFeed {
    constructor() {

        this.allNews = [];
        this.activeCat = 'all';
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadNews();
        this.refreshInterval = setInterval(() => this.loadNews(), 15 * 60 * 1000);
    }

    bindEvents() {
        document.querySelectorAll('.news-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.news-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.activeCat = btn.dataset.cat;
                this.render();
            });
        });
        document.getElementById('news-refresh-btn')?.addEventListener('click', () => this.loadNews());
    }

async loadNews() {
    try {
        const r = await fetch('/api/crypto-news-rss?limit=40');
        const data = await r.json().catch(() => null);

        if (!r.ok) {
            console.error('[News] RSS API error:', data?.Message || data?.error || r.status);
            this.showError();
            return;
        }

        let newsArray = null;

        if (Array.isArray(data?.Data)) {
            newsArray = data.Data;
        } else if (Array.isArray(data)) {
            newsArray = data;
        }

        if (!newsArray || newsArray.length === 0) {
            console.error('[News] No RSS data. Message:', data?.Message || data?.error);
            this.showError();
            return;
        }

        this.allNews = newsArray;
        this.render();
    } catch (e) {
        console.error('CryptoNewsFeed RSS error:', e);
        this.showError();
    }
}
    showSetupMessage() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;
        grid.innerHTML = `
            <div class="news-empty">
                <div style="font-size:2rem;margin-bottom:0.5rem;opacity:0.4;">📰</div>
                <div style="font-weight:600;color:var(--text-primary);margin-bottom:0.5rem;">News feed needs a free API key</div>
                <div style="font-size:0.82rem;max-width:420px;margin:0 auto;line-height:1.5;">
                    Get a free CryptoCompare API key (100k requests/month) and add it to script.js.
                </div>
                <a href="https://www.cryptocompare.com/cryptopian/api-keys" target="_blank" rel="noopener"
                   style="display:inline-block;margin-top:1rem;padding:0.5rem 1.25rem;background:var(--yellow-dim);color:var(--yellow);border:1px solid rgba(240,185,11,0.3);border-radius:var(--radius-sm);text-decoration:none;font-size:0.82rem;font-weight:600;">
                    Get Free API Key →
                </a>
            </div>`;
    }

    filterNews() {
        if (this.activeCat === 'all') return this.allNews;
        return this.allNews.filter(n => {
            const cats = (n.categories || '').toUpperCase();
            if (this.activeCat === 'BTC') return cats.includes('BTC') || cats.includes('BITCOIN');
            if (this.activeCat === 'ETH') return cats.includes('ETH') || cats.includes('ETHEREUM');
            if (this.activeCat === 'Altcoin') return cats.includes('ALTCOIN') || cats.includes('ALT');
            if (this.activeCat === 'Trading') return cats.includes('TRADING') || cats.includes('MARKET');
            return true;
        });
    }

    render() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        const news = this.filterNews().slice(0, 24);

        if (news.length === 0) {
            grid.innerHTML = `<div class="news-empty">No news found in this category.</div>`;
            return;
        }

        grid.innerHTML = news.map(item => {
            const time = this.formatRelativeTime(item.published_on * 1000);
            const img = item.imageurl || 'https://images.cryptocompare.com/news/default/default.png';
            const title = this.escapeHtml(item.title || '');
            const source = this.escapeHtml(item.source_info?.name || item.source || 'Unknown');

            return `
                <a href="${item.url}" target="_blank" rel="noopener" class="news-card">
                    <img class="news-card-img" src="${img}" alt="" loading="lazy"
                         onerror="this.src='https://images.cryptocompare.com/news/default/default.png'">
                    <div class="news-card-body">
                        <div class="news-card-title">${title}</div>
                        <div class="news-card-meta">
                            <span class="news-card-source">${source}</span>
                            <span>${time}</span>
                        </div>
                    </div>
                </a>`;
        }).join('');
    }

    showError() {
        const grid = document.getElementById('news-grid');
        if (grid) {
            grid.innerHTML = `
                <div class="news-empty">
                    Failed to load news.
                    <button onclick="window.cryptoNewsFeed?.loadNews()">Retry</button>
                </div>`;
        }
    }

    formatRelativeTime(ts) {
        const diff = Date.now() - ts;
        const min = Math.floor(diff / 60000);
        const hr = Math.floor(min / 60);
        const day = Math.floor(hr / 24);
        if (min < 60) return `${min}m ago`;
        if (hr < 24) return `${hr}h ago`;
        return `${day}d ago`;
    }

    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('crypto-news')) {
        window.cryptoNewsFeed = new CryptoNewsFeed();
    }
});

// ============================================
// CRYPTO SCREENER (CoinPaprika data)
// ============================================
class CryptoScreener {
    constructor() {
        this.coins = [];
        this.filtered = [];
        this.sortKey = 'mcap';
        this.sortDir = 'desc';
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadCoins();
    }

    bindEvents() {
        document.getElementById('scr-apply')?.addEventListener('click', () => this.applyFilters());
        document.getElementById('scr-reset')?.addEventListener('click', () => this.reset());
        document.querySelectorAll('#screener-table th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const key = th.dataset.sort;
                if (this.sortKey === key) this.sortDir = this.sortDir === 'desc' ? 'asc' : 'desc';
                else { this.sortKey = key; this.sortDir = 'desc'; }
                this.render();
            });
        });
    }

    async loadCoins() {
        try {
            const data = await cpFetch('https://api.coinpaprika.com/v1/tickers?limit=250');
            this.coins = data.map(c => ({
                id: c.id, name: c.name, symbol: c.symbol, rank: c.rank,
                price: c.quotes?.USD?.price || 0,
                change1h: c.quotes?.USD?.percent_change_1h || 0,
                change24h: c.quotes?.USD?.percent_change_24h || 0,
                change7d: c.quotes?.USD?.percent_change_7d || 0,
                volume: c.quotes?.USD?.volume_24h || 0,
                mcap: c.quotes?.USD?.market_cap || 0
            })).filter(c => c.price > 0);
            this.filtered = [...this.coins];
            this.render();
        } catch (e) {
            console.error('Screener error:', e);
            const tbody = document.getElementById('screener-tbody');
            if (tbody) tbody.innerHTML = `<tr><td colspan="8" class="text-center" style="padding:2rem;color:var(--text-secondary)">Failed to load. <button onclick="window.cryptoScreener?.loadCoins()" style="background:transparent;border:1px solid var(--border);color:var(--text-secondary);padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer">Retry</button></td></tr>`;
        }
    }

    applyFilters() {
        const minP = parseFloat(document.getElementById('scr-min-price').value) || 0;
        const maxP = parseFloat(document.getElementById('scr-max-price').value) || Infinity;
        const minM = parseFloat(document.getElementById('scr-min-mcap').value) || 0;
        const minV = parseFloat(document.getElementById('scr-min-vol').value) || 0;
        const chg = document.getElementById('scr-change').value;

        this.filtered = this.coins.filter(c => {
            if (c.price < minP || c.price > maxP) return false;
            if (c.mcap < minM) return false;
            if (c.volume < minV) return false;
            if (chg === 'gainers' && c.change24h <= 0) return false;
            if (chg === 'losers' && c.change24h >= 0) return false;
            if (chg === 'big-gainers' && c.change24h < 10) return false;
            if (chg === 'big-losers' && c.change24h > -10) return false;
            return true;
        });
        this.render();
    }

    reset() {
        ['scr-min-price','scr-max-price','scr-min-mcap','scr-min-vol'].forEach(id => {
            const el = document.getElementById(id); if (el) el.value = '';
        });
        document.getElementById('scr-change').value = 'all';
        this.filtered = [...this.coins];
        this.render();
    }

    render() {
        const tbody = document.getElementById('screener-tbody');
        if (!tbody) return;

        const sorted = [...this.filtered].sort((a, b) => {
            const av = a[this.sortKey], bv = b[this.sortKey];
            return this.sortDir === 'desc' ? bv - av : av - bv;
        });
        const top = sorted.slice(0, 100);

        const info = document.getElementById('scr-result-info');
        if (info) info.textContent = `Showing ${top.length} of ${this.filtered.length} matching coins`;

        if (top.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center" style="padding:2rem;color:var(--text-secondary)">No coins match your filters</td></tr>`;
            return;
        }

        tbody.innerHTML = top.map(c => `
            <tr>
                <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace">${c.rank}</td>
                <td><div class="coin-cell">
                    <img src="${coinLogo(c.id)}" onerror="this.style.visibility='hidden'" alt="">
                    <span>${c.name}</span><span class="coin-cell-sym">${c.symbol}</span>
                </div></td>
                <td style="font-family:'JetBrains Mono',monospace">${this.fmtPrice(c.price)}</td>
                <td class="${c.change1h>=0?'positive-change':'negative-change'}">${c.change1h>=0?'+':''}${c.change1h.toFixed(2)}%</td>
                <td class="${c.change24h>=0?'positive-change':'negative-change'}">${c.change24h>=0?'+':''}${c.change24h.toFixed(2)}%</td>
                <td class="${c.change7d>=0?'positive-change':'negative-change'}">${c.change7d>=0?'+':''}${c.change7d.toFixed(2)}%</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${this.fmtBig(c.volume)}</td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:600">${this.fmtBig(c.mcap)}</td>
            </tr>`).join('');
    }

    fmtPrice(p) {
        if (p >= 1) return '$' + p.toLocaleString(undefined, {maximumFractionDigits: 2});
        return '$' + p.toLocaleString(undefined, {maximumFractionDigits: 6});
    }
    fmtBig(v) {
        if (!v) return '—';
        if (v >= 1e12) return '$' + (v/1e12).toFixed(2) + 'T';
        if (v >= 1e9) return '$' + (v/1e9).toFixed(2) + 'B';
        if (v >= 1e6) return '$' + (v/1e6).toFixed(2) + 'M';
        if (v >= 1e3) return '$' + (v/1e3).toFixed(2) + 'K';
        return '$' + v.toFixed(0);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('screener')) window.cryptoScreener = new CryptoScreener();
});

// ============================================
// WATCHLIST MANAGER (localStorage)
// ============================================
class WatchlistManager {
    constructor() {
        this.storageKey = 'nexus_watchlist';
        this.watchlist = this.load();
        this.allCoins = [];
        this.init();
    }

    load() {
        try { return JSON.parse(localStorage.getItem(this.storageKey)) || []; }
        catch { return []; }
    }
    save() { localStorage.setItem(this.storageKey, JSON.stringify(this.watchlist)); }

    async init() {
        this.bindSearch();
        await this.loadAllCoins();
        this.renderWatchlist();
    }

    async loadAllCoins() {
        try {
            const data = await cpFetch('https://api.coinpaprika.com/v1/tickers?limit=250');
            this.allCoins = data.map(c => ({
                id: c.id, name: c.name, symbol: c.symbol,
                price: c.quotes?.USD?.price || 0,
                change24h: c.quotes?.USD?.percent_change_24h || 0,
                change7d: c.quotes?.USD?.percent_change_7d || 0,
                mcap: c.quotes?.USD?.market_cap || 0
            }));
        } catch (e) { console.error('Watchlist load error:', e); }
    }

    bindSearch() {
        const input = document.getElementById('watchlist-search');
        const sugg = document.getElementById('watchlist-suggestions');
        if (!input || !sugg) return;

        input.addEventListener('input', () => {
            const q = input.value.trim().toLowerCase();
            if (q.length < 2) { sugg.classList.remove('open'); return; }
            const matches = this.allCoins.filter(c =>
                c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)
            ).slice(0, 8);
            if (matches.length === 0) { sugg.classList.remove('open'); return; }
            sugg.innerHTML = matches.map(c => `
                <div class="watchlist-sugg-item" data-id="${c.id}">
                    <img src="${coinLogo(c.id)}" onerror="this.style.visibility='hidden'" alt="">
                    <span>${c.name}</span><span class="coin-cell-sym">${c.symbol}</span>
                </div>`).join('');
            sugg.classList.add('open');
            sugg.querySelectorAll('.watchlist-sugg-item').forEach(item => {
                item.addEventListener('click', () => {
                    this.add(item.dataset.id);
                    input.value = ''; sugg.classList.remove('open');
                });
            });
        });

        document.addEventListener('click', (e) => {
            if (!input.contains(e.target) && !sugg.contains(e.target)) sugg.classList.remove('open');
        });
    }

    add(id) {
        if (!this.watchlist.includes(id)) { this.watchlist.push(id); this.save(); this.renderWatchlist(); }
    }
    remove(id) {
        this.watchlist = this.watchlist.filter(x => x !== id); this.save(); this.renderWatchlist();
    }

    renderWatchlist() {
        const tbody = document.getElementById('watchlist-tbody');
        if (!tbody) return;
        if (this.watchlist.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">⭐ Your watchlist is empty. Search above to add coins.</td></tr>`;
            return;
        }
        const coins = this.watchlist.map(id => this.allCoins.find(c => c.id === id)).filter(Boolean);
        tbody.innerHTML = coins.map(c => `
            <tr>
                <td><div class="coin-cell">
                    <img src="${coinLogo(c.id)}" onerror="this.style.visibility='hidden'" alt="">
                    <span>${c.name}</span><span class="coin-cell-sym">${c.symbol}</span>
                </div></td>
                <td style="font-family:'JetBrains Mono',monospace">${c.price>=1?'$'+c.price.toLocaleString(undefined,{maximumFractionDigits:2}):'$'+c.price.toLocaleString(undefined,{maximumFractionDigits:6})}</td>
                <td class="${c.change24h>=0?'positive-change':'negative-change'}">${c.change24h>=0?'+':''}${c.change24h.toFixed(2)}%</td>
                <td class="${c.change7d>=0?'positive-change':'negative-change'}">${c.change7d>=0?'+':''}${c.change7d.toFixed(2)}%</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${c.mcap>=1e9?'$'+(c.mcap/1e9).toFixed(2)+'B':'$'+(c.mcap/1e6).toFixed(2)+'M'}</td>
                <td><button class="watchlist-remove-btn" onclick="window.watchlistManager?.remove('${c.id}')">Remove</button></td>
            </tr>`).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('watchlist')) window.watchlistManager = new WatchlistManager();
});

// ============================================
// MARKET SENTIMENT (aggregates F&G + funding + L/S)
// ============================================
class MarketSentiment {
    constructor() { this.init(); }

    async init() {
        await this.load();
        this.refreshInterval = setInterval(() => this.load(), 5 * 60 * 1000);
    }

    async load() {
        const scores = [];

        // 1. Fear & Greed (0-100, higher = greedy = bullish)
        let fng = null;
        try {
            const r = await fetch('https://api.alternative.me/fng/');
            const d = await r.json();
            fng = parseInt(d.data[0].value);
            scores.push(fng);
            this.setComp('fng', fng, d.data[0].value_classification, (fng/100)*100, fng >= 50 ? 'var(--green)' : 'var(--red)');
        } catch (e) {}

        // 2. BTC Funding Rate (positive = longs pay = bullish bias)
        let fundScore = null;
        try {
            const r = await fetch('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT');
            const d = await r.json();
            const rate = parseFloat(d.lastFundingRate) * 100;
            // Map funding rate to 0-100: 0.01% neutral=50, higher=more bullish
            fundScore = Math.max(0, Math.min(100, 50 + rate * 2500));
            scores.push(fundScore);
            this.setComp('funding', rate.toFixed(4) + '%', rate >= 0 ? 'Longs pay shorts' : 'Shorts pay longs', fundScore, rate >= 0 ? 'var(--green)' : 'var(--red)');
        } catch (e) {}

        // 3. Long/Short Ratio BTC
        let lsScore = null;
        try {
            const r = await fetch('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=BTCUSDT&period=1h&limit=1');
            const d = await r.json();
            const ratio = parseFloat(d[0].longShortRatio);
            const longPct = (ratio / (1 + ratio)) * 100;
            lsScore = longPct;
            scores.push(lsScore);
            this.setComp('ls', ratio.toFixed(2), `${longPct.toFixed(1)}% long`, longPct, longPct >= 50 ? 'var(--green)' : 'var(--red)');
        } catch (e) {}

        // Combined score
        if (scores.length > 0) {
            const combined = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
            this.renderHero(combined);
        }
        const upd = document.getElementById('sentiment-update');
        if (upd) upd.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }

    setComp(key, value, note, barPct, color) {
        const v = document.getElementById('sent-' + key);
        const bar = document.getElementById('sent-' + key + '-bar');
        const n = document.getElementById('sent-' + key + '-note');
        if (v) { v.textContent = value; v.style.color = color; }
        if (bar) { bar.style.width = Math.max(0, Math.min(100, barPct)) + '%'; bar.style.background = color; }
        if (n) n.textContent = note;
    }

    renderHero(score) {
        const num = document.getElementById('sentiment-score');
        const label = document.getElementById('sentiment-label');
        const circle = document.getElementById('sentiment-circle');
        const headline = document.getElementById('sentiment-headline');
        const text = document.getElementById('sentiment-text');

        if (num) num.textContent = score;

        let mood, color, desc;
        if (score >= 75)      { mood = 'Extreme Greed'; color = '#0ECB81'; desc = 'Market is very bullish. Traders are greedy — historically a time for caution.'; }
        else if (score >= 55) { mood = 'Greed';         color = '#5fd39a'; desc = 'Positive sentiment dominates. Buyers are in control.'; }
        else if (score >= 45) { mood = 'Neutral';       color = '#F0B90B'; desc = 'Market is balanced between fear and greed. No strong directional bias.'; }
        else if (score >= 25) { mood = 'Fear';          color = '#f0826b'; desc = 'Caution in the market. Sellers have the upper hand.'; }
        else                  { mood = 'Extreme Fear';  color = '#F6465D'; desc = 'Market is very bearish. Historically, extreme fear can signal buying opportunities.'; }

        if (label) { label.textContent = mood; label.style.color = color; }
        if (circle) circle.style.borderColor = color;
        if (headline) { headline.textContent = mood; headline.style.color = color; }
        if (text) text.textContent = desc;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('sentiment')) window.marketSentiment = new MarketSentiment();
});

// ============================================
// LIQUIDATION TRACKER — UPGRADED REAL-TIME DASHBOARD
// ============================================
class LiquidationTracker {
    constructor() {
        this.ws = null;
        this.started = false;
        this.paused = false;
        this.pingInterval = null;
        this.reconnectTimer = null;
        this.renderTimer = null;

        this.liquidations = [];
        this.totalLong = 0;
        this.totalShort = 0;
        this.whaleCount = 0;
        this.largest = null;
        this.startedAt = Date.now();
        this.timeline = [];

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
                'OPUSDT', 'ARBUSDT', 'GALAUSDT', '1000PEPEUSDT',
                'SHIB1000USDT', 'ORDIUSDT', 'RENDERUSDT', 'WIFUSDT', 'ONDOUSDT'
            ],
            alts: [
                'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT',
                'LINKUSDT', 'DOTUSDT', 'NEARUSDT', 'WLDUSDT', 'TIAUSDT',
                'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT', 'OPUSDT',
                'ARBUSDT', 'ORDIUSDT', 'RENDERUSDT', 'ONDOUSDT', 'JUPUSDT'
            ],
            meme: [
                'DOGEUSDT', '1000PEPEUSDT', 'SHIB1000USDT', 'WIFUSDT',
                'BONKUSDT', 'FLOKIUSDT', 'MEMEUSDT', 'PEOPLEUSDT',
                'GALAUSDT', 'ORDIUSDT'
            ]
        };

        this.cacheElements();
        this.bindEvents();
        this.observeSection();

        window.testLiquidation = () => this.simulateLiquidation();
    }

    cacheElements() {
        this.els = {
            exchange: document.getElementById('liq-exchange'),
            symbolGroup: document.getElementById('liq-symbol-group'),
            minValue: document.getElementById('liq-min-value'),
            sideFilter: document.getElementById('liq-side-filter'),
            search: document.getElementById('liq-search'),
            whaleThreshold: document.getElementById('liq-whale-threshold'),

            startBtn: document.getElementById('liq-start-btn'),
            pauseBtn: document.getElementById('liq-pause-btn'),
            reconnectBtn: document.getElementById('liq-reconnect-btn'),
            resetBtn: document.getElementById('liq-reset-btn'),

            streamNote: document.getElementById('liq-stream-note'),
            lastUpdate: document.getElementById('liq-last-update'),
            total: document.getElementById('liq-total'),
            longs: document.getElementById('liq-longs'),
            shorts: document.getElementById('liq-shorts'),
            longShare: document.getElementById('liq-long-share'),
            shortShare: document.getElementById('liq-short-share'),
            pressure: document.getElementById('liq-pressure'),
            pressureNote: document.getElementById('liq-pressure-note'),
            pressureRatio: document.getElementById('liq-pressure-ratio'),
            longBar: document.getElementById('liq-long-bar'),
            shortBar: document.getElementById('liq-short-bar'),
            largest: document.getElementById('liq-largest'),
            largestSymbol: document.getElementById('liq-largest-symbol'),
            whales: document.getElementById('liq-whales'),
            whaleNote: document.getElementById('liq-whale-note'),
            rate: document.getElementById('liq-rate'),
            status: document.getElementById('liq-status'),
            symbolCount: document.getElementById('liq-symbol-count'),

            leaderboard: document.getElementById('liq-symbol-leaderboard'),
            insights: document.getElementById('liq-insights'),
            tbody: document.getElementById('liq-tbody'),
            chart: document.getElementById('liq-cumulative-chart')
        };

        this.cumulativeChart = null;
    }

    bindEvents() {
        this.els.startBtn?.addEventListener('click', () => this.connect());
        this.els.pauseBtn?.addEventListener('click', () => this.togglePause());
        this.els.reconnectBtn?.addEventListener('click', () => this.reconnect());
        this.els.resetBtn?.addEventListener('click', () => this.resetSession());

        this.els.exchange?.addEventListener('change', () => this.reconnect());
        this.els.symbolGroup?.addEventListener('change', () => this.reconnect());
        this.els.minValue?.addEventListener('change', () => this.render());
        this.els.sideFilter?.addEventListener('change', () => this.render());
        this.els.search?.addEventListener('input', () => this.render());
        this.els.whaleThreshold?.addEventListener('change', () => {
            this.recalculateWhales();
            this.render();
        });
    }

    observeSection() {
        const check = () => {
            const section = document.getElementById('liquidations');

            if (section && section.classList.contains('active') && !this.started) {
                this.connect();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'liquidations') {
                link.addEventListener('click', () => setTimeout(check, 120));
            }
        });

        setTimeout(check, 300);
    }

async connect() {
    if (this.started) return;

    this.started = true;
    this.paused = false;
    this.setStatus('connecting');

    const exchange = this.els.exchange?.value || 'binance';

    if (exchange === 'binance') {
        this.connectBinance();
        return;
    }

    let symbols = [];

    try {
        symbols = await this.getSymbols();
    } catch (error) {
        console.warn('[Liquidations] Could not fetch live symbols, using fallback:', error);
        symbols = this.getFallbackSymbols();
    }

    if (!symbols.length) {
        this.setStatus('dead');
        this.started = false;

        if (this.els.streamNote) {
            this.els.streamNote.textContent = 'No valid Bybit symbols found for this group.';
        }

        return;
    }

    if (this.els.symbolCount) {
        this.els.symbolCount.textContent = `Symbols: ${symbols.length}`;
    }

    if (this.els.streamNote) {
        this.els.streamNote.textContent = `Connecting to Bybit liquidation stream for ${symbols.length} active symbols...`;
    }

    try {
        this.ws = new WebSocket('wss://stream.bybit.com/v5/public/linear');

        this.ws.onopen = () => {
            this.setStatus('live');

            if (this.els.streamNote) {
                this.els.streamNote.textContent = 'Bybit liquidation stream is active. Waiting for events...';
            }

            this.subscribeInChunks(symbols);

            this.pingInterval = setInterval(() => {
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    this.ws.send(JSON.stringify({ op: 'ping' }));
                }
            }, 20000);
        };

        this.ws.onmessage = (event) => this.handleMessage(event);

        this.ws.onerror = (error) => {
            console.error('[Liquidations] Bybit WebSocket error:', error);
            this.setStatus('dead');

            if (this.els.streamNote) {
                this.els.streamNote.textContent = 'Bybit WebSocket error. Try reconnect.';
            }
        };

        this.ws.onclose = () => {
            this.handleClose();
        };
    } catch (error) {
        console.error('[Liquidations] WebSocket init error:', error);
        this.setStatus('dead');
        this.started = false;
    }
}
connectBinance() {
    if (this.els.symbolCount) {
        this.els.symbolCount.textContent = 'Symbols: All Binance USDT-M';
    }

    if (this.els.streamNote) {
        this.els.streamNote.textContent = 'Connecting to Binance Futures all-market liquidation stream...';
    }

    try {
        this.ws = new WebSocket('wss://fstream.binance.com/market/ws/!forceOrder@arr');

        this.ws.onopen = () => {
            this.setStatus('live');

            if (this.els.streamNote) {
                this.els.streamNote.textContent = 'Binance Futures all-market liquidation stream is active. Waiting for liquidation events...';
            }

            console.log('[Liquidations] Binance all-market liquidation stream connected');
        };

        this.ws.onmessage = (event) => this.handleMessage(event);

        this.ws.onerror = (error) => {
            console.error('[Liquidations] Binance WebSocket error:', error);
            this.setStatus('dead');

            if (this.els.streamNote) {
                this.els.streamNote.textContent = 'Binance WebSocket error. Try reconnect.';
            }
        };

        this.ws.onclose = () => {
            this.handleClose();
        };
    } catch (error) {
        console.error('[Liquidations] Binance WebSocket init error:', error);
        this.setStatus('dead');
        this.started = false;
    }
}
    subscribeInChunks(symbols) {
        const chunkSize = 10;

        for (let i = 0; i < symbols.length; i += chunkSize) {
            setTimeout(() => {
                if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

                const chunk = symbols.slice(i, i + chunkSize);
                const args = chunk.map((symbol) => `allLiquidation.${symbol}`);

                this.ws.send(JSON.stringify({
                    req_id: `liq_pack_${i / chunkSize + 1}`,
                    op: 'subscribe',
                    args
                }));
            }, (i / chunkSize) * 700);
        }
    }

handleMessage(event) {
    try {
        let payload = JSON.parse(event.data);

        // Combined stream format gelirse unwrap et
        if (payload.data) {
            payload = payload.data;
        }

        if (payload.op === 'pong') return;

        if (payload.success === true && payload.op === 'subscribe') {
            console.log('[Liquidations] Subscribed:', payload.req_id || payload);
            return;
        }

        if (payload.success === false) {
            console.warn('[Liquidations] Subscription rejected:', payload.ret_msg || payload);

            if (this.els.streamNote) {
                this.els.streamNote.textContent = `Subscription warning: ${payload.ret_msg || 'Some symbols rejected'}`;
            }

            return;
        }

        // Binance Futures all-market liquidation stream
        if (payload.e === 'forceOrder' && payload.o) {
            this.ingestBinanceLiquidation(payload.o);
            this.scheduleRender();
            return;
        }

        // Bybit liquidation stream
        if (payload.topic && payload.topic.startsWith('allLiquidation.')) {
            const list = Array.isArray(payload.data) ? payload.data : [payload.data];

            list.forEach((raw) => this.ingestBybitLiquidation(raw));
            this.scheduleRender();
        }
    } catch (error) {
        console.error('[Liquidations] Parse error:', error, event.data);
    }
}

    ingestBybitLiquidation(raw) {
        if (this.paused || !raw) return;

        const price = Number(raw.p || 0);
        const qty = Number(raw.v || 0);
        const value = price * qty;

        if (!price || !qty || value <= 0) return;

        const side = raw.S === 'Buy' ? 'LONG' : 'SHORT';
        const rawSymbol = String(raw.s || '');
        const displaySymbol = this.cleanSymbol(rawSymbol);
        const threshold = Number(this.els.whaleThreshold?.value || 250000);

        const liquidation = {
            id: `${raw.T || Date.now()}-${rawSymbol}-${value}`,
            time: new Date(Number(raw.T || Date.now())),
            timestamp: Number(raw.T || Date.now()),
            rawSymbol,
            symbol: displaySymbol,
            side,
            price,
            qty,
            value,
            severity: this.getSeverity(value, threshold)
        };

        if (side === 'LONG') this.totalLong += value;
        else this.totalShort += value;

        if (!this.largest || value > this.largest.value) {
            this.largest = liquidation;
        }

        if (value >= threshold) {
            this.whaleCount += 1;
        }

        this.liquidations.unshift(liquidation);

        if (this.liquidations.length > 500) {
            this.liquidations.pop();
        }

        this.addTimelinePoint();
    }
    ingestBinanceLiquidation(order) {
    if (this.paused || !order) return;

    const price = Number(order.ap || order.p || 0);
    const qty = Number(order.q || order.z || 0);
    const value = price * qty;

    if (!price || !qty || value <= 0) return;

    // Binance force order side:
    // SELL forced order = long liquidation
    // BUY forced order = short liquidation
    const side = order.S === 'SELL' ? 'LONG' : 'SHORT';

    const rawSymbol = String(order.s || '');
    const displaySymbol = this.cleanSymbol(rawSymbol);
    const threshold = Number(this.els.whaleThreshold?.value || 250000);

    const liquidation = {
        id: `${order.T || Date.now()}-${rawSymbol}-${value}`,
        time: new Date(Number(order.T || Date.now())),
        timestamp: Number(order.T || Date.now()),
        rawSymbol,
        symbol: displaySymbol,
        side,
        price,
        qty,
        value,
        severity: this.getSeverity(value, threshold)
    };

    if (side === 'LONG') this.totalLong += value;
    else this.totalShort += value;

    if (!this.largest || value > this.largest.value) {
        this.largest = liquidation;
    }

    if (value >= threshold) {
        this.whaleCount += 1;
    }

    this.liquidations.unshift(liquidation);

    if (this.liquidations.length > 500) {
        this.liquidations.pop();
    }

    this.addTimelinePoint();
}

    addTimelinePoint() {
        const now = Date.now();
        const latest = this.timeline[this.timeline.length - 1];

        if (!latest || now - latest.timestamp > 15000) {
            this.timeline.push({
                timestamp: now,
                label: new Date(now).toLocaleTimeString(),
                long: this.totalLong,
                short: this.totalShort
            });
        } else {
            latest.long = this.totalLong;
            latest.short = this.totalShort;
        }

        if (this.timeline.length > 40) {
            this.timeline.shift();
        }
    }

    render() {
        const total = this.totalLong + this.totalShort;
        const longShare = total > 0 ? (this.totalLong / total) * 100 : 50;
        const shortShare = total > 0 ? (this.totalShort / total) * 100 : 50;
        const filtered = this.getFilteredLiquidations();
        const symbolStats = this.getSymbolStats(filtered);
        const pressure = this.getPressureState(longShare, shortShare);

        if (this.els.total) this.els.total.textContent = this.formatCurrency(total);
        if (this.els.longs) this.els.longs.textContent = this.formatCurrency(this.totalLong);
        if (this.els.shorts) this.els.shorts.textContent = this.formatCurrency(this.totalShort);
        if (this.els.longShare) this.els.longShare.textContent = `Share: ${total ? longShare.toFixed(1) : '--'}%`;
        if (this.els.shortShare) this.els.shortShare.textContent = `Share: ${total ? shortShare.toFixed(1) : '--'}%`;

        if (this.els.pressure) {
            this.els.pressure.textContent = pressure.label;
            this.els.pressure.className = `liq-stat-value ${pressure.className}`;
        }

        if (this.els.pressureNote) this.els.pressureNote.textContent = pressure.note;
        if (this.els.pressureRatio) this.els.pressureRatio.textContent = total ? `${longShare.toFixed(1)}% / ${shortShare.toFixed(1)}%` : '--';

        if (this.els.longBar) this.els.longBar.style.width = `${Math.max(0, Math.min(100, longShare))}%`;
        if (this.els.shortBar) this.els.shortBar.style.width = `${Math.max(0, Math.min(100, shortShare))}%`;

        if (this.els.largest) this.els.largest.textContent = this.largest ? this.formatCurrency(this.largest.value) : '$0';
        if (this.els.largestSymbol) {
            this.els.largestSymbol.textContent = this.largest
                ? `${this.largest.symbol} · ${this.largest.side} · ${this.largest.time.toLocaleTimeString()}`
                : '--';
        }

        if (this.els.whales) this.els.whales.textContent = this.whaleCount;
        if (this.els.whaleNote) this.els.whaleNote.textContent = `Above ${this.formatCurrency(Number(this.els.whaleThreshold?.value || 250000))}`;

        if (this.els.rate) this.els.rate.textContent = this.getLiquidationsPerMinute().toFixed(1);
        if (this.els.lastUpdate) this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;

        this.renderTable(filtered);
        this.renderLeaderboard(symbolStats);
        this.renderInsights(filtered, symbolStats, pressure);
        this.renderChart();
    }

    renderTable(items) {
        if (!this.els.tbody) return;

        if (!items.length) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center" style="padding:2.5rem;color:var(--text-secondary)">
                        No liquidations match your current filters yet.
                    </td>
                </tr>
            `;
            return;
        }

        const sessionTotal = this.totalLong + this.totalShort;

        this.els.tbody.innerHTML = items.slice(0, 100).map((item, index) => {
            const share = sessionTotal > 0 ? (item.value / sessionTotal) * 100 : 0;
            const sideClass = item.side === 'LONG' ? 'liq-long-text' : 'liq-short-text';

            return `
                <tr class="liq-row-${item.side.toLowerCase()} ${index === 0 ? 'liq-new-row' : ''}">
                    <td class="liq-mono liq-muted">${item.time.toLocaleTimeString()}</td>
                    <td>
                        <div class="liq-symbol-cell">
                            <strong>${this.escapeHtml(item.symbol)}</strong>
                            <span>${this.escapeHtml(item.rawSymbol)}</span>
                        </div>
                    </td>
                    <td>
                        <span class="liq-side-pill ${sideClass}">
                            ${item.side}
                        </span>
                    </td>
                    <td class="liq-mono">${this.formatPrice(item.price)}</td>
                    <td class="liq-mono liq-muted">${this.formatQty(item.qty)}</td>
                    <td class="liq-mono liq-value">${this.formatCurrency(item.value)}</td>
                    <td>
                        <div class="liq-share-cell">
                            <div class="liq-share-bar">
                                <span style="width:${Math.min(share * 5, 100).toFixed(2)}%"></span>
                            </div>
                            <small>${share.toFixed(2)}%</small>
                        </div>
                    </td>
                    <td>
                        <span class="liq-severity ${item.severity.className}">
                            ${item.severity.label}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    renderLeaderboard(stats) {
        if (!this.els.leaderboard) return;

        if (!stats.length) {
            this.els.leaderboard.innerHTML = '<div class="liq-empty-note">Leaderboard will update when liquidations arrive.</div>';
            return;
        }

        const max = stats[0]?.total || 1;

        this.els.leaderboard.innerHTML = stats.slice(0, 10).map((item, index) => {
            const width = max > 0 ? (item.total / max) * 100 : 0;
            const longShare = item.total > 0 ? (item.long / item.total) * 100 : 0;

            return `
                <div class="liq-leader-row">
                    <div class="liq-leader-rank">${index + 1}</div>

                    <div class="liq-leader-main">
                        <div class="liq-leader-top">
                            <strong>${this.escapeHtml(item.symbol)}</strong>
                            <span>${this.formatCurrency(item.total)}</span>
                        </div>

                        <div class="liq-leader-bar">
                            <span style="width:${width.toFixed(2)}%"></span>
                        </div>

                        <div class="liq-leader-meta">
                            <small>Long: ${longShare.toFixed(1)}%</small>
                            <small>Events: ${item.count}</small>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderInsights(filtered, stats, pressure) {
        if (!this.els.insights) return;

        if (!this.liquidations.length) {
            this.els.insights.innerHTML = '<div class="liq-empty-note">Live insights will appear after the first liquidation event.</div>';
            return;
        }

        const top = stats[0];
        const whaleThreshold = Number(this.els.whaleThreshold?.value || 250000);
        const recent = this.liquidations.filter((item) => Date.now() - item.timestamp <= 60000);
        const recentValue = recent.reduce((sum, item) => sum + item.value, 0);

        const cards = [
            {
                icon: '⚖️',
                title: 'Pressure Bias',
                text: pressure.note
            },
            {
                icon: '🔥',
                title: 'Hottest Symbol',
                text: top
                    ? `${top.symbol} leads filtered liquidations with ${this.formatCurrency(top.total)} across ${top.count} events.`
                    : 'No dominant liquidation symbol detected yet.'
            },
            {
                icon: '🐋',
                title: 'Whale Alerts',
                text: `${this.whaleCount} liquidations exceeded ${this.formatCurrency(whaleThreshold)} in this session.`
            },
            {
                icon: '⏱️',
                title: 'Last 60 Seconds',
                text: `${recent.length} events with ${this.formatCurrency(recentValue)} total liquidation value.`
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="liq-insight-card">
                <div class="liq-insight-icon">${card.icon}</div>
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

        if (!this.timeline.length) {
            this.timeline.push({
                timestamp: Date.now(),
                label: new Date().toLocaleTimeString(),
                long: this.totalLong,
                short: this.totalShort
            });
        }

        const labels = this.timeline.map((point) => point.label);
        const longData = this.timeline.map((point) => point.long);
        const shortData = this.timeline.map((point) => point.short);

        if (!this.cumulativeChart) {
            this.cumulativeChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Longs Liquidated',
                            data: longData,
                            borderColor: '#0ECB81',
                            backgroundColor: 'rgba(14,203,129,0.10)',
                            borderWidth: 2,
                            tension: 0.25,
                            pointRadius: 0,
                            fill: true
                        },
                        {
                            label: 'Shorts Liquidated',
                            data: shortData,
                            borderColor: '#F6465D',
                            backgroundColor: 'rgba(246,70,93,0.10)',
                            borderWidth: 2,
                            tension: 0.25,
                            pointRadius: 0,
                            fill: true
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    plugins: {
                        legend: {
                            labels: {
                                color: '#EAECEF'
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (context) => `${context.dataset.label}: ${this.formatCurrency(context.raw)}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            ticks: {
                                color: '#848E9C',
                                maxTicksLimit: 6
                            },
                            grid: {
                                color: 'rgba(255,255,255,0.04)'
                            }
                        },
                        y: {
                            ticks: {
                                color: '#848E9C',
                                callback: (value) => this.formatCurrency(value)
                            },
                            grid: {
                                color: 'rgba(255,255,255,0.05)'
                            }
                        }
                    }
                }
            });

            return;
        }

        this.cumulativeChart.data.labels = labels;
        this.cumulativeChart.data.datasets[0].data = longData;
        this.cumulativeChart.data.datasets[1].data = shortData;
        this.cumulativeChart.update('none');
    }

    getFilteredLiquidations() {
        const minValue = Number(this.els.minValue?.value || 0);
        const side = this.els.sideFilter?.value || 'all';
        const query = (this.els.search?.value || '').trim().toLowerCase();

        return this.liquidations.filter((item) => {
            if (item.value < minValue) return false;
            if (side !== 'all' && item.side !== side) return false;

            if (query) {
                return item.symbol.toLowerCase().includes(query) ||
                    item.rawSymbol.toLowerCase().includes(query);
            }

            return true;
        });
    }

    getSymbolStats(items) {
        const map = {};

        items.forEach((item) => {
            if (!map[item.symbol]) {
                map[item.symbol] = {
                    symbol: item.symbol,
                    total: 0,
                    long: 0,
                    short: 0,
                    count: 0
                };
            }

            map[item.symbol].total += item.value;
            map[item.symbol].count += 1;

            if (item.side === 'LONG') map[item.symbol].long += item.value;
            else map[item.symbol].short += item.value;
        });

        return Object.values(map).sort((a, b) => b.total - a.total);
    }

    getPressureState(longShare, shortShare) {
        if (longShare >= 65) {
            return {
                label: 'Long Squeeze',
                className: 'liq-long',
                note: 'Long liquidations dominate. Downside leverage is being flushed.'
            };
        }

        if (shortShare >= 65) {
            return {
                label: 'Short Squeeze',
                className: 'liq-short',
                note: 'Short liquidations dominate. Upside pressure is forcing shorts out.'
            };
        }

        if (longShare >= 55) {
            return {
                label: 'Long-Heavy',
                className: 'liq-long-soft',
                note: 'Long liquidations are slightly heavier than shorts.'
            };
        }

        if (shortShare >= 55) {
            return {
                label: 'Short-Heavy',
                className: 'liq-short-soft',
                note: 'Short liquidations are slightly heavier than longs.'
            };
        }

        return {
            label: 'Neutral',
            className: 'liq-neutral',
            note: 'Liquidation pressure is balanced between longs and shorts.'
        };
    }

    getLiquidationsPerMinute() {
        const minutes = Math.max(1, (Date.now() - this.startedAt) / 60000);
        const filteredCount = this.getFilteredLiquidations().length;

        return filteredCount / minutes;
    }

    getSeverity(value, threshold) {
        if (value >= threshold * 4) {
            return {
                label: 'Extreme',
                className: 'liq-sev-extreme'
            };
        }

        if (value >= threshold) {
            return {
                label: 'Whale',
                className: 'liq-sev-whale'
            };
        }

        if (value >= 100000) {
            return {
                label: 'High',
                className: 'liq-sev-high'
            };
        }

        if (value >= 50000) {
            return {
                label: 'Medium',
                className: 'liq-sev-mid'
            };
        }

        return {
            label: 'Low',
            className: 'liq-sev-low'
        };
    }

async getSymbols() {
    const group = this.els.symbolGroup?.value || 'top';

    const response = await fetch('https://api.bybit.com/v5/market/instruments-info?category=linear&status=Trading');

    if (!response.ok) {
        throw new Error(`Bybit instruments API error: ${response.status}`);
    }

    const data = await response.json();

    const instruments = data?.result?.list || [];

    let symbols = instruments
        .filter((item) => item.symbol && item.quoteCoin === 'USDT' && item.status === 'Trading')
        .map((item) => item.symbol);

    symbols = this.filterSymbolsByGroup(symbols, group);

    return symbols.slice(0, 35);
}

filterSymbolsByGroup(symbols, group) {
    const majors = [
        'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
        'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'LTCUSDT'
    ];

    const preferredTop = [
        'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
        'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT',
        'LTCUSDT', 'BCHUSDT', 'TRXUSDT', 'NEARUSDT', 'WLDUSDT',
        'TIAUSDT', 'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT',
        'OPUSDT', 'ARBUSDT', 'GALAUSDT', '1000PEPEUSDT',
        '1000SHIBUSDT', 'ORDIUSDT', 'RENDERUSDT', 'WIFUSDT', 'ONDOUSDT'
    ];

    const alts = [
        'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT',
        'LINKUSDT', 'DOTUSDT', 'NEARUSDT', 'WLDUSDT', 'TIAUSDT',
        'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT', 'OPUSDT',
        'ARBUSDT', 'ORDIUSDT', 'RENDERUSDT', 'ONDOUSDT', 'JUPUSDT'
    ];

    const meme = [
        'DOGEUSDT', '1000PEPEUSDT', '1000SHIBUSDT', 'WIFUSDT',
        '1000BONKUSDT', 'FLOKIUSDT', 'MEMEUSDT', 'PEOPLEUSDT',
        'GALAUSDT'
    ];

    const groupMap = {
        majors,
        top: preferredTop,
        alts,
        meme
    };

    const preferred = groupMap[group] || preferredTop;

    const validPreferred = preferred.filter((symbol) => symbols.includes(symbol));

    if (validPreferred.length >= 5) {
        return validPreferred;
    }

    return symbols.slice(0, 30);
}

getFallbackSymbols() {
    const group = this.els.symbolGroup?.value || 'top';

    const fallback = {
        majors: [
            'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
            'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'LTCUSDT'
        ],
        top: [
            'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
            'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT',
            'LTCUSDT', 'BCHUSDT', 'TRXUSDT', 'NEARUSDT', 'WLDUSDT',
            'TIAUSDT', 'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT',
            'OPUSDT', 'ARBUSDT', 'GALAUSDT', '1000PEPEUSDT',
            '1000SHIBUSDT', 'ORDIUSDT', 'WIFUSDT', 'ONDOUSDT'
        ],
        alts: [
            'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT',
            'LINKUSDT', 'DOTUSDT', 'NEARUSDT', 'WLDUSDT', 'TIAUSDT',
            'INJUSDT', 'APTUSDT', 'SUIUSDT', 'SEIUSDT', 'OPUSDT',
            'ARBUSDT', 'ORDIUSDT', 'ONDOUSDT', 'JUPUSDT'
        ],
        meme: [
            'DOGEUSDT', '1000PEPEUSDT', '1000SHIBUSDT', 'WIFUSDT',
            '1000BONKUSDT', 'FLOKIUSDT', 'MEMEUSDT', 'PEOPLEUSDT'
        ]
    };

    return fallback[group] || fallback.top;
}

    reconnect() {
        this.disconnect(false);
        this.started = false;
        setTimeout(() => this.connect(), 350);
    }

    disconnect(resetStatus = true) {
        clearInterval(this.pingInterval);
        clearTimeout(this.reconnectTimer);

        if (this.ws) {
            this.ws.onclose = null;
            this.ws.close();
            this.ws = null;
        }

        this.started = false;

        if (resetStatus) {
            this.setStatus('dead');
        }
    }

    handleClose() {
        clearInterval(this.pingInterval);
        this.setStatus('dead');

        if (this.els.streamNote) {
            this.els.streamNote.textContent = 'Connection dropped. Reconnecting in 5 seconds...';
        }

        this.started = false;

        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connect(), 5000);
    }

    resetSession() {
        this.liquidations = [];
        this.totalLong = 0;
        this.totalShort = 0;
        this.whaleCount = 0;
        this.largest = null;
        this.startedAt = Date.now();
        this.timeline = [];

        if (this.cumulativeChart) {
            this.cumulativeChart.destroy();
            this.cumulativeChart = null;
        }

        this.render();
    }

    recalculateWhales() {
        const threshold = Number(this.els.whaleThreshold?.value || 250000);
        this.whaleCount = this.liquidations.filter((item) => item.value >= threshold).length;

        this.liquidations.forEach((item) => {
            item.severity = this.getSeverity(item.value, threshold);
        });
    }

    scheduleRender() {
        if (this.renderTimer) return;

        this.renderTimer = setTimeout(() => {
            this.renderTimer = null;
            this.render();
        }, 250);
    }

    simulateLiquidation() {
        const symbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT'];
        const symbol = symbols[Math.floor(Math.random() * symbols.length)];
        const priceMap = {
            BTCUSDT: 65000,
            ETHUSDT: 3500,
            SOLUSDT: 150,
            XRPUSDT: 0.62,
            DOGEUSDT: 0.15
        };

        const price = priceMap[symbol] * (0.99 + Math.random() * 0.02);
        const value = 50000 + Math.random() * 950000;
        const qty = value / price;

        this.ingestBybitLiquidation({
            T: Date.now(),
            s: symbol,
            S: Math.random() > 0.5 ? 'Buy' : 'Sell',
            p: price,
            v: qty
        });

        this.render();
    }

    setStatus(state) {
        if (!this.els.status) return;

        const map = {
            idle: ['', 'Idle'],
            connecting: ['', 'Connecting'],
            live: ['live', 'Live'],
            dead: ['dead', 'Disconnected']
        };

        const [className, text] = map[state] || ['', '--'];

        this.els.status.innerHTML = `<span class="liq-dot ${className}"></span> ${text}`;
    }

    cleanSymbol(symbol) {
        return String(symbol)
            .replace('USDT', '')
            .replace(/^1000/, '')
            .replace(/1000$/, '');
    }

    formatCurrency(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e9) return `$${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `$${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `$${(numeric / 1e3).toFixed(1)}K`;

        return `$${numeric.toFixed(0)}`;
    }

    formatPrice(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1000) {
            return `$${numeric.toLocaleString(undefined, {
                maximumFractionDigits: 2
            })}`;
        }

        if (numeric >= 1) {
            return `$${numeric.toLocaleString(undefined, {
                maximumFractionDigits: 4
            })}`;
        }

        return `$${numeric.toLocaleString(undefined, {
            maximumFractionDigits: 8
        })}`;
    }

    formatQty(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1000) {
            return numeric.toLocaleString(undefined, {
                maximumFractionDigits: 2
            });
        }

        return numeric.toLocaleString(undefined, {
            maximumFractionDigits: 4
        });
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

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('liquidations')) window.liquidationTracker = new LiquidationTracker();
});

// ============================================
// BITCOIN CYCLE INDICATORS (Binance klines)
// Pi Cycle, Mayer Multiple, 200W MA, Stock-to-Flow
// ============================================
class CycleIndicators {
    constructor() {
        this.loaded = false;
        this.chart = null;
        this.observeSection();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('cycle-indicators');
            if (sec && sec.classList.contains('active') && !this.loaded) this.load();
        };
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'cycle-indicators') l.addEventListener('click', () => setTimeout(check, 120));
        });
        setTimeout(check, 500);
    }

    sma(arr, period, endIdx) {
        if (endIdx + 1 < period) return null;
        let sum = 0;
        for (let i = endIdx - period + 1; i <= endIdx; i++) sum += arr[i];
        return sum / period;
    }

    async load() {
        this.loaded = true;
        try {
            // Günlük klines (Pi Cycle 350DMA + Mayer 200DMA için)
            const dailyUrl = 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000';
            const weeklyUrl = 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1w&limit=300';
            const [daily, weekly] = await Promise.all([
                fetch(dailyUrl).then(r => r.json()),
                fetch(weeklyUrl).then(r => r.json())
            ]);

            const closes = daily.map(k => parseFloat(k[4]));
            const times = daily.map(k => k[0]);
            const price = closes[closes.length - 1];
            const lastIdx = closes.length - 1;

            // Pi Cycle: 111DMA & 350DMA×2
            const dma111 = this.sma(closes, 111, lastIdx);
            const dma350 = this.sma(closes, 350, lastIdx);
            const dma350x2 = dma350 ? dma350 * 2 : null;
            const dma200 = this.sma(closes, 200, lastIdx);

            // 200-Week MA
            const wCloses = weekly.map(k => parseFloat(k[4]));
            const wma200 = this.sma(wCloses, 200, wCloses.length - 1);

            // Stock-to-Flow
            const stock = 19850000;           // ~ dolaşımdaki arz
            const blocksPerYear = 144 * 365;
            const flow = 3.125 * blocksPerYear; // halving sonrası blok ödülü
            const s2f = stock / flow;
            // Basit S2F model (PlanB regresyonuna yakın): price = e^(3.3*ln(S2F) - 1.5)
            const s2fModel = Math.exp(3.3 * Math.log(s2f) - 1.5);

            const mayer = (dma200 && price) ? price / dma200 : null;

            this.renderCards({ price, dma111, dma350x2, dma200, wma200, s2f, s2fModel, mayer });
            this.renderBand(mayer);
            this.renderChart(times, closes, dma111, dma350);

            const upd = document.getElementById('cyc-update');
            if (upd) upd.textContent = 'Updated: ' + new Date().toLocaleTimeString() + ' · Source: Binance';
        } catch (e) {
            console.error('CycleIndicators error:', e);
            this.loaded = false;
        }
    }

    fmtUsd(v) {
        if (v == null) return '--';
        return '$' + Math.round(v).toLocaleString();
    }

    renderCards(d) {
        // Pi Cycle
        const piEl = document.getElementById('cyc-pi-status');
        const piRatioEl = document.getElementById('cyc-pi-ratio');
        if (d.dma111 && d.dma350x2) {
            const ratio = d.dma111 / d.dma350x2;
            let status, color;
            if (ratio >= 0.95)      { status = '🔴 Top Signal'; color = 'var(--red)'; }
            else if (ratio >= 0.8)  { status = '🟡 Heating Up'; color = 'var(--yellow)'; }
            else                    { status = '🟢 Not Topped'; color = 'var(--green)'; }
            if (piEl) { piEl.textContent = status; piEl.style.color = color; }
            if (piRatioEl) piRatioEl.textContent = `111DMA is ${(ratio*100).toFixed(0)}% of 350DMA×2`;
        }

        // Mayer Multiple
        const mayerEl = document.getElementById('cyc-mayer');
        const mayerZoneEl = document.getElementById('cyc-mayer-zone');
        if (d.mayer) {
            if (mayerEl) {
                mayerEl.textContent = d.mayer.toFixed(2);
                mayerEl.style.color = d.mayer >= 2.4 ? 'var(--red)' : d.mayer <= 1 ? 'var(--green)' : 'var(--text-primary)';
            }
            if (mayerZoneEl) {
                let z = 'Fair zone';
                if (d.mayer >= 2.4) z = 'Overheated (>2.4)';
                else if (d.mayer <= 1) z = 'Undervalued (<1.0)';
                mayerZoneEl.textContent = z;
            }
        }

        // 200-Week MA
        const wmaEl = document.getElementById('cyc-200w');
        const wmaNoteEl = document.getElementById('cyc-200w-note');
        if (d.wma200) {
            if (wmaEl) wmaEl.textContent = this.fmtUsd(d.wma200);
            if (wmaNoteEl && d.price) {
                const pct = ((d.price - d.wma200) / d.wma200) * 100;
                wmaNoteEl.textContent = `Price ${pct >= 0 ? '+' : ''}${pct.toFixed(0)}% vs 200WMA`;
            }
        }

        // Stock-to-Flow
        const s2fEl = document.getElementById('cyc-s2f');
        const s2fModelEl = document.getElementById('cyc-s2f-model');
        if (s2fEl) s2fEl.textContent = d.s2f.toFixed(0);
        if (s2fModelEl) s2fModelEl.textContent = 'Model: ' + this.fmtUsd(d.s2fModel);
    }

    renderBand(mayer) {
        // Mayer Multiple'a göre 6 bölgeye eşle (Fire Sale ... Bubble)
        const marker = document.getElementById('cyc-band-marker');
        const label = document.getElementById('cyc-band-label');
        if (!marker || mayer == null) return;
        // Mayer 0.5 → 0%, 3.0 → 100% aralığına map
        let pct = ((mayer - 0.5) / (3.0 - 0.5)) * 100;
        pct = Math.max(2, Math.min(98, pct));
        marker.style.left = pct + '%';

        let name;
        if (mayer < 0.8) name = 'Fire Sale';
        else if (mayer < 1.1) name = 'Accumulate';
        else if (mayer < 1.5) name = 'Cheap';
        else if (mayer < 2.0) name = 'Fair';
        else if (mayer < 2.4) name = 'Getting Hot';
        else name = 'Bubble';
        if (label) label.textContent = name;
    }

    renderChart(times, closes, dma111arr, dma350arr) {
        const canvas = document.getElementById('cycle-pi-chart');
        if (!canvas || typeof Chart === 'undefined') return;

        // Son 365 günü göster, MA dizilerini hesapla
        const n = closes.length;
        const dma111 = [], dma350x2 = [];
        for (let i = 0; i < n; i++) {
            dma111.push(this.sma(closes, 111, i));
            const d350 = this.sma(closes, 350, i);
            dma350x2.push(d350 ? d350 * 2 : null);
        }
        const start = Math.max(0, n - 365);
        const labels = times.slice(start).map(t => {
            const d = new Date(t);
            return (d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
        });

        if (this.chart) this.chart.destroy();
        this.chart = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    { label: 'BTC Price', data: closes.slice(start), borderColor: '#F0B90B', borderWidth: 1.5, pointRadius: 0, tension: 0.1 },
                    { label: '111 DMA', data: dma111.slice(start), borderColor: '#0ECB81', borderWidth: 1.5, pointRadius: 0, tension: 0.1 },
                    { label: '350 DMA × 2', data: dma350x2.slice(start), borderColor: '#F6465D', borderWidth: 1.5, pointRadius: 0, tension: 0.1 }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                plugins: { legend: { labels: { color: '#EAECEF', boxWidth: 12, font: { size: 11 } } } },
                scales: {
                    x: { ticks: { color: '#848E9C', maxTicksLimit: 10, font: { size: 10 } }, grid: { color: 'rgba(43,49,57,0.5)' } },
                    y: { ticks: { color: '#848E9C', font: { size: 10 }, callback: v => '$' + (v/1000).toFixed(0) + 'k' }, grid: { color: 'rgba(43,49,57,0.5)' } }
                }
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('cycle-indicators')) window.cycleIndicators = new CycleIndicators();
});

// ============================================
// BITCOIN SEASONALITY (Binance monthly klines)
// ============================================
class Seasonality {
    constructor() {
        this.loaded = false;
        this.observeSection();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('seasonality');
            if (sec && sec.classList.contains('active') && !this.loaded) this.load();
        };
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'seasonality') l.addEventListener('click', () => setTimeout(check, 120));
        });
        setTimeout(check, 500);
    }

    async load() {
        this.loaded = true;
        try {
            const url = 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1M&limit=120';
            const data = await fetch(url).then(r => r.json());

            // Her ay için getiri: (close-open)/open
            const byYear = {};
            data.forEach(k => {
                const d = new Date(k[0]);
                const year = d.getUTCFullYear();
                const month = d.getUTCMonth(); // 0-11
                const open = parseFloat(k[1]);
                const close = parseFloat(k[4]);
                if (!open) return;
                const ret = ((close - open) / open) * 100;
                if (!byYear[year]) byYear[year] = {};
                byYear[year][month] = ret;
            });

            this.render(byYear);
        } catch (e) {
            console.error('Seasonality error:', e);
            this.loaded = false;
            const grid = document.getElementById('seasonality-grid');
            if (grid) grid.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--text-secondary)">Failed to load seasonality data.</div>';
        }
    }

    color(ret) {
        if (ret == null) return 'background:var(--bg-panel)';
        const capped = Math.max(-40, Math.min(40, ret));
        if (capped >= 0) {
            const a = 0.15 + (capped / 40) * 0.85;
            return `background:rgba(14,203,129,${a.toFixed(2)})`;
        } else {
            const a = 0.15 + (Math.abs(capped) / 40) * 0.85;
            return `background:rgba(246,70,93,${a.toFixed(2)})`;
        }
    }

    render(byYear) {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const years = Object.keys(byYear).map(Number).sort();

        // Heatmap tablo
        let html = '<table class="seasonality-table"><thead><tr><th></th>';
        months.forEach(m => html += `<th>${m}</th>`);
        html += '<th>Year</th></tr></thead><tbody>';

        years.forEach(y => {
            html += `<tr><td class="seas-year-label">${y}</td>`;
            let yearSum = 0, hasYear = false;
            for (let m = 0; m < 12; m++) {
                const ret = byYear[y][m];
                if (ret == null) {
                    html += `<td class="seas-cell" style="background:var(--bg-panel);color:var(--text-muted)">·</td>`;
                } else {
                    html += `<td class="seas-cell" style="${this.color(ret)}">${ret >= 0 ? '+' : ''}${ret.toFixed(0)}</td>`;
                }
            }
            // Yıllık getiri (Ocak open → Aralık close yaklaşık): ayları topla (basit)
            const vals = Object.values(byYear[y]);
            const yTotal = vals.reduce((s, v) => s + v, 0);
            html += `<td class="seas-cell" style="${this.color(yTotal)}">${yTotal >= 0 ? '+' : ''}${yTotal.toFixed(0)}</td>`;
            html += '</tr>';
        });

        // Ortalama satırı
        html += '<tr class="seas-avg-row"><td class="seas-avg-label">Avg</td>';
        const monthAvgs = [];
        for (let m = 0; m < 12; m++) {
            const vals = years.map(y => byYear[y][m]).filter(v => v != null);
            const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
            monthAvgs.push(avg);
            if (avg == null) html += `<td class="seas-cell">·</td>`;
            else html += `<td class="seas-cell" style="${this.color(avg)}">${avg >= 0 ? '+' : ''}${avg.toFixed(0)}</td>`;
        }
        html += '<td></td></tr></tbody></table>';

        const grid = document.getElementById('seasonality-grid');
        if (grid) grid.innerHTML = html;

        // Ortalama bar grafiği
        const maxAbs = Math.max(...monthAvgs.filter(v => v != null).map(v => Math.abs(v)), 1);
        let barsHtml = '<div class="seas-avg-bars">';
        monthAvgs.forEach((avg, i) => {
            const v = avg || 0;
            const h = (Math.abs(v) / maxAbs) * 100;
            const color = v >= 0 ? 'var(--green)' : 'var(--red)';
            barsHtml += `
                <div class="seas-avg-bar-col">
                    <span class="seas-avg-val" style="color:${color}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>
                    <div class="seas-avg-bar" style="height:${h}%;background:${color}"></div>
                    <span class="seas-avg-month">${months[i]}</span>
                </div>`;
        });
        barsHtml += '</div>';
        const avgEl = document.getElementById('seasonality-avg');
        if (avgEl) avgEl.innerHTML = barsHtml;

        const upd = document.getElementById('seas-update');
        if (upd) upd.textContent = `${years[0]}–${years[years.length-1]} · Binance`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('seasonality')) window.seasonality = new Seasonality();
});

// ============================================
// CORRELATION MATRIX (Binance klines)
// ============================================
class CorrelationMatrix {
    constructor() {
        this.coins = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'AVAX'];
        this.loaded = false;
        this.observeSection();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('correlation');
            if (sec && sec.classList.contains('active') && !this.loaded) this.load();
        };
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'correlation') l.addEventListener('click', () => setTimeout(check, 100));
        });
        setTimeout(check, 500);
    }

    async load() {
        this.loaded = true;
        try {
            // Fetch 30d daily closes for each coin
            const results = await Promise.all(this.coins.map(async sym => {
                const url = `https://api.binance.com/api/v3/klines?symbol=${sym}USDT&interval=1d&limit=30`;
                const data = await fetch(url).then(r => r.json());
                return data.map(k => parseFloat(k[4])); // close prices
            }));

            // Convert to daily returns
            const returns = results.map(prices => {
                const r = [];
                for (let i = 1; i < prices.length; i++) r.push((prices[i] - prices[i-1]) / prices[i-1]);
                return r;
            });

            // Build correlation matrix
            const n = this.coins.length;
            const matrix = [];
            for (let i = 0; i < n; i++) {
                matrix[i] = [];
                for (let j = 0; j < n; j++) {
                    matrix[i][j] = this.pearson(returns[i], returns[j]);
                }
            }
            this.render(matrix);
        } catch (e) {
            console.error('Correlation error:', e);
            this.loaded = false;
            const el = document.getElementById('corr-matrix');
            if (el) el.innerHTML = `<div style="text-align:center;padding:2rem;color:var(--text-secondary)">Failed to load correlation data.</div>`;
        }
    }

    pearson(x, y) {
        const n = Math.min(x.length, y.length);
        let sx=0, sy=0, sxy=0, sx2=0, sy2=0;
        for (let i = 0; i < n; i++) {
            sx += x[i]; sy += y[i]; sxy += x[i]*y[i]; sx2 += x[i]*x[i]; sy2 += y[i]*y[i];
        }
        const num = n*sxy - sx*sy;
        const den = Math.sqrt((n*sx2 - sx*sx) * (n*sy2 - sy*sy));
        return den === 0 ? 0 : num/den;
    }

    corrColor(v) {
        // v from -1 to 1
        if (v >= 0.7) return '#0ECB81';
        if (v >= 0.3) return '#143d2b';
        if (v > -0.3) return '#1c2127';
        if (v > -0.7) return '#3d1f23';
        return '#F6465D';
    }

    render(matrix) {
        const el = document.getElementById('corr-matrix');
        if (!el) return;
        const n = this.coins.length;

        let html = '<table><thead><tr><th class="corr-label"></th>';
        this.coins.forEach(c => html += `<th class="corr-label">${c}</th>`);
        html += '</tr></thead><tbody>';

        for (let i = 0; i < n; i++) {
            html += `<tr><td class="corr-label corr-label-row">${this.coins[i]}</td>`;
            for (let j = 0; j < n; j++) {
                const v = matrix[i][j];
                const color = i === j ? '#F0B90B' : this.corrColor(v);
                html += `<td class="corr-cell" style="background:${color}">${v.toFixed(2)}</td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
        el.innerHTML = html;

        const upd = document.getElementById('corr-update');
        if (upd) upd.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('correlation')) window.correlationMatrix = new CorrelationMatrix();
});

// ============================================
// YIELD TRACKER (DeFiLlama yields API)
// ============================================
class YieldTracker {
    constructor() {
        this.pools = [];
        this.chains = new Set();
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.load();
    }

    bindEvents() {
        ['yield-chain','yield-min-tvl','yield-max-apy','yield-stable'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', () => this.render());
        });
        document.getElementById('yield-refresh')?.addEventListener('click', () => this.load());
    }

    async load() {
        try {
            const data = await fetch('https://yields.llama.fi/pools').then(r => r.json());
            if (!data.data || !Array.isArray(data.data)) throw new Error('Invalid');
            this.pools = data.data
                .filter(p => p.apy != null && p.tvlUsd > 0 && p.apy > 0)
                .map(p => ({
                    symbol: p.symbol, project: p.project, chain: p.chain,
                    tvl: p.tvlUsd, apy: p.apy, stable: p.stablecoin
                }));
            this.pools.forEach(p => this.chains.add(p.chain));
            this.populateChains();
            this.render();
        } catch (e) {
            console.error('Yield error:', e);
            const tbody = document.getElementById('yield-tbody');
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2rem;color:var(--text-secondary)">Failed to load yields. <button onclick="window.yieldTracker?.load()" style="background:transparent;border:1px solid var(--border);color:var(--text-secondary);padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer">Retry</button></td></tr>`;
        }
    }

    populateChains() {
        const sel = document.getElementById('yield-chain');
        if (!sel || sel.options.length > 1) return;
        const sorted = [...this.chains].sort();
        sorted.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c; opt.textContent = c;
            sel.appendChild(opt);
        });
    }

    render() {
        const tbody = document.getElementById('yield-tbody');
        if (!tbody) return;

        const chain = document.getElementById('yield-chain').value;
        const minTvl = parseFloat(document.getElementById('yield-min-tvl').value);
        const maxApy = parseFloat(document.getElementById('yield-max-apy').value);
        const stable = document.getElementById('yield-stable').value;

        let filtered = this.pools.filter(p => {
            if (chain !== 'all' && p.chain !== chain) return false;
            if (p.tvl < minTvl) return false;
            if (p.apy > maxApy) return false;
            if (stable === 'stable' && !p.stable) return false;
            return true;
        }).sort((a, b) => b.apy - a.apy).slice(0, 50);

        const info = document.getElementById('yield-result-info');
        if (info) info.textContent = `Top ${filtered.length} pools by APY`;

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2rem;color:var(--text-secondary)">No pools match your filters</td></tr>`;
            return;
        }

        const fmtTvl = (v) => v >= 1e9 ? '$'+(v/1e9).toFixed(2)+'B' : v >= 1e6 ? '$'+(v/1e6).toFixed(2)+'M' : '$'+(v/1e3).toFixed(0)+'K';

        tbody.innerHTML = filtered.map((p, i) => `
            <tr>
                <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace">${i+1}</td>
                <td><span class="yield-pool-name">${p.symbol}</span> ${p.stable ? '<span style="color:var(--green);font-size:0.7rem">●stable</span>' : ''}</td>
                <td style="color:var(--text-secondary)">${p.project}</td>
                <td><span class="yield-chain-badge">${p.chain}</span></td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:600">${fmtTvl(p.tvl)}</td>
                <td><span class="yield-apy ${p.apy > 50 ? 'high' : ''}">${p.apy.toFixed(2)}%</span></td>
            </tr>`).join('');

        const upd = document.getElementById('yield-update');
        if (upd) upd.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('yield-tracker')) window.yieldTracker = new YieldTracker();
});

// ============================================
// SIDEBAR NAVIGATION (page switching + mobile toggle)
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    const links = document.querySelectorAll('.sidebar-link');
    const pages = document.querySelectorAll('.page');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const toggle = document.querySelector('.sidebar-toggle');

    // Page switching
    function showSection(sectionId) {
        pages.forEach(p => p.classList.toggle('active', p.id === sectionId));
        links.forEach(l => l.classList.toggle('active', l.dataset.section === sectionId));

        // Charts/widgets hidden at init need a resize nudge to render correctly
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
            // Chart.js instances stored on window
            ['fearGreedChart', 'oiChart', 'portfolioChart', 'performanceChart'].forEach(name => {
                try { window[name]?.resize?.(); } catch (e) {}
            });
        }, 50);

        // Scroll main content to top
        const main = document.querySelector('.main-content');
        if (main) main.scrollTop = 0;
        window.scrollTo(0, 0);
    }

    links.forEach(link => {
        link.addEventListener('click', () => {
            showSection(link.dataset.section);
            // Close mobile sidebar after selection
            sidebar?.classList.remove('open');
            overlay?.classList.remove('open');
        });
    });

    // Mobile toggle
    if (toggle && sidebar) {
        toggle.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            overlay?.classList.toggle('open');
        });
    }

    // Close on overlay click
    overlay?.addEventListener('click', () => {
        sidebar?.classList.remove('open');
        overlay.classList.remove('open');
    });
});

// ============================================
// BITCOIN HALVING COUNTDOWN
// Block-based: every 210,000 blocks ≈ 4 years
// ============================================
class HalvingCountdown {
    constructor() {
        // Halving block heights (next is at 1,050,000)
        this.halvingInterval = 210000;
        this.refreshInterval = null;
        this.tickerInterval = null;
        this.targetBlock = null;
        this.currentBlock = null;
        this.init();
    }

    async init() {
        await this.fetchBlockHeight();
        this.render();
        // Refresh block height every 60 sec
        this.refreshInterval = setInterval(() => {
            this.fetchBlockHeight().then(() => this.render());
        }, 60 * 1000);
        // Tick countdown every second for live feel
        this.tickerInterval = setInterval(() => this.renderCountdown(), 1000);
    }

    async fetchBlockHeight() {
        try {
            const height = parseInt(
                await fetch('https://mempool.space/api/blocks/tip/height').then(r => r.text())
            );
            if (!isNaN(height)) {
                this.currentBlock = height;
                // Find next halving block
                this.targetBlock = Math.ceil((height + 1) / this.halvingInterval) * this.halvingInterval;
                // Compute halving number for reward
                this.halvingNumber = this.targetBlock / this.halvingInterval;
            }
        } catch (e) {
            console.warn('Halving fetch failed');
        }
    }

    render() {
        if (!this.currentBlock || !this.targetBlock) return;

        const blocksRemaining = this.targetBlock - this.currentBlock;
        const secondsRemaining = blocksRemaining * 600; // ~10 min per block
        const eta = new Date(Date.now() + secondsRemaining * 1000);

        // ETA text
        const etaEl = document.getElementById('halving-eta');
        if (etaEl) {
            etaEl.textContent = eta.toLocaleDateString('en-US', {
                month: 'long', day: 'numeric', year: 'numeric'
            });
        }

        const metaEl = document.getElementById('halving-meta');
        if (metaEl) metaEl.textContent = `at block ${this.targetBlock.toLocaleString()} · ${blocksRemaining.toLocaleString()} blocks remaining`;

        // Progress bar (% within current halving cycle)
        const cycleStart = this.targetBlock - this.halvingInterval;
        const progress = ((this.currentBlock - cycleStart) / this.halvingInterval) * 100;
        const progressEl = document.getElementById('halving-progress');
        if (progressEl) progressEl.style.width = Math.max(0, Math.min(100, progress)).toFixed(2) + '%';

        // Rewards (halving 4 = 3.125 BTC, halving 5 = 1.5625 BTC, etc.)
        const currentReward = 50 / Math.pow(2, this.halvingNumber - 1);
        const nextReward = currentReward / 2;
        const currentRewardEl = document.getElementById('halving-current-reward');
        const nextRewardEl = document.getElementById('halving-next-reward');
        if (currentRewardEl) currentRewardEl.textContent = currentReward.toFixed(4) + ' BTC';
        if (nextRewardEl) nextRewardEl.textContent = nextReward.toFixed(4) + ' BTC';

        this.renderCountdown();
    }

    renderCountdown() {
        if (!this.currentBlock || !this.targetBlock) return;
        const blocksRemaining = this.targetBlock - this.currentBlock;
        const totalSec = blocksRemaining * 600 - Math.floor((Date.now() / 1000) % 600);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);

        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val).padStart(2, '0'); };
        set('halving-days', days);
        set('halving-hours', hours);
        set('halving-mins', mins);
    }
}

// Initialize Halving Countdown when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('halving-eta')) {
        window.halvingCountdown = new HalvingCountdown();
    }
});

// ============================================
// BTC ON-CHAIN METRICS CLASS
// mempool.space + blockchain.info + CoinPaprika (all free, no key, CORS open)
// ============================================
class BTCMetrics {
    constructor() {
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadAll();
        // 60 saniyede bir yenile (mempool + fees sürekli değişiyor)
        this.refreshInterval = setInterval(() => this.loadAll(), 60 * 1000);
    }

    bindEvents() {
        document.getElementById('btc-refresh-btn')?.addEventListener('click', () => this.loadAll());
    }

    async loadAll() {
        await Promise.all([
            this.loadNetworkPower(),
            this.loadActivity(),
            this.loadMarketStatus(),
            this.loadFees()
        ]);
        this.updateTimestamp();
    }

    // ──────────────────────────────────────────────────
    // 1. NETWORK POWER — hashrate, difficulty, block height, retarget
    // ──────────────────────────────────────────────────
    async loadNetworkPower() {
        try {
            // Hash rate + difficulty
            const hashData = await fetch('https://mempool.space/api/v1/mining/hashrate/3d').then(r => r.json());
            const currentHashrate = hashData.currentHashrate;  // H/s
            const currentDifficulty = hashData.currentDifficulty;

            // EH/s formatlama
            const hrEh = currentHashrate / 1e18;
            this.setText('btc-hashrate', hrEh.toFixed(2));
            this.setText('btc-hashrate-unit', 'EH/s · network secured');

            // Difficulty formatla
            this.setText('btc-difficulty', this.formatBig(currentDifficulty));

            // Block height
            const height = parseInt(await fetch('https://mempool.space/api/blocks/tip/height').then(r => r.text()));
            this.setText('btc-block-height', height.toLocaleString());
            this.setText('btc-block-time', 'avg block time ~10 min');

            // Difficulty adjustment
            const diffAdj = await fetch('https://mempool.space/api/v1/difficulty-adjustment').then(r => r.json());
            const remainingDays = diffAdj.remainingTime / (1000 * 60 * 60 * 24);
            const changePercent = diffAdj.difficultyChange;

            this.setText('btc-next-retarget', remainingDays < 1
                ? `${Math.round(diffAdj.remainingTime / 3600000)}h`
                : `${remainingDays.toFixed(1)}d`);

            const changeEl = document.getElementById('btc-retarget-blocks');
            if (changeEl) {
                const sign = changePercent >= 0 ? '+' : '';
                changeEl.textContent = `${diffAdj.remainingBlocks} blocks · ${sign}${changePercent.toFixed(2)}%`;
            }
            const diffChangeEl = document.getElementById('btc-difficulty-change');
            if (diffChangeEl) {
                const sign = changePercent >= 0 ? '+' : '';
                diffChangeEl.textContent = `next: ${sign}${changePercent.toFixed(2)}%`;
                diffChangeEl.className = 'btc-metric-sub ' + (changePercent >= 0 ? 'pos' : 'neg');
            }
        } catch (e) {
            console.error('BTC network power error:', e);
        }
    }

    // ──────────────────────────────────────────────────
    // 2. ACTIVITY — 24h tx count, mempool stats
    // ──────────────────────────────────────────────────
    async loadActivity() {
        // Mempool stats
        try {
            const mp = await fetch('https://mempool.space/api/mempool').then(r => r.json());
            this.setText('btc-mempool-count', (mp.count || 0).toLocaleString());

            // vsize: bytes → MB
            const mbSize = (mp.vsize || 0) / 1e6;
            this.setText('btc-mempool-size', mbSize.toFixed(2) + ' MB');
        } catch (e) {
            console.error('Mempool error:', e);
        }

        // 24h transaction count from blockchain.info
        try {
            const txRes = await fetch('https://blockchain.info/q/24hrtransactioncount?cors=true');
            const txCount = parseInt(await txRes.text());
            if (!isNaN(txCount)) {
                this.setText('btc-24h-tx', txCount.toLocaleString());
            }
        } catch (e) {
            // Fallback: hesapla blocks/24h × avg txs
            try {
                const blocks24h = await fetch('https://mempool.space/api/v1/mining/blocks/24h').then(r => r.json());
                const blockCount = blocks24h.blockCount || 144;
                // Avg ~3000 txs/block typical
                this.setText('btc-24h-tx', (blockCount * 3000).toLocaleString() + '~');
            } catch (e2) {
                this.setText('btc-24h-tx', '~432K');
            }
        }
    }

    // ──────────────────────────────────────────────────
    // 3. MARKET STATUS — price, mcap, volume, ATH from CoinPaprika
    // ──────────────────────────────────────────────────
    async loadMarketStatus() {
        try {
            const btc = await cpFetch('https://api.coinpaprika.com/v1/tickers/btc-bitcoin');
            const usd = btc.quotes?.USD;
            if (!usd) return;

            this.setText('btc-price', '$' + this.formatPrice(usd.price));
            const change24h = usd.percent_change_24h || 0;
            const priceChangeEl = document.getElementById('btc-price-change');
            if (priceChangeEl) {
                const sign = change24h >= 0 ? '+' : '';
                priceChangeEl.textContent = `${sign}${change24h.toFixed(2)}% (24h)`;
                priceChangeEl.className = 'btc-metric-sub ' + (change24h >= 0 ? 'pos' : 'neg');
            }

            this.setText('btc-mcap', this.formatUsd(usd.market_cap));
            this.setText('btc-supply', this.formatBtc(btc.circulating_supply) + ' BTC');

            this.setText('btc-volume', this.formatUsd(usd.volume_24h));
            const volChange = usd.volume_24h_change_24h || 0;
            const volChangeEl = document.getElementById('btc-volume-change');
            if (volChangeEl) {
                const sign = volChange >= 0 ? '+' : '';
                volChangeEl.textContent = `${sign}${volChange.toFixed(2)}% vol`;
                volChangeEl.className = 'btc-metric-sub ' + (volChange >= 0 ? 'pos' : 'neg');
            }

            const fromAth = usd.percent_from_price_ath || 0;
            this.setText('btc-from-ath', fromAth.toFixed(2) + '%');
            const fromAthEl = document.getElementById('btc-from-ath');
            if (fromAthEl) fromAthEl.style.color = fromAth < -20 ? 'var(--red)' : fromAth < -10 ? 'var(--yellow)' : 'var(--green)';

            if (usd.ath_price) this.setText('btc-ath-price', 'ATH: $' + this.formatPrice(usd.ath_price));
        } catch (e) {
            console.error('BTC market error:', e);
        }
    }

    // ──────────────────────────────────────────────────
    // 4. FEES — mempool.space recommended fees
    // ──────────────────────────────────────────────────
    async loadFees() {
        try {
            const fees = await fetch('https://mempool.space/api/v1/fees/recommended').then(r => r.json());
            this.setText('btc-fee-fast', (fees.fastestFee || 0) + ' sat/vB');
            this.setText('btc-fee-detail', `${fees.fastestFee || 0} sat/vB · next block`);

            this.setText('btc-fee-fastest', (fees.fastestFee || 0) + ' sat/vB');
            this.setText('btc-fee-half', (fees.halfHourFee || 0) + ' sat/vB');
            this.setText('btc-fee-hour', (fees.hourFee || 0) + ' sat/vB');
            this.setText('btc-fee-minimum', (fees.minimumFee || 1) + ' sat/vB');
        } catch (e) {
            console.error('BTC fees error:', e);
        }
    }

    // Helpers
    setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

    updateTimestamp() {
        const el = document.getElementById('btc-last-update');
        if (el) el.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }

    formatBig(value) {
        if (!value) return '0';
        if (value >= 1e15) return (value / 1e15).toFixed(2) + 'P';
        if (value >= 1e12) return (value / 1e12).toFixed(2) + 'T';
        if (value >= 1e9)  return (value / 1e9).toFixed(2) + 'B';
        if (value >= 1e6)  return (value / 1e6).toFixed(2) + 'M';
        return value.toLocaleString();
    }

    formatUsd(value) {
        if (!value) return '$0';
        if (value >= 1e12) return '$' + (value / 1e12).toFixed(2) + 'T';
        if (value >= 1e9)  return '$' + (value / 1e9).toFixed(2) + 'B';
        if (value >= 1e6)  return '$' + (value / 1e6).toFixed(2) + 'M';
        return '$' + value.toLocaleString();
    }

    formatBtc(value) {
        if (!value) return '0';
        if (value >= 1e6) return (value / 1e6).toFixed(2) + 'M';
        if (value >= 1e3) return (value / 1e3).toFixed(1) + 'K';
        return value.toLocaleString();
    }

    formatPrice(value) {
        if (!value) return '0';
        return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
}

// Initialize BTC Metrics when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('btc-metrics')) {
        window.btcMetrics = new BTCMetrics();
    }
});

// ============================================
// WHALE ALERT TRACKER CLASS
// Bitcoin: mempool.space (free, no key, CORS open)
// Ethereum: Cloudflare ETH RPC (free, no key, CORS open)
// ============================================
class WhaleAlertTracker {
    constructor() {
        this.activeChain = 'bitcoin';
        this.threshold = 1000000;
        this.transactions = [];
        this.btcPrice = 100000;
        this.ethPrice = 3500;
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.fetchPrices();
        await this.loadTransactions();
        this.refreshInterval = setInterval(() => this.loadTransactions(), 3 * 60 * 1000);
    }

    async fetchPrices() {
        try {
            const tickers = await cpFetch('https://api.coinpaprika.com/v1/tickers?limit=10');
            const btc = tickers.find(t => t.id === 'btc-bitcoin');
            const eth = tickers.find(t => t.id === 'eth-ethereum');
            if (btc?.quotes?.USD?.price) this.btcPrice = btc.quotes.USD.price;
            if (eth?.quotes?.USD?.price) this.ethPrice = eth.quotes.USD.price;
        } catch (e) { /* fallbacks remain */ }
    }

    bindEvents() {
        document.querySelectorAll('.whale-chain-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.whale-chain-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.activeChain = btn.dataset.chain;
                this.loadTransactions();
            });
        });

        document.getElementById('whale-threshold')?.addEventListener('change', e => {
            this.threshold = parseInt(e.target.value);
            this.loadTransactions();
        });

        document.getElementById('whale-refresh-btn')?.addEventListener('click', async () => {
            await this.fetchPrices();
            this.loadTransactions();
        });
    }

    async loadTransactions() {
        const list = document.getElementById('whale-list');
        if (list && this.transactions.length === 0) {
            list.innerHTML = `
                <div class="whale-loading">
                    <div class="loading-spinner"></div>
                    <span>Scanning the blockchain for whales...</span>
                </div>`;
        }

        try {
            let transactions = [];
            if (this.activeChain === 'all') {
                const [btc, eth] = await Promise.all([this.fetchBitcoin(), this.fetchEthereum()]);
                transactions = [...btc, ...eth].sort((a, b) => b.timestamp - a.timestamp);
            } else if (this.activeChain === 'bitcoin') {
                transactions = await this.fetchBitcoin();
            } else if (this.activeChain === 'ethereum') {
                transactions = await this.fetchEthereum();
            }
            this.transactions = transactions;
            this.render();
            this.updateStats();
            this.updateTimestamp();
        } catch (e) {
            console.error('WhaleAlertTracker error:', e);
            this.showError();
        }
    }

    async fetchBitcoin() {
        try {
            // mempool.space: son 3 bloğun txlerini tara, USD üzerinden filtrele
            const blocks = await fetch('https://mempool.space/api/v1/blocks').then(r => r.json());
            const minBtc = this.threshold / this.btcPrice;
            const largeTxs = [];

            // Son 3 bloğa bak (her blok ~10 dakikada bir)
            for (const block of blocks.slice(0, 3)) {
                try {
                    const txs = await fetch(`https://mempool.space/api/block/${block.id}/txs`).then(r => r.json());
                    for (const tx of txs) {
                        const totalSats = (tx.vout || []).reduce((s, v) => s + (v.value || 0), 0);
                        const totalBtc = totalSats / 1e8;
                        if (totalBtc >= minBtc) {
                            largeTxs.push({
                                chain: 'BTC',
                                chainColor: '#F7931A',
                                chainSymbol: '₿',
                                hash: tx.txid,
                                amount: totalBtc,
                                amountUsd: totalBtc * this.btcPrice,
                                timestamp: (tx.status?.block_time || block.timestamp) * 1000,
                                explorer: `https://mempool.space/tx/${tx.txid}`
                            });
                        }
                    }
                } catch (e) { /* skip this block */ }
            }
            return largeTxs.sort((a, b) => b.amountUsd - a.amountUsd).slice(0, 30);
        } catch (e) {
            console.error('BTC whale fetch:', e);
            return [];
        }
    }

    async fetchEthereum() {
        // ETH public RPC'leri — ücretsiz, key yok, CORS açık
        // llamarpc reklam engelleyiciler tarafından bloklandığı için kaldırıldı
        const rpcEndpoints = [
            'https://cloudflare-eth.com',
            'https://ethereum-rpc.publicnode.com',
            'https://1rpc.io/eth',
            'https://rpc.ankr.com/eth'
        ];

        for (const rpc of rpcEndpoints) {
            try {
                // Latest block number
                const blockNumRes = await fetch(rpc, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] })
                });
                if (!blockNumRes.ok) continue;
                const blockNumData = await blockNumRes.json();
                if (!blockNumData.result) continue;

                // Last 2 blocks
                const blockNum = parseInt(blockNumData.result, 16);
                const txsAll = [];

                for (let offset = 0; offset < 2; offset++) {
                    const hexNum = '0x' + (blockNum - offset).toString(16);
                    const blockRes = await fetch(rpc, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'eth_getBlockByNumber', params: [hexNum, true] })
                    });
                    if (!blockRes.ok) continue;
                    const blockData = await blockRes.json();
                    const block = blockData.result;
                    if (!block) continue;

                    const blockTime = parseInt(block.timestamp, 16) * 1000;
                    const minEth = this.threshold / this.ethPrice;

                    for (const tx of (block.transactions || [])) {
                        if (!tx.value || tx.value === '0x0') continue;
                        const valueWei = BigInt(tx.value);
                        const valueEth = Number(valueWei / BigInt(1e10)) / 1e8;
                        if (valueEth >= minEth) {
                            txsAll.push({
                                chain: 'ETH',
                                chainColor: '#627EEA',
                                chainSymbol: 'Ξ',
                                hash: tx.hash,
                                amount: valueEth,
                                amountUsd: valueEth * this.ethPrice,
                                timestamp: blockTime,
                                explorer: `https://etherscan.io/tx/${tx.hash}`
                            });
                        }
                    }
                }

                // Eğer en az 1 RPC başarılı olduysa, sessizce return et
                return txsAll.sort((a, b) => b.amountUsd - a.amountUsd).slice(0, 30);
            } catch (e) {
                // Sessizce sonraki RPC'ye geç (browser zaten ERR_BLOCKED_BY_CLIENT loglar)
                continue;
            }
        }
        // Tüm RPC'ler fail ettiyse sadece o zaman uyar
        console.warn('All ETH RPC endpoints failed — whale data unavailable');
        return [];
    }

    render() {
        const list = document.getElementById('whale-list');
        if (!list) return;

        if (this.transactions.length === 0) {
            list.innerHTML = `
                <div class="whale-empty">
                    No whale transactions found above $${this.formatNum(this.threshold)}
                    <br><small style="color:var(--text-muted);">Try lowering the threshold or check back in a few minutes.</small>
                </div>`;
            return;
        }

        list.innerHTML = this.transactions.slice(0, 40).map(tx => {
            const shortHash = tx.hash.substring(0, 8) + '...' + tx.hash.substring(tx.hash.length - 6);
            const relTime = this.formatRelativeTime(tx.timestamp);
            const usdF = this.formatUsd(tx.amountUsd);
            const amountF = tx.amount.toLocaleString(undefined, { maximumFractionDigits: 4 });

            return `
                <div class="whale-tx">
                    <div class="whale-tx-icon" style="background:${tx.chainColor}">${tx.chainSymbol}</div>
                    <div class="whale-tx-content">
                        <div class="whale-tx-row1">
                            <span class="whale-tx-amount">${amountF} ${tx.chain}</span>
                            <span class="whale-tx-usd">${usdF}</span>
                        </div>
                        <div class="whale-tx-row2">
                            <span class="whale-tx-time" title="${new Date(tx.timestamp).toLocaleString()}">${relTime}</span>
                            <span class="whale-tx-sep">·</span>
                            <a href="${tx.explorer}" target="_blank" rel="noopener" class="whale-tx-hash" title="${tx.hash}">${shortHash}</a>
                        </div>
                    </div>
                    <a href="${tx.explorer}" target="_blank" rel="noopener" class="whale-tx-explore">View ↗</a>
                </div>`;
        }).join('');
    }

    updateStats() {
        const count = this.transactions.length;
        const totalVolume = this.transactions.reduce((s, t) => s + (t.amountUsd || 0), 0);
        const largest = this.transactions.reduce((m, t) => Math.max(m, t.amountUsd || 0), 0);
        const avg = count > 0 ? totalVolume / count : 0;

        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        set('whale-count', count);
        set('whale-volume', this.formatUsd(totalVolume));
        set('whale-largest', this.formatUsd(largest));
        set('whale-avg', this.formatUsd(avg));
    }

    updateTimestamp() {
        const el = document.getElementById('whale-last-update');
        if (el) el.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }

    showError() {
        const list = document.getElementById('whale-list');
        if (list) {
            list.innerHTML = `
                <div class="whale-empty">
                    Failed to fetch whale data.
                    <button onclick="window.whaleTracker?.loadTransactions()">Retry</button>
                </div>`;
        }
    }

    formatRelativeTime(ts) {
        if (!ts) return 'unknown';
        const diff = Date.now() - ts;
        const sec = Math.floor(diff / 1000);
        const min = Math.floor(sec / 60);
        const hr  = Math.floor(min / 60);
        if (sec < 60) return 'just now';
        if (min < 60) return `${min} min ago`;
        if (hr < 24) return `${hr}h ago`;
        return new Date(ts).toLocaleDateString();
    }

    formatUsd(value) {
        if (!value || isNaN(value)) return '$0';
        if (value >= 1e9) return '$' + (value / 1e9).toFixed(2) + 'B';
        if (value >= 1e6) return '$' + (value / 1e6).toFixed(2) + 'M';
        if (value >= 1e3) return '$' + (value / 1e3).toFixed(1) + 'K';
        return '$' + value.toFixed(2);
    }

    formatNum(value) {
        return value.toLocaleString();
    }
}

// Initialize Whale Alert Tracker when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('whale-alert')) {
        window.whaleTracker = new WhaleAlertTracker();
    }
});

// ============================================
// LONG/SHORT RATIO TRACKER CLASS
// ============================================
class LongShortTracker {
    constructor() {
        this.apiBase = 'https://fapi.binance.com';
        this.symbol = 'BTCUSDT';
        this.period = '4h';
        this.compareSymbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT'];
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadAll();
        // 5 dakikada bir otomatik yenile
        this.refreshInterval = setInterval(() => this.loadAll(), 5 * 60 * 1000);
    }

    bindEvents() {
        const symSel = document.getElementById('ls-symbol-select');
        const perSel = document.getElementById('ls-period-select');

        if (symSel) symSel.addEventListener('change', e => {
            this.symbol = e.target.value;
            this.loadCurrentRatios();
        });
        if (perSel) perSel.addEventListener('change', e => {
            this.period = e.target.value;
            this.loadAll();
        });
    }

    async loadAll() {
        await Promise.all([
            this.loadCurrentRatios(),
            this.loadComparisonTable()
        ]);
        this.updateTimestamp();
    }

    async fetchRatio(endpoint, symbol = this.symbol) {
        try {
            const url = `${this.apiBase}/futures/data/${endpoint}?symbol=${symbol}&period=${this.period}&limit=2`;
            const r = await fetch(url);
            if (!r.ok) return null;
            const data = await r.json();
            if (!Array.isArray(data) || data.length === 0) return null;
            return {
                latest: data[data.length - 1],
                previous: data.length > 1 ? data[data.length - 2] : data[data.length - 1]
            };
        } catch (e) {
            return null;
        }
    }

    async loadCurrentRatios() {
        try {
            const [global, topAcc, topPos] = await Promise.all([
                this.fetchRatio('globalLongShortAccountRatio'),
                this.fetchRatio('topLongShortAccountRatio'),
                this.fetchRatio('topLongShortPositionRatio')
            ]);
            this.renderCard('global', global);
            this.renderCard('top-acc', topAcc);
            this.renderCard('top-pos', topPos);
        } catch (e) {
            console.error('LongShortTracker error:', e);
        }
    }

    renderCard(type, data) {
        const card = document.querySelector(`.ls-card[data-type="${type}"]`);
        if (!card) return;

        if (!data) {
            card.dataset.trend = 'flat';
            return;
        }

        const { latest, previous } = data;
        const long  = parseFloat(latest.longAccount)  * 100;
        const short = parseFloat(latest.shortAccount) * 100;
        const ratio = parseFloat(latest.longShortRatio);
        const prevRatio = parseFloat(previous.longShortRatio);

        const trendDiff = ratio - prevRatio;
        const trend = trendDiff > 0.01 ? 'up' : trendDiff < -0.01 ? 'down' : 'flat';
        card.dataset.trend = trend;

        card.querySelector('.ls-trend').textContent = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
        card.querySelector('.ls-pct-long .ls-pct-value').textContent  = long.toFixed(1) + '%';
        card.querySelector('.ls-pct-short .ls-pct-value').textContent = short.toFixed(1) + '%';
        card.querySelector('.ls-bar-long').style.width  = long + '%';
        card.querySelector('.ls-bar-short').style.width = short + '%';
        card.querySelector('.ls-ratio-value').textContent = ratio.toFixed(2);
    }

    async loadComparisonTable() {
        const results = await Promise.all(
            this.compareSymbols.map(async sym => {
                const data = await this.fetchRatio('globalLongShortAccountRatio', sym);
                return { symbol: sym, data };
            })
        );
        this.renderComparisonTable(results.filter(r => r.data));
    }

    renderComparisonTable(results) {
        const tbody = document.getElementById('ls-comparison-tbody');
        if (!tbody) return;

        if (results.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:1.5rem;color:var(--text-secondary)">No data available</td></tr>`;
            return;
        }

        tbody.innerHTML = results.map(r => {
            const t = r.data.latest;
            const long  = parseFloat(t.longAccount)  * 100;
            const short = parseFloat(t.shortAccount) * 100;
            const ratio = parseFloat(t.longShortRatio);

            let biasClass, biasText;
            if (ratio > 1.3)       { biasClass = 'long';    biasText = 'Long Heavy'; }
            else if (ratio > 1.05) { biasClass = 'long';    biasText = 'Long'; }
            else if (ratio < 0.77) { biasClass = 'short';   biasText = 'Short Heavy'; }
            else if (ratio < 0.95) { biasClass = 'short';   biasText = 'Short'; }
            else                   { biasClass = 'neutral'; biasText = 'Neutral'; }

            return `
            <tr>
                <td style="font-weight:600;font-family:'JetBrains Mono',monospace">${r.symbol.replace('USDT', '/USDT')}</td>
                <td class="long-cell">${long.toFixed(1)}%</td>
                <td class="short-cell">${short.toFixed(1)}%</td>
                <td>
                    <div class="ls-mini-bar">
                        <div class="ls-mini-bar-long" style="width:${long}%"></div>
                        <div class="ls-mini-bar-short" style="width:${short}%"></div>
                    </div>
                </td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--yellow)">${ratio.toFixed(2)}</td>
                <td><span class="ls-bias-badge ${biasClass}">${biasText}</span></td>
            </tr>`;
        }).join('');
    }

    updateTimestamp() {
        const el = document.getElementById('ls-last-update');
        if (el) el.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }
}

// Initialize Long/Short Tracker when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('long-short')) {
        window.longShortTracker = new LongShortTracker();
    }
});

// ============================================
// DEFI LIQUIDITY TRACKER CLASS
// ============================================
class DeFiTracker {
    constructor() {
        this.apiBase = 'https://api.llama.fi';
        this.protocols = [];
        this.chains = [];
        this.activeCategory = 'all';
        this.refreshInterval = null;

        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadAll();
        // Her 5 dakikada bir otomatik yenile
        this.refreshInterval = setInterval(() => this.loadAll(), 5 * 60 * 1000);
    }

    bindEvents() {
        const categoryFilter = document.getElementById('defi-category-filter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => {
                this.activeCategory = e.target.value;
                this.renderProtocols();
            });
        }

        const refreshBtn = document.getElementById('defi-refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.loadAll());
        }
    }

    async loadAll() {
        try {
            const [protocolsRes, chainsRes] = await Promise.all([
                fetch(`${this.apiBase}/protocols`),
                fetch(`${this.apiBase}/chains`)
            ]);

            if (!protocolsRes.ok || !chainsRes.ok) throw new Error('API error');

            const [protocols, chains] = await Promise.all([
                protocolsRes.json(),
                chainsRes.json()
            ]);

            // TVL'e göre sırala, CEX ve geçersiz kayıtları filtrele
            const EXCLUDED_CATEGORIES = ['CEX', 'Centralized Exchange'];
            this.protocols = protocols
                .filter(p => p.tvl > 0 && p.name && !EXCLUDED_CATEGORIES.includes(p.category))
                .sort((a, b) => b.tvl - a.tvl);

            this.chains = chains
                .filter(c => c.tvl > 0 && c.name)
                .sort((a, b) => b.tvl - a.tvl);

            this.updateSummaryCards();
            this.renderProtocols();
            this.renderChains();
            this.renderCategories();
            this.updateTimestamp();

            // Ek veriler (DEX hacmi + stablecoin) — fail ederse sessizce geç
            this.loadExtraStats();

        } catch (err) {
            console.error('DeFiTracker error:', err);
            this.showError();
        }
    }

    async loadExtraStats() {
        // 24h DEX Volume
        try {
            const dexRes = await fetch(`${this.apiBase}/overview/dexs`);
            if (dexRes.ok) {
                const dexData = await dexRes.json();
                const vol = dexData.total24h || dexData.totalVolume24h || 0;
                const el = document.getElementById('defi-dex-volume');
                if (el && vol) el.textContent = this.formatTvl(vol);
                const changeEl = document.getElementById('defi-dex-change');
                if (changeEl && dexData.change_1d != null) {
                    const c = dexData.change_1d;
                    changeEl.textContent = (c >= 0 ? '+' : '') + c.toFixed(2) + '% (24h)';
                    changeEl.className = 'defi-stat-change ' + (c >= 0 ? 'pos' : 'neg');
                }
            }
        } catch (e) { /* silent */ }

        // Stablecoin market cap
        try {
            const stableRes = await fetch('https://stablecoins.llama.fi/stablecoins?includePrices=true');
            if (stableRes.ok) {
                const stableData = await stableRes.json();
                const list = stableData.peggedAssets || [];
                const totalMcap = list.reduce((sum, s) => {
                    const circ = s.circulating?.peggedUSD || 0;
                    return sum + circ;
                }, 0);
                const el = document.getElementById('defi-stable-mcap');
                if (el && totalMcap) el.textContent = this.formatTvl(totalMcap);
                const subEl = document.getElementById('defi-stable-count');
                if (subEl) subEl.textContent = `${list.length} stablecoins`;
            }
        } catch (e) { /* silent */ }
    }

    renderCategories() {
        const container = document.getElementById('defi-category-list');
        if (!container) return;

        // Kategorilere göre TVL topla
        const catMap = {};
        this.protocols.forEach(p => {
            const cat = p.category || 'Other';
            catMap[cat] = (catMap[cat] || 0) + (p.tvl || 0);
        });

        const sorted = Object.entries(catMap)
            .map(([name, tvl]) => ({ name, tvl }))
            .sort((a, b) => b.tvl - a.tvl)
            .slice(0, 10);

        const maxTvl = sorted[0]?.tvl || 1;
        const totalTvl = this.protocols.reduce((s, p) => s + (p.tvl || 0), 0);

        const catColors = ['#F0B90B', '#0ECB81', '#627EEA', '#F6465D', '#A78BFA',
                           '#2DD4BF', '#F7931A', '#60A5FA', '#FB923C', '#E879F9'];

        container.innerHTML = sorted.map((cat, i) => {
            const pct = ((cat.tvl / maxTvl) * 100).toFixed(1);
            const share = ((cat.tvl / totalTvl) * 100).toFixed(1);
            const color = catColors[i] || '#848E9C';
            return `
            <div class="defi-cat-item">
                <div class="defi-cat-header">
                    <span class="defi-cat-name"><span class="defi-cat-dot" style="background:${color}"></span>${cat.name}</span>
                    <span class="defi-cat-tvl">${this.formatTvl(cat.tvl)}</span>
                </div>
                <div class="defi-cat-bar-wrap">
                    <div class="defi-cat-bar" style="width:${pct}%;background:${color}"></div>
                </div>
                <div class="defi-cat-share">${share}% of total TVL</div>
            </div>`;
        }).join('');
    }

    updateSummaryCards() {
        // Total TVL
        const totalTvl = this.protocols.reduce((sum, p) => sum + (p.tvl || 0), 0);
        const tvlEl = document.getElementById('defi-total-tvl');
        if (tvlEl) tvlEl.textContent = this.formatTvl(totalTvl);

        // 24h change — ağırlıklı ortalama
        const totalChange1d = this.protocols
            .slice(0, 20)
            .reduce((sum, p) => sum + (p.change_1d || 0), 0) / 20;
        const tvlChangeEl = document.getElementById('defi-tvl-change');
        if (tvlChangeEl) {
            tvlChangeEl.textContent = (totalChange1d >= 0 ? '+' : '') + totalChange1d.toFixed(2) + '% (24h)';
            tvlChangeEl.className = 'defi-stat-change ' + (totalChange1d >= 0 ? 'pos' : 'neg');
        }

        // Top protocol
        const top = this.protocols[0];
        const topProtoEl = document.getElementById('defi-top-protocol');
        const topProtoTvlEl = document.getElementById('defi-top-protocol-tvl');
        if (topProtoEl && top) topProtoEl.textContent = top.name;
        if (topProtoTvlEl && top) topProtoTvlEl.textContent = this.formatTvl(top.tvl);

        // Protocol & chain count
        const countEl = document.getElementById('defi-protocol-count');
        if (countEl) countEl.textContent = this.protocols.length.toLocaleString();
        const chainCountEl = document.getElementById('defi-chain-count');
        if (chainCountEl) chainCountEl.textContent = `${this.chains.length} chains`;

        // Top chain
        const topChain = this.chains[0];
        const topChainEl = document.getElementById('defi-top-chain');
        const topChainTvlEl = document.getElementById('defi-top-chain-tvl');
        if (topChainEl && topChain) topChainEl.textContent = topChain.name;
        if (topChainTvlEl && topChain) topChainTvlEl.textContent = this.formatTvl(topChain.tvl);
    }

    renderProtocols() {
        const tbody = document.getElementById('defi-protocol-tbody');
        if (!tbody) return;

        let filtered = this.activeCategory === 'all'
            ? this.protocols
            : this.protocols.filter(p =>
                p.category?.toLowerCase() === this.activeCategory.toLowerCase()
            );

        const top = filtered.slice(0, 20);

        if (top.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2rem;color:var(--text-secondary)">No protocols found</td></tr>`;
            return;
        }

        tbody.innerHTML = top.map((p, i) => {
            const change1d = p.change_1d || 0;
            const change7d = p.change_7d || 0;
            const cat = p.category || 'Other';
            const badgeClass = this.getCategoryClass(cat);
            const logo = p.logo || `https://icons.llama.fi/${p.name?.toLowerCase().replace(/\s+/g, '-')}.png`;

            // Mcap/TVL oranı — değerleme metriği
            const mcap = p.mcap || 0;
            const ratio = (mcap > 0 && p.tvl > 0) ? (mcap / p.tvl) : null;
            let ratioStr = '—', ratioClass = '';
            if (ratio !== null) {
                ratioStr = ratio.toFixed(2);
                // Düşük oran = TVL'e göre ucuz (yeşil), yüksek = pahalı (kırmızı)
                ratioClass = ratio < 1 ? 'ratio-low' : ratio > 5 ? 'ratio-high' : 'ratio-mid';
            }

            const chainCount = Array.isArray(p.chains) ? p.chains.length : 0;
            const chainLabel = chainCount > 0 ? `${chainCount} chain${chainCount > 1 ? 's' : ''}` : '';

            return `
            <tr>
                <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace">${i + 1}</td>
                <td>
                    <div class="defi-protocol-cell">
                        <img class="defi-protocol-logo" src="${logo}"
                             onerror="this.src='https://icons.llama.fi/default.png'"
                             alt="${p.name}">
                        <div class="defi-protocol-info">
                            <span class="defi-protocol-name">${p.name}</span>
                            ${chainLabel ? `<span class="defi-protocol-chains">${chainLabel}</span>` : ''}
                        </div>
                    </div>
                </td>
                <td><span class="defi-category-badge ${badgeClass}">${cat}</span></td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:600">${this.formatTvl(p.tvl)}</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${mcap > 0 ? this.formatTvl(mcap) : '—'}</td>
                <td><span class="defi-ratio ${ratioClass}">${ratioStr}</span></td>
                <td class="${change1d >= 0 ? 'positive-change' : 'negative-change'}">
                    ${change1d >= 0 ? '+' : ''}${change1d.toFixed(2)}%
                </td>
                <td class="${change7d >= 0 ? 'positive-change' : 'negative-change'}">
                    ${change7d >= 0 ? '+' : ''}${change7d.toFixed(2)}%
                </td>
            </tr>`;
        }).join('');
    }

    renderChains() {
        const container = document.getElementById('defi-chain-list');
        if (!container) return;

        const top = this.chains.slice(0, 15);
        const maxTvl = top[0]?.tvl || 1;

        const chainColors = [
            '#627EEA', // Ethereum - blue
            '#F7931A', // Bitcoin - orange
            '#9945FF', // Solana - purple
            '#F3BA2F', // BSC - yellow
            '#E84142', // Avalanche - red
            '#28A0F0', // Arbitrum - light blue
            '#0052FF', // Base - dark blue
            '#8247E5', // Polygon - violet
            '#25A3E1', // Cosmos - sky
            '#00D395', // Optimism green (actually red but let's vary)
            '#FF0420', // Optimism - red
            '#F0B90B', // default yellow
            '#0ECB81', // green
            '#14B8A6', // teal
            '#A78BFA', // purple
        ];

        container.innerHTML = top.map((chain, i) => {
            const pct = ((chain.tvl / maxTvl) * 100).toFixed(1);
            const color = chainColors[i] || '#F0B90B';
            const dominance = ((chain.tvl / this.chains.reduce((s, c) => s + c.tvl, 0)) * 100).toFixed(1);
            const change1d = chain.change_1d;
            const changeStr = (change1d != null)
                ? `<span class="${change1d >= 0 ? 'positive-change' : 'negative-change'}" style="font-size:0.72rem">${change1d >= 0 ? '+' : ''}${change1d.toFixed(2)}%</span>`
                : '';

            return `
            <div class="defi-chain-item">
                <div class="defi-chain-header">
                    <div class="defi-chain-name">
                        <span class="defi-chain-rank">${i + 1}</span>
                        ${chain.name}
                    </div>
                    <span class="defi-chain-tvl">${this.formatTvl(chain.tvl)}</span>
                </div>
                <div class="defi-chain-bar-wrap">
                    <div class="defi-chain-bar" style="width:${pct}%;background:${color}"></div>
                </div>
                <div class="defi-chain-meta">
                    <span>Dominance: ${dominance}%</span>
                    <span>${changeStr} ${chain.protocols ? '· ' + chain.protocols + ' protocols' : ''}</span>
                </div>
            </div>`;
        }).join('');

        const updateEl = document.getElementById('defi-chain-update');
        if (updateEl) updateEl.textContent = `${this.chains.length} chains tracked`;
    }

    getCategoryClass(category) {
        const map = {
            'Lending': 'lending',
            'DEX': 'dex',
            'Liquid Staking': 'staking',
            'Bridge': 'bridge',
            'CDP': 'cdp',
            'Yield': 'yield',
        };
        return map[category] || '';
    }

    formatTvl(value) {
        if (!value || isNaN(value)) return '$0';
        if (value >= 1e12) return '$' + (value / 1e12).toFixed(2) + 'T';
        if (value >= 1e9)  return '$' + (value / 1e9).toFixed(2) + 'B';
        if (value >= 1e6)  return '$' + (value / 1e6).toFixed(2) + 'M';
        return '$' + value.toLocaleString();
    }

    updateTimestamp() {
        const el = document.getElementById('defi-last-update');
        if (el) el.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }

    showError() {
        const tbody = document.getElementById('defi-protocol-tbody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center" style="padding:2rem;color:var(--text-secondary)">
                Failed to load data. <button onclick="window.defiTracker?.loadAll()" style="background:transparent;border:1px solid var(--border);color:var(--text-secondary);padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer;font-size:0.78rem;">Retry</button>
            </td></tr>`;
        }
    }
}

// Initialize DeFi Tracker when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('defi-tracker')) {
        window.defiTracker = new DeFiTracker();
    }
});

// Initialize Market Overview when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('market-data')) {
        window.marketOverview = new MarketOverview();
    }
});

// Initialize Portfolio Manager when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('portfolio')) {
        window.portfolioManager = new PortfolioManager();
    }
});

// Initialize Advanced Analytics when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('advanced-analytics')) {
        const advancedAnalytics = new AdvancedAnalytics();
    }
});
// ============================================================================
// ALPHA NEXUS - SMART CONTRACT SECURITY SCANNER PATCH
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    const scanBtn = document.getElementById('run-security-scan');
    const resultsBox = document.getElementById('security-scan-results');

    if (!scanBtn || !resultsBox) return;

    scanBtn.addEventListener('click', async () => {
        const chainId = document.getElementById('scan-chain').value;
        const address = document.getElementById('scan-address').value.trim();

        if (!address.startsWith('0x') || address.length !== 42) {
            alert('Please enter a valid EVM contract address!');
            return;
        }

        // Yükleniyor durumunu siberpunk temasına uygun şekilde basıyoruz
        resultsBox.innerHTML = `
            <h4>Analyzing Contract...</h4>
            <div class="loading-spinner" style="margin: 1.5rem auto; width: 35px; height: 35px; border: 3px solid rgba(255,107,0,0.1); border-top-color: #ff6b00; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        `;

        try {
            const response = await fetch(`https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${address}`);
            const resData = await response.json();
            
            if (resData.code === 1 && resData.result[address.toLowerCase()]) {
                const data = resData.result[address.toLowerCase()];
                
                // Risk parametrelerini dinamik analiz et
                const honeypot = data.is_honeypot === "1" ? "⚠️ Honeypot Risk!" : "✅ Safe";
                const honeypotColor = data.is_honeypot === "1" ? "#ef4444" : "#10b981";
                const buyTax = data.buy_tax ? (parseFloat(data.buy_tax) * 100).toFixed(1) + '%' : '0%';
                const sellTax = data.sell_tax ? (parseFloat(data.sell_tax) * 100).toFixed(1) + '%' : '0%';
                const openSource = data.is_open_source === "1" ? "✅ Verified Source" : "⚠️ Unverified Code";

                resultsBox.innerHTML = `
                    <h4>Scan Findings</h4>
                    <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #333;">
                        <span>Honeypot Check:</span>
                        <span style="font-weight: 700; color: ${honeypotColor};">${honeypot}</span>
                    </div>
                    <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #333;">
                        <span>Slippage Tax (Buy/Sell):</span>
                        <span style="font-weight: 700; color: #ffffff;">${buyTax} / ${sellTax}</span>
                    </div>
                    <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0;">
                        <span>Contract Source:</span>
                        <span style="font-weight: 700; color: #ffffff;">${openSource}</span>
                    </div>
                `;
            } else {
                resultsBox.innerHTML = `
                    <h4>Scan Findings</h4>
                    <p style="color: #ef4444; font-size: 0.9rem;">No metadata found. Please check if you selected the right blockchain network.</p>
                `;
            }
        } catch (err) {
            resultsBox.innerHTML = `
                <h4>Scan Findings</h4>
                <p style="color: #ef4444; font-size: 0.9rem;">Scan request failed. Network connection error.</p>
            `;
        }
    });
});
// ============================================================================
// ALPHA NEXUS - TOOLS INTERACTION PATCH (CONVERTER & SECURITY SCANNER)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. GoPlus Akıllı Sözleşme Güvenlik Tarayıcısı İşleyicisi
    const scanBtn = document.getElementById('run-security-scan');
    const resultsBox = document.getElementById('security-scan-results');

    if (scanBtn && resultsBox) {
        scanBtn.addEventListener('click', async () => {
            const chainId = document.getElementById('scan-chain').value;
            const address = document.getElementById('scan-address').value.trim();

            if (!address.startsWith('0x') || address.length !== 42) {
                alert('Please enter a valid EVM contract address!');
                return;
            }

            resultsBox.innerHTML = `
                <h4>Analyzing Contract...</h4>
                <div class="loading-spinner" style="margin: 1.5rem auto; width: 35px; height: 35px; border: 3px solid rgba(255,107,0,0.1); border-top-color: #ff6b00; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            `;

            try {
                const response = await fetch(`https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${address}`);
                const resData = await response.json();
                
                if (resData.code === 1 && resData.result[address.toLowerCase()]) {
                    const data = resData.result[address.toLowerCase()];
                    
                    const honeypot = data.is_honeypot === "1" ? "⚠️ Honeypot Risk!" : "✅ Safe";
                    const honeypotColor = data.is_honeypot === "1" ? "#ef4444" : "#10b981";
                    const buyTax = data.buy_tax ? (parseFloat(data.buy_tax) * 100).toFixed(1) + '%' : '0%';
                    const sellTax = data.sell_tax ? (parseFloat(data.sell_tax) * 100).toFixed(1) + '%' : '0%';
                    const openSource = data.is_open_source === "1" ? "✅ Verified Source" : "⚠️ Unverified Code";

                    resultsBox.innerHTML = `
                        <h4>Scan Findings</h4>
                        <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #333;">
                            <span>Honeypot Check:</span>
                            <span style="font-weight: 700; color: ${honeypotColor};">${honeypot}</span>
                        </div>
                        <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0; border-bottom: 1px solid #333;">
                            <span>Slippage Tax (Buy/Sell):</span>
                            <span style="font-weight: 700; color: #ffffff;">${buyTax} / ${sellTax}</span>
                        </div>
                        <div class="result-row" style="display: flex; justify-content: space-between; padding: 0.85rem 0;">
                            <span>Contract Source:</span>
                            <span style="font-weight: 700; color: #ffffff;">${openSource}</span>
                        </div>
                    `;
                } else {
                    resultsBox.innerHTML = `
                        <h4>Scan Findings</h4>
                        <p style="color: #ef4444; font-size: 0.9rem;">No metadata found. Please check network selection.</p>
                    `;
                }
            } catch (err) {
                resultsBox.innerHTML = `
                    <h4>Scan Findings</h4>
                    <p style="color: #ef4444; font-size: 0.9rem;">API request failed. Network connection error.</p>
                `;
            }
        });
    }
});

// Crypto Converter — CoinPaprika ile
async function convertCrypto() {
    const amount = parseFloat(document.getElementById('conv-amount').value);
    const from = document.getElementById('conv-from').value.toLowerCase().trim();
    const to = document.getElementById('conv-to').value.toLowerCase();
    const resultEl = document.getElementById('conv-result');

    if (!amount || !from) {
        alert("Please enter both amount and coin ID");
        return;
    }

    resultEl.innerHTML = "Calculating...";

    try {
        // CoinPaprika top 500 ticker'da ara
        const tickers = await cpFetch('https://api.coinpaprika.com/v1/tickers?limit=500');

        const ticker = tickers.find(t =>
            t.id === from ||
            t.id.endsWith('-' + from) ||
            t.id.replace(/^[a-z0-9]+-/, '') === from ||
            t.symbol.toLowerCase() === from ||
            t.name.toLowerCase() === from
        );

        if (!ticker?.quotes?.USD) {
            resultEl.innerHTML = "<span style='color: var(--red, #ef4444);'>Coin not found. Try symbol (e.g., 'btc') or name (e.g., 'bitcoin').</span>";
            return;
        }

        const usdPrice = ticker.quotes.USD.price;
        const totalUsd = usdPrice * amount;
        let finalValue = totalUsd;
        let toLabel = 'USD';

        // EUR ve TRY için USD üzerinden çevir (alternative.me Fear & Greed gibi free FX API)
        if (to === 'eur' || to === 'try') {
            try {
                const fxResponse = await fetch(`https://open.er-api.com/v6/latest/USD`);
                const fxData = await fxResponse.json();
                if (fxData.result === 'success' && fxData.rates) {
                    if (to === 'eur') {
                        finalValue = totalUsd * (fxData.rates.EUR || 0.92);
                        toLabel = 'EUR';
                    } else if (to === 'try') {
                        finalValue = totalUsd * (fxData.rates.TRY || 34);
                        toLabel = 'TRY';
                    }
                }
            } catch (fxErr) {
                console.error('FX API error:', fxErr);
            }
        } else if (to === 'usd') {
            toLabel = 'USD';
        }

        resultEl.innerHTML = `
            <div style="font-size: 1rem; color: var(--text-secondary, #94a3b8); margin-bottom: 0.5rem;">Total Value:</div>
            <div style="font-size: 1.4rem; font-weight: 700; color: var(--green, #10b981); font-family: 'JetBrains Mono', monospace;">
                ${amount.toLocaleString()} ${ticker.symbol} = ${finalValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} ${toLabel}
            </div>
            <div style="font-size: 0.78rem; color: var(--text-muted, #64748b); margin-top: 0.4rem;">
                1 ${ticker.symbol} = $${usdPrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6})}
            </div>
        `;
    } catch (e) {
        console.error('Converter error:', e);
        resultEl.innerHTML = "<span style='color: var(--red, #ef4444);'>Error fetching conversion data.</span>";
    }
}

// ============================================
// MULTIPLE CHARTS WORKSPACE
// ============================================
class MultipleChartsWorkspace {
    constructor() {
        this.loaded = false;
        this.storageKey = 'alphaNexus.multipleChartsWorkspace';

        this.defaultSymbols = [
            'BTCUSDT',
            'ETHUSDT',
            'SOLUSDT',
            'BNBUSDT',
            'XRPUSDT',
            'DOGEUSDT'
        ];

        this.cacheElements();
        this.loadSavedState();
        this.bindEvents();
        this.observeSection();
    }

    cacheElements() {
        this.els = {
            layout: document.getElementById('mcw-layout'),
            interval: document.getElementById('mcw-interval'),
            style: document.getElementById('mcw-style'),
            symbols: document.getElementById('mcw-symbols'),
            renderBtn: document.getElementById('mcw-render-btn'),
            saveBtn: document.getElementById('mcw-save-btn'),
            status: document.getElementById('mcw-status'),
            lastUpdate: document.getElementById('mcw-last-update'),
            grid: document.getElementById('mcw-grid')
        };
    }

    bindEvents() {
        this.els.renderBtn?.addEventListener('click', () => this.renderWorkspace(true));
        this.els.saveBtn?.addEventListener('click', () => this.saveWorkspace());

        this.els.layout?.addEventListener('change', () => this.renderWorkspace(true));
        this.els.interval?.addEventListener('change', () => this.renderWorkspace(true));
        this.els.style?.addEventListener('change', () => this.renderWorkspace(true));

        document.querySelectorAll('.mcw-preset-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const symbols = btn.dataset.symbols || '';
                const layout = btn.dataset.layout || '4';

                if (this.els.symbols) this.els.symbols.value = symbols;
                if (this.els.layout) this.els.layout.value = layout;

                this.renderWorkspace(true);
            });
        });
    }

    observeSection() {
        const check = () => {
            const section = document.getElementById('multiple-charts');

            if (section && section.classList.contains('active') && !this.loaded) {
                this.renderWorkspace();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'multiple-charts') {
                link.addEventListener('click', () => setTimeout(check, 180));
            }
        });

        setTimeout(check, 500);
    }

    renderWorkspace(force = false) {
        if (this.loaded && !force) return;

        this.loaded = true;

        if (!this.els.grid) return;

        if (typeof TradingView === 'undefined') {
            this.renderError('TradingView library is not loaded.');
            return;
        }

        this.setStatus('Rendering multiple charts...');

        const layout = Number(this.els.layout?.value || 4);
        const symbols = this.getSymbols(layout);
        const interval = this.els.interval?.value || '60';
        const style = this.els.style?.value || '1';

        this.els.grid.dataset.layout = String(layout);
        this.els.grid.innerHTML = '';

        symbols.forEach((symbol, index) => {
            const normalized = this.normalizeSymbol(symbol);
            const containerId = `mcw-chart-${index}-${Date.now()}`;

            const card = document.createElement('div');
            card.className = 'mcw-chart-card';

            card.innerHTML = `
                <div class="mcw-chart-header">
                    <strong>${this.escapeHtml(normalized)}</strong>
                    <span>${this.escapeHtml(this.getIntervalLabel(interval))}</span>
                </div>
                <div id="${containerId}" class="mcw-chart-container"></div>
            `;

            this.els.grid.appendChild(card);

            this.createWidget({
                containerId,
                symbol: normalized,
                interval,
                style
            });
        });

        if (this.els.lastUpdate) {
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
        }

        this.setStatus(`${symbols.length} charts rendered successfully.`);
    }

    createWidget({ containerId, symbol, interval, style }) {
        new TradingView.widget({
            autosize: true,
            symbol,
            interval,
            timezone: 'Etc/UTC',
            theme: 'dark',
            style,
            locale: 'en',
            enable_publishing: false,
            backgroundColor: '#161A1E',
            gridColor: '#2B3139',
            allow_symbol_change: true,
            hide_side_toolbar: false,
            hide_top_toolbar: false,
            withdateranges: true,
            save_image: false,
            studies: [],
            container_id: containerId
        });
    }

    getSymbols(layout) {
        const raw = this.els.symbols?.value || '';

        let symbols = raw
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);

        if (!symbols.length) {
            symbols = [...this.defaultSymbols];
        }

        while (symbols.length < layout) {
            symbols.push(this.defaultSymbols[symbols.length % this.defaultSymbols.length]);
        }

        return symbols.slice(0, layout);
    }

    normalizeSymbol(symbol) {
        let s = String(symbol || '').trim().toUpperCase();

        if (!s) return 'BINANCE:BTCUSDT';

        if (s.includes(':')) {
            return s;
        }

        s = s
            .replace('/', '')
            .replace('-', '')
            .replace('_', '');

        const knownQuotes = ['USDT', 'USDC', 'USD', 'BTC', 'ETH', 'TRY', 'EUR'];
        const hasQuote = knownQuotes.some((quote) => s.endsWith(quote));

        if (!hasQuote) {
            s = `${s}USDT`;
        }

        return `BINANCE:${s}`;
    }

    getIntervalLabel(interval) {
        const labels = {
            '1': '1m',
            '5': '5m',
            '15': '15m',
            '30': '30m',
            '60': '1h',
            '240': '4h',
            D: '1D',
            W: '1W'
        };

        return labels[interval] || interval;
    }

    saveWorkspace() {
        const state = {
            layout: this.els.layout?.value || '4',
            interval: this.els.interval?.value || '60',
            style: this.els.style?.value || '1',
            symbols: this.els.symbols?.value || ''
        };

        localStorage.setItem(this.storageKey, JSON.stringify(state));
        this.setStatus('Workspace saved locally.');
    }

    loadSavedState() {
        try {
            const saved = JSON.parse(localStorage.getItem(this.storageKey) || '{}');

            if (saved.layout && this.els.layout) this.els.layout.value = saved.layout;
            if (saved.interval && this.els.interval) this.els.interval.value = saved.interval;
            if (saved.style && this.els.style) this.els.style.value = saved.style;
            if (saved.symbols && this.els.symbols) this.els.symbols.value = saved.symbols;
        } catch {
            // ignore broken localStorage
        }
    }

    renderError(message) {
        this.setStatus(`Multiple Charts failed: ${message}`);

        if (this.els.grid) {
            this.els.grid.innerHTML = `
                <div class="mcw-empty-note" style="color:var(--red);">
                    ${this.escapeHtml(message)}
                </div>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) {
            this.els.status.textContent = message;
        }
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
// ADVANCED CHART (TradingView Advanced widget)
// ============================================
class AdvancedChart {
    constructor() {
        this.currentSymbol = 'BINANCE:BTCUSDT';
        this.loaded = false;
        this.observeSection();
        this.bindControls();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('advanced-chart');
            if (sec && sec.classList.contains('active') && !this.loaded) this.renderChart();
        };
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'advanced-chart') l.addEventListener('click', () => setTimeout(check, 120));
        });
        setTimeout(check, 500);
    }

    bindControls() {
        const input = document.getElementById('adv-symbol-input');
        const btn = document.getElementById('adv-symbol-btn');
        btn?.addEventListener('click', () => {
            let s = input.value.trim().toUpperCase();
            if (!s) return;
            if (!s.includes(':')) s = 'BINANCE:' + s;
            this.currentSymbol = s;
            this.loaded = false;
            this.renderChart();
        });
        input?.addEventListener('keypress', (e) => { if (e.key === 'Enter') btn.click(); });

        document.querySelectorAll('#advanced-chart .adv-quick-symbols button').forEach(b => {
            b.addEventListener('click', () => {
                this.currentSymbol = b.dataset.sym;
                this.loaded = false;
                this.renderChart();
            });
        });
    }

    renderChart() {
        const container = document.getElementById('tv-advanced-chart');
        if (!container || typeof TradingView === 'undefined') return;
        this.loaded = true;
        container.innerHTML = '';
        new TradingView.widget({
            "autosize": true,
            "symbol": this.currentSymbol,
            "interval": "240",
            "timezone": "Etc/UTC",
            "theme": "dark",
            "style": "1",
            "locale": "en",
            "enable_publishing": false,
            "backgroundColor": "#161A1E",
            "gridColor": "#2B3139",
            "allow_symbol_change": true,
            "hide_side_toolbar": false,
            "studies": ["RSI@tv-basicstudies", "MASimple@tv-basicstudies"],
            "container_id": "tv-advanced-chart"
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('advanced-chart')) window.advancedChart = new AdvancedChart();
});

// ============================================
// ORDER BOOK DEPTH (Binance depth endpoint)
// ============================================
class OrderBook {
    constructor() {
        this.symbol = 'BTCUSDT';
        this.refreshInterval = null;
        this.observeSection();
        this.bindControls();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('orderbook');
            if (sec && sec.classList.contains('active')) {
                this.load();
                if (!this.refreshInterval) this.refreshInterval = setInterval(() => {
                    const s = document.getElementById('orderbook');
                    if (s && s.classList.contains('active')) this.load();
                }, 5000);
            }
        };
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'orderbook') l.addEventListener('click', () => setTimeout(check, 120));
        });
        setTimeout(check, 500);
    }

    bindControls() {
        document.querySelectorAll('#ob-symbols button').forEach(b => {
            b.addEventListener('click', () => {
                document.querySelectorAll('#ob-symbols button').forEach(x => x.classList.remove('active'));
                b.classList.add('active');
                this.symbol = b.dataset.sym;
                this.load();
            });
        });
        document.getElementById('ob-refresh')?.addEventListener('click', () => this.load());
    }

    async load() {
        try {
            const data = await fetch(`https://api.binance.com/api/v3/depth?symbol=${this.symbol}&limit=20`).then(r => r.json());
            if (!data.bids || !data.asks) return;
            this.render(data);
        } catch (e) {
            console.error('OrderBook error:', e);
        }
    }

    render(data) {
        const bids = data.bids.map(b => ({ price: parseFloat(b[0]), qty: parseFloat(b[1]) }));
        const asks = data.asks.map(a => ({ price: parseFloat(a[0]), qty: parseFloat(a[1]) }));

        const bestBid = bids[0]?.price || 0;
        const bestAsk = asks[0]?.price || 0;
        const mid = (bestBid + bestAsk) / 2;
        const spread = bestAsk - bestBid;
        const spreadPct = mid ? (spread / mid * 100) : 0;

        const bidVol = bids.reduce((s, b) => s + b.qty, 0);
        const askVol = asks.reduce((s, a) => s + a.qty, 0);

        const fmtP = (p) => p >= 1 ? p.toLocaleString(undefined, {maximumFractionDigits: 2}) : p.toLocaleString(undefined, {maximumFractionDigits: 6});
        document.getElementById('ob-mid').textContent = '$' + fmtP(mid);
        document.getElementById('ob-spread').textContent = '$' + fmtP(spread) + ` (${spreadPct.toFixed(3)}%)`;
        document.getElementById('ob-bid-vol').textContent = bidVol.toLocaleString(undefined, {maximumFractionDigits: 2});
        document.getElementById('ob-ask-vol').textContent = askVol.toLocaleString(undefined, {maximumFractionDigits: 2});

        const maxQty = Math.max(...bids.map(b => b.qty), ...asks.map(a => a.qty));

        const bidsEl = document.getElementById('ob-bids');
        const asksEl = document.getElementById('ob-asks');
        if (bidsEl) bidsEl.innerHTML = bids.map(b => `
            <div class="ob-row">
                <div class="ob-row-fill" style="width:${(b.qty/maxQty*100).toFixed(1)}%"></div>
                <span class="ob-price-bid">$${fmtP(b.price)}</span>
                <span class="ob-amt">${b.qty.toLocaleString(undefined,{maximumFractionDigits:3})}</span>
            </div>`).join('');
        if (asksEl) asksEl.innerHTML = asks.map(a => `
            <div class="ob-row">
                <div class="ob-row-fill" style="width:${(a.qty/maxQty*100).toFixed(1)}%"></div>
                <span class="ob-price-ask">$${fmtP(a.price)}</span>
                <span class="ob-amt">${a.qty.toLocaleString(undefined,{maximumFractionDigits:3})}</span>
            </div>`).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('orderbook')) window.orderBook = new OrderBook();
});

// ============================================
// FEES & REVENUE (DeFiLlama /overview/fees)
// ============================================
class FeesRevenue {
    constructor() { this.init(); }

    async init() { await this.load(); }

    async load() {
        try {
            const [feesRes, revRes] = await Promise.all([
                fetch('https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true').then(r => r.json()),
                fetch('https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyRevenue').then(r => r.json()).catch(() => null)
            ]);

            const revMap = {};
            if (revRes && Array.isArray(revRes.protocols)) {
                revRes.protocols.forEach(p => { revMap[p.name] = p.total24h || 0; });
            }

            const protocols = (feesRes.protocols || [])
                .filter(p => p.total24h > 0)
                .map(p => ({
                    name: p.name, category: p.category || '—',
                    fees24h: p.total24h || 0,
                    rev24h: revMap[p.name] != null ? revMap[p.name] : null,
                    fees7d: p.total7d || 0,
                    fees30d: p.total30d || 0
                }))
                .sort((a, b) => b.fees24h - a.fees24h)
                .slice(0, 50);

            this.render(protocols);
        } catch (e) {
            console.error('FeesRevenue error:', e);
            const tbody = document.getElementById('fees-tbody');
            if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:2rem;color:var(--text-secondary)">Failed to load. <button onclick="window.feesRevenue?.load()" style="background:transparent;border:1px solid var(--border);color:var(--text-secondary);padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer">Retry</button></td></tr>`;
        }
    }

    fmt(v) {
        if (v == null) return '—';
        if (v >= 1e9) return '$' + (v/1e9).toFixed(2) + 'B';
        if (v >= 1e6) return '$' + (v/1e6).toFixed(2) + 'M';
        if (v >= 1e3) return '$' + (v/1e3).toFixed(1) + 'K';
        return '$' + v.toFixed(0);
    }

    render(protocols) {
        const tbody = document.getElementById('fees-tbody');
        if (!tbody) return;
        const info = document.getElementById('fees-info');
        if (info) info.textContent = `Top ${protocols.length} protocols by 24h fees`;

        tbody.innerHTML = protocols.map((p, i) => `
            <tr>
                <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace">${i+1}</td>
                <td style="font-weight:600">${p.name}</td>
                <td><span class="defi-category-badge">${p.category}</span></td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:600">${this.fmt(p.fees24h)}</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--green)">${this.fmt(p.rev24h)}</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${this.fmt(p.fees7d)}</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${this.fmt(p.fees30d)}</td>
            </tr>`).join('');

        const upd = document.getElementById('fees-update');
        if (upd) upd.textContent = 'Updated: ' + new Date().toLocaleTimeString();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('fees-revenue')) window.feesRevenue = new FeesRevenue();
});

// ============================================
// STABLECOINS DASHBOARD (DeFiLlama stablecoins)
// ============================================
class StablecoinDashboard {
    constructor() { this.init(); }

    async init() { await this.load(); }

    async load() {
        try {
            const data = await fetch('https://stablecoins.llama.fi/stablecoins?includePrices=true').then(r => r.json());
            const list = (data.peggedAssets || [])
                .map(s => ({
                    name: s.name, symbol: s.symbol,
                    mcap: s.circulating?.peggedUSD || 0,
                    price: s.price || null,
                    pegType: (s.pegType || 'peggedUSD').replace('pegged', '')
                }))
                .filter(s => s.mcap > 0)
                .sort((a, b) => b.mcap - a.mcap);

            const total = list.reduce((sum, s) => sum + s.mcap, 0);
            this.render(list, total);
        } catch (e) {
            console.error('Stablecoin error:', e);
            const tbody = document.getElementById('stable-tbody');
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2rem;color:var(--text-secondary)">Failed to load. <button onclick="window.stablecoinDashboard?.load()" style="background:transparent;border:1px solid var(--border);color:var(--text-secondary);padding:0.25rem 0.75rem;border-radius:4px;cursor:pointer">Retry</button></td></tr>`;
        }
    }

    fmt(v) {
        if (v >= 1e9) return '$' + (v/1e9).toFixed(2) + 'B';
        if (v >= 1e6) return '$' + (v/1e6).toFixed(2) + 'M';
        return '$' + (v/1e3).toFixed(0) + 'K';
    }

    render(list, total) {
        document.getElementById('stable-total').textContent = this.fmt(total);
        document.getElementById('stable-count').textContent = `${list.length} coins`;
        if (list[0]) {
            document.getElementById('stable-leader').textContent = list[0].symbol;
            document.getElementById('stable-leader-share').textContent = (list[0].mcap / total * 100).toFixed(1) + '% dominance';
        }
        const offPeg = list.filter(s => s.price != null && Math.abs(s.price - 1) > 0.01);
        document.getElementById('stable-offpeg').textContent = offPeg.length;

        const tbody = document.getElementById('stable-tbody');
        if (!tbody) return;
        tbody.innerHTML = list.slice(0, 30).map((s, i) => {
            const dom = (s.mcap / total * 100).toFixed(2);
            let priceStr = '—', priceColor = 'var(--text-secondary)';
            if (s.price != null) {
                priceStr = '$' + s.price.toFixed(4);
                priceColor = Math.abs(s.price - 1) > 0.01 ? 'var(--red)' : 'var(--green)';
            }
            return `
            <tr>
                <td style="color:var(--text-muted);font-family:'JetBrains Mono',monospace">${i+1}</td>
                <td><span style="font-weight:600">${s.symbol}</span> <span class="coin-cell-sym">${s.name}</span></td>
                <td style="font-family:'JetBrains Mono',monospace;color:${priceColor}">${priceStr}</td>
                <td style="font-family:'JetBrains Mono',monospace;font-weight:600">${this.fmt(s.mcap)}</td>
                <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">${dom}%</td>
                <td><span class="yield-chain-badge">${s.pegType}</span></td>
            </tr>`;
        }).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('stablecoins')) window.stablecoinDashboard = new StablecoinDashboard();
});

// ============================================
// MACRO CALENDAR & CHARTS (TradingView)
// ============================================
class MacroCalendar {
    constructor() {
        this.loaded = false;
        this.observeSection();
    }

    observeSection() {
        const check = () => {
            const sec = document.getElementById('macro-calendar');
            // Kullanıcı bu sekmeye tıkladığında grafikleri yükle
            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.loadWidgets();
            }
        };
        
        document.querySelectorAll('.sidebar-link').forEach(l => {
            if (l.dataset.section === 'macro-calendar') {
                l.addEventListener('click', () => setTimeout(check, 100));
            }
        });
    }

loadWidgets() {
        this.loaded = true;

        // DXY (Dolar Endeksi) Grafiği 
        // ÇÖZÜM: TVC:DXY yerine kısıtlaması olmayan CAPITALCOM:DXY kullanıyoruz
        if (document.getElementById('tv-dxy-chart') && typeof TradingView !== 'undefined') {
            new TradingView.widget({
                "autosize": true,
                "symbol": "CAPITALCOM:DXY", 
                "interval": "D",
                "timezone": "Etc/UTC",
                "theme": "dark",
                "style": "3", // 3 = Alan (Area) Grafiği
                "locale": "en",
                "enable_publishing": false,
                "backgroundColor": "#161A1E",
                "gridColor": "#2B3139",
                "hide_top_toolbar": true,
                "hide_legend": false,
                "save_image": false,
                "container_id": "tv-dxy-chart"
            });
        }

        // ABD 10 Yıllık Tahvil Getirisi Grafiği
        // ÇÖZÜM: TVC:US10Y yerine düz US10Y veya Ekonomi verisi kullanıyoruz
        if (document.getElementById('tv-us10y-chart') && typeof TradingView !== 'undefined') {
            new TradingView.widget({
                "autosize": true,
                "symbol": "US10Y",
                "interval": "D",
                "timezone": "Etc/UTC",
                "theme": "dark",
                "style": "3",
                "locale": "en",
                "enable_publishing": false,
                "backgroundColor": "#161A1E",
                "gridColor": "#2B3139",
                "hide_top_toolbar": true,
                "hide_legend": false,
                "save_image": false,
                "container_id": "tv-us10y-chart"
            });
        }

        // Crypto Market Cap & Dominance grafikleri (CRYPTOCAP)
        const cryptoCaps = [
            { id: 'tv-total-mcap', symbol: 'CRYPTOCAP:TOTAL' },
            { id: 'tv-btc-dom',    symbol: 'CRYPTOCAP:BTC.D' },
            { id: 'tv-total2',     symbol: 'CRYPTOCAP:TOTAL2' }
        ];
        cryptoCaps.forEach(c => {
            if (document.getElementById(c.id) && typeof TradingView !== 'undefined') {
                new TradingView.widget({
                    "autosize": true,
                    "symbol": c.symbol,
                    "interval": "D",
                    "timezone": "Etc/UTC",
                    "theme": "dark",
                    "style": "3",
                    "locale": "en",
                    "enable_publishing": false,
                    "backgroundColor": "#161A1E",
                    "gridColor": "#2B3139",
                    "hide_top_toolbar": true,
                    "hide_legend": false,
                    "save_image": false,
                    "container_id": c.id
                });
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('macro-calendar')) {
        window.macroCalendar = new MacroCalendar();
    }
});
// ============================================
// PRICE ALERT & NOTIFICATION MANAGER
// ============================================
class PriceAlertManager {
    constructor() {
        this.alerts = JSON.parse(localStorage.getItem('nexus_alerts')) || [];
        this.ws = null;
        this.latestPrices = {}; 
        this.init();
        
        // Test butonu
        window.testPriceAlert = () => this.simulateAlert();
    }

    init() {
        // ÇÖZÜM 1: Bildirim iznini sayfa açılışında İSTEMİYORUZ ki kod çökmesin.
        this.bindEvents();
        this.render();
        this.connect();
    }

    bindEvents() {
        const btn = document.getElementById('add-alert-btn');
        if (btn) {
            btn.addEventListener('click', (e) => {
                // ÇÖZÜM 2: Butonun sayfayı yanlışlıkla yenilemesini engelliyoruz
                e.preventDefault(); 
                this.addAlert();
            });
            console.log("✅ [Price Alerts] Buton başarıyla bağlandı.");
        } else {
            console.error("❌ [Price Alerts] add-alert-btn id'li buton HTML'de bulunamadı!");
        }
    }

    async addAlert() {
        console.log("⏳ [Price Alerts] Alarm ekleme işlemi başlatıldı...");
        
        // ÇÖZÜM 3: Bildirim iznini sadece kullanıcı butona bastığında (şimdi) istiyoruz
        if ("Notification" in window && Notification.permission !== "granted") {
            try {
                await Notification.requestPermission();
            } catch (err) {
                console.warn("Bildirim izni alınamadı veya reddedildi:", err);
            }
        }

        const symbolInput = document.getElementById('alert-symbol');
        const targetInput = document.getElementById('alert-target');
        const conditionInput = document.getElementById('alert-condition');

        let symbol = symbolInput.value.trim().toUpperCase();
        const target = parseFloat(targetInput.value);
        const condition = conditionInput.value;

        if (!symbol || isNaN(target)) {
            alert('Lütfen geçerli bir sembol (Örn: ETH) ve hedef fiyat girin.');
            return;
        }

        if (symbol === 'ETHEREUM' || symbol === 'BITCOIN' || symbol === 'SOLANA') {
            alert("Lütfen uzun isim değil, borsadaki kısa kodu girin! Örn: ETH, BTC veya SOL");
            return;
        }

        if (!symbol.endsWith('USDT') && !symbol.endsWith('USD')) {
            symbol += 'USDT';
        }

        const newAlert = {
            id: Date.now().toString(),
            symbol: symbol,
            target: target,
            condition: condition,
            active: true
        };

        this.alerts.push(newAlert);
        this.save();
        this.render();
        
        console.log(`✅ [Price Alerts] Yeni alarm kuruldu: ${symbol} ${condition} $${target}`);
        
        symbolInput.value = '';
        targetInput.value = '';

        // Alarm kurulduğu an bekletmeden fiyat kontrolü yap
        await this.checkImmediate(newAlert);
    }

    async checkImmediate(alert) {
        try {
            const res = await fetch(`https://fapi.binance.com/fapi/v1/ticker/price?symbol=${alert.symbol}`);
            const data = await res.json();
            
            if (data && data.price) {
                const currentPrice = parseFloat(data.price);
                this.latestPrices[alert.symbol] = currentPrice;
                this.evaluateAlerts();
            } else {
                console.warn(`⚠️ [Price Alerts] ${alert.symbol} fiyatı bulunamadı.`);
            }
        } catch (e) {
            console.error('REST API fiyat çekme hatası:', e);
        }
    }

    deleteAlert(id) {
        this.alerts = this.alerts.filter(a => a.id !== id);
        this.save();
        this.render();
    }

    save() {
        localStorage.setItem('nexus_alerts', JSON.stringify(this.alerts));
    }

    connect() {
        this.ws = new WebSocket('wss://fstream.binance.com/ws/!miniTicker@arr');

        this.ws.onopen = () => {
            console.log('✅ [Price Alerts] Binance canlı fiyat akışına bağlanıldı.');
        };

        this.ws.onmessage = (event) => {
            if (this.alerts.length === 0) return; 

            try {
                let tickers = JSON.parse(event.data);
                if (tickers.data) tickers = tickers.data;
                if (!Array.isArray(tickers)) tickers = [tickers];

                let priceUpdated = false;
                
                tickers.forEach(t => {
                    if (t.s && t.c) {
                        this.latestPrices[t.s] = parseFloat(t.c);
                        priceUpdated = true;
                    }
                });

                if (priceUpdated) {
                    this.evaluateAlerts();
                }
            } catch (e) { }
        };

        this.ws.onclose = () => {
            setTimeout(() => this.connect(), 5000);
        };
    }

    evaluateAlerts() {
        let triggeredAny = false;

        this.alerts.forEach(alert => {
            if (!alert.active) return;

            const currentPrice = this.latestPrices[alert.symbol];
            if (!currentPrice) return; 

            let triggered = false;
            
            if (alert.condition === 'above' && currentPrice >= alert.target) {
                triggered = true;
            } else if (alert.condition === 'below' && currentPrice <= alert.target) {
                triggered = true;
            }

            if (triggered) {
                console.log(`🚨 [Price Alerts] ALARM TETİKLENDİ: ${alert.symbol} (Mevcut: $${currentPrice} | Hedef: $${alert.target})`);
                this.triggerNotification(alert, currentPrice);
                alert.active = false; 
                triggeredAny = true;
            }
        });

        if (triggeredAny) {
            this.alerts = this.alerts.filter(a => a.active); 
            this.save();
            this.render();
        }
    }

    triggerNotification(alert, currentPrice) {
        const title = `🚨 Price Alert: ${alert.symbol}`;
        const direction = alert.condition === 'above' ? 'above 📈' : 'below 📉';
        const body = `${alert.symbol} has crossed ${direction} $${alert.target.toLocaleString()}!\nCurrent Price: $${currentPrice.toLocaleString(undefined, {maximumFractionDigits:4})}`;

        if ("Notification" in window && Notification.permission === "granted") {
            new Notification(title, {
                body: body,
                icon: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png', 
                requireInteraction: true 
            });
        }

        this.playAlertSound();
    }
    
    simulateAlert() {
        const dummyAlert = { symbol: 'TESTUSDT', condition: 'above', target: 99000, active: true };
        this.triggerNotification(dummyAlert, 99500);
    }

    playAlertSound() {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            oscillator.type = 'square'; 
            
            oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
            oscillator.frequency.setValueAtTime(1108.73, audioCtx.currentTime + 0.15); 

            gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);

            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.4);
        } catch (e) {
            console.error("AudioContext not supported.");
        }
    }

    render() {
        const container = document.getElementById('active-alerts-list');
        if (!container) return;

        if (this.alerts.length === 0) {
            container.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--text-muted);">No active price alerts.</div>`;
            return;
        }

        container.innerHTML = this.alerts.map(a => `
            <div class="alert-item">
                <div class="alert-info">
                    <span class="alert-symbol">${a.symbol}</span>
                    <span class="alert-cond">Target: ${a.condition === 'above' ? '📈 Above' : '📉 Below'} <strong>$${a.target.toLocaleString(undefined, {maximumFractionDigits: 6})}</strong></span>
                </div>
                <button class="alert-delete" onclick="window.priceAlertManager.deleteAlert('${a.id}')">Cancel</button>
            </div>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('crypto-tools')) {
        window.priceAlertManager = new PriceAlertManager();
    }
});
// ============================================================================
// PREMIUM ALPHA MODULES (Auto TA, Max Pain, Wallet Tracker)
// ============================================================================

// ============================================
// NARRATIVE RADAR
// ============================================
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
        const check = () => {
            const sec = document.getElementById('narrative-radar');

            if (sec && sec.classList.contains('active') && !this.loaded) {
                this.runScan();
            }
        };

        document.querySelectorAll('.sidebar-link').forEach((link) => {
            if (link.dataset.section === 'narrative-radar') {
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
        const limit = Number(this.els.limit?.value || 15);

        this.setStatus('Loading CoinGecko category map and trending data...');

        const [categoryList, trending] = await Promise.all([
            this.fetchJson('https://api.coingecko.com/api/v3/coins/categories/list'),
            this.fetchJson('https://api.coingecko.com/api/v3/search/trending').catch(() => ({ coins: [], categories: [] }))
        ]);

        this.parseTrending(trending);

        const resolved = this.narratives.map((narrative) => ({
            ...narrative,
            categoryId: this.resolveCategoryId(narrative, categoryList)
        }));

        this.setStatus('Scanning narrative market data...');

        const results = [];

        for (const narrative of resolved) {
            const data = await this.fetchNarrativeData(narrative, limit);
            if (data) results.push(data);

            await this.sleep(3500);
        }

        this.results = results.filter(Boolean);

        this.render();
        this.renderSummary();
        this.renderInsights();
        this.renderChart();

        this.setStatus(`${this.results.length} narratives scanned successfully.`);

        if (this.els.lastUpdate) {
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
        }
    } catch (error) {
        console.error('❌ [Narrative Radar] Error:', error);
        this.renderError(error.message || 'Narrative scan failed.');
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
                text: `${trending.length} narratives overlap with current CoinGecko trending coins/categories.`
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

        if (this.els.refreshBtn) this.els.refreshBtn.disabled = false;

        if (this.els.cards) {
            this.els.cards.innerHTML = `<div class="narrative-empty-note" style="color:var(--red);">${this.escapeHtml(message)}</div>`;
        }

        if (this.els.tbody) {
            this.els.tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center" style="padding:2.5rem;color:var(--red)">
                        Narrative scan failed. CoinGecko may be rate-limited.
                    </td>
                </tr>
            `;
        }
    }

    setStatus(message) {
        if (this.els.status) this.els.status.textContent = message;
        if (this.els.refreshBtn) this.els.refreshBtn.disabled = false;
    }

async fetchJson(url, retries = 1) {
    let fetchUrl = url;

    if (url.includes('api.coingecko.com')) {
        const urlObj = new URL(url);

        const proxyParams = new URLSearchParams();
        proxyParams.set('endpoint', urlObj.pathname);

        urlObj.searchParams.forEach((value, key) => {
            proxyParams.set(key, value);
        });

        fetchUrl = `/api/coingecko?${proxyParams.toString()}`;
    }

    for (let attempt = 0; attempt <= retries; attempt++) {
        const response = await fetch(fetchUrl);

        let data = null;

        try {
            data = await response.json();
        } catch {
            data = null;
        }

        if (response.ok) {
            return data;
        }

        if (response.status === 429) {
            throw new Error('CoinGecko rate limit reached. Please wait 1-2 minutes and scan again.');
        }

        if (response.status >= 500 && attempt < retries) {
            console.warn('[Narrative Radar] CoinGecko proxy retry...', response.status);
            await this.sleep(3000);
            continue;
        }

        throw new Error(data?.error || data?.status?.error_message || `API error: ${response.status}`);
    }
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

        if (numeric >= 100) return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
        if (numeric >= 1) return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;

        return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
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

            btcLatest: document.getElementById('inst-btc-etf-latest'),
            btcNote: document.getElementById('inst-btc-etf-note'),
            ethLatest: document.getElementById('inst-eth-etf-latest'),
            ethNote: document.getElementById('inst-eth-etf-note'),
            rwaTvl: document.getElementById('inst-rwa-tvl'),
            treasuryBtc: document.getElementById('inst-treasury-btc'),

            btcList: document.getElementById('inst-btc-etf-list'),
            ethList: document.getElementById('inst-eth-etf-list'),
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

        this.loaded = true;
        this.isLoading = true;
        this.setStatus('Loading ETF, RWA and treasury data...');

        try {
            const response = await fetch(`/api/institutional-dashboard?t=${Date.now()}`, {
    cache: 'no-store'
});
            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(payload?.error || `Institutional API error: ${response.status}`);
            }

            this.data = payload;
            this.render();

            this.setStatus(`Institutional data loaded. Last update: ${new Date().toLocaleTimeString()}`);
        } catch (error) {
            console.error('❌ [Institutional Dashboard]', error);
            this.setStatus(`Institutional dashboard failed: ${error.message}`);
        } finally {
            this.isLoading = false;
        }
    }

    render() {
        if (!this.data) return;

        this.renderSummary();
        this.renderEtfLists();
        this.renderRwaTable();
        this.renderTreasuryTable();
    }

    renderSummary() {
        const btc = this.data.etf?.btc;
        const eth = this.data.etf?.eth;

        if (this.els.btcLatest) {
            const latest = btc?.latest?.totalFlowUsdM;

            this.els.btcLatest.textContent = latest === undefined || latest === null
                ? '--'
                : `${latest >= 0 ? '+' : ''}$${latest.toFixed(1)}M`;

            this.els.btcLatest.className = latest >= 0 ? 'positive-change' : 'negative-change';
        }

        if (this.els.btcNote) {
            this.els.btcNote.textContent = btc?.latest
                ? `${btc.latest.date} · 7D: ${btc.totalLast7 >= 0 ? '+' : ''}$${btc.totalLast7.toFixed(1)}M`
                : 'No BTC ETF data';
        }

        if (this.els.ethLatest) {
            const latest = eth?.latest?.totalFlowUsdM;

            this.els.ethLatest.textContent = latest === undefined || latest === null
                ? '--'
                : `${latest >= 0 ? '+' : ''}$${latest.toFixed(1)}M`;

            this.els.ethLatest.className = latest >= 0 ? 'positive-change' : 'negative-change';
        }

        if (this.els.ethNote) {
            this.els.ethNote.textContent = eth?.latest
                ? `${eth.latest.date} · 7D: ${eth.totalLast7 >= 0 ? '+' : ''}$${eth.totalLast7.toFixed(1)}M`
                : 'No ETH ETF data';
        }

        if (this.els.rwaTvl) {
            this.els.rwaTvl.textContent = this.formatCurrency(this.data.rwa?.totalTvl || 0);
        }

        if (this.els.treasuryBtc) {
            this.els.treasuryBtc.textContent = `${this.formatAmount(this.data.treasury?.totalBtc || 0)} BTC`;
        }
    }

    renderEtfLists() {
        this.renderEtfList(this.els.btcList, this.data.etf?.btc?.last7 || []);
        this.renderEtfList(this.els.ethList, this.data.etf?.eth?.last7 || []);
    }

    renderEtfList(container, rows) {
        if (!container) return;

        if (!rows.length) {
            container.innerHTML = '<div class="inst-empty-note">No ETF rows available.</div>';
            return;
        }

        container.innerHTML = rows.slice().reverse().map((row) => `
            <div class="inst-list-item">
                <div>
                    <strong>${this.escapeHtml(row.date)}</strong>
                    <span>${this.escapeHtml(row.asset)} ETF Total Flow</span>
                </div>
                <b class="${row.totalFlowUsdM >= 0 ? 'positive-change' : 'negative-change'}">
                    ${row.totalFlowUsdM >= 0 ? '+' : ''}$${row.totalFlowUsdM.toFixed(1)}M
                </b>
            </div>
        `).join('');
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
                        No treasury rows parsed.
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
        const n = Number(value || 0);
        const sign = n < 0 ? '-' : '';
        const abs = Math.abs(n);

        if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
        if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
        if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
        if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;

        return `${sign}$${abs.toFixed(0)}`;
    }

    formatAmount(value) {
        const n = Number(value || 0);
        return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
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
        const url = `/api/defillama-cex-transparency?t=${Date.now()}`;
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
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
        }

        this.setStatus(`${this.data.length} real DeFiLlama CEX Transparency rows loaded.`);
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

        this.renderError(error.message || 'Failed to load real CEX data.');
    } finally {
        this.isLoading = false;

        if (this.els.refreshBtn) {
            this.els.refreshBtn.disabled = false;
        }
    }
}

    enrichCex(item) {
        const assets = Number(item.assets || 0);
        const cleanAssets = Number(item.cleanAssets || 0);
        const inflow24h = Number(item.inflow24h || 0);
        const inflow7d = Number(item.inflow7d || 0);
        const inflow1m = Number(item.inflow1m || 0);
        const spotVolume = Number(item.spotVolume || 0);
        const openInterest24h = Number(item.openInterest24h || 0);
        const avgLeverage = Number(item.avgLeverage || 0);

        const cleanRatio = assets > 0 && cleanAssets > 0
            ? (cleanAssets / assets) * 100
            : 0;

        const oiToAssets = assets > 0 && openInterest24h > 0
            ? (openInterest24h / assets) * 100
            : 0;

        const risk = this.calculateRisk({
            assets,
            cleanRatio,
            inflow24h,
            inflow7d,
            inflow1m,
            openInterest24h,
            oiToAssets,
            avgLeverage
        });

        const signal = this.getSignal({
            inflow24h,
            inflow7d,
            inflow1m,
            riskScore: risk.score,
            oiToAssets,
            avgLeverage
        });

        return {
            ...item,
            assets,
            cleanAssets,
            inflow24h,
            inflow7d,
            inflow1m,
            spotVolume,
            openInterest24h,
            avgLeverage,
            cleanRatio,
            oiToAssets,
            risk,
            signal
        };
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

        if (cleanRatio > 0 && cleanRatio < 75) score += 12;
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
            if (sort === 'clean_assets_desc') return b.cleanAssets - a.cleanAssets;
            if (sort === 'inflow_24h_desc') return b.inflow24h - a.inflow24h;
            if (sort === 'inflow_7d_desc') return b.inflow7d - a.inflow7d;
            if (sort === 'inflow_1m_desc') return b.inflow1m - a.inflow1m;
            if (sort === 'risk_desc') return b.risk.score - a.risk.score;

            return b.assets - a.assets;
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
        const all = this.data;

        const totalAssets = all.reduce((sum, item) => sum + item.assets, 0);
        const totalCleanAssets = all.reduce((sum, item) => sum + item.cleanAssets, 0);
        const total24hInflows = all.reduce((sum, item) => sum + item.inflow24h, 0);
        const highRisk = all.filter((item) => item.risk.score >= 70);
        const largest = [...all].sort((a, b) => b.assets - a.assets)[0];

        if (this.els.totalAssets) this.els.totalAssets.textContent = this.formatCurrency(totalAssets);
        if (this.els.cleanAssets) this.els.cleanAssets.textContent = this.formatCurrency(totalCleanAssets);

        if (this.els.inflow24h) {
            this.els.inflow24h.textContent = `${total24hInflows >= 0 ? '+' : ''}${this.formatCurrency(total24hInflows)}`;
            this.els.inflow24h.className = total24hInflows >= 0 ? 'positive-change' : 'negative-change';
        }

        if (this.els.totalNote) {
            this.els.totalNote.textContent = largest
                ? `${all.length} CEXs · largest: ${largest.name}`
                : 'Waiting for data';
        }

        if (this.els.highRiskCount) {
            this.els.highRiskCount.textContent = highRisk.length;
        }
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

        const chartRows = [...rows]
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
        if (!this.els.insights) return;

        if (!rows.length) {
            this.els.insights.innerHTML = '<div class="cex-empty-note">No CEX data matches selected filters.</div>';
            return;
        }

        const all = this.data;
        const totalAssets = all.reduce((sum, item) => sum + item.assets, 0);
        const largest = [...all].sort((a, b) => b.assets - a.assets)[0];
        const biggestInflow = [...all].sort((a, b) => b.inflow24h - a.inflow24h)[0];
        const biggestOutflow = [...all].sort((a, b) => a.inflow24h - b.inflow24h)[0];
        const net24h = all.reduce((sum, item) => sum + item.inflow24h, 0);

        const largestDominance = largest && totalAssets > 0
            ? (largest.assets / totalAssets) * 100
            : 0;

        const cards = [
            {
                icon: '🏦',
                title: 'Largest CEX Assets',
                text: largest
                    ? `${largest.name} holds ${largestDominance.toFixed(1)}% of tracked CEX assets.`
                    : 'No largest CEX found.'
            },
            {
                icon: net24h >= 0 ? '📥' : '📤',
                title: 'Real 24h Net Inflows',
                text: `Total tracked 24h inflows: ${net24h >= 0 ? '+' : ''}${this.formatCurrency(net24h)}.`
            },
            {
                icon: '🚀',
                title: 'Biggest 24h Inflow',
                text: biggestInflow
                    ? `${biggestInflow.name}: ${biggestInflow.inflow24h >= 0 ? '+' : ''}${this.formatCurrency(biggestInflow.inflow24h)}.`
                    : 'No positive inflow detected.'
            },
            {
                icon: '⚠️',
                title: 'Biggest 24h Outflow',
                text: biggestOutflow
                    ? `${biggestOutflow.name}: ${this.formatCurrency(biggestOutflow.inflow24h)}.`
                    : 'No negative outflow detected.'
            }
        ];

        this.els.insights.innerHTML = cards.map((card) => `
            <div class="cex-insight-card">
                <div class="cex-insight-icon">${card.icon}</div>
                <div>
                    <strong>${this.escapeHtml(card.title)}</strong>
                    <p>${this.escapeHtml(card.text)}</p>
                </div>
            </div>
        `).join('');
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

        if (!flags.length) {
            flags.push({
                icon: '✅',
                title: 'No major reserve stress',
                text: 'No extreme concentration, large outflow, or leverage stress detected.'
            });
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
                                <span>DeFiLlama CEX</span>
                            </div>
                        </div>
                    </td>
                    <td>${this.formatCurrency(item.assets)}</td>
                    <td>${item.cleanAssets ? this.formatCurrency(item.cleanAssets) : '--'}</td>
                    <td class="${inflow24Class}">
                        ${item.inflow24h >= 0 ? '+' : ''}${this.formatCurrency(item.inflow24h)}
                    </td>
                    <td class="${inflow7Class}">
                        ${item.inflow7d >= 0 ? '+' : ''}${this.formatCurrency(item.inflow7d)}
                    </td>
                    <td class="${inflow1mClass}">
                        ${item.inflow1m >= 0 ? '+' : ''}${this.formatCurrency(item.inflow1m)}
                    </td>
                    <td>${item.spotVolume ? this.formatCurrency(item.spotVolume) : '--'}</td>
                    <td>${item.openInterest24h ? this.formatCurrency(item.openInterest24h) : '--'}</td>
                    <td>${item.avgLeverage ? `${item.avgLeverage.toFixed(2)}x` : '--'}</td>
                    <td>
                        <span class="cex-risk-pill ${item.risk.className}">
                            ${item.risk.label} · ${item.risk.score}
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
        this.setStatus('Loading real DeFiLlama CEX Transparency data...');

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
        this.setStatus(`CEX Transparency load failed: ${message}`);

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
        const numeric = Number(value || 0);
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
                this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
            }

            this.setStatus(`${this.results.length} futures symbols scanned successfully.`);
        } catch (error) {
            console.error('❌ [Funding OI Heatmap] Error:', error);
            this.renderError(error.message || 'Funding + OI scan failed.');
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
            return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
        }

        if (numeric >= 1) {
            return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
        }

        return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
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
            this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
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

        if (numeric >= 1000) return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
        if (numeric >= 1) return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;

        return `$${numeric.toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
    }

    formatAmount(value) {
        const numeric = Number(value || 0);

        if (numeric >= 1e9) return `${(numeric / 1e9).toFixed(2)}B`;
        if (numeric >= 1e6) return `${(numeric / 1e6).toFixed(2)}M`;
        if (numeric >= 1e3) return `${(numeric / 1e3).toFixed(2)}K`;

        return numeric.toLocaleString(undefined, { maximumFractionDigits: 6 });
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
                this.els.lastUpdate.textContent = `Last Scan: ${new Date().toLocaleTimeString()}`;
            }

            if (this.els.refreshBtn) {
                this.els.refreshBtn.disabled = false;
            }
        } catch (error) {
            console.error('❌ [TA Screener] Error:', error);
            this.renderError(error.message || 'Scan failed.');
        }
    }

    async analyzePair(ticker, api, timeframe) {
        const symbol = ticker.symbol;
        const url = `${api.klinesUrl}?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(timeframe)}&limit=120`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`Kline API error: ${response.status}`);

        const klines = await response.json();
        if (!Array.isArray(klines) || klines.length < 60) return null;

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
                        Scan failed. Binance API may be rate-limited or blocked by the browser/network.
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
            return `$${price.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
        }

        if (price >= 1) {
            return `$${price.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
        }

        return `$${price.toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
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

            this.rawOptions = this.parseOptions(data.result, asset);
            this.spotPrice = this.getUnderlyingPrice(data.result);

            if (!this.rawOptions.length) {
                throw new Error(`No valid option instruments found for ${asset}`);
            }

            this.expirySummaries = this.buildExpirySummaries(this.rawOptions);
            this.populateExpirySelect();

            this.renderExpiryTable();
            this.renderSelectedExpiry();

            if (this.els.lastUpdate) {
                this.els.lastUpdate.textContent = `Last Update: ${new Date().toLocaleTimeString()}`;
            }

            this.setStatus(`${asset} options data loaded successfully. ${this.rawOptions.length} contracts analyzed.`);
        } catch (error) {
            console.error('❌ [Max Pain] Error:', error);
            this.renderError(error.message || 'Could not load options data.');
        } finally {
            if (this.els.refreshBtn) this.els.refreshBtn.disabled = false;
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
        return date.toLocaleDateString(undefined, {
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

        return `$${numeric.toLocaleString(undefined, {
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
                this.els.updated.textContent = `Last update: ${new Date().toLocaleTimeString()}`;
            }

            console.log(`✅ [Wallet] ${address} scanned on ${chain.name}`);
        } catch (error) {
            console.error('❌ [Wallet] Error:', error);
            this.renderError(error.message || 'Wallet data could not be fetched.');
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
                change24h: data.ETH.price?.diff ? Number(data.ETH.price.diff) : 0,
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
                    change24h: token.price?.diff ? Number(token.price.diff) : 0,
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

        if (this.els.totalUsd) this.els.totalUsd.textContent = this.formatCurrency(parsed.totalUsd);
        if (this.els.nativeBalance) this.els.nativeBalance.textContent = `Native: ${this.formatAmount(parsed.nativeBalance)} ${this.getChain().native}`;
        if (this.els.tokenCount) this.els.tokenCount.textContent = tokenCount;
        if (this.els.pricedCount) this.els.pricedCount.textContent = `Priced assets: ${parsed.pricedCount}`;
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
                    <td class="${changeClass}">${asset.price > 0 ? `${changeSymbol}${asset.change24h.toFixed(2)}%` : '--'}</td>
                    <td>
                        <div class="wallet-allocation-cell">
                            <div class="wallet-progress">
                                <span style="width:${Math.min(allocation, 100).toFixed(2)}%"></span>
                            </div>
                            <small>${allocation.toFixed(1)}%</small>
                        </div>
                    </td>
                    <td>${this.formatCurrency(asset.value)}</td>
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

    const previousDate = new Date(previousSnapshot.timestamp).toLocaleString();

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
            return `$${numeric.toLocaleString(undefined, {
                maximumFractionDigits: 8
            })}`;
        }

        return `$${numeric.toLocaleString(undefined, {
            minimumFractionDigits: 0,
            maximumFractionDigits: maxDigits
        })}`;
    }

    formatAmount(value) {
        const numeric = Number(value || 0);

        if (numeric === 0) return '0';

        if (Math.abs(numeric) < 1) {
            return numeric.toLocaleString(undefined, {
                maximumFractionDigits: 8
            });
        }

        if (Math.abs(numeric) < 1000) {
            return numeric.toLocaleString(undefined, {
                maximumFractionDigits: 4
            });
        }

        return numeric.toLocaleString(undefined, {
            maximumFractionDigits: 2
        });
    }

    formatDate(timestamp) {
        if (!timestamp) return '--';
        return new Date(Number(timestamp) * 1000).toLocaleString();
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

// Initialize New Modules when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('narrative-radar')) window.narrativeRadar = new NarrativeRadar();
    if (document.getElementById('funding-oi-heatmap')) window.fundingOiHeatmap = new FundingOiHeatmap();
    if (document.getElementById('portfolio-risk-analyzer')) window.portfolioRiskAnalyzer = new PortfolioRiskAnalyzer();
if (document.getElementById('multiple-charts')) {
    window.multipleChartsWorkspace = new MultipleChartsWorkspace();
}
    if (document.getElementById('cex-reserves')) {
        window.cexReserveDashboard = new CexReserveDashboard();
    }
if (document.getElementById('institutional-dashboard')) {
    window.institutionalDashboard = new InstitutionalDashboard();
}
    if (document.getElementById('ta-screener')) window.taScreener = new TAScreener();
    if (document.getElementById('max-pain')) window.maxPainRadar = new MaxPainRadar();
    if (document.getElementById('wallet-tracker')) window.walletTracker = new WalletTracker();
});
