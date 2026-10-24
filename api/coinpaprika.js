const cache=new Map();
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method Not Allowed'});
 const endpoint=String(req.query.endpoint||'');
 if(!/^\/v1\/(?:global|search|tickers(?:\/[a-z0-9-]+(?:\/historical)?)?|coins\/[a-z0-9-]+)$/.test(endpoint))
  return res.status(400).json({error:'Unsupported CoinPaprika endpoint'});
 const url=new URL(endpoint,'https://api.coinpaprika.com');
 for(const[key,value]of Object.entries(req.query)){
  if(key==='endpoint'||key==='limit'&&endpoint==='/v1/tickers')continue;
  if(['start','end','interval','q','c','limit','quotes'].includes(key))url.searchParams.set(key,String(value));
 }
 url.searchParams.sort();const key=url.toString();
 try{
  let entry=cache.get(key);
  if(!entry||entry.expires<=Date.now()){
   entry={expires:Date.now()+60000};
   entry.promise=(async()=>{
    const response=await fetch(key,{signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw new Error('CoinPaprika HTTP '+response.status);
    return response.json();
   })().catch(error=>{cache.delete(key);throw error;});
   cache.set(key,entry);
  }
  const data=await entry.promise;
  if(cache.size>100)for(const[k,v]of cache)if(v.expires<Date.now())cache.delete(k);
  res.setHeader('Cache-Control','s-maxage=60');
  return res.status(200).json(data);
 }catch(error){res.setHeader('Cache-Control','no-store');return res.status(502).json({error:error.message});}
}
