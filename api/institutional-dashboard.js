// Independent, structured sources. ETF charts are loaded separately by the browser.
const RWA_SOURCE='https://api.llama.fi/protocols';
const TREASURY_SOURCE='https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin';
const numeric=v=>v==null||v===''?null:Number.isFinite(Number(v))?Number(v):null;
async function json(url,headers={}){
 const response=await fetch(url,{headers,signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Source HTTP '+response.status);
 return response.json();
}
export function isRwaProtocol(item){return String(item.category||'').toLowerCase()==='rwa';}
export function normalizeRwa(data){
 if(!Array.isArray(data))throw new Error('Invalid RWA dataset');
 const seen=new Set();
 return data.filter(isRwaProtocol).filter(p=>{
  const id=p.id||p.slug||p.name;if(seen.has(id))return false;seen.add(id);return true;
 }).map(item=>({name:item.name,slug:item.slug||'',category:item.category,tvl:numeric(item.tvl),
  change_1d:numeric(item.change_1d),change_7d:numeric(item.change_7d),change_1m:numeric(item.change_1m),
  chains:Array.isArray(item.chains)?item.chains:[],url:item.url||''}))
 .filter(item=>item.tvl>0).sort((a,b)=>b.tvl-a.tvl);
}
async function rwa(){
 const protocols=normalizeRwa(await json(RWA_SOURCE));
 if(!protocols.length)throw new Error('RWA observations unavailable');
 return {source:'DeFiLlama',sourceUrl:RWA_SOURCE,observedAt:new Date().toISOString(),
  methodology:'DeFiLlama RWA category only. Protocol TVL is not the total tokenized-asset market size.',
  totalTvl:protocols.reduce((sum,p)=>sum+p.tvl,0),count:protocols.length,protocols:protocols.slice(0,25)};
}
async function treasury(){
 const headers=process.env.COINGECKO_API_KEY?{'x-cg-demo-api-key':process.env.COINGECKO_API_KEY}:{};
 const data=await json(TREASURY_SOURCE,headers);
 if(!Array.isArray(data.companies))throw new Error('Invalid treasury dataset');
 const companies=data.companies.map(p=>({name:p.name,btc:numeric(p.total_holdings),symbol:p.symbol}))
  .filter(p=>p.name&&p.btc!==null&&p.btc>=0).sort((a,b)=>b.btc-a.btc);
 if(!companies.length)throw new Error('Treasury observations unavailable');
 return {source:'CoinGecko',sourceUrl:'https://www.coingecko.com/en/treasuries/bitcoin',
  observedAt:new Date().toISOString(),count:companies.length,totalBtc:companies.reduce((sum,p)=>sum+p.btc,0),
  companies:companies.slice(0,15),methodology:'Sum of companies returned by CoinGecko; the table shows the top 15. Holdings follow public disclosures, not real-time wallet balances.'};
}
export default async function handler(req,res){
 const [r,t]=await Promise.allSettled([rwa(),treasury()]);
 const data={source:'defillama_coingecko',estimated:false,updatedAt:new Date().toISOString(),
  rwa:r.status==='fulfilled'?r.value:{source:'DeFiLlama',protocols:[],totalTvl:null,error:r.reason.message},
  treasury:t.status==='fulfilled'?t.value:{source:'CoinGecko',companies:[],totalBtc:null,error:t.reason.message}};
 res.setHeader('Cache-Control',r.status==='fulfilled'&&t.status==='fulfilled'?'s-maxage=300':'no-store');
 return res.status(r.status==='rejected'&&t.status==='rejected'?502:200).json(data);
}
