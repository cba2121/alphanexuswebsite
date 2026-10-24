import test from 'node:test';
import assert from 'node:assert/strict';
import '../data-utils.js';
import {normalizeCex} from '../api/defillama-cex-transparency.js';
import gasHandler from '../api/gas-prices.js';
const D=globalThis.NexusData;

test('unknown security fields are not safe or tax-free; explicit zero remains zero',()=>{
 const unknown=D.security({is_open_source:'0',buy_tax:'',sell_tax:null});
 assert.match(unknown.label,/Unknown/);assert.equal(unknown.buyTax,'Unknown');assert.equal(unknown.sellTax,'Unknown');
 const known=D.security({is_honeypot:'0',buy_tax:'0',sell_tax:'0.1'});
 assert.equal(known.buyTax,'0.0%');assert.equal(known.sellTax,'10.0%');assert.doesNotMatch(known.label,/\bSafe\b/);
 assert.equal(D.security({is_honeypot:'1'}).state,'error');
});
test('break-even produces zero net profit including both trading fees',()=>{
 for(const fee of [0,0.1,1,10]){
  const price=D.breakEven(100,fee);
  assert.ok(Math.abs(price*(1-fee/100)-100*(1+fee/100))<1e-10);
 }
 assert.equal(D.breakEven(100,100),null);assert.equal(D.breakEven(-1,1),null);
});
test('historical holdings use dated prices, include sold assets and retain unchanged days',()=>{
 const txs=[{type:'buy',coinId:'btc',amount:2,date:'2026-10-20T00:00:00Z'},{type:'sell',coinId:'btc',amount:1,date:'2026-10-21T12:00:00Z'}];
 const result=D.portfolioHistory(txs,{btc:{'2026-10-20':100,'2026-10-21':110,'2026-10-22':120}},Date.parse('2026-10-22T20:00:00Z'));
 assert.deepEqual(result.values,[200,220,120]);assert.equal(result.labels.length,3);
 // Current spot prices are deliberately not an input and cannot rewrite previous dates.
});
test('missing historical prices create gaps, never zero-price holdings',()=>{
 const r=D.portfolioHistory([{type:'buy',coinId:'btc',amount:1,date:'2026-10-20'}],{btc:{'2026-10-20':100,'2026-10-22':120}},Date.parse('2026-10-22'));
 assert.deepEqual(r.values,[100,null,120]);assert.equal(r.missingDays,1);
});
test('transactions after a UTC observation do not affect that earlier valuation',()=>{
 const r=D.portfolioHistory([{type:'buy',coinId:'btc',amount:1,date:'2026-10-20T15:00:00Z'}],{btc:{'2026-10-21':50}},Date.parse('2026-10-21'));
 assert.deepEqual(r.values,[0,50]);
});
test('CEX adapter maps API keys without turning missing flow into zero',()=>{
 const row=normalizeCex({name:'Example',currentTvl:100,cleanAssetsTvl:90,inflows_24h:0,oi:12});
 assert.equal(row.assets,100);assert.equal(row.cleanAssets,90);assert.equal(row.inflow24h,0);
 assert.equal(row.inflow7d,null);assert.equal(row.avgLeverage,null);assert.equal(row.openInterest24h,12);
});
test('gas RPC outages return unavailable networks without invented fees',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('outage');};
 let payload;const res={setHeader(){},status(){return this;},json(data){payload=data;}};
 try{await gasHandler({},res);}finally{globalThis.fetch=original;}
 assert.equal(Object.keys(payload.networks).length,6);
 for(const entry of Object.values(payload.networks)){assert.equal(entry.status,'unavailable');assert.equal(entry.standard,undefined);assert.equal(entry.priority,undefined);}
});
test('request cache shares concurrent reads and never caches failed data',async()=>{
 const original=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>{count++;return{ok:true,json:async()=>({value:1})};};
 try{
  await Promise.all([D.json('test:cache'),D.json('test:cache')]);assert.equal(count,1);
  globalThis.fetch=async()=>{count++;return{ok:false,status:503};};
  await assert.rejects(D.json('test:failure'));await assert.rejects(D.json('test:failure'));assert.equal(count,3);
 }finally{globalThis.fetch=original;}
});

