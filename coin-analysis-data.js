// Data contracts for the combined asset view.
(() => {
 const num=v=>v===null||v===undefined||v===''||typeof v==='boolean'?null:Number.isFinite(Number(v))?Number(v):null;
 function quote(raw,asset){
  const id=asset==='eth'?'eth-ethereum':'btc-bitcoin',usd=raw?.quotes?.USD;
  if(raw?.id!==id||!(num(usd?.price)>0))throw Error('Price unavailable');
  return {price:num(usd.price),change:num(usd.percent_change_24h),volume:num(usd.volume_24h),cap:num(usd.market_cap),time:Date.parse(raw.last_updated)};
 }
 function funding(rows,symbol,now=Date.now()){
  if(!Array.isArray(rows))throw Error('Funding unavailable');
  const valid=rows.filter(r=>r.symbol===symbol&&num(r.fundingRate)!==null&&num(r.fundingTime)>0&&Number(r.fundingTime)<=now).sort((a,b)=>Number(b.fundingTime)-Number(a.fundingTime));
  if(!valid.length)throw Error('Funding unavailable');
  const last=valid[0],previous=valid.find(r=>Number(r.fundingTime)<Number(last.fundingTime));
  return {rate:Number(last.fundingRate)*100,time:Number(last.fundingTime),hours:previous?(Number(last.fundingTime)-Number(previous.fundingTime))/3600000:null};
 }
 function news(raw,asset){
  if(!Array.isArray(raw?.Data))throw Error('News unavailable');
  const match=asset==='eth'?/\bethereum\b|\bether\b|\beth\b/i:/\bbitcoin\b|\bbtc\b/i,seen=new Set();
  return raw.Data.filter(item=>{
   if(!match.test(String(item.title||'')+' '+String(item.categories||'')))return false;
   try{const url=new URL(item.url);if(!['https:','http:'].includes(url.protocol)||seen.has(url.href))return false;seen.add(url.href);return true;}catch{return false;}
  }).slice(0,6).map(item=>({title:String(item.title),url:item.url,publisher:String(item.source_info?.name||item.source||'News'),time:num(item.published_on)*1000}));
 }
 globalThis.NexusCoinData={num,quote,funding,news};
})();
