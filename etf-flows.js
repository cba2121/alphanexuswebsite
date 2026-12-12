// Daily ETF bar charts: missing reports are gaps, not zero flows.
(() => {
    const escape = NexusData.escape;
    const date = value => new Intl.DateTimeFormat('en-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
    const shortDate = value => new Intl.DateTimeFormat('en-US',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
    const amount = value => value === null ? 'Pending' : (value>0?'+':value<0?'−':'')+'$'+Math.abs(value).toLocaleString('en-US',{maximumFractionDigits:2})+'M';
    const direction = day => !day.complete ? 'Reports incomplete' : day.netUsdM>0 ? 'Net inflow' : day.netUsdM<0 ? 'Net outflow' : 'No net flow';
    const tone = day => !day.complete ? 'pending' : day.netUsdM>0 ? 'in' : day.netUsdM<0 ? 'out' : 'flat';

    class EtfFlows {
        constructor() {
            this.entries = Object.fromEntries(['btc','eth'].map(asset=>[asset,{range:10,selected:null,data:null,busy:false,error:false}]));
            this.panels = Object.fromEntries(['btc','eth'].map(asset=>[asset,document.getElementById('etf-'+asset)]));
            for(const [asset,panel] of Object.entries(this.panels)) {
                panel.querySelectorAll('[data-etf-range]').forEach(button=>button.addEventListener('click',()=>{
                    this.entries[asset].range=Number(button.dataset.etfRange);this.render(asset);
                }));
                const plot=panel.querySelector('.etf-plot');
                plot.addEventListener('pointermove',event=>{
                    const button=event.target.closest('[data-etf-date]');
                    if(button)this.select(asset,button.dataset.etfDate,true);
                });
                plot.addEventListener('click',event=>{
                    const button=event.target.closest('[data-etf-date]');
                    if(button){this.select(asset,button.dataset.etfDate,true);this.renderFunds(asset,button.dataset.etfDate,true);}
                });
                plot.addEventListener('focusin',event=>{
                    const button=event.target.closest('[data-etf-date]');
                    if(button)this.select(asset,button.dataset.etfDate,true);
                });
                plot.addEventListener('pointerleave',()=>this.hideTooltip(asset));
                plot.addEventListener('focusout',event=>{if(!plot.contains(event.relatedTarget))this.hideTooltip(asset);});
                plot.addEventListener('keydown',event=>{
                    if(!['ArrowLeft','ArrowRight','Home','End','Escape'].includes(event.key))return;
                    if(event.key==='Escape'){this.hideTooltip(asset);return;}
                    const buttons=[...plot.querySelectorAll('[data-etf-date]')],index=buttons.indexOf(event.target);
                    if(index<0)return;
                    event.preventDefault();
                    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowRight'?1:-1)));
                    buttons[next].focus();
                });
            }
            document.getElementById('inst-refresh-btn').addEventListener('click',()=>this.refresh(true));
            NexusData.activate('institutional-dashboard',()=>this.refresh());
            document.addEventListener('visibilitychange',()=>{if(this.visible())this.refresh();});
            this.timer=setInterval(()=>{if(this.visible())this.refresh();},300000);
        }
        visible(){return !document.hidden && document.getElementById('institutional-dashboard').classList.contains('active');}
        refresh(force=false){return Promise.allSettled(['btc','eth'].map(asset=>this.load(asset,force)));}
        async load(asset,force=false) {
            const entry=this.entries[asset];
            if(entry.busy || (!force && entry.checkedAt && Date.now()-entry.checkedAt<300000))return;
            entry.busy=true;entry.checkedAt=Date.now();this.status(asset);
            try {
                const data=await NexusData.json('/api/etf-flows?asset='+asset,{ttl:300000,force,timeout:20000});
                if( data.asset!==asset || !Array.isArray(data.days) || !data.days.length)throw new Error('Unavailable');
                entry.data=data;entry.error=false;this.render(asset);
            } catch {entry.error=true;}
            finally {entry.busy=false;this.status(asset);marketViews.flows.render();}
        }
        status(asset) {
            const entry=this.entries[asset],panel=this.panels[asset],el=panel.querySelector('.etf-status');
            el.dataset.state=entry.error?'unavailable':entry.busy?'loading':'available';
            if(entry.busy){el.textContent='Checking daily reports…';return;}
            if(entry.error){
                el.textContent=entry.data?'Update failed · Previous report retained. Last successful check: '+NexusData.stamp(entry.data.fetchedAt):'Daily reports unavailable. Use Refresh Data to retry.';
                if(!entry.data)panel.querySelector('.etf-empty').textContent='No daily report is available.';
                return;
            }
            if(!entry.data)return;
            const latest=entry.data.days.at(-1),partial=latest.complete?'': ' · '+latest.reportedFunds+'/'+latest.totalFunds+' funds reported';
            el.textContent='Latest report: '+date(latest.date)+partial+' · Checked '+NexusData.stamp(entry.data.fetchedAt);
        }
        render(asset) {
            const entry=this.entries[asset],panel=this.panels[asset];
            panel.querySelectorAll('[data-etf-range]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.etfRange)===entry.range)));
            if(!entry.data)return;
            const days=entry.range===30?entry.data.days:entry.data.days.slice(-entry.range);
            entry.shown=days;
            const latest=entry.data.days.findLast(day=>day.complete),headline=panel.querySelector('.etf-latest');
            headline.innerHTML=latest?'<div><small>Latest complete day · '+date(latest.date)+'</small><strong class="etf-'+tone(latest)+'">'+amount(latest.netUsdM)+'</strong></div><span class="etf-direction etf-'+tone(latest)+'">'+direction(latest)+'</span>':'<div><small>Latest complete day</small><strong>Pending</strong></div>';
            // Symmetric scale makes positive and negative daily flows directly comparable.
            const max=Math.max(1,...days.map(day=>Math.abs(day.netUsdM ?? 0))),magnitude=10**Math.floor(Math.log10(max));
            const limit=Math.ceil(max/magnitude)*magnitude;
            panel.querySelector('.etf-axis').innerHTML=[limit,limit/2,0,-limit/2,-limit].map(value=>'<span>'+amount(value)+'</span>').join('');
            panel.querySelector('.etf-bars').style.setProperty('--etf-count',days.length);
            panel.querySelector('.etf-bars').innerHTML=days.map((day,index)=>{
                const value=day.netUsdM,top=value>0?50-value/limit*50:50,height=value===null?0:Math.abs(value)/limit*50;
                const label=date(day.date)+': '+direction(day)+(day.complete?' '+amount(value):' · '+day.reportedFunds+'/'+day.totalFunds+' funds reported');
                return '<button type="button" class="etf-day etf-'+tone(day)+'" data-etf-date="'+day.date+'" aria-label="'+escape(label)+'" aria-pressed="false" style="--bar-top:'+top+'%;--bar-height:'+height+'%">'+
                    '<span class="etf-bar" aria-hidden="true"></span>'+(!day.complete?'<span class="etf-pending-dot" aria-hidden="true">?</span>':'')+
                    '<span class="etf-day-label" aria-hidden="true">'+(days.length<=10||index%4===0||index===days.length-1?shortDate(day.date):'')+'</span></button>';
            }).join('');
            panel.querySelector('.etf-empty').hidden=true;
            panel.querySelector('.etf-chart').hidden=false;
            panel.querySelector('.etf-period-note').textContent=shortDate(days[0].date)+' – '+date(days.at(-1).date)+' · '+days.length+' reported trading dates';
            panel.querySelector('.etf-data-table:not(.etf-funds) tbody').innerHTML=[...days].reverse().map(day=>'<tr><td>'+date(day.date)+'</td><td class="etf-'+tone(day)+'">'+(day.complete?amount(day.netUsdM):'Pending')+'</td><td>'+day.reportedFunds+'/'+day.totalFunds+(day.complete?' reported':' · Incomplete')+'</td></tr>').join('');
            const selected=days.find(day=>day.date===entry.selected) || [...days].reverse().find(day=>day.complete) || days.at(-1);
            this.select(asset,selected.date,false);
            this.renderFunds(asset,days.some(day=>day.date===entry.detailDate) ? entry.detailDate : selected.date,false);
        }
        select(asset,dayDate,showTooltip) {
            const entry=this.entries[asset],panel=this.panels[asset],day=entry.shown?.find(row=>row.date===dayDate);
            if(!day)return;
            entry.selected=dayDate;
            const detail=day.complete?direction(day)+' · '+amount(day.netUsdM):'Reports incomplete · '+day.reportedFunds+'/'+day.totalFunds+' funds reported';
            const subtotal=!day.complete && day.reportedNetUsdM!==null?'Reported subtotal: '+amount(day.reportedNetUsdM)+' · not the final daily total':'';
            const label=date(day.date)+' · '+detail;
            const readout=panel.querySelector('.etf-selection');
            if(readout.textContent!==label+(subtotal?' · '+subtotal:''))readout.textContent=label+(subtotal?' · '+subtotal:'');
            panel.querySelectorAll('[data-etf-date]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.etfDate===dayDate)));
            const tooltip=panel.querySelector('.etf-tooltip');
            if(showTooltip) {
                tooltip.innerHTML='<strong>'+date(day.date)+'</strong><span class="etf-'+tone(day)+'">'+detail+'</span>'+(subtotal?'<small>'+subtotal+'</small>':'');
                const index=entry.shown.findIndex(row=>row.date===dayDate);
                tooltip.hidden=false;
                const width=panel.querySelector('.etf-plot').clientWidth,half=tooltip.offsetWidth/2;
                tooltip.style.left=Math.max(half,Math.min(width-half,(index+.5)/entry.shown.length*width))+'px';
            } else tooltip.hidden=true;
        }
        renderFunds(asset,dayDate,open=false) {
            const panel=this.panels[asset],entry=this.entries[asset],day=entry.data?.days.find(row=>row.date===dayDate);
            if(!day)return;entry.detailDate=dayDate;
            let details=panel.querySelector(".etf-funds");
            if(!details){details=document.createElement("details");details.className="etf-funds etf-data-table";panel.querySelector(".etf-data-table").before(details);}
            const wasOpen=details.open;
            const funds=Array.isArray(day.funds)?[...day.funds].sort((a,b)=>(b.netUsdM===null?-1:Math.abs(b.netUsdM))-(a.netUsdM===null?-1:Math.abs(a.netUsdM))):[];
            details.innerHTML="<summary>Fund breakdown · "+date(day.date)+"</summary><p class=\"data-note\">"+day.reportedFunds+"/"+day.totalFunds+" funds reported · "+(day.complete?"Daily net "+amount(day.netUsdM):"Reports incomplete; daily total pending")+". Rounded fund figures may differ from the published total.</p>"+(funds.length?"<table><thead><tr><th>Fund / issuer</th><th>Daily net flow</th></tr></thead><tbody>"+funds.map(fund=>"<tr><td><strong>"+escape(fund.ticker)+"</strong><br><small>"+escape(fund.issuer)+"</small></td><td class=\"etf-"+(fund.netUsdM===null?"pending":fund.netUsdM>0?"in":fund.netUsdM<0?"out":"flat")+"\">"+amount(fund.netUsdM)+"</td></tr>").join("")+"</tbody></table>":"<p>Fund breakdown is unavailable in this snapshot. Refresh to check again.</p>");
            details.open=open||wasOpen;
        }
        hideTooltip(asset){this.panels[asset].querySelector('.etf-tooltip').hidden=true;}
    }
    document.addEventListener('DOMContentLoaded',()=>{
        if(document.getElementById('etf-btc'))window.nexusEtfFlows=new EtfFlows();
    });
})();
