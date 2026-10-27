(() => {
 const R=NexusCoinData,E=NexusData.escape,number=R.num;
 const usd=value=>value===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(value);
 const compact=value=>value===null?'—':new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(value);
 const time=value=>Number.isFinite(value)&&value>0?NexusData.stamp(value):'Report time unavailable';
 const daily=value=>new Intl.DateTimeFormat('en-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
 const money=value=>value===null?'Pending':(value>0?'+':value<0?'−':'')+'$'+Math.abs(value).toLocaleString('en-US',{maximumFractionDigits:2})+'M';
 class CoinAnalysis {
  constructor(){
   this.entries={btc:{},eth:{}};this.asset=this.urlAsset();this.page=document.getElementById('coin-analysis');
   this.page.querySelectorAll('[data-coin-asset]').forEach(button=>button.addEventListener('click',()=>NexusApp.openCoin(button.dataset.coinAsset)));
   document.getElementById('coin-refresh').addEventListener('click',()=>this.refresh(true));
   const sync=()=>{this.asset=this.urlAsset();this.render();if(this.visible())this.refresh();};
   document.addEventListener('nexus:coin',sync);window.addEventListener('popstate',sync);
   NexusData.activate('coin-analysis',sync);
   document.addEventListener('visibilitychange',()=>{if(this.visible())this.refresh();});
   setInterval(()=>{if(this.visible())this.refresh();},120000);
   this.page.addEventListener('click',event=>{
    const button=event.target.closest('[data-coin-panel]');
    if(button){
     const target=button.dataset.coinPanel;
     if(target==='advanced-analytics')document.getElementById('oi-symbol-select').value=this.asset.toUpperCase()+'USDT';
     document.querySelector('.sidebar-link[data-section="'+target+'"]')?.click();
    }
   });
   this.render();this.refresh();
  }
  urlAsset(){return new URL(location.href).searchParams.get('asset')==='eth'?'eth':'btc';}
  visible(){return !document.hidden&&this.page.classList.contains('active');}
  async refresh(force=false){
   const asset=this.asset,entry=this.entries[asset];
   if(entry.busy||(!force&&entry.at&&Date.now()-entry.at<120000))return;
   entry.busy=true;entry.at=Date.now();this.render();
   const symbol=asset.toUpperCase()+'USDT';
   const get=(url,ttl=60000)=>NexusData.json(url,{ttl,force,timeout:20000});
   const task=async(key,load)=>{
    try{entry[key]={data:await load(),checked:Date.now(),error:false};}
    catch{entry[key]={...entry[key],error:true};}
    if(this.asset===asset)this.render();
   };
   await Promise.allSettled([
    task('price',async()=>R.quote(await get('/api/coinpaprika?endpoint=/v1/tickers/'+(asset==='btc'?'btc-bitcoin':'eth-ethereum')),asset)),
    task('funding',async()=>R.funding(await get('/api/binance-futures?endpoint=/fapi/v1/fundingRate&symbol='+symbol+'&limit=2'),symbol)),
    task('oi',async()=>NexusDashboard.openInterest(await get('/api/binance-futures?endpoint=/futures/data/openInterestHist&symbol='+symbol+'&period=1h&limit=25',120000))),
    task('etf',()=>get('/api/etf-flows?asset='+asset,300000)),
    task('news',async()=>R.news(await get('/api/crypto-news-rss?limit=80',600000),asset))
   ]);
   entry.busy=false;if(this.asset===asset)this.render();
  }
  state(record,reportTime,maxAge){
   if(record?.error)return record.data?'Update failed · previous data':'Unavailable';
   if(!record?.data)return'Loading…';
   if(!Number.isFinite(reportTime)||reportTime<=0||reportTime>Date.now()+300000)return'Report time unavailable';
   return Date.now()-reportTime>maxAge?'Delayed report':'Updated';
  }
  render(){
   const asset=this.asset,entry=this.entries[asset],name=asset==='btc'?'Bitcoin':'Ethereum';
   this.page.querySelectorAll('[data-coin-asset]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.coinAsset===asset)));
   document.getElementById('coin-title').textContent=name+' at a glance';
   document.getElementById('coin-refresh').disabled=!!entry.busy;
   document.getElementById('coin-refresh').textContent=entry.busy?'Checking…':'↻ Refresh data';
   const price=entry.price?.data,funding=entry.funding?.data,oi=entry.oi?.data;
   const card=(title,value,note,record,at,maxAge)=>'<article class="coin-metric"><span>'+title+'</span><strong>'+value+'</strong><p>'+E(note)+'</p><small>'+this.state(record,at,maxAge)+' · '+time(at)+'</small></article>';
   document.getElementById('coin-metrics').innerHTML=
    card('Price · USD',usd(price?.price??null),price?.change==null?'24h change unavailable':(price.change>0?'+':'')+price.change.toFixed(2)+'% over 24h',entry.price,price?.time,900000)+
    card('24h volume · USD',price?.volume==null?'—':'$'+compact(price.volume),'Market cap: '+(price?.cap==null?'—':'$'+compact(price.cap)),entry.price,price?.time,900000)+
    card('Latest settled funding',funding?(funding.rate>0?'+':'')+funding.rate.toFixed(4)+'%':'—',(funding?.hours?'Observed interval: '+funding.hours+'h. ':'')+'USDT perpetual · settled rate, not a forecast.',entry.funding,funding?.time,12*3600000)+
    card('Open interest',oi?compact(oi.contracts)+' '+asset.toUpperCase():'—',oi?.change==null?'24h comparison unavailable':(oi.change>0?'+':'')+oi.change.toFixed(2)+'% over 24h · contracts',entry.oi,oi?.timestamp,90*60000);
   const etf=entry.etf?.data,rows=Array.isArray(etf?.days)?etf.days.slice(-5):[],last=rows.findLast(row=>row.complete);
   document.getElementById('coin-etf-summary').textContent=last?'Latest complete day: '+daily(last.date)+' · '+money(last.netUsdM):'A complete daily ETF report is not available yet.';
   document.getElementById('coin-etf-status').textContent=entry.etf?.error?(etf?'Update failed · Previous ETF report retained.':'ETF reports unavailable.'):etf?'Latest report: '+daily(etf.days.at(-1).date)+' · Checked '+time(Date.parse(etf.fetchedAt)):'Loading ETF reports…';
   document.getElementById('coin-etf-rows').innerHTML=rows.length?rows.slice().reverse().map(row=>'<tr><td>'+daily(row.date)+'</td><td class="'+(!row.complete?'etf-pending':row.netUsdM>0?'etf-in':row.netUsdM<0?'etf-out':'')+'">'+money(row.complete?row.netUsdM:null)+'</td><td>'+row.reportedFunds+'/'+row.totalFunds+'</td></tr>').join(''):'<tr><td colspan="3">No report available.</td></tr>';
   const news=entry.news?.data;
   document.getElementById('coin-news-status').textContent=entry.news?.error?(news?'Update failed · Previous headlines retained.':'Headlines unavailable.'):'Recent headlines mentioning '+name+'.';
   document.getElementById('coin-news-list').innerHTML=news?.length?news.map(item=>'<li><a href="'+E(item.url)+'" target="_blank" rel="noopener noreferrer">'+E(item.title)+'</a><small>'+E(item.publisher)+' · '+time(item.time)+'</small></li>').join(''):'<li>'+(news?'No matching headlines in the current feed.':entry.news?.error?'Headlines unavailable. Use Refresh data to try again.':'Loading matching headlines…')+'</li>';
  }
 }
 NexusApp.mount('coin-analysis','CoinAnalysis',()=>{window.nexusCoinAnalysis=new CoinAnalysis();});
})();
