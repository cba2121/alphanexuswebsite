const endpoints={
 ethereum:'https://ethereum-rpc.publicnode.com',bsc:'https://bsc-rpc.publicnode.com',
 polygon:'https://polygon-bor-rpc.publicnode.com',arbitrum:'https://arbitrum-one-rpc.publicnode.com',
 base:'https://base-rpc.publicnode.com',solana:'https://solana-rpc.publicnode.com'
};
export async function rpc(url,method,params=[]){
 const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(9000)});
 if(!response.ok)throw new Error('RPC HTTP '+response.status);
 const data=await response.json();
 if(data.error||data.result===undefined||data.result===null)throw new Error('RPC did not return data');
 return data.result;
}
export default async function handler(req,res){
 const entries=await Promise.all(Object.entries(endpoints).map(async([network,source])=>{
  try{
   let data;
   if(network==='solana'){
    const samples=await rpc(source,'getRecentPrioritizationFees');
    const fees=samples.map(s=>Number(s.prioritizationFee)).filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b);
    if(!fees.length)throw new Error('No recent fee samples');
    data={priority:fees[Math.floor(fees.length/2)],sampleCount:fees.length,unit:'micro-lamports/CU'};
   }else{
    const[raw,block]=await Promise.all([rpc(source,'eth_gasPrice'),rpc(source,'eth_blockNumber')]);
    if(!/^0x[0-9a-f]+$/i.test(raw))throw new Error('Invalid gas price');
    const standard=Number(BigInt(raw))/1e9;
    if(!Number.isFinite(standard)||standard<=0)throw new Error('Invalid gas price');
    data={standard,block:parseInt(block,16),unit:'Gwei'};
   }
   return[network,{...data,source,status:'available',observedAt:new Date().toISOString()}];
  }catch{return[network,{source,status:'unavailable',error:'Network fee source unavailable'}];}
 }));
 res.setHeader('Cache-Control','s-maxage=30');
 return res.status(200).json({networks:Object.fromEntries(entries)});
}
