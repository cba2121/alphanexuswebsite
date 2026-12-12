import test from 'node:test';
import assert from 'node:assert/strict';
import '../dashboard-data.js';
import '../coin-analysis-data.js';
import '../market-insights.js';
import '../alert-rules.js';
const A=globalThis.NexusAlerts;
const now=Date.parse('2026-12-12T12:00:00Z'), hour=3600000;
const base={symbol:'BTCUSDT',type:'price',target:100,condition:'above'};
const get=(type,raw,symbol=base.symbol)=>A.observation({type,symbol},raw,now);
test('old active and paused price rules survive migration without accepting invalid inputs',()=>{
    const old=[{...base,active:true},{...base,symbol:'ETHUSDT',active:false},null,{...base,symbol:'<img>'}];
    const rules=A.migrate(old);
    assert.deepEqual(rules.map(a=>[a.symbol,a.active,a.repeat]),[['BTCUSDT',true,false],['ETHUSDT',false,false]]);
    assert.equal(A.rule({...base,symbol:'eth'}).symbol,'ETHUSDT');
    for(const target of [null,'',0,-10,Infinity,false])assert.equal(A.rule({...base,target}),null);
    assert.equal(A.rule({...base,type:'alt',target:101}),null);
    assert.equal(A.rule({...base,type:'watch',symbol:'../../'}),null);
    assert.equal(A.rule({...base,type:'fear',target:0}).target,0);
    assert.equal(A.rule({...base,type:'funding',target:'-0.05'}).target,-.05);
});
test('one-shot stops at equality and recurring rules only fire after a reset, ignoring gaps and late data',()=>{
    let a=A.rule(base);
    const apply=(value,at)=>{
        const result=A.evaluate(a,value===null?null:{value,at});
        if(result)Object.assign(a,result.patch);
        return result?.fire??false;
    };
    assert.equal(apply(100,1),true);assert.equal(apply(105,2),false);
    a=A.rule({...base,repeat:true,condition:'below'});
    assert.deepEqual([[120,1],[100,2],[75,3],[null,4],[96,5],[110,4],[90,6],[101,7],[99,8]].map(x=>apply(...x)),
        [false,true,false,false,false,false,false,false,true]);
});
test('price and funding enforce symbols, report freshness and percentage units',()=>{
    const price={symbol:'BTCUSDT',lastPrice:'123.45',closeTime:now};
    assert.equal(get('price',price).value,123.45);
    assert.equal(get('price',{...price,closeTime:now-3*60000}),null);
    assert.equal(get('price',price,'ETHUSDT'),null);
    const settled={symbol:'BTCUSDT',fundingTime:now-hour,fundingRate:'-0.0005'};
    assert.equal(get('funding',[settled,{...settled,fundingRate:1,fundingTime:now+hour}]).value,-.05);
    assert.equal(get('funding',[{...settled,fundingTime:now-14*hour}]),null);
});
test('open interest uses the matching contract and a true 24-hour comparison',()=>{
    const row={symbol:'BTCUSDT',timestamp:now,sumOpenInterest:'110'};
    const prior={...row,timestamp:now-24*hour,sumOpenInterest:100};
    assert.equal(get('oi',[row,prior]).value,10);
    assert.equal(get('oi',[row,{...prior,symbol:'ETHUSDT'}]),null);
    assert.equal(get('oi',[row,{...prior,timestamp:now-23*hour}]),null);
});
test('only the newest complete daily report can trigger a signed ETF rule',()=>{
    const day={date:'2026-12-11',complete:true,totalFunds:11,reportedFunds:11,netUsdM:-12.5};
    const flow=days=>get('etf',{asset:'eth',days},'ETH');
    assert.equal(flow([day]).value,-12.5);
    assert.equal(flow([day,{...day,complete:false,netUsdM:0}]),null);
    assert.equal(flow([{...day,reportedFunds:10}]),null);
    assert.equal(flow([{...day,netUsdM:0}]).value,0);
    assert.equal(flow([{...day,date:'2026-11-01'}]),null);
});
test('index and dominance guard the 0–100 range and timestamps',()=>{
    assert.equal(get('alt',{index:0,timestamp:now}).value,0);
    assert.equal(get('alt',{index:101,timestamp:now}),null);
    assert.equal(get('dominance',{bitcoin_dominance_percentage:55.1,last_updated:now/1000}).value,55.1);
    assert.equal(get('dominance',{bitcoin_dominance_percentage:null,last_updated:now/1000}),null);
    assert.equal(get('fear',{data:[{value:'0',timestamp:now/1000}]}).value,0);
    assert.equal(get('fear',{data:[{value:60,timestamp:(now-40*hour)/1000}]}),null);
});
test('watchlist lookup uses exact identity and sector changes require sufficient coverage',()=>{
    const coin=(id,v)=>({id,symbol:'AI',last_updated:new Date(now).toISOString(),quotes:{USD:{price:1,percent_change_24h:v}}});
    const raw=[coin('tao-bittensor',4),coin('fetch-ai',-1),coin('near-near-protocol',0)];
    assert.equal(get('watch',raw,'fetch-ai').value,-1);
    assert.equal(get('watch',raw,'ai'),null);
    assert.equal(get('sector',raw,'AI').value,1);
    assert.equal(get('sector',raw.slice(0,2),'AI'),null);
});
