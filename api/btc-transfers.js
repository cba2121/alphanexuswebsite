// Complete Bitcoin block scans. Never treat an incomplete response as an empty block.
const blocksCache=new Map();
async function json(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error('Bitcoin source HTTP '+r.status);
 return r.json();
}
async function scanBlock(block){
 if(blocksCache.has(block.id))return blocksCache.get(block.id);
 const promise=(async()=>{
  const raw=await json('https://blockchain.info/rawblock/'+block.id);
  if(raw.hash!==block.id||!Array.isArray(raw.tx)||raw.tx.length!==raw.n_tx||raw.n_tx!==block.tx_count)throw new Error('Incomplete Bitcoin block');
  const transactions=raw.tx.slice(1).map(tx=>({
   hash:tx.hash,amount:tx.out.reduce((sum,out)=>sum+Number(out.value||0),0)/1e8,
   timestamp:raw.time*1000
  }));
  return {height:raw.height,hash:raw.hash,totalTransactions:raw.n_tx,scannedTransactions:raw.tx.length,transactions};
 })().catch(error=>{blocksCache.delete(block.id);throw error;});
 blocksCache.set(block.id,promise);
 while(blocksCache.size>6)blocksCache.delete(blocksCache.keys().next().value);
 return promise;
}
export default async function handler(req,res){
 try{
  const latest=await json('https://mempool.space/api/v1/blocks');
  if(!Array.isArray(latest)||latest.length<3)throw new Error('Block list unavailable');
  const blocks=await Promise.all(latest.slice(0,3).map(scanBlock));
  res.setHeader('Cache-Control','s-maxage=60');
  return res.status(200).json({source:'Blockchain.com full blocks; mempool.space block headers',
   observedAt:new Date().toISOString(),complete:true,blocks});
 }catch(error){
  res.setHeader('Cache-Control','no-store');
  return res.status(502).json({error:error.message,complete:false});
 }
}
