import test from 'node:test';
import assert from 'node:assert/strict';
import '../coin-analysis-data.js';
const R=globalThis.NexusCoinData;
test('Combined quote verifies identity and preserves unknown versus zero',()=>{
 const raw={id:'btc-bitcoin',quotes:{USD:{price:100,volume_24h:0,market_cap:null}},last_updated:'2026-10-27T10:00:00Z'};
 assert.equal(R.quote(raw,'btc').volume,0);assert.equal(R.quote(raw,'btc').cap,null);
 assert.throws(()=>R.quote(raw,'eth'));assert.throws(()=>R.quote({...raw,quotes:{USD:{price:0}}},'btc'));
});
test('Funding selects latest settled matching contract and observed interval',()=>{
 const now=Date.parse('2026-10-27T10:00:00Z'),row=(hours,rate,symbol='BTCUSDT')=>({symbol,fundingTime:now+hours*3600000,fundingRate:rate});
 const result=R.funding([row(1,.1),row(-2,0),row(-10,.001),row(-1,.9,'ETHUSDT')],'BTCUSDT',now);
 assert.equal(result.rate,0);assert.equal(result.hours,8);assert.equal(result.time,now-7200000);
 assert.throws(()=>R.funding([row(1,.1)],'BTCUSDT',now));
});
test('Headlines filter asset words, unsafe links and duplicates',()=>{
 const item=(title,url)=>({title,url,published_on:100,source:'Publisher'});
 const raw={Data:[item('Bitcoin news','https://example.com/a'),item('BTC duplicate','https://example.com/a'),item('ETH news','https://example.com/b'),item('Bitcoin unsafe','javascript:alert(1)'),item('Methodology','https://example.com/c')]};
 assert.deepEqual(R.news(raw,'btc').map(n=>n.url),['https://example.com/a']);assert.equal(R.news(raw,'eth').length,1);
 assert.throws(()=>R.news({},'btc'));
});
