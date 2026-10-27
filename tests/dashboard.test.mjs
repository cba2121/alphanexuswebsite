import test from 'node:test';
import assert from 'node:assert/strict';
import '../dashboard-data.js';
const D = globalThis.NexusDashboard;
test('layout migration removes unknown and duplicate cards while preserving an intentionally empty layout', () => {
    assert.deepEqual(D.preferences({cards:['eth','eth','bogus','btc']}).cards,['eth','btc']);
    assert.deepEqual(D.preferences({cards:[]}).cards,[]);
    assert.deepEqual(D.preferences(null).cards,D.presets.balanced);
    assert.deepEqual(D.move(['btc','eth','oi'],'eth',-1),['eth','btc','oi']);
    assert.deepEqual(D.move(['btc','eth'],'btc',-1),['btc','eth']);
});
test('failed refresh cannot make retained data look current', () => {
    const now = 1000000, previous = {data:{value:42},sourceAt:now-1000};
    assert.equal(D.state(previous,60000,now).code,'fresh');
    assert.equal(D.state({...previous,error:'offline'},60000,now).code,'issue');
    assert.equal(D.state({...previous,saved:true},60000,now).code,'saved');
    assert.equal(D.state({...previous,sourceAt:now-100000},60000,now).code,'stale');
    assert.equal(D.state({...previous,sourceAt:now+600000},60000,now).code,'unknown');
    assert.equal(D.state({...previous,sourceAt:null},60000,now).code,'unknown');
});
test('daily sentiment freshness uses daily report cadence, not market-price cadence', () => {
    const now=Date.parse('2026-10-26T23:00:00Z'), entry={data:{value:0},sourceAt:Date.parse('2026-10-26T00:00:00Z')};
    assert.equal(D.state(entry,D.feeds.sentiment.maxAge,now).code,'fresh');
    assert.equal(D.state(entry,D.feeds.quotes.maxAge,now).code,'stale');
    const result=D.fearGreed({data:[{value:'0',timestamp:100},{value:'10',timestamp:50}]});
    assert.equal(result.value,0);assert.equal(result.change,-10);
    assert.equal(D.fearGreed({data:[{value:'44',timestamp:100,value_classification:'Neutral'}]}).classification,'Neutral');
});
test('24h OI comparison uses contracts and a matching timestamp, not a 23h shortcut or dollar value change', () => {
    const now=Date.parse('2026-10-26T12:00:00Z');
    const rows=[{timestamp:now-86400000,sumOpenInterest:'100',sumOpenInterestValue:'5000'},{timestamp:now,sumOpenInterest:'110',sumOpenInterestValue:'22000'}];
    assert.ok(Math.abs(D.openInterest(rows).change-10)<1e-8);
    assert.equal(D.openInterest([{...rows[0],timestamp:now-23*3600000},rows[1]]).change,null);
    assert.equal(D.openInterest([...rows].reverse()).timestamp,now);
    assert.throws(()=>D.openInterest([]));
});

