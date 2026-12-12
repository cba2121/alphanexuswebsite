// Alarm observations use the same units and sources as the corresponding panels.
(() => {
    const minute = 60000, hour = 60 * minute;
    const types = {
        price: {name:'Price', unit:'USDT', field:'pair', sample:'50000', age:2*minute, interval:30000,
            hint:'Latest USDT perpetual price. Streaming with a 30-second fallback check.'},
        funding: {name:'Funding rate', unit:'%', field:'pair', sample:'0.05', age:12*hour, interval:5*minute,
            hint:'Last settled funding rate. Enter 0.05 for 0.05%. Negative rates are supported.'},
        oi: {name:'Open interest · 24h', unit:'%', field:'pair', sample:'10', age:90*minute, interval:5*minute,
            hint:'24h change in open contracts, using matched hourly observations.'},
        etf: {name:'ETF net flow', unit:'USD millions', field:'asset', sample:'500', age:5*24*hour, interval:5*minute,
            hint:'Latest US spot ETF report (T+1). Use −500 for a $500M outflow. Incomplete dates are skipped.'},
        fear: {name:'Fear & Greed', unit:'points', sample:'20', age:36*hour, interval:5*minute, bounded:true,
            hint:'Daily sentiment index, from 0 to 100.'},
        dominance: {name:'BTC dominance', unit:'%', sample:'55', age:30*minute, interval:2*minute, bounded:true,
            hint:'Bitcoin share of total crypto market capitalization, from 0 to 100%.'},
        alt: {name:'Altcoin Season', unit:'points', sample:'75', age:26*hour, interval:10*minute, bounded:true,
            hint:'90-day Alt Season score, from 0 to 100. Updated daily at UTC midnight.'},
        watch: {name:'Watchlist · 24h', unit:'%', field:'watch', sample:'15', age:30*minute, interval:2*minute,
            hint:'Rolling 24h change of a saved coin. Removing it from Watchlist suspends checks.'},
        sector: {name:'Sector Rotation · 24h', unit:'%', field:'sector', sample:'10', age:30*minute, interval:2*minute,
            hint:'Equal-weight 24h return of the selected sector. At least three fresh quotes are required.'}
    };
    const sectors = NexusInsights.sectors([]).map(s=>s.name);
    const numeric = v=>typeof v==='number'&&Number.isFinite(v)?v:
        typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
    const pair = input=>{
        const s = String(input||'').trim().toUpperCase();
        if (!/^[A-Z0-9_]{1,24}$/.test(s) || /^(BITCOIN|ETHEREUM|SOLANA|USDT)$/.test(s)) return '';
        return s.endsWith('USDT')?s:s+'USDT';
    };
    function rule(input) {
        if (!input || !Object.hasOwn(types,input.type)) return null;
        const {type,condition} = input, spec=types[type], target=numeric(input.target);
        if (!['above','below'].includes(condition)||target===null||(spec.bounded&&(target<0||target>100))||
            (type==='price'&&target<=0)||(['oi','watch','sector'].includes(type)&&target< -100)) return null;
        let symbol = String(input.symbol||'');
        if (spec.field==='pair' && !(symbol=pair(symbol))) return null;
        if (spec.field==='asset' && !['BTC','ETH'].includes(symbol)) return null;
        if (spec.field==='sector' && !sectors.includes(symbol)) return null;
        if (spec.field==='watch' && !/^[a-z0-9-]{1,125}$/.test(symbol)) return null;
        if (!spec.field) symbol='';
        return {type,symbol,condition,target,repeat:input.repeat===true,active:input.active!==false};
    }
    function migrate(legacy) {
        if (!Array.isArray(legacy)) return [];
        return legacy.flatMap((old,i)=>{
            if (!old?.symbol) return [];
            const next=rule({...old,type:'price',repeat:false});
            return next?[{...next,id:'legacy-'+i,latched:false}]:[];
        });
    }
    function url({type,symbol}) {
        const futures='/api/binance-futures?endpoint=';
        switch(type) {
            case 'price':return futures+'/fapi/v1/ticker/24hr&symbol='+symbol;
            case 'funding':return futures+'/fapi/v1/fundingRate&symbol='+symbol+'&limit=2';
            case 'oi':return futures+'/futures/data/openInterestHist&symbol='+symbol+'&period=1h&limit=25';
            case 'fear':return 'https://api.alternative.me/fng/?limit=2';
            case 'dominance':return '/api/coinpaprika?endpoint=/v1/global';
            case 'alt':return '/api/alt-season';
            case 'etf':return '/api/etf-flows?asset='+symbol.toLowerCase();
            case 'watch':case 'sector':return '/api/coinpaprika?endpoint=/v1/tickers';
        }
    }
    function observation({type,symbol},raw,now=Date.now()) {
        let value, at;
        switch(type) {
            case 'price':
                if(raw?.symbol!==symbol||!(numeric(raw.lastPrice)>0))return null;
                value=numeric(raw.lastPrice); at=numeric(raw.closeTime);break;
            case 'funding': {
                const last=NexusCoinData.funding(raw,symbol,now);
                value=Number(last.rate.toFixed(10)); at=last.time;break;
            }
            case 'oi': {
                const oi=NexusDashboard.openInterest(raw.filter(row=>row?.symbol===symbol));
                value=oi.change==null?null:Number(oi.change.toFixed(10)); at=oi.timestamp;break;
            }
            case 'etf': {
                const last=raw?.days?.at(-1);
                if(raw?.asset!==symbol.toLowerCase()||!last?.complete||last.reportedFunds!==last.totalFunds||!(last.totalFunds>0)) return null;
                value=last.netUsdM; at=Date.parse(last.date+'T00:00:00Z');break;
            }
            case 'fear': {
                const daily=NexusDashboard.fearGreed(raw);
                value=daily.value;at=daily.timestamp;break;
            }
            case 'dominance':value=raw.bitcoin_dominance_percentage;at=raw.last_updated*1000;break;
            case 'alt':value=raw.index;at=raw.timestamp;break;
            case 'watch': {
                const coin=raw.find(row=>row.id===symbol);
                value=coin?.quotes?.USD?.percent_change_24h;at=Date.parse(coin?.last_updated);break;
            }
            case 'sector': {
                const group=NexusInsights.sectors(raw,now).find(s=>s.name===symbol);
                value=group.returns['24h'].avg;
                at=Math.max(...group.members.filter(m=>Number.isFinite(m.usd?.percent_change_24h)).map(m=>Date.parse(m.at)));break;
            }
        }
        const spec=types[type];
        if(!Number.isFinite(value)||!Number.isFinite(at)||at>now+60000||now-at>spec.age||
            (spec.bounded&&(value<0||value>100))) return null;
        return {value,at};
    }
    // Missing and out-of-order data cannot trigger or re-arm a rule.
    function evaluate(alert,sample) {
        if(!alert.active||!Number.isFinite(sample?.value)||!Number.isFinite(sample.at)||sample.at<(alert.lastAt||0))return null;
        const met=alert.condition==='above'?sample.value>=alert.target:sample.value<=alert.target;
        const fire=met&&!alert.latched;
        const patch={latched:met,active:alert.repeat||!fire,lastAt:sample.at};
        return {fire,patch};
    }
    function format(type,value,observed=false) {
        const n=value.toLocaleString('en-US',observed&&['watch','sector','oi','dominance'].includes(type)?{maximumFractionDigits:4}:{maximumSignificantDigits:10});
        if(type==='etf')return (value<0?'−':'')+'$'+Math.abs(value).toLocaleString('en-US',{maximumSignificantDigits:10})+'M';
        return n+(type==='price'?' USDT':types[type].unit==='%'?'%':' / 100');
    }
    function label(r) {
        return (r.symbol?r.symbol+' · ':'')+types[r.type].name+' '+(r.condition==='above'?'≥':'≤')+' '+format(r.type,r.target);
    }
    globalThis.NexusAlerts={types,sectors,rule,migrate,url,observation,evaluate,format,label};
})();
