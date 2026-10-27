// Public, read-only daily fund history. Keep provider transport on the server.
const ENDPOINT = 'https://mcp.cryptoetf.today/api/mcp';
const cache = new Map();
const number = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;

export function parseToolResponse(body) {
    let messages;
    try { messages = [JSON.parse(body)]; }
    catch {
        messages = body.replace(/\r\n/g,'\n').split('\n\n').flatMap(event => {
            const data = event.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
            return data ? [JSON.parse(data)] : [];
        });
    }
    const response = messages.find(message=>message.id === 1);
    if (!response?.result || response.error || response.result.isError) throw new Error('ETF history unavailable');
    const content = response.result.content?.find(item=>item.type === 'text');
    if (!content) throw new Error('ETF history unavailable');
    return JSON.parse(content.text);
}

export function normalizeFlows(payload, asset, now = Date.now()) {
    if (payload?.symbol !== asset.toUpperCase() || payload.windowDays !== 30 || !Array.isArray(payload.days)) throw new Error('Invalid ETF history');
    const dates = new Set(), today = new Date(now).toISOString().slice(0,10);
    const cutoff = new Date(now - 35 * 86400000).toISOString().slice(0,10);
    const days = payload.days.map(day => {
        if (!validDate(day.date) || day.date > today || dates.has(day.date) || !Array.isArray(day.funds)) throw new Error('Invalid ETF observation');
        dates.add(day.date);
        const tickers = new Set();
        const funds = day.funds.map(fund => {
            if (typeof fund.ticker !== 'string' || !fund.ticker || tickers.has(fund.ticker)) throw new Error('Invalid ETF fund coverage');
            tickers.add(fund.ticker);
            return {ticker:fund.ticker, issuer:typeof fund.issuer==='string'?fund.issuer:'', netUsdM:number(fund.netFlowUsdM)};
        });
        const values=funds.map(fund=>fund.netUsdM);
        const reportedFunds = values.filter(value=>value !== null).length;
        const complete = values.length > 0 && reportedFunds === values.length && number(day.totalUsdM) !== null;
        return {date:day.date, funds, netUsdM:complete ? day.totalUsdM : null,
            reportedNetUsdM:reportedFunds ? Math.round(values.reduce((sum,value)=>sum+(value ?? 0),0)*1000)/1000 : null,
            reportedFunds, totalFunds:values.length, complete};
    }).filter(day=>day.date >= cutoff).sort((a,b)=>a.date.localeCompare(b.date));
    if (!days.length || days.length > 35) throw new Error('No recent ETF observations');
    return {asset, windowDays:30, fetchedAt:new Date(now).toISOString(), days};
}

export default async function handler(req,res) {
    if (req.method && req.method !== 'GET') {
        res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});
    }
    const asset = req.query?.asset;
    if (!['btc','eth'].includes(asset)) return res.status(400).json({error:'Choose BTC or ETH'});
    try {
        let entry = cache.get(asset);
        if (!entry || (!entry.pending && entry.expires <= Date.now())) {
            entry = {pending:true, expires:0};
            entry.promise = (async()=>{
                const response = await fetch(ENDPOINT, {method:'POST',
                    headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
                    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_fund_flows',arguments:{asset}}}),
                    signal:AbortSignal.timeout(15000)});
                if (!response.ok) throw new Error('ETF service unavailable');
                const body = await response.text();
                if (body.length > 2000000) throw new Error('Invalid ETF response');
                const data = normalizeFlows(parseToolResponse(body),asset);
                entry.expires = Date.now()+300000;
                return data;
            })().catch(error=>{cache.delete(asset);throw error;}).finally(()=>{entry.pending=false;});
            cache.set(asset,entry);
        }
        const data = await entry.promise;
        res.setHeader('Cache-Control','public, s-maxage=300, max-age=0');
        return res.status(200).json(data);
    } catch {
        res.setHeader('Cache-Control','no-store');
        return res.status(502).json({error:'ETF daily reports are temporarily unavailable. Please retry shortly.'});
    }
}
