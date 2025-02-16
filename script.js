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
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const twitterTimeline = document.querySelector('.twitter-timeline');
    if (twitterTimeline) {
        twitterTimeline.setAttribute('data-theme', savedTheme);
    }
    
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);

            if (twitterTimeline) {
                twitterTimeline.setAttribute('data-theme', newTheme);
            }
            
            updateCoinGeckoWidget(newTheme);
            initTradingViewWidget();
        });
    }
}

// Coingecko widget'ını tema değişikliğine göre güncelle
function updateCoinGeckoWidget(theme) {
    const widget = document.querySelector('coingecko-coin-price-marquee-widget');
    if (widget) {
        widget.setAttribute('background-color', theme === 'dark' ? '#0f172a' : '#1e293b');
    }
}

// Newsletter form handler
const newsletterForm = document.getElementById("newsletterForm");
if (newsletterForm) {
    newsletterForm.addEventListener("submit", function(e) {
        e.preventDefault();
        const email = document.getElementById("emailInput").value;
        alert("Thanks for subscribing! We'll keep you updated.");
        newsletterForm.reset();
    });
}

// TradingView Widget initialization
function initTradingViewWidget() {
    const container = document.getElementById("tradingview-advanced");
    if (container) {
        new TradingView.widget({
            "width": "100%",
            "height": 400,
            "symbol": "BINANCE:BTCUSDT",
            "interval": "D",
            "timezone": "Etc/UTC",
            "theme": document.documentElement.getAttribute('data-theme') === 'dark' ? "dark" : "light",
            "style": "1",
            "locale": "en",
            "toolbar_bg": "#f1f3f6",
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
window.addEventListener('scroll', function() {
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
    document.getElementById('scrollToTop').addEventListener('click', function() {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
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
            const response = await fetch(`https://api.coingecko.com/api/v3/search?query=${query}`);
            const data = await response.json();
            return data.coins.slice(0, 5);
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

        const [currentResponse, weeklyResponse] = await Promise.all([
            fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coins.join(',')}&vs_currencies=usd&include_24hr_change=true`),
            fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${coins.join(',')}&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=7d`)
        ]);

        if (!currentResponse.ok || !weeklyResponse.ok) {
            throw new Error('API response was not ok');
        }

        const currentData = await currentResponse.json();
        const weeklyData = await weeklyResponse.json();

        // Combine the data
        this.prices = {};
        coins.forEach(coinId => {
            const weeklyInfo = weeklyData.find(coin => coin.id === coinId);
            if (currentData[coinId]) {
                this.prices[coinId] = {
                    usd: currentData[coinId].usd,
                    usd_24h_change: currentData[coinId].usd_24h_change,
                    usd_7d_change: weeklyInfo?.price_change_percentage_7d_in_currency || 0,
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
            callback: function(value) {
                return '$' + value.toLocaleString();
            }
        }
    };

    // Grafik ayarları
    this.charts.performance.options.plugins.tooltip = {
        callbacks: {
            label: function(context) {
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

        let selectedCoin = null;

        // Coin arama işlevselliği
        searchInput.addEventListener('input', async (e) => {
            const query = e.target.value;
            if (query.length < 2) {
                searchResults.innerHTML = '';
                return;
            }

            try {
                const results = await this.searchCoin(query);
                searchResults.innerHTML = results.map(coin => `
                    <div class="search-result-item" data-id="${coin.id}" data-name="${coin.name}" data-symbol="${coin.symbol}">
                        <img src="${coin.thumb}" alt="${coin.name}">
                        <span>${coin.name} (${coin.symbol.toUpperCase()})</span>
                    </div>
                `).join('');

                searchResults.querySelectorAll('.search-result-item').forEach(item => {
                    item.onclick = () => {
                        selectedCoin = {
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

            if (!selectedCoin?.id || !amount) {
                alert('Please select a coin and enter an amount');
                return;
            }

            try {
                await this.addAsset(
                    selectedCoin.id,
                    parseFloat(amount),
                    purchasePrice ? parseFloat(purchasePrice) : null,
                    purchaseDate || new Date().toISOString()
                );

                e.target.reset();
                selectedCoin = null;
                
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

// System theme değişikliklerini izle
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    const newTheme = e.matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateCoinGeckoWidget(newTheme);
    initTradingViewWidget();
});

// Hata yönetimi
window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Error: ', msg, '\nURL: ', url, '\nLine: ', lineNo, '\nColumn: ', columnNo, '\nError object: ', error);
    return false;
};

// DOM yüklendiğinde başlat
let initialized = false;
document.addEventListener('DOMContentLoaded', function() {
    if (!initialized) {
        initialized = true;
        
        initTheme();
        initTradingViewWidget();
        fetchFearGreedIndex();
        
        setInterval(fetchFearGreedIndex, 300000);
        window.portfolioManager = new PortfolioManager();
    }
});
