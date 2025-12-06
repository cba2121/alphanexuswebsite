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
            apiBase: '/api/crypto/coinmarketcap', // Bu satırı değiştirin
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
            const response = await fetch(`${this.config.apiBase}?endpoint=global-metrics/quotes/latest`);
            if (!response.ok) {
                throw new Error('Failed to fetch global market data');
            }

            const data = await response.json();

            // CoinMarketCap veri yapısı farklı olduğu için erişim şeklimizi değiştiriyoruz
            const globalData = data.data;

            // Update DOM elements
            if (this.btcDominanceEl) {
                this.btcDominanceEl.textContent = globalData.btc_dominance.toFixed(1) + '%';
            }

            // Format market cap in billions or trillions
            const mcapInUsd = globalData.quote.USD.total_market_cap;
            if (this.globalMcapEl) {
                this.globalMcapEl.textContent = this.formatLargeNumber(mcapInUsd);
            }

            // Format volume in billions
            const volumeInUsd = globalData.quote.USD.total_volume_24h;
            if (this.globalVolumeEl) {
                this.globalVolumeEl.textContent = this.formatLargeNumber(volumeInUsd);
            }

        } catch (error) {
            console.error('Error loading global market data:', error);
            // Set fallback values
            if (this.btcDominanceEl) this.btcDominanceEl.textContent = '---%';
            if (this.globalMcapEl) this.globalMcapEl.textContent = '$---B';
            if (this.globalVolumeEl) this.globalVolumeEl.textContent = '$---B';
        }
    }

    async loadMarketData() {
        if (!this.marketTableBody || !this.marketLoading) return;

        try {
            // Show loading state
            this.showLoading(true);

            // CoinMarketCap'in endpoint'i için parametreleri düzenleyelim
            let endpoint = 'cryptocurrency/listings/latest';
            let params = {
                start: (this.config.currentPage - 1) * this.config.perPage + 1,
                limit: this.config.perPage,
                convert: 'USD'
            };

            // Sıralama parametrelerini ayarla
            if (this.marketSortSelect?.value) {
                // sort_dir parametresini doğru şekilde ayarla
                const sortValue = this.marketSortSelect.value;
                if (sortValue.includes('desc')) {
                    params.sort = sortValue.replace('_desc', '');
                    params.sort_dir = 'desc';
                } else if (sortValue.includes('asc')) {
                    params.sort = sortValue.replace('_asc', '');
                    params.sort_dir = 'asc';
                } else {
                    params.sort = 'market_cap';
                    params.sort_dir = 'desc';
                }
            } else {
                params.sort = 'market_cap';
                params.sort_dir = 'desc';
            }

            // Arama parametresi - BURASI ÖNEMLİ
            const searchTerm = this.marketSearchInput?.value.trim();

            if (searchTerm) {
                // CoinMarketCap'te doğrudan arama parametresi yok, bu yüzden daha fazla 
                // veri çekip istemci tarafında filtreleme yapacağız
                params.limit = 100; // Daha fazla sonuç çek

                // API çağrısını yap
                const queryString = Object.entries(params)
                    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
                    .join('&');

                const response = await fetch(`${this.config.apiBase}?endpoint=${endpoint}&${queryString}`);

                if (!response.ok) {
                    throw new Error(`Failed to fetch market data: ${response.status} ${response.statusText}`);
                }

                const result = await response.json();

                if (!result.data) {
                    throw new Error('API response does not contain data');
                }

                // İstemci tarafında arama filtresi uygula
                let data = Array.isArray(result.data) ? result.data : Object.values(result.data);

                // Arama terimini kullanarak filtreleme yap
                const filteredData = data.filter(coin =>
                    coin.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    coin.symbol.toLowerCase().includes(searchTerm.toLowerCase())
                );

                // Sayfalama bilgisini güncelle
                this.config.totalPages = Math.ceil(filteredData.length / this.config.perPage);

                // Mevcut sayfa için sonuçları al
                const start = (this.config.currentPage - 1) * this.config.perPage;
                const end = start + this.config.perPage;
                const paginatedData = filteredData.slice(start, end);

                // CoinMarketCap verisini uygulama formatına dönüştür
                this.marketData = paginatedData.map(coin => ({
                    id: coin.slug || coin.id.toString(),
                    name: coin.name,
                    symbol: coin.symbol,
                    current_price: coin.quote?.USD?.price || 0,
                    price_change_percentage_24h: coin.quote?.USD?.percent_change_24h || 0,
                    market_cap: coin.quote?.USD?.market_cap || 0,
                    image: `https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png`,
                    sparkline_in_7d: {
                        price: []  // CoinMarketCap'te varsayılan olarak sparkline verisi yok
                    }
                }));
            } else {
                // Normal listeyi getir (arama yoksa)
                const queryString = Object.entries(params)
                    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
                    .join('&');

                const response = await fetch(`${this.config.apiBase}?endpoint=${endpoint}&${queryString}`);

                if (!response.ok) {
                    throw new Error(`Failed to fetch market data: ${response.status} ${response.statusText}`);
                }

                const result = await response.json();

                if (!result.data) {
                    throw new Error('API response does not contain data');
                }

                let data = Array.isArray(result.data) ? result.data : Object.values(result.data);

                // CoinMarketCap verisini uygulama formatına dönüştür
                this.marketData = data.map(coin => ({
                    id: coin.slug || coin.id.toString(),
                    name: coin.name,
                    symbol: coin.symbol,
                    current_price: coin.quote?.USD?.price || 0,
                    price_change_percentage_24h: coin.quote?.USD?.percent_change_24h || 0,
                    market_cap: coin.quote?.USD?.market_cap || 0,
                    image: `https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png`,
                    sparkline_in_7d: {
                        price: []
                    }
                }));

                // Sayfalama bilgisini güncelle
                if (result.status && result.status.total_count) {
                    this.config.totalPages = Math.ceil(result.status.total_count / this.config.perPage);
                }
            }

            // Update the UI
            this.renderMarketTable();
            this.updatePagination();

            // Hide loading state
            this.showLoading(false);

        } catch (error) {
            console.error('Error loading market data:', error);
            this.showLoading(false);

            if (this.marketTableBody) {
                this.marketTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center">
                        <p>Error loading market data. Please try again later.</p>
                        <p>Details: ${error.message}</p>
                    </td>
                </tr>
            `;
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

    // MarketOverview sınıfı içinde, diğer metodların arasına ekleyin
    // Örneğin loadFearGreedHistory ve updatePagination metodları arasına

    async loadTopGainersLosers() {
        try {
            // Top Gainers için - Son 24 saatte en çok artanlar
            const gainersResponse = await fetch(`${this.config.apiBase}?endpoint=cryptocurrency/listings/latest&limit=5&sort=percent_change_24h&sort_dir=desc&convert=USD`);

            // Top Losers için - Son 24 saatte en çok düşenler
            const losersResponse = await fetch(`${this.config.apiBase}?endpoint=cryptocurrency/listings/latest&limit=5&sort=percent_change_24h&sort_dir=asc&convert=USD`);

            if (!gainersResponse.ok || !losersResponse.ok) {
                throw new Error('Failed to fetch top gainers/losers data');
            }

            const gainersData = await gainersResponse.json();
            const losersData = await losersResponse.json();

            // UI'ı güncelle
            this.renderTopGainers(gainersData.data);
            this.renderTopLosers(losersData.data);
        } catch (error) {
            console.error('Error loading top gainers/losers:', error);
            this.renderErrorMessage('top-gainers-list');
            this.renderErrorMessage('top-losers-list');
        }
    }

    renderTopGainers(data) {
        const container = document.getElementById('top-gainers-list');
        if (!container) return;

        // İçeriği temizle
        container.innerHTML = '';

        // Her bir coin için öğe oluştur
        data.forEach(coin => {
            const percentChange = coin.quote.USD.percent_change_24h;
            const priceUsd = coin.quote.USD.price;

            const coinItem = document.createElement('div');
            coinItem.className = 'coin-item';

            coinItem.innerHTML = `
            <div class="coin-info">
                <img src="https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png" alt="${coin.name}" class="coin-logo-small">
                <div>
                    <span class="coin-name-small">${coin.name}</span>
                    <span class="coin-symbol-small">${coin.symbol}</span>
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

        // İçeriği temizle
        container.innerHTML = '';

        // Her bir coin için öğe oluştur
        data.forEach(coin => {
            const percentChange = coin.quote.USD.percent_change_24h;
            const priceUsd = coin.quote.USD.price;

            const coinItem = document.createElement('div');
            coinItem.className = 'coin-item';

            coinItem.innerHTML = `
            <div class="coin-info">
                <img src="https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png" alt="${coin.name}" class="coin-logo-small">
                <div>
                    <span class="coin-name-small">${coin.name}</span>
                    <span class="coin-symbol-small">${coin.symbol}</span>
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

        // This would ideally be generated based on real market data analysis
        // For now, we'll use static demo insights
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
        // Update active state in UI
        this.viewOptions.forEach(option => {
            if (option.dataset.view === view) {
                option.classList.add('active');
            } else {
                option.classList.remove('active');
            }
        });

        // Update current view
        this.config.currentView = view;

        // Reset to page 1
        this.config.currentPage = 1;

        // Reload market data for this view
        this.loadMarketData();
    }

    handleChartPairChange() {
        this.config.currentPair = this.chartPairSelect.value;
        this.initializeTradingViewWidget();
    }

    handleTimeframeChange(timeframe) {
        // Update active state in UI
        this.timeframeButtons.forEach(button => {
            if (button.dataset.timeframe === timeframe) {
                button.classList.add('active');
            } else {
                button.classList.remove('active');
            }
        });

        // Update current timeframe
        this.config.currentTimeframe = timeframe;

        // Reinitialize widget
        this.initializeTradingViewWidget();
    }

    handleMarketSearch() {
        // Reset to page 1 when searching
        this.config.currentPage = 1;

        // Reload data with search filter
        this.loadMarketData();
    }

    handleMarketSort() {
        // Reload data with new sort order
        this.loadMarketData();
    }

    handlePageChange(page) {
        this.config.currentPage = page;
        this.loadMarketData();
    }

    handleAddToPortfolio(coinId) {
        // Find the coin data
        const coin = this.marketData.find(c => c.id === coinId);

        if (coin) {
            // Check if portfolioManager exists (from your original code)
            if (window.portfolioManager) {
                // Show add asset modal and pre-fill data
                const modal = document.getElementById('addAssetModal');
                const coinSearchInput = document.getElementById('coinSearch');

                if (modal && coinSearchInput) {
                    // Pre-fill search field
                    coinSearchInput.value = `${coin.name} (${coin.symbol.toUpperCase()})`;

                    // Set selectedCoin (as in your original portfolioManager)
                    const selectedCoin = {
                        id: coin.id,
                        name: coin.name,
                        symbol: coin.symbol
                    };

                    // We need to make the selectedCoin globally available 
                    // This should connect with your existing portfolio code
                    window.portfolioManager.selectedCoin = selectedCoin;

                    // Show the modal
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

        // For small numbers (less than 1)
        if (num < 1) {
            return num.toFixed(6);
        }

        // For larger numbers, format with commas and 2 decimal places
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
        // If no data, return empty SVG
        if (!data || data.length === 0) {
            return '<div class="mini-chart">No data</div>';
        }

        // Scale down the data to fit in the SVG
        const width = 80;
        const height = 30;
        const padding = 2;

        // Normalize data to fit in the SVG
        const minValue = Math.min(...data);
        const maxValue = Math.max(...data);
        const range = maxValue - minValue;

        // Create the path data
        const pathData = data.map((value, index) => {
            const x = (index / (data.length - 1)) * (width - 2 * padding) + padding;
            const y = height - padding - ((value - minValue) / range) * (height - 2 * padding);
            return `${index === 0 ? 'M' : 'L'}${x},${y}`;
        }).join(' ');

        // Color for the line based on positive or negative change
        const lineColor = isPositive ? 'var(--secondary-color)' : '#ef4444';

        // Create SVG html
        return `
            <svg width="${width}" height="${height}" class="mini-chart">
                <path d="${pathData}" stroke="${lineColor}" stroke-width="1.5" fill="none" />
            </svg>
        `;
    }

    generateMockFearGreedHistory(days) {
        // Generate mock data for demo purposes
        const history = [];
        const today = new Date();

        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(today.getDate() - i);

            // Generate a somewhat realistic pattern
            // Starting with current value and varying within a reasonable range
            const baseValue = 45; // Neutral
            const variation = Math.sin(i * 0.3) * 20 + Math.random() * 10 - 5;
            let value = Math.round(baseValue + variation);

            // Ensure value is within 0-100 range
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
        // Singleton pattern implementation
        if (window.portfolioManagerInstance) {
            return window.portfolioManagerInstance;
        }

        this.portfolio = JSON.parse(localStorage.getItem('portfolio')) || {};
        this.transactions = JSON.parse(localStorage.getItem('transactions')) || [];
        this.prices = {};
        this.charts = {};
        this.selectedCoin = null;  // Add selectedCoin property for integration with MarketOverview

        // Initialize with a slight delay to ensure DOM is ready
        setTimeout(() => {
            this.initializeUI();
            this.setupEventListeners();
            this.initializeCharts();
            this.refreshPrices();

            // Her 1 dakikada bir fiyatları güncelle
            setInterval(() => {
                this.refreshPrices();
            }, 60000); // 60000 ms = 1 dakika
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

        // Initialize other UI elements
        const importBtn = document.getElementById('importBtn');
        const exportBtn = document.getElementById('exportBtn');
        const refreshBtn = document.getElementById('refreshBtn');

        if (importBtn) importBtn.onclick = () => this.importCSV();
        if (exportBtn) exportBtn.onclick = () => this.exportCSV();
        if (refreshBtn) refreshBtn.onclick = () => this.refreshPrices();
    }

    initializeCharts() {
        // Destroy existing charts if they exist
        if (this.charts.distribution) {
            this.charts.distribution.destroy();
        }
        if (this.charts.performance) {
            this.charts.performance.destroy();
        }

        const distributionCanvas = document.getElementById('portfolioDistribution');
        const performanceCanvas = document.getElementById('performanceChart');

        if (distributionCanvas) {
            const distributionCtx = distributionCanvas.getContext('2d');
            this.charts.distribution = new Chart(distributionCtx, {
                type: 'doughnut',
                data: {
                    labels: [],
                    datasets: [{
                        data: [],
                        backgroundColor: [
                            '#2563eb',
                            '#10b981',
                            '#f59e0b',
                            '#ef4444',
                            '#8b5cf6',
                            '#ec4899'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'right',
                        },
                        title: {
                            display: true,
                            text: 'Portfolio Distribution'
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
                        borderColor: '#2563eb',
                        fill: false
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Portfolio Performance'
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: false
                        }
                    }
                }
            });
        }
    }

    async searchCoin(query) {
        try {
            const response = await fetch(`/api/crypto/coinmarketcap?endpoint=cryptocurrency/map&symbol=${query}`);
            const data = await response.json();

            // CoinMarketCap API sonuçlarını CoinGecko formatında döndürme
            return data.data.slice(0, 5).map(coin => ({
                id: coin.slug,
                name: coin.name,
                symbol: coin.symbol,
                thumb: `https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png`
            }));
        } catch (error) {
            console.error('Error searching coins:', error);
            return [];
        }
    }

    async refreshPrices() {
        try {
            const coins = Object.keys(this.portfolio);
            if (coins.length === 0) {
                this.prices = {};
                this.updateUI();
                return;
            }

            console.log('Fiyatlar güncelleniyor...', new Date().toLocaleTimeString());

            // CoinMarketCap API formatına göre güncelle
            const response = await fetch(`/api/crypto/coinmarketcap?endpoint=cryptocurrency/quotes/latest&slug=${coins.join(',')}&convert=USD`);

            if (!response.ok) {
                throw new Error('API response was not ok');
            }

            const data = await response.json();

            // CoinMarketCap verilerini yeniden yapılandır
            this.prices = {};

            // data.data bir object olacak, ids'e göre gruplandırılmış
            Object.values(data.data).forEach(coin => {
                if (coins.includes(coin.slug)) {
                    this.prices[coin.slug] = {
                        usd: coin.quote.USD.price,
                        usd_24h_change: coin.quote.USD.percent_change_24h,
                        usd_7d_change: coin.quote.USD.percent_change_7d || 0,
                        last_updated: new Date().toISOString()
                    };
                }
            });

            // Fiyatları localStorage'a kaydet
            this.saveToStorage();

            // UI'ı güncelle
            this.updateUI();

            console.log('Fiyatlar güncellendi:', this.prices);
        } catch (error) {
            console.error('Error fetching prices:', error);

            // Hata durumunda önbellekteki fiyatları kullan
            const cachedPrices = localStorage.getItem('prices');
            if (cachedPrices) {
                this.prices = JSON.parse(cachedPrices);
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
        const distributionData = Object.entries(this.portfolio).map(([coinId, amount]) => ({
            coinId,
            value: amount * (this.prices[coinId]?.usd || 0)
        })).filter(d => d.value > 0);  // Sadece pozitif değerleri göster

        this.charts.distribution.data.labels = distributionData.map(d => d.coinId);
        this.charts.distribution.data.datasets[0].data = distributionData.map(d => d.value);
        this.charts.distribution.update();

        // Performance Chart
        const historicalData = this.calculateHistoricalPerformance();

        this.charts.performance.data.labels = historicalData.labels;
        this.charts.performance.data.datasets[0].data = historicalData.values;

        // Y ekseni ayarları
        this.charts.performance.options.scales.y = {
            beginAtZero: true,
            ticks: {
                callback: function (value) {
                    return '$' + value.toLocaleString();
                }
            }
        };

        // Grafik ayarları
        this.charts.performance.options.plugins.tooltip = {
            callbacks: {
                label: function (context) {
                    const value = context.raw;
                    return `Portfolio Value: $${value.toLocaleString()}`;
                }
            }
        };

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

    updateTransactionHistory() {
        const container = document.getElementById('transactionList');
        if (!container) return;

        container.innerHTML = '';
        const sortedTransactions = [...this.transactions]
            .sort((a, b) => new Date(b.date) - new Date(a.date));

        sortedTransactions.forEach(transaction => {
            const item = document.createElement('div');
            item.className = 'transaction-item';

            const date = new Date(transaction.date).toLocaleDateString();
            const price = transaction.price ? `$${transaction.price.toFixed(2)}` : 'N/A';

            item.innerHTML = `
                <div>
                    <strong>${transaction.type.toUpperCase()}</strong> ${transaction.coinId}
                </div>
                <div>
                    Amount: ${transaction.amount} | Price: ${price} | Date: ${date}
                </div>
            `;

            container.appendChild(item);
        });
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

// Hata yönetimi
window.onerror = function (msg, url, lineNo, columnNo, error) {
    console.error('Error: ', msg, '\nURL: ', url, '\nLine: ', lineNo, '\nColumn: ', columnNo, '\nError object: ', error);
    return false;
};

// DOM yüklendiğinde başlat
let initialized = false;
document.addEventListener('DOMContentLoaded', function () {
    if (!initialized) {
        initialized = true;

        initTheme();
        initTradingViewWidget();
        fetchFearGreedIndex();

        setInterval(fetchFearGreedIndex, 300000);

        // Initialize Portfolio Manager
        window.portfolioManager = new PortfolioManager();

        // Initialize Market Overview if the element exists
        if (document.getElementById('market-data')) {
            window.marketOverview = new MarketOverview();

            setInterval(() => {
                window.marketOverview.loadTopGainersLosers();
            }, 300000); // Her 5 dakikada bir (300000 ms)
        }
    }
});


// ==========================================
// CRYPTO TOOLS MODULE
// ==========================================

class CryptoTools {
    constructor() {
        this.gasPrices = {};
        this.tokenPrices = {};
        this.charts = {};

        this.initializeTabNavigation();
        this.initializeGasTracker();
        this.initializeILCalculator();
        this.initializeDCACalculator();
        this.initializePnLCalculator();
    }

    // Tab Navigation
    initializeTabNavigation() {
        const tabs = document.querySelectorAll('.tool-tab');
        const panels = document.querySelectorAll('.tool-panel');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTool = tab.dataset.tool;

                // Update active tab
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Update active panel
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
    // GAS FEE TRACKER
    // ==========================================

    async initializeGasTracker() {
        await this.fetchTokenPrices();
        await this.fetchAllGasPrices();

        // Refresh button
        const refreshBtn = document.getElementById('refresh-gas');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.fetchAllGasPrices());
        }

        // Auto refresh every 30 seconds
        setInterval(() => this.fetchAllGasPrices(), 30000);
    }

    async fetchTokenPrices() {
        try {
            const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin,matic-network,solana&vs_currencies=usd');
            const data = await response.json();
            this.tokenPrices = {
                eth: data.ethereum?.usd || 3500,
                bnb: data.binancecoin?.usd || 600,
                matic: data['matic-network']?.usd || 0.8,
                sol: data.solana?.usd || 150
            };
        } catch (error) {
            console.error('Error fetching token prices:', error);
            // Fallback prices
            this.tokenPrices = { eth: 3500, bnb: 600, matic: 0.8, sol: 150 };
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
        // Using Etherscan API (free tier)
        try {
            const response = await fetch('https://api.etherscan.io/api?module=gastracker&action=gasoracle');
            const data = await response.json();
            if (data.status === '1') {
                return {
                    slow: parseFloat(data.result.SafeGasPrice),
                    standard: parseFloat(data.result.ProposeGasPrice),
                    fast: parseFloat(data.result.FastGasPrice)
                };
            }
        } catch (e) {
            // Fallback: estimate based on typical values
        }
        return { slow: 15, standard: 20, fast: 30 };
    }

    async fetchBSCGas() {
        // BSC has relatively stable gas prices
        return { slow: 3, standard: 5, fast: 7 };
    }

    async fetchPolygonGas() {
        try {
            const response = await fetch('https://gasstation.polygon.technology/v2');
            const data = await response.json();
            return {
                slow: Math.round(data.safeLow.maxFee),
                standard: Math.round(data.standard.maxFee),
                fast: Math.round(data.fast.maxFee)
            };
        } catch (e) {
            return { slow: 30, standard: 50, fast: 100 };
        }
    }

    async fetchArbitrumGas() {
        // Arbitrum typically has very low gas
        return { slow: 0.01, standard: 0.1, fast: 0.25 };
    }

    async fetchBaseGas() {
        // Base is an L2 with low fees
        return { slow: 0.001, standard: 0.005, fast: 0.01 };
    }

    async fetchSolanaFee() {
        // Solana has a fixed base fee + priority fee
        return {
            base: 0.000005, // 5000 lamports
            priority: 0.00001 // Average priority fee
        };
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
        const gasLimit = 21000; // Standard transfer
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

        // Calculate price ratio
        const priceRatio = currentPrice / initialPrice;

        // IL formula: IL = 2 * sqrt(priceRatio) / (1 + priceRatio) - 1
        const ilPercentage = (2 * Math.sqrt(priceRatio) / (1 + priceRatio) - 1) * 100;

        // Calculate values
        const halfInvestment = investment / 2;
        const initialTokenA = halfInvestment / initialPrice;
        const initialTokenB = halfInvestment;

        // HODL value
        const hodlValue = (initialTokenA * currentPrice) + initialTokenB;

        // LP value (after IL)
        const lpValue = hodlValue * (1 + ilPercentage / 100);

        // IL in USD
        const ilUsd = hodlValue - lpValue;

        // Price change percentage
        const priceChange = ((currentPrice - initialPrice) / initialPrice) * 100;

        // Update UI
        document.getElementById('il-price-change').textContent = `${priceChange.toFixed(2)}%`;
        document.getElementById('il-percentage').textContent = `${ilPercentage.toFixed(2)}%`;
        document.getElementById('il-percentage').className = `result-value highlight ${ilPercentage < 0 ? 'negative' : ''}`;
        document.getElementById('il-usd').textContent = `$${Math.abs(ilUsd).toFixed(2)}`;
        document.getElementById('il-hodl-value').textContent = `$${hodlValue.toFixed(2)}`;
        document.getElementById('il-lp-value').textContent = `$${lpValue.toFixed(2)}`;

        // Draw chart
        this.drawILChart();
    }

    drawILChart() {
        const ctx = document.getElementById('il-chart');
        if (!ctx) return;

        // Destroy existing chart
        if (this.charts.il) {
            this.charts.il.destroy();
        }

        // Generate IL curve data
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
                    legend: {
                        labels: { color: '#94a3b8' }
                    }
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

        // Calculate number of purchases
        let purchasesPerMonth;
        switch (frequency) {
            case 'daily': purchasesPerMonth = 30; break;
            case 'weekly': purchasesPerMonth = 4; break;
            case 'biweekly': purchasesPerMonth = 2; break;
            case 'monthly': purchasesPerMonth = 1; break;
        }

        const totalPurchases = purchasesPerMonth * durationMonths;
        const totalInvested = investmentPerPeriod * totalPurchases;

        // Calculate projected value with compound growth
        const monthlyReturn = expectedReturn / 100 / 12;
        let projectedValue = 0;

        const monthlyData = [];
        const investedData = [];
        let runningInvested = 0;

        for (let month = 1; month <= durationMonths; month++) {
            const monthlyInvestment = investmentPerPeriod * purchasesPerMonth;
            runningInvested += monthlyInvestment;

            // All previous investments grow, plus half the new investment grows (average timing)
            projectedValue = (projectedValue + monthlyInvestment / 2) * (1 + monthlyReturn) + monthlyInvestment / 2;

            monthlyData.push(projectedValue);
            investedData.push(runningInvested);
        }

        const profit = projectedValue - totalInvested;
        const roi = (profit / totalInvested) * 100;

        // Update UI
        document.getElementById('dca-total-invested').textContent = `$${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-projected-value').textContent = `$${projectedValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-profit').textContent = `$${profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('dca-profit').className = `result-value ${profit >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('dca-roi').textContent = `${roi.toFixed(2)}%`;
        document.getElementById('dca-roi').className = `result-value ${roi >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('dca-purchases').textContent = totalPurchases;

        // Draw chart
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
                    legend: {
                        labels: { color: '#94a3b8' }
                    }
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

        // Auto-calculate quantity from investment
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

        // Calculate quantity from investment if not provided
        if (!quantity && investment) {
            quantity = investment / buyPrice;
        }

        if (!quantity) {
            alert('Please enter quantity or investment amount');
            return;
        }

        // Calculate costs and revenue
        const grossCost = buyPrice * quantity;
        const buyFee = grossCost * (feePercent / 100);
        const totalCost = grossCost + buyFee;

        const grossRevenue = sellPrice * quantity;
        const sellFee = grossRevenue * (feePercent / 100);
        const netRevenue = grossRevenue - sellFee;

        const totalFees = buyFee + sellFee;
        const profitLoss = netRevenue - totalCost;
        const roi = (profitLoss / totalCost) * 100;

        // Calculate break-even and targets
        const breakeven = (totalCost / quantity) * (1 + feePercent / 100);
        const target2x = breakeven * 2;
        const target5x = breakeven * 5;
        const target10x = breakeven * 10;

        // Update UI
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
}

// Initialize Crypto Tools when DOM is ready
document.addEventListener('DOMContentLoaded', function () {
    // Check if crypto-tools section exists
    if (document.getElementById('crypto-tools')) {
        window.cryptoTools = new CryptoTools();
    }
});

async function convertCrypto() {
    const amount = document.getElementById('conv-amount').value;
    const from = document.getElementById('conv-from').value.toLowerCase();
    const to = document.getElementById('conv-to').value;
    const resultEl = document.getElementById('conv-result');

    resultEl.textContent = "Calculating...";

    try {
        const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${from}&vs_currencies=${to}`);
        const data = await response.json();

        if (data[from]) {
            const price = data[from][to];
            const total = price * amount;
            resultEl.textContent = `${amount} ${from.toUpperCase()} = ${total.toLocaleString()} ${to.toUpperCase()}`;
            resultEl.style.color = 'var(--secondary-color)';
        } else {
            resultEl.textContent = "Coin not found. Try 'bitcoin' or 'ethereum'.";
            resultEl.style.color = '#ef4444';
        }
    } catch (e) {
        resultEl.textContent = "Error fetching data.";
    }
}

// ============================================
// ADVANCED ANALYTICS CLASS
// ============================================

class AdvancedAnalytics {
    constructor() {
        this.config = {
            binanceBaseUrl: 'https://fapi.binance.com',
            symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'],
            refreshInterval: 60000, // 1 minute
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
        // Funding Rates elements
        this.fundingTableBody = document.getElementById('funding-table-body');
        this.fundingLastUpdate = document.getElementById('funding-last-update');
        this.refreshFundingBtn = document.getElementById('refresh-funding');

        // Open Interest elements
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
            // Show loading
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
            // Get current funding rate
            const fundingResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/fundingRate?symbol=${symbol}&limit=2`
            );
            const fundingData = await fundingResponse.json();

            // Get mark price for predicted funding
            const markPriceResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/premiumIndex?symbol=${symbol}`
            );
            const markPriceData = await markPriceResponse.json();

            if (fundingData.length > 0 && markPriceData) {
                const currentRate = parseFloat(fundingData[0].fundingRate);
                const previousRate = fundingData.length > 1 ? parseFloat(fundingData[1].fundingRate) : currentRate;
                const predictedRate = parseFloat(markPriceData.lastFundingRate || currentRate);
                const nextFundingTime = parseInt(markPriceData.nextFundingTime);

                return {
                    symbol: symbol,
                    currentRate: currentRate,
                    previousRate: previousRate,
                    predictedRate: predictedRate,
                    nextFundingTime: nextFundingTime,
                    annualized: currentRate * 3 * 365 * 100 // 3 fundings per day * 365 days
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
            // Get current Open Interest
            const oiResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/openInterest?symbol=${symbol}`
            );
            const oiData = await oiResponse.json();

            // Get current price for USD value
            const priceResponse = await fetch(
                `${this.config.binanceBaseUrl}/fapi/v1/ticker/price?symbol=${symbol}`
            );
            const priceData = await priceResponse.json();

            // Get OI history
            const historyResponse = await fetch(
                `${this.config.binanceBaseUrl}/futures/data/openInterestHist?symbol=${symbol}&period=1h&limit=${this.config.oiHistoryLimit}`
            );
            const historyData = await historyResponse.json();

            const currentOI = parseFloat(oiData.openInterest);
            const price = parseFloat(priceData.price);
            const oiValue = currentOI * price;

            // Calculate 24h change
            let oiChange = 0;
            if (historyData.length > 1) {
                const oldestOI = parseFloat(historyData[0].sumOpenInterest);
                const latestOI = parseFloat(historyData[historyData.length - 1].sumOpenInterest);
                oiChange = ((latestOI - oldestOI) / oldestOI) * 100;
            }

            // Update UI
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

        // Destroy existing chart
        if (this.oiChart) {
            this.oiChart.destroy();
        }

        const labels = historyData.map(item => {
            const date = new Date(item.timestamp);
            return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        });

        const values = historyData.map(item => parseFloat(item.sumOpenInterestValue) / 1e9); // In billions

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
                    legend: {
                        display: false
                    },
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
                        grid: {
                            display: false
                        },
                        ticks: {
                            maxTicksLimit: 6
                        }
                    },
                    y: {
                        grid: {
                            color: 'rgba(255, 255, 255, 0.05)'
                        },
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

// Initialize Advanced Analytics when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Check if Advanced Analytics section exists
    if (document.getElementById('advanced-analytics')) {
        const advancedAnalytics = new AdvancedAnalytics();
    }
});
