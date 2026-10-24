// Shared data rules: missing values stay missing; zero is a valid observation.
(() => {
 const number = v => v === null || v === undefined || v === '' || typeof v === 'boolean' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
 const escape = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function security(data) {
  const flag=data?.is_honeypot;
  const tax=v=>{const n=number(v);return n===null||n<0||n>1?'Unknown':(n*100).toFixed(1)+'%';};
  return {label:flag==='1'?'Honeypot risk detected':flag==='0'?'No honeypot detected by source':'Unknown — insufficient data',
   state:flag==='1'?'error':flag==='0'?'available':'unavailable',buyTax:tax(data?.buy_tax),sellTax:tax(data?.sell_tax),
   source:data?.is_open_source==='1'?'Verified source':data?.is_open_source==='0'?'Unverified source':'Unknown'};
 }
 function breakEven(price,feePercent) {
  const p=number(price),f=number(feePercent);
  return p>0&&f!==null&&f>=0&&f<100?p*(1+f/100)/(1-f/100):null;
 }
 function portfolioHistory(transactions,history,now=Date.now(),maxDays=365) {
  const txs=transactions.filter(t=>Number.isFinite(Date.parse(t.date))&&number(t.amount)>0).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  if(!txs.length)return {labels:[],values:[],missingDays:0};
  const day=86400000,end=Math.floor(now/day)*day;
  const start=Math.max(Math.floor(Date.parse(txs[0].date)/day)*day,end-(maxDays-1)*day);
  const holdings={},labels=[],values=[];let cursor=0,missingDays=0;
  for(let time=start;time<=end;time+=day){
   while(cursor<txs.length&&Date.parse(txs[cursor].date)<=time){
    const t=txs[cursor++];holdings[t.coinId]=(holdings[t.coinId]||0)+(t.type==='sell'?-1:1)*Number(t.amount);
   }
   const date=new Date(time).toISOString().slice(0,10);let total=0,complete=true;
   for(const [id,amount]of Object.entries(holdings)){
    if(amount<=0)continue;const price=number(history[id]?.[date]);
    if(price===null||price<=0)complete=false;else total+=amount*price;
   }
   labels.push(date);values.push(complete?total:null);if(!complete)missingDays++;
  }
  return {labels,values,missingDays};
 }
 const cache=new Map();
 async function json(url,{ttl=60000,force=false,timeout=15000,...options}={}){
  const key=url+'|'+(options.method||'GET')+'|'+(options.body||''),old=cache.get(key);
  if(old?.pending||(!force&&old?.expires>Date.now()))return old.promise;
  const entry={pending:true,expires:0};
  entry.promise=(async()=>{
   const response=await fetch(url,{...options,signal:options.signal||AbortSignal.timeout(timeout)});
   if(!response.ok)throw new Error('Source unavailable (HTTP '+response.status+')');
   const data=await response.json();entry.expires=Date.now()+ttl;return data;
  })().catch(error=>{cache.delete(key);throw error;}).finally(()=>{entry.pending=false;});
  cache.set(key,entry);
  if(cache.size>250)for(const[k,v]of cache)if(!v.pending&&v.expires<Date.now())cache.delete(k);
  return entry.promise;
 }
 function status(id,message,state='available'){
  if(typeof document==='undefined')return;const el=document.getElementById(id);
  if(el){el.textContent=message;el.dataset.state=state;}
 }
 function activate(section,callback){
  const run=()=>{if(document.getElementById(section)?.classList.contains('active'))callback();};
  document.addEventListener('nexus:section',e=>{if(e.detail===section)run();});setTimeout(run,0);
 }
 const stamp=time=>new Date(time).toISOString().replace('T',' ').slice(0,19)+' UTC';
 globalThis.NexusData={number,escape,security,breakEven,portfolioHistory,json,status,activate,stamp};
})();

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded',()=>{
 const notes={
  'market-data':['CoinPaprika · TradingView · Alternative.me','Market values use CoinPaprika snapshots. Charts use the selected exchange pair. Fear & Greed is a daily index; its report date is shown under the history chart.','https://coinpaprika.com/'],
  'advanced-analytics':['Binance Futures · Observations and custom estimate','Rates shown are the latest settled funding rates. Custom estimate is capped mark/index premium + reported interest, not a Binance forecast. Annualization assumes the observed funding interval persists. Open-interest values follow the selected symbol.','https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api'],
  'institutional-dashboard':['CryptoETF · DeFiLlama · CoinGecko','ETF data is T+1. RWA is the sum of protocols categorized as RWA, not total RWA market capitalization. Treasury holdings follow reported disclosures; the total covers returned companies and the table shows the top 15.','https://www.coingecko.com/en/treasuries/bitcoin'],
  'cycle-indicators':['Binance · CoinPaprika · mempool.space','Moving averages use completed candles. Pi Cycle requires 111DMA to reach 2 × 350DMA; near-crossover is only an early warning. S2F uses reported BTC supply divided by annualized current block subsidy, assuming 144 blocks/day. It is not a price target.','https://www.lookintobitcoin.com/charts/pi-cycle-top-bottom-indicator/'],
  'portfolio':['CoinPaprika · Calculated portfolio value','Daily historical valuations use dated USD prices at 00:00 UTC and holdings at that instant, for up to 365 days. Missing prices remain gaps. Cash deposits and withdrawals affect value; the chart is not a time-weighted return. Current 24h change isolates price movement of current holdings.','https://coinpaprika.com/'],
  'crypto-tools':['PublicNode RPC · GoPlus · CoinPaprika','Gas is a network observation, not a transaction quote. Security fields can be unknown and do not prove overall safety. P/L includes both buy and sell fees. DCA is a hypothetical projection using your inputs.','https://docs.gopluslabs.io/reference/response-details'],
  'whale-alert':['Blockchain.com · mempool.space · Ethereum RPC','BTC scans include all transactions in the latest 3 blocks, excluding coinbase from matches. Output sums include change. ETH scans cover native transfers in 2 blocks, excluding internal transfers and tokens. This is a recent-block window, not a continuous full-market feed.','https://www.blockchain.com/explorer/api/blockchain_api'],
  'cex-reserves':['DeFiLlama · Reported metrics and custom stress score','Reserves cover tracked wallets, not liabilities. Unknown fields prevent a stress score. Custom score: outflow tiers add 12–30 (24h), 10–28 (7d), 12–20 (1m); low clean-asset ratio adds 12; assets under $500M add 6; OI/assets adds 10–18; OI/clean-assets adds 8–14; capped at 100. This is not a solvency rating.','https://defillama.com/cexs'],
  'narrative-radar':['CoinGecko · Custom sector score','Sector figures cover the selected top 10/15/20 coins. Scores combine average 24h/7d performance, volume relative to market cap and trending overlap; they are not probabilities or total sector returns. Unavailable sectors are excluded.','https://www.coingecko.com/'],
  'ta-screener':['Binance · Custom technical score','Technical scores combine indicator rules; confidence is a heuristic score, not a calibrated probability. Only completed candles are evaluated.','https://www.binance.com/'],
  'altcoin-season':['Binance · Custom comparison','The index compares the configured basket against BTC over 90 days; it is not an official market-wide altcoin index. Unavailable pairs reduce coverage.','https://www.binance.com/'],
  'max-pain':['Deribit · Calculated option payout','Max pain minimizes option payout at the selected expiry given current open interest. It is a positioning metric, not a price prediction. Prices and OI are snapshots.','https://www.deribit.com/'],
  'sentiment':['Alternative.me · Binance · Custom composite','The displayed composite combines available indicators with custom scoring. Its score is not a probability.','https://alternative.me/crypto/fear-and-greed-index/'],
  'wallet-tracker':['Etherscan / wallet data providers','Discovered tokens may be incomplete. Missing token prices are unpriced, not zero-value assets. Balance coverage and price coverage are different.','https://etherscan.io/']
 };
 const groups={
  'TradingView':['market-heatmap','advanced-chart','multiple-charts','macro-calendar'],
  'CoinPaprika':['screener','watchlist'],
  'Binance':['orderbook','long-short','correlation','seasonality','funding-oi-heatmap'],
  'DeFiLlama':['defi-tracker','yield-tracker','fees-revenue','stablecoins'],
  'mempool.space':['btc-metrics'],
  'Bybit':['liquidations'],
  'Publisher RSS feeds':['crypto-news']
 };
 const urls={'TradingView':'https://www.tradingview.com/','CoinPaprika':'https://coinpaprika.com/','Binance':'https://www.binance.com/','DeFiLlama':'https://defillama.com/','mempool.space':'https://mempool.space/','Bybit':'https://www.bybit.com/','Publisher RSS feeds':null};
 for(const[source,ids]of Object.entries(groups))for(const id of ids)notes[id]=[source,'Source observations may be delayed. Figures apply to the displayed exchange, period, filters and coverage. Refresh/check time is not necessarily the source publication time. Times are UTC unless the embedded source specifies otherwise.',urls[source]];
 for(const[id,[source,note,url]]of Object.entries(notes)){
  const section=document.getElementById(id);if(!section)continue;
  const details=document.createElement('details');details.className='data-methodology';
  const summary=document.createElement('summary');summary.textContent='Data & methodology · '+source;
  const body=document.createElement('p');body.textContent=note;
  details.append(summary,body);
  if(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent='View source ↗';details.append(a);}
  const description=section.querySelector('.section-description');
  (description||section.querySelector('h2'))?.after(details);
 }
});
