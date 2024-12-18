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

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    initTheme();
});

// System theme değişikliğini takip et
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    const newTheme = e.matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateCoinGeckoWidget(newTheme);
});

// Error handling wrapper
window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Error: ', msg, '\nURL: ', url, '\nLine: ', lineNo, '\nColumn: ', columnNo, '\nError object: ', error);
    return false;
};
