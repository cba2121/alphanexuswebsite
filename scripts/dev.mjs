import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';

const root = new URL('../', import.meta.url);
try {
    loadEnvFile(new URL('.env.local', root));
} catch (error) {
    if (error.code !== 'ENOENT') throw error;
}

const host = '127.0.0.1';
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
}

// Serve browser assets only; keep API source, .env files and .git private.
const assets = new Map([
    ['/alert-rules.js', ['alert-rules.js', 'text/javascript; charset=utf-8']],
    ['/advanced-alerts.js', ['advanced-alerts.js', 'text/javascript; charset=utf-8']],
    ['/advanced-alerts.css', ['advanced-alerts.css', 'text/css; charset=utf-8']],
    ['/market-insights.js', ['market-insights.js', 'text/javascript; charset=utf-8']],
    ['/market-views.js', ['market-views.js', 'text/javascript; charset=utf-8']],
    ['/market-insights.css', ['market-insights.css', 'text/css; charset=utf-8']],
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/index.html', ['index.html', 'text/html; charset=utf-8']],
    ['/style.css', ['style.css', 'text/css; charset=utf-8']],
    ['/script.js', ['script.js', 'text/javascript; charset=utf-8']],
    ['/dashboard.js', ['dashboard.js', 'text/javascript; charset=utf-8']],
    ['/dashboard-data.js', ['dashboard-data.js', 'text/javascript; charset=utf-8']],
    ['/dashboard.css', ['dashboard.css', 'text/css; charset=utf-8']],
    ['/etf-flows.js', ['etf-flows.js', 'text/javascript; charset=utf-8']],
    ['/etf-flows.css', ['etf-flows.css', 'text/css; charset=utf-8']],
    ['/app-loader.js', ['app-loader.js', 'text/javascript; charset=utf-8']],
    ['/advanced-tools.js', ['advanced-tools.js', 'text/javascript; charset=utf-8']],
    ['/coin-analysis-data.js', ['coin-analysis-data.js', 'text/javascript; charset=utf-8']],
    ['/coin-analysis.js', ['coin-analysis.js', 'text/javascript; charset=utf-8']],
    ['/data-utils.js', ['data-utils.js', 'text/javascript; charset=utf-8']]
]);

const handlers = new Map();
for (const file of await readdir(new URL('api/', root))) {
    if (!/^[\w-]+\.js$/.test(file)) continue;
    const { default: handler } = await import(new URL(`api/${file}`, root));
    if (typeof handler !== 'function') {
        throw new Error(`api/${file} must export a default request handler.`);
    }
    handlers.set(`/api/${file.slice(0, -3)}`, handler);
}

function json(res, status, body) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
    try {
        const url = new URL(req.url, `http://${host}:${port}`);
        const handler = handlers.get(url.pathname);
        if (handler) {
            if (req.method !== 'GET') {
                res.setHeader('Allow', 'GET');
                return json(res, 405, { error: 'Method Not Allowed' });
            }

            // Match the Vercel helpers used by the existing handlers.
            req.query = Object.create(null);
            for (const key of new Set(url.searchParams.keys())) {
                const values = url.searchParams.getAll(key);
                req.query[key] = values.length === 1 ? values[0] : values;
            }
            res.status = (status) => {
                res.statusCode = status;
                return res;
            };
            res.json = (body) => json(res, res.statusCode, body);
            await handler(req, res);
            return;
        }

        const asset = assets.get(url.pathname);
        if (!asset) return json(res, 404, { error: 'Not Found' });
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.setHeader('Allow', 'GET, HEAD');
            return json(res, 405, { error: 'Method Not Allowed' });
        }

        const [file, contentType] = asset;
        const contents = await readFile(new URL(file, root));
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Length', contents.length);
        res.end(req.method === 'HEAD' ? undefined : contents);
    } catch (error) {
        console.error('[local]', error.message);
        if (!res.headersSent) {
            json(res, 500, { error: 'Local server error. See the terminal output.' });
        } else {
            res.destroy();
        }
    }
});

server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE'
        ? `Port ${port} is already in use. Set PORT=3001 in .env.local and restart.`
        : error.message);
    process.exitCode = 1;
});

server.listen(port, host, () => {
    console.log(`Alpha Nexus: http://${host}:${port}`);
    console.log(`${handlers.size} local API routes ready. Press Ctrl+C to stop.`);
    console.log('External data services require an internet connection.');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
        server.close(() => process.exit(0));
        server.closeAllConnections();
    });
}
