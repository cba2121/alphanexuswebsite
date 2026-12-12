(() => {
    const I = NexusInsights, esc = NexusData.escape;
    const get = id => document.getElementById(id);
    const fmt = (n, digits=2) => n.toLocaleString('en-US',{maximumFractionDigits:digits});
    const sign = n => n>0 ? '+' : n<0 ? '−' : '';
    const color = n => n>0 ? 'mi-up' : n<0 ? 'mi-down' : '';
    const percent = n => Number.isFinite(n) ? sign(n)+Math.abs(n).toFixed(2)+'%' : '—';
    const money = n => Number.isFinite(n) ? sign(n)+'$'+fmt(Math.abs(n))+'M' : 'Pending';
    const date = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
    const compact = n => n==null?'—':'$'+n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2});
    const stamp = n => NexusData.stamp(n).slice(0,16)+' UTC';
    const json = (url,force,ttl=120000) => NexusData.json(url,{force,ttl,timeout:22000});
    const assets = ['btc','eth'];
    const quoteUrl = '/api/coinpaprika?endpoint=/v1/tickers';
    const metric = (title,value,note,cls='') => `<div class="mi-stat"><span>${title}</span><strong class="${cls}">${value}</strong><small>${note}</small></div>`;

    class Pulse {
        async update(force) {
            const observe = async (key, fn) => {
                try { this[key] = await fn(); }
                catch { this[key] = null; }
                this.render();
            };
            await Promise.all([
                observe('breadth',async()=>I.breadth(await json(quoteUrl,force,60000))),
                observe('dominance',async()=>{
                    const d = await json('/api/coinpaprika?endpoint=/v1/global',force);
                    const n = d.bitcoin_dominance_percentage;
                    return Number.isFinite(n)&&n>=0&&n<=100&&d.last_updated*1000>0 ? {n,time:d.last_updated*1000}:null;
                }),
                observe('alt',()=>json('/api/alt-season',force,600000)),
                observe('funding',async()=>{
                    const rows = await json('/api/binance-futures?endpoint=/fapi/v1/fundingRate&symbol=BTCUSDT&limit=2',force,60000);
                    return NexusCoinData.funding(rows,'BTCUSDT');
                }),
                ...assets.map(asset=>observe(asset,async()=>{
                    const d = await json('/api/etf-flows?asset='+asset,force,300000);
                    return d.asset===asset && d.days.length ? d.days : null;
                }))
            ]);
        }
        render() {
            const b = this.breadth, d = this.dominance, a = this.alt, f = this.funding;
            const fear = window.nexusDashboard?.entries.sentiment;
            const wait = v => v===undefined?'Checking…':'Unavailable';
            const ratio = n => fmt(n*100/b.n,1)+'%';
            const breadth = b?.n ? `<div class="mi-between"><strong class="${b.trend==='Bullish'?'mi-up':b.trend==='Bearish'?'mi-down':''}">${b.trend}</strong><small>${b.n}/100 assets · 24h</small></div>
                <div class="mi-meter"><i style="width:${b.up*100/b.n}%"></i><i style="width:${b.flat*100/b.n}%"></i><i style="width:${b.down*100/b.n}%"></i></div>
                <div class="mi-between mi-legend"><span class="mi-up">↑ ${ratio(b.up)} up</span><span>${ratio(b.flat)} flat</span><span class="mi-down">↓ ${ratio(b.down)} down</span></div>` : wait(b);
            get('mi-breadth').innerHTML = breadth;
            const etfs = assets.map(asset=>{
                const rows=this[asset], last=rows?.at(-1);
                return metric(asset.toUpperCase()+' spot ETFs',last?money(last.netUsdM):'—',
                    last?date(last.date)+' · '+last.reportedFunds+'/'+last.totalFunds+' reports':wait(rows),color(last?.netUsdM));
            });
            get('mi-metrics').innerHTML = [
                metric('BTC dominance',d?fmt(d.n)+'%':'—',d?(Date.now()-d.time>1800000?'Delayed · ':'')+stamp(d.time):wait(d)),
                metric('Alt Season',a?a.index+'/100':'—',a?a.outperformed+'/'+a.total+' beat BTC · 90d':wait(a)),
                metric('Fear &amp; Greed',fear?.data?fear.data.value+'/100':'—',fear?.data?esc(fear.data.classification||'Daily')+' · '+window.nexusDashboard.status('sentiment').label:fear?.loading?'Checking…':'Unavailable'),
                metric('BTC funding',f?sign(f.rate)+Math.abs(f.rate).toFixed(4)+'%':'—',f?(Date.now()-f.time>43200000?'Delayed':f.rate>0?'Positive':f.rate<0?'Negative':'Flat')+' · '+stamp(f.time).slice(5):wait(f)),
                ...etfs
            ].join('');
            this.renderEtf();
        }
        renderEtf() {
            const asset = window.nexusDashboard?.etfAsset || 'btc', rows = this[asset];
            get('dash-etf-snapshot').innerHTML = rows?.length ? rows.slice(-5).reverse().map(row=>
                `<div class="mi-between"><span>${date(row.date)}</span><small>${row.reportedFunds}/${row.totalFunds} funds</small><b class="${color(row.netUsdM)}">${money(row.netUsdM)}</b></div>`).join('')
                : rows===null?'Reports unavailable. Refresh to retry.':'Checking ETF reports…';
        }
    }

    class Rotation {
        constructor() {
            this.period = '24h';
            this.sort = 'avg';
            get('mi-period').onchange = e => {this.period=e.target.value; this.render();};
            get('mi-sort').onchange = e => {this.sort=e.target.value; this.render();};
            get('mi-reload').onclick = () => this.load(true);
            get('mi-sectors').onclick = e => {
                const button=e.target.closest('button[data-sector]');
                if (!button) return;
                this.selected = this.selected===button.dataset.sector ? null : button.dataset.sector;
                this.render();
                get('mi-sectors').querySelector('[data-sector="'+button.dataset.sector+'"]').focus({preventScroll:true});
            };
        }
        async load(force=false) {
            if (this.busy || (!force && Date.now()-this.at<120000)) return;
            this.busy=true; get('mi-reload').disabled=true;
            get('mi-sector-note').textContent='Checking sector baskets…';
            try {
                const rows = I.sectors(await json(quoteUrl,force,60000));
                if (!rows.some(r=>r.returns['24h'].count>=3)) throw Error();
                this.rows=rows; this.at=Date.now();
                this.render();
                get('mi-sector-note').textContent='Checked '+stamp(this.at)+' · Expand a sector to inspect its five assets.';
            } catch {
                get('mi-sector-note').textContent=this.rows?'Refresh failed · showing the previous scan from '+stamp(this.at):'Sector data unavailable. Try Refresh.';
            } finally {this.busy=false; get('mi-reload').disabled=false;}
        }
        render() {
            if (!this.rows) return;
            const p=this.period;
            const key=r=>this.sort==='volume'?r.volume:r.returns[p][this.sort];
            const rows=[...this.rows].sort((a,b)=>(key(b)??-Infinity)-(key(a)??-Infinity)||a.name.localeCompare(b.name));
            const cell=(v,period,count)=>`<td data-label="${period}" class="${color(v)} ${period===p?'mi-selected':''}" style="--tint:${Math.min(.33,Math.abs(v||0)*.018+.04)}">${percent(v)}${count!=null&&count<5?'<small>'+count+'/5</small>':''}</td>`;
            get('mi-sectors').innerHTML=rows.map(row=>{
                const open=this.selected===row.name, diff=row.returns[p].relative;
                const detail=open?`<tr><td colspan="6" class="mi-members"><div>${row.members.map(m=>
                    `<span><strong>${esc(m.symbol)}</strong> ${percent(m.usd?.['percent_change_'+p])}<small>${m.at?stamp(m.at):'Unavailable'}</small></span>`).join('')}</div></td></tr>`:'';
                return `<tr><th scope="row"><button type="button" data-sector="${row.name}" aria-expanded="${open}">${open?'−':'+'} ${row.name}</button></th>
                    ${I.periods.map(k=>cell(row.returns[k].avg,k,row.returns[k].count)).join('')}
                    <td data-label="vs BTC · ${p}" class="mi-relative-value ${color(diff)}">${diff==null?'—':percent(diff).replace('%',' pp')}</td>
                    <td data-label="Volume · 24h">${compact(row.volume)}${row.volumeCount<5?'<small>'+row.volumeCount+'/5</small>':''}</td></tr>${detail}`;
            }).join('');
            get('mi-relative').textContent='vs BTC · '+p;
            get('mi-sectors').dataset.period=p;
        }
    }

    class FlowAnalysis {
        constructor() {
            this.prices={btc:new Map(),eth:new Map()};
            this.range=10; this.asset='btc';
            get('mi-duration').onchange=e=>{this.range=Number(e.target.value);this.render();};
            get('mi-fund-asset').onchange=e=>{this.asset=e.target.value;this.renderFunds();};
            get('mi-export').onclick=()=>{
                const file=new Blob([I.csv(this.series)],{type:'text/csv;charset=utf-8'});
                const link=document.createElement('a');
                link.href=URL.createObjectURL(file);
                link.download='etf-flows-'+this.dates[0]+'_'+this.dates.at(-1)+'.csv';
                link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),1000);
            };
        }
        async refresh(force=false) {
            const request=this.priceRequest=(this.priceRequest||0)+1;
            this.loadingPrices=true;
            this.render();
            await Promise.all(assets.map(async asset=>{
                const id=asset==='btc'?'btc-bitcoin':'eth-ethereum';
                const start=new Date(Date.now()-36*86400000).toISOString().slice(0,10);
                try {
                    const rows=await json('/api/coinpaprika?endpoint=/v1/tickers/'+id+'/historical&start='+start+'&interval=1d',force,300000);
                    if(request!==this.priceRequest)return;
                    this.prices[asset]=new Map(rows.filter(r=>Date.parse(r.timestamp)%86400000===0 && Number.isFinite(r.price) && r.price>0).map(r=>[Date.parse(r.timestamp),r.price]));
                } catch {if(request===this.priceRequest)this.prices[asset]=new Map();}
                this.render();
            }));
            if(request===this.priceRequest){this.loadingPrices=false;this.render();}
        }
        render() {
            const entries=window.nexusEtfFlows?.entries;
            if(!entries)return;
            const dates=[...new Set(assets.flatMap(a=>entries[a].data?.days.map(d=>d.date)||[]))].sort();
            const note=get('mi-etf-note');
            const issues=assets.filter(a=>entries[a].error).map(a=>a.toUpperCase()+(entries[a].data?' previous report retained':' unavailable'));
            if(!dates.length){
                note.textContent=issues.length?issues.join(' · '):'Checking daily reports…';
                return;
            }
            this.dates=this.range===30?dates:dates.slice(-this.range);
            const align=(a,ds)=>ds.map(d=>entries[a].data?.days.find(r=>r.date===d)||{date:d,complete:false,netUsdM:null});
            this.series={};
            get('mi-totals').innerHTML=assets.map(a=>{
                const rows=align(a,dates), streak=I.streak(rows);
                this.series[a]=I.series(align(a,this.dates),this.prices[a]);
                const total=n=>{
                    const value=I.total(rows,n), count=rows.slice(-n).filter(r=>r.complete).length;
                    return metric(n+' dates',money(value),count+'/'+n+' complete',color(value));
                };
                const label=!streak?'Pending':streak.sign>0?'Inflow':streak.sign<0?'Outflow':'Flat';
                return `<div class="mi-total"><b>${a.toUpperCase()}</b>${total(5)}${total(10)}${metric('Latest streak',streak?streak.count+' × '+label:label,'Through '+date(dates.at(-1)),color(streak?.sign))}</div>`;
            }).join('');
            const missing=assets.filter(a=>!this.series[a].some(r=>r.change!=null)).map(a=>a.toUpperCase());
            note.textContent=[date(this.dates[0])+' – '+date(this.dates.at(-1))+', '+this.dates.at(-1).slice(0,4)+' · '+this.dates.length+' report dates',...issues,
                this.loadingPrices?'Checking prices…':missing.length?missing.join(' / ')+' price history unavailable':''].filter(Boolean).join(' · ');
            get('mi-export').disabled=assets.some(a=>entries[a].busy) || this.loadingPrices;
            this.chart();
            this.renderFunds();
            get('mi-compare').innerHTML=this.dates.map((d,i)=>`<tr><th scope="row">${date(d)}</th>${assets.map(a=>{
                const r=this.series[a][i];
                return `<td class="${color(r.netUsdM)}">${money(r.netUsdM)}</td><td class="${color(r.change)}">${percent(r.change)}</td>`;
            }).join('')}</tr>`).reverse().join('');
        }
        renderFunds() {
            if(!this.series)return;
            const rows=this.series[this.asset];
            get('mi-funds').innerHTML=I.rankings(rows).map(f=>`<tr><th scope="row">${esc(f.ticker)} <small>${esc(f.issuer)}</small></th><td>${f.count}/${rows.length}</td><td class="${color(f.net)}">${money(f.net)}</td></tr>`).join('')||'<tr><td colspan="3">Fund data unavailable.</td></tr>';
        }
        chart() {
            const width=800, height=180, pad=18;
            const extent=assets.flatMap(a=>this.series[a].map(r=>r.cumulative)).filter(Number.isFinite);
            const hi=Math.max(...extent,0), lo=Math.min(...extent,0);
            const x=i=>pad+i*(width-2*pad)/Math.max(this.dates.length-1,1);
            const y=v=>pad+(hi-v)*(height-2*pad)/(hi-lo||1);
            const view=get('mi-line');
            const line=a=>{
                const values=this.series[a].map(r=>r.cumulative);
                const points=values.map((v,i)=>v===null?'':x(i)+','+y(v)).join(' ');
                return `<g class="mi-${a}"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${values.map((v,i)=>v==null?'':`<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="currentColor"/>`).join('')}</g>`;
            };
            view.innerHTML=`<div class="mi-axis"><span>${money(hi)}</span><span>${money(lo)}</span></div>
                <div class="mi-plot"><svg viewBox="0 0 800 180" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(0)}H800" stroke="#596473" stroke-dasharray="4 4"/>${assets.map(line).join('')}<path id="mi-cursor" stroke="#a9b4bf" stroke-dasharray="3 4"/></svg>
                <input id="mi-scrub" type="range" min="0" max="${this.dates.length-1}" aria-label="Inspect cumulative ETF flows by date">
                <div class="mi-between"><small>${date(this.dates[0])}</small><small>${date(this.dates.at(-1))}</small></div></div>`;
            const slider=get('mi-scrub');
            const show=i=>{
                slider.value=i;
                get('mi-cursor').setAttribute('d','M'+x(i)+' 0V180');
                const text=assets.map(a=>`<span class="mi-${a}">${a.toUpperCase()} ${money(this.series[a][i].cumulative)}</span>`);
                get('mi-readout').innerHTML=`<b>${date(this.dates[i])}</b> ${text.join(' ')}`;
                slider.setAttribute('aria-valuetext',get('mi-readout').textContent);
                this.cursor=this.dates[i];
            };
            slider.oninput=()=>show(Number(slider.value));
            slider.onpointermove=e=>{
                if(e.pointerType!=='mouse')return;
                const rect=slider.getBoundingClientRect();
                show(Math.max(0,Math.min(this.dates.length-1,Math.round(((e.clientX-rect.left)/rect.width*width-pad)/(width-2*pad)*(this.dates.length-1)))));
            };
            const previous=this.dates.indexOf(this.cursor);
            show(previous>=0?previous:this.dates.length-1);
        }
    }

    const pulse=new Pulse(), rotation=new Rotation(), flows=new FlowAnalysis();
    window.marketViews={pulse, rotation, flows};
    NexusData.activate('narrative-radar',()=>rotation.load());
    NexusData.activate('institutional-dashboard',()=>flows.refresh());
    get('inst-refresh-btn').addEventListener('click',()=>flows.refresh(true));
    setInterval(()=>{
        if(document.hidden)return;
        if(get('institutional-dashboard').classList.contains('active')) flows.refresh();
        if(get('narrative-radar').classList.contains('active')) rotation.load();
    },300000);
})();
