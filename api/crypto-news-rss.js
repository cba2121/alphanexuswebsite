// /api/crypto-news-rss.js

const FEEDS = [
    {
        source: 'Cointelegraph',
        url: 'https://cointelegraph.com/rss'
    },
    {
        source: 'CoinDesk',
        url: 'https://www.coindesk.com/arc/outboundfeeds/rss/'
    },
    {
        source: 'Decrypt',
        url: 'https://decrypt.co/feed'
    },
    {
        source: 'Bitcoin Magazine',
        url: 'https://bitcoinmagazine.com/.rss/full/'
    },
    {
        source: 'The Block',
        url: 'https://www.theblock.co/rss.xml'
    }
];

function decodeHtml(value = '') {
    return String(value)
        .replace(/<!\[CDATA\[/g, '')
        .replace(/\]\]>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .trim();
}

function stripTags(value = '') {
    return decodeHtml(String(value).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function getTag(item, tag) {
    const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const match = item.match(regex);
    return match ? decodeHtml(match[1]) : '';
}

function getAttribute(item, tag, attr) {
    const regex = new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*>`, 'i');
    const match = item.match(regex);
    return match ? decodeHtml(match[1]) : '';
}

function getImage(item) {
    const mediaContent = getAttribute(item, 'media:content', 'url');
    if (mediaContent) return mediaContent;

    const mediaThumbnail = getAttribute(item, 'media:thumbnail', 'url');
    if (mediaThumbnail) return mediaThumbnail;

    const enclosure = getAttribute(item, 'enclosure', 'url');
    if (enclosure) return enclosure;

    const description = getTag(item, 'description') || getTag(item, 'content:encoded');
    const imgMatch = description.match(/<img[^>]+src=["']([^"']+)["']/i);

    if (imgMatch?.[1]) return decodeHtml(imgMatch[1]);

    return 'https://images.cryptocompare.com/news/default/default.png';
}

function getCategoryText(title, description, source) {
    const text = `${title} ${description} ${source}`.toUpperCase();
    const cats = [];

    if (text.includes('BITCOIN') || text.includes(' BTC ')) cats.push('BTC');
    if (text.includes('ETHEREUM') || text.includes(' ETH ')) cats.push('ETH');
    if (text.includes('ALTCOIN') || text.includes('SOLANA') || text.includes(' XRP ') || text.includes('BNB')) cats.push('ALTCOIN');
    if (text.includes('TRADING') || text.includes('MARKET') || text.includes('PRICE') || text.includes('ETF')) cats.push('TRADING');

    return cats.length ? cats.join('|') : 'CRYPTO';
}

function parseRss(xml, sourceName) {
    const items = [];

    const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

    for (const item of itemMatches) {
        const title = stripTags(getTag(item, 'title'));
        const link = stripTags(getTag(item, 'link')) || getAttribute(item, 'link', 'href');
        const description = stripTags(getTag(item, 'description') || getTag(item, 'content:encoded'));
        const pubDate = stripTags(getTag(item, 'pubDate') || getTag(item, 'published') || getTag(item, 'updated'));
        const imageurl = getImage(item);

        if (!title || !link) continue;

        const publishedMs = pubDate ? Date.parse(pubDate) : Date.now();

        items.push({
            id: `${sourceName}-${Buffer.from(link).toString('base64').slice(0, 18)}`,
            guid: link,
            title,
            body: description,
            url: link,
            source: sourceName,
            source_info: {
                name: sourceName
            },
            imageurl,
            published_on: Number.isFinite(publishedMs)
                ? Math.floor(publishedMs / 1000)
                : Math.floor(Date.now() / 1000),
            categories: getCategoryText(title, description, sourceName)
        });
    }

    return items;
}

async function fetchFeed(feed) {
    try {
        const response = await fetch(feed.url, {
            headers: {
                accept: 'application/rss+xml, application/xml, text/xml, */*',
                'user-agent': 'Mozilla/5.0 AlphaNexusNewsBot/1.0'
            }
        });

        if (!response.ok) {
            throw new Error(`${feed.source} RSS failed: ${response.status}`);
        }

        const xml = await response.text();
        return parseRss(xml, feed.source);
    } catch (error) {
        console.warn('[News RSS]', error.message);
        return [];
    }
}

export default async function handler(req, res) {
    try {
        const limit = Math.min(Number(req.query.limit || 40), 80);

        const results = await Promise.all(FEEDS.map(fetchFeed));

        const news = results
            .flat()
            .filter((item) => item.title && item.url)
            .sort((a, b) => b.published_on - a.published_on)
            .slice(0, limit);

        res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1800');

        return res.status(200).json({
            Type: 100,
            Message: 'Success',
            Source: 'rss',
            Data: news
        });
    } catch (error) {
        return res.status(500).json({
            Type: 500,
            Message: error.message || 'RSS news proxy error.',
            Data: []
        });
    }
}
