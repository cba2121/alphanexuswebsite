import test from 'node:test';
import assert from 'node:assert/strict';
import '../market-insights.js';
import {performance90} from '../api/alt-season.js';
const I=globalThis.NexusInsights;
const now=Date.parse('2026-12-12T00:00:00Z'), day=86400000;
const quote=(id,change,rank=1)=>({id,rank,last_updated:new Date(now).toISOString(),quotes:{USD:{price:2,percent_change_24h:change,percent_change_7d:null,volume_24h:change===0?0:50}}});
test('breadth counts unchanged separately, ignores missing, stale and duplicate quotes, and requires coverage',()=>{
    const raw=Array.from({length:100},(_,i)=>quote(String(i),i<60?1:i<80?-1:0,i+1));
    raw.push(quote('outside',4,101),raw[1]);
    assert.deepEqual(I.breadth(raw,now),{n:100,up:60,down:20,flat:20,trend:'Bullish'});
    raw[0].last_updated='2026-11-01T00:00:00Z';raw[2].quotes.USD.percent_change_24h=null;
    assert.equal(I.breadth(raw,now).n,98);
    assert.equal(I.breadth(raw.slice(0,60),now).trend,'Low coverage');
});
test('90-day comparison requires UTC opens on both endpoints, including delisted pairs',()=>{
    const rows=[[now-90*day,'100'],[now-day,'140'],[now,'125']];
    assert.equal(performance90(rows,now),25);
    assert.equal(performance90(rows.slice(0,2),now),null);
    assert.equal(performance90(rows.slice(1),now),null);
});
test('sector means exclude missing returns, require 3/5 and compare to matched BTC period',()=>{
    const quotes=[quote('btc-bitcoin',5),quote('tao-bittensor',3),quote('rndr-render-token',-6),quote('fetch-ai',0)];
    const ai=I.sectors(quotes,now).find(r=>r.name==='AI');
    assert.deepEqual(ai.returns['24h'],{avg:-1,count:3,relative:-6});
    assert.equal(ai.volume,100);assert.equal(ai.volumeCount,3);
    assert.equal(ai.returns['7d'].avg,null);
    assert.equal(I.sectors(quotes.slice(1),now)[0].returns['24h'].relative,null);
    assert.equal(I.sectors(quotes.slice(0,3),now)[0].returns['24h'].avg,null);
});
const row=(n,i)=>({date:new Date(now+i*day).toISOString().slice(0,10),netUsdM:n,complete:n!==null,
    funds:[{ticker:'X',issuer:'=SUM(1,2)',netUsdM:n},{ticker:'Y',issuer:'Y',netUsdM:0}]});
test('ETF incomplete dates break streaks, stop cumulative totals and exclude partial funds from ranking',()=>{
    const rows=[10,-2,null,-3,-1].map(row);
    assert.equal(I.total(rows,5),null);assert.equal(I.total(rows,2),-4);assert.equal(I.total(rows,10),null);
    assert.deepEqual(I.streak(rows),{sign:-1,count:2});assert.equal(I.streak(rows.slice(0,3)),null);
    assert.deepEqual(I.series(rows,new Map()).map(d=>d.cumulative),[10,8,null,null,null]);
    assert.deepEqual(I.rankings(rows).map(f=>[f.ticker,f.net,f.count]),[['Y',0,5],['X',null,4]]);
    assert.equal(I.total([0,1,-1,2,-2].map(row),5),0);
});
test('price changes use exact days and CSV leaves gaps blank and neutralizes spreadsheet formulas',()=>{
    const rows=I.series([0,null,-1].map(row),new Map([[now,100],[now+day,125],[now+3*day,110]]));
    assert.deepEqual(rows.map(r=>r.change),[25,null,null]);
    const csv=I.csv({btc:rows});
    assert.ok(csv.includes('"daily","","","0","0","25"'));
    assert.ok(csv.includes('"daily","","","","","","",""'));
    assert.ok(csv.includes("'=SUM(1,2)"));assert.ok(csv.includes('"-1"'));
});
