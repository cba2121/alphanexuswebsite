// Modal elements
const modal = document.getElementById("postModal");
const modalTitle = document.getElementById("modalTitle");
const modalContent = document.getElementById("modalContent");
const modalDate = document.getElementById("modalDate");

// Theme management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    // Twitter widget temasını güncelle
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

            // Twitter widget temasını güncelle
            if (twitterTimeline) {
                twitterTimeline.setAttribute('data-theme', newTheme);
            }
            
            updateCoinGeckoWidget(newTheme);

            // TradingView temasını güncelle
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
// Fear & Greed Index
async function fetchFearGreedIndex() {
    try {
        const response = await fetch('https://api.alternative.me/fng/');
        const data = await response.json();
        const value = data.data[0].value;
        const classification = data.data[0].value_classification;
        
        document.querySelector('.fear-greed-widget').innerHTML = `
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
    } catch (error) {
        console.error('Error fetching Fear & Greed Index:', error);
        document.querySelector('.fear-greed-widget').innerHTML = 'Failed to load Fear & Greed Index';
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

// System theme değişikliğini takip et
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    const newTheme = e.matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateCoinGeckoWidget(newTheme);
    initTradingViewWidget(); // TradingView temasını da güncelle
});

// Error handling wrapper
window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Error: ', msg, '\nURL: ', url, '\nLine: ', lineNo, '\nColumn: ', columnNo, '\nError object: ', error);
    return false;
};

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initTheme();
    initTradingViewWidget();
    fetchFearGreedIndex();
    
    // Update Fear & Greed Index every hour
    setInterval(fetchFearGreedIndex, 300000);
});
