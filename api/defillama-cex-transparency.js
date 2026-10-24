const SOURCE='https://api.llama.fi/cexs';
const numeric=v=>v==null||v===''?null:Number.isFinite(Number(v))?Number(v):null;
export function normalizeCex(item){
 return{name:String(item.name||''),slug:item.slug||'',assets:numeric(item.currentTvl),
 cleanAssets:numeric(item.cleanAssetsTvl),inflow24h:numeric(item.inflows_24h),
 inflow7d:numeric(item.inflows_1w),inflow1m:numeric(item.inflows_1m),
 spotVolume:numeric(item.spotVolume),openInterest24h:numeric(item.oi),avgLeverage:numeric(item.leverage)};
}
export default async function handler(req,res){
 try{
  const response=await fetch(SOURCE,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('DeFiLlama API HTTP '+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload.cexs))throw new Error('Invalid CEX data');
  const cexs=payload.cexs.map(normalizeCex).filter(c=>c.name&&c.assets>0).sort((a,b)=>b.assets-a.assets);
  if(!cexs.length)throw new Error('No CEX observations available');
  res.setHeader('Cache-Control','s-maxage=300');
  return res.status(200).json({source:'DeFiLlama',sourceUrl:SOURCE,estimated:false,
   updatedAt:new Date().toISOString(),count:cexs.length,cexs});
 }catch(error){
  res.setHeader('Cache-Control','no-store');return res.status(502).json({error:error.message});
 }
}