import institutionalHandler,{normalizeRwa} from '../api/institutional-dashboard.js';
import btcHandler from '../api/btc-transfers.js';
import {fetchContractPrices} from '../api/etherscan-wallet.js';
test('RWA excludes substring collisions, staking and unrelated categories and deduplicates protocols',()=>{
 const rows=normalizeRwa([{id:'1',name:'Forward',category:'Yield',tvl:999},{id:'2',name:'Treasury staking',category:'Liquid Staking',tvl:999},{id:'3',name:'Real RWA',category:'RWA',tvl:12},{id:'3',name:'Duplicate',category:'RWA',tvl:12}]);
 assert.deepEqual(rows.map(x=>x.name),['Real RWA']);assert.equal(rows[0].change_1d,null);
});
test('treasury failure does not hide valid RWA and never becomes zero holdings',async()=>{
 const original=globalThis.fetch;let payload,status;
 globalThis.fetch=async url=>{
  if(String(url).includes('coingecko'))throw new Error('outage');
  return{ok:true,json:async()=>[{id:'rwa',name:'RWA',category:'RWA',tvl:42}]};
 };
 try{await institutionalHandler({}, {setHeader(){},status(v){status=v;return this;},json(v){payload=v;}});}finally{globalThis.fetch=original;}
 assert.equal(status,200);assert.equal(payload.rwa.totalTvl,42);assert.equal(payload.treasury.totalBtc,null);assert.ok(payload.treasury.error);
});
test('incomplete Bitcoin block cannot be reported as a successful full scan',async()=>{
 const original=globalThis.fetch;let payload,status;
 globalThis.fetch=async url=>({ok:true,json:async()=>String(url).includes('mempool')?[1,2,3].map(n=>({id:'test-block-'+n,tx_count:30})):{hash:String(url).split('/').at(-1),n_tx:30,tx:Array(25).fill({})}});
 try{await btcHandler({}, {setHeader(){},status(v){status=v;return this;},json(v){payload=v;}});}finally{globalThis.fetch=original;}
 assert.equal(status,502);assert.equal(payload.complete,false);assert.equal(payload.blocks,undefined);
});
test('wallet prices require an exact chain/contract match; duplicate symbols cannot borrow prices',async()=>{
 const original=globalThis.fetch,known='0x'+'1'.repeat(40),unknown='0x'+'2'.repeat(40);let requested;
 globalThis.fetch=async url=>{requested=String(url);return{ok:true,json:async()=>({coins:{['base:'+known]:{price:2,confidence:.99,timestamp:Date.now()/1000},['ethereum:'+unknown]:{price:100,confidence:.99,timestamp:Date.now()/1000}}})};};
 try{
  const prices=await fetchContractPrices('base',[{address:known,symbol:'SAME'},{address:unknown,symbol:'SAME'}]);
  assert.equal(prices[known].rate,2);assert.equal(prices[unknown],undefined);assert.ok(requested.includes('base:'+known));
 }finally{globalThis.fetch=original;}
});

import coingeckoHandler from '../api/coingecko.js';
test('CoinGecko rate limits are not cached as successful data',async()=>{
 const original=globalThis.fetch;let status,cache;
 globalThis.fetch=async()=>({ok:false,status:429,json:async()=>({error:'rate limited'})});
 try{await coingeckoHandler({query:{endpoint:'/api/v3/coins/markets'}},{setHeader(k,v){if(k==='Cache-Control')cache=v;},status(v){status=v;return this;},json(){}});}finally{globalThis.fetch=original;}
 assert.equal(status,429);assert.equal(cache,'no-store');
});
