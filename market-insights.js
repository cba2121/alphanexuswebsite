// Shared calculations. Missing observations never enter a denominator as zero.
(() => {
    const finite = Number.isFinite;
    const sum = values => Math.round(values.reduce((a,b) => a+b, 0)*1e6)/1e6;
    const mean = values => values.length ? sum(values)/values.length : null;
    const periods = ['24h','7d','30d'];
    const day = 86400000;
    const baskets = {
        'AI':['tao-bittensor','rndr-render-token','fetch-ai','near-near-protocol','akt-akash-network'],
        'RWA':['ondo-ondo','cfg-centrifuge','polyx-polymesh','gfch-goldfinch','link-chainlink'],
        'DeFi':['uni-uniswap','aave-new','morpho-morpho','crv-curve-dao-token','comp-compoundd'],
        'Gaming':['axs-axie-infinity','mana-decentraland','sand-the-sandbox','gala-gala','imx-immutable-x'],
        'Layer 2':['arb-arbitrum','op-optimism','strk-starknet','mnt-mantle','zk-zksync'],
        'DePIN':['hnt-helium','fil-filecoin','ar-arweave','theta-theta-token','akt-akash-network'],
        'Meme':['doge-dogecoin','shib-shiba-inu','pepe-pepe','bonk-bonk','floki-floki-inu'],
        'Perp DEX':['hype-hyperliquid','dydx-dydx-chain','gmx-gmx','snx-synthetix-network-token','jup-jupiter-exchange-token']
    };
    function freshQuotes(raw, now) {
        const valid = new Map();
        for (const coin of raw) {
            const at = Date.parse(coin?.last_updated);
            if (coin?.id && coin.quotes?.USD?.price > 0 && at >= now-1800000 && at <= now+300000)
                valid.set(coin.id, coin);
        }
        return valid;
    }
    function breadth(raw, now=Date.now()) {
        const coins = [...freshQuotes(raw, now).values()].filter(c=>Number.isInteger(c.rank) && c.rank>0 && c.rank<=100);
        const values = coins.map(c=>c.quotes.USD.percent_change_24h).filter(finite);
        const up = values.filter(n=>n>0).length, down = values.filter(n=>n<0).length, n = values.length;
        const trend = n<80 ? 'Low coverage' : up/n>=.6 ? 'Bullish' : down/n>=.6 ? 'Bearish' : 'Mixed';
        return {n,up,down,flat:n-up-down,trend};
    }
    function sectors(raw, now=Date.now()) {
        const quotes = freshQuotes(raw, now);
        const quote = id => quotes.get(id)?.quotes.USD;
        return Object.entries(baskets).map(([name, ids])=>{
            const members = ids.map(id=>({id, symbol:quotes.get(id)?.symbol || id.split('-')[0].toUpperCase(),
                usd:quote(id), at:quotes.get(id)?.last_updated}));
            const volumes = members.map(m=>m.usd?.volume_24h).filter(v=>finite(v)&&v>=0);
            const returns = {};
            for (const period of periods) {
                const field = 'percent_change_'+period;
                const values = members.map(m=>m.usd?.[field]).filter(finite);
                const avg = values.length>=3 ? mean(values) : null;
                const btc = quote('btc-bitcoin')?.[field];
                returns[period] = {avg, count:values.length, relative:finite(avg)&&finite(btc)?avg-btc:null};
            }
            return {name, members, returns, volume:volumes.length?sum(volumes):null, volumeCount:volumes.length};
        });
    }
    function total(rows, length) {
        return rows.length>=length && rows.slice(-length).every(r=>r?.complete && finite(r.netUsdM))
            ? sum(rows.slice(-length).map(r=>r.netUsdM)) : null;
    }
    function streak(rows) {
        const last = rows.at(-1);
        if (!last?.complete || !finite(last.netUsdM)) return null;
        const sign = Math.sign(last.netUsdM);
        let count = 0;
        for (const row of rows.slice().reverse()) {
            if (!row?.complete || !finite(row.netUsdM) || Math.sign(row.netUsdM)!==sign) break;
            count++;
        }
        return {count, sign};
    }
    function rankings(rows) {
        const funds = new Map();
        for (const row of rows) for (const fund of row?.funds || []) {
            if (!funds.has(fund.ticker)) funds.set(fund.ticker,{ticker:fund.ticker, issuer:fund.issuer, values:[]});
            if (finite(fund.netUsdM)) funds.get(fund.ticker).values.push(fund.netUsdM);
        }
        return [...funds.values()].map(f=>({...f, count:f.values.length,
            net:f.values.length===rows.length ? sum(f.values) : null}))
            .sort((a,b)=> (b.net??-Infinity)-(a.net??-Infinity) || a.ticker.localeCompare(b.ticker));
    }
    function series(rows, prices) {
        let cumulative = 0;
        return rows.map(row=>{
            if (cumulative!==null && row?.complete && finite(row.netUsdM)) cumulative = sum([cumulative,row.netUsdM]);
            else cumulative = null;
            const t = Date.parse(row.date);
            const start = prices.get(t), end = prices.get(t+day);
            const change = start>0 && end>0 ? (end/start-1)*100 : null;
            return {...row, cumulative, change};
        });
    }
    function csv(byAsset) {
        const escape = v => {
            let s = String(v??'');
            if (typeof v==='string' && /^[\s]*[=+@-]/.test(s)) s="'"+s;
            return '"'+s.replaceAll('"','""')+'"';
        };
        const rows = [['asset','date_utc','type','ticker','issuer','net_usd_m','cumulative_usd_m','price_change_pct_utc','reports','fund_count']];
        for (const [asset, data] of Object.entries(byAsset)) for (const row of data) {
            rows.push([asset,row.date,'daily',null,null,row.complete?row.netUsdM:null,row.cumulative,
                row.change===null?null:Number(row.change.toFixed(6)),row.reportedFunds,row.totalFunds]);
            for (const f of row.funds||[]) rows.push([asset,row.date,'fund',f.ticker,f.issuer,f.netUsdM,null,null,null,null]);
        }
        return rows.map(row=>row.map(escape).join(',')).join('\r\n');
    }
    globalThis.NexusInsights = {breadth, sectors, periods, total, streak, rankings, series, csv};
})();
