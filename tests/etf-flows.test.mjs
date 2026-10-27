import test from 'node:test';
import assert from 'node:assert/strict';
import handler,{normalizeFlows,parseToolResponse} from '../api/etf-flows.js';
const now=Date.parse('2026-10-27T10:00:00Z');
const fund=(ticker,value)=>({ticker,netFlowUsdM:value});
const day=(date,totalUsdM,funds)=>({date,totalUsdM,funds});
const payload=days=>({symbol:'BTC',windowDays:30,days});
const envelope=data=>({jsonrpc:'2.0',id:1,result:{content:[{type:'text',text:JSON.stringify(data)}]}});

test('ETF transport reads JSON and SSE and rejects upstream errors',()=>{
    const data=payload([day('2026-10-26',5,[fund('A',5)])]);
    assert.deepEqual(parseToolResponse(JSON.stringify(envelope(data))),data);
    assert.deepEqual(parseToolResponse(': ping\r\n\r\nevent: message\r\ndata: '+JSON.stringify(envelope(data))+'\r\n\r\n'),data);
    assert.throws(()=>parseToolResponse(JSON.stringify({id:1,result:{isError:true,content:[]}})));
    assert.throws(()=>parseToolResponse('event: message\ndata: {"id":1,"error":{"message":"unavailable"}}\n\n'));
});

test('ETF flows preserve positive, negative and genuine zero observations in date order',()=>{
    const data=normalizeFlows(payload([
        day('2026-10-26',0,[fund('A',0),fund('B',0)]),
        day('2026-10-22',-636,[fund('A',-636)]),
        day('2026-10-21',511.3,[fund('A',511.3)])
    ]),'btc',now);
    assert.deepEqual(data.days.map(row=>row.netUsdM),[511.3,-636,0]);
    assert.ok(data.days.every(row=>row.complete));
    assert.equal(data.days[0].date,'2026-10-21');
});

test('Incomplete ETF reporting never turns a zero aggregate into a completed zero day',()=>{
    const rows=normalizeFlows(payload([
        day('2026-10-22',0,[fund('A',null),fund('B',null)]),
        day('2026-10-23',0,[fund('A',null),fund('B',0)]),
        day('2026-10-26',12.3,[fund('A',12.3),fund('B',null)])
    ]),'btc',now).days;
    assert.deepEqual(rows.map(row=>row.netUsdM),[null,null,null]);
    assert.deepEqual(rows.map(row=>row.reportedNetUsdM),[null,0,12.3]);
    assert.deepEqual(rows.map(row=>row.reportedFunds),[0,1,1]);
});

test('ETF history rejects wrong assets, invalid/future/duplicate dates and duplicate funds',()=>{
    const good=day('2026-10-26',1,[fund('A',1)]);
    assert.throws(()=>normalizeFlows(payload([good]),'eth',now));
    for(const bad of [{...good,date:'2026-02-30'},{...good,date:'2026-11-01'},{...good,funds:[fund('A',1),fund('A',2)]}])
        assert.throws(()=>normalizeFlows(payload([bad]),'btc',now));
    assert.throws(()=>normalizeFlows(payload([good,good]),'btc',now));
    assert.throws(()=>normalizeFlows(payload([]),'btc',now));
    const result=normalizeFlows(payload([{...good,totalUsdM:null}]),'btc',now);
    assert.equal(result.days[0].netUsdM,null);
});

function response(){return{code:0,headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};}
test('ETF endpoint only accepts the intended assets and GET requests',async()=>{
    const r=response();await handler({method:'GET',query:{asset:'https://other.example'}},r);assert.equal(r.code,400);
    const m=response();await handler({method:'POST',query:{asset:'btc'}},m);assert.equal(m.code,405);assert.equal(m.headers.Allow,'GET');
});

test('ETF upstream failure is not cached; concurrent successful requests share one call',async()=>{
    const original=globalThis.fetch;let calls=0;
    const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
    try {
        globalThis.fetch=async()=>{calls++;return{ok:false,status:429};};
        const failure=response();await handler({method:'GET',query:{asset:'btc'}},failure);
        assert.equal(failure.code,502);assert.equal(failure.headers['Cache-Control'],'no-store');
        assert.doesNotMatch(failure.body.error,/cryptoetf|mcp/i);
        globalThis.fetch=async()=>{calls++;return{ok:true,text:async()=>JSON.stringify(envelope(payload([day(date,-2,[fund('A',-2)])]))) };};
        const a=response(),b=response();
        await Promise.all([handler({method:'GET',query:{asset:'btc'}},a),handler({method:'GET',query:{asset:'btc'}},b)]);
        assert.equal(calls,2);assert.equal(a.code,200);assert.deepEqual(a.body,b.body);assert.equal(a.body.days[0].netUsdM,-2);
        assert.match(a.headers['Cache-Control'],/s-maxage=300/);
    }finally{globalThis.fetch=original;}
});

test('ETF normalization retains fund names, signed flows, zero and pending reports',()=>{
 const result=normalizeFlows(payload([day('2026-10-26',1,[{ticker:'IBIT',issuer:'BlackRock',netFlowUsdM:2},fund('OUT',-1),fund('ZERO',0),fund('WAIT',null)])]),'btc',now).days[0];
 assert.deepEqual(result.funds.map(f=>f.netUsdM),[2,-1,0,null]);assert.equal(result.funds[0].issuer,'BlackRock');assert.equal(result.netUsdM,null);
});
