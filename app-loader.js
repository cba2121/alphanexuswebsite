// Load optional tools and chart libraries only when their section is first opened.
(() => {
 const scripts=new Map(),mounted=new Map(),starters=new Map(),running=new Map();
 const libraries={chart:'https://cdn.jsdelivr.net/npm/chart.js',trading:'https://s3.tradingview.com/tv.js'};
 function loadScript(url){
  if(scripts.has(url))return scripts.get(url);
  const promise=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=url;script.async=true;
   script.onload=()=>resolve();script.onerror=()=>{script.remove();scripts.delete(url);reject(new Error('Tool download failed'));};
   document.head.append(script);
  });scripts.set(url,promise);return promise;
 }
 function mount(section,key,factory,deps=[]){
  const run=(force=false)=>{
   if(mounted.has(key))return running.get(key);
   if(!force&&!document.getElementById(section)?.classList.contains('active'))return;
   mounted.set(key,'loading');
   const promise=(async()=>{
   const panel=document.getElementById(section);
   try{
    await Promise.all(deps.map(name=>loadScript(libraries[name]||name)));
    await factory();mounted.set(key,'ready');
    panel.querySelector('[data-load-error="'+key+'"]')?.remove();
    window.dispatchEvent(new Event('resize'));
   }catch(error){
    mounted.delete(key);
    if(!panel.querySelector('[data-load-error="'+key+'"]')){
     const message=document.createElement('p');message.className='data-note';message.dataset.loadError=key;
     message.append('This tool could not be loaded. ');
     const retry=document.createElement('button');retry.textContent='Retry';retry.type='button';retry.onclick=run;message.append(retry);
     panel.querySelector('h2')?.after(message);
    }
    console.warn('Tool could not be loaded:',key,error);
   }
   })();running.set(key,promise);return promise;
  };
  starters.set(key,run);
  document.addEventListener('nexus:section',event=>{if(event.detail===section)run();});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>run(),{once:true});else run();
 }
 window.NexusApp={loadScript,mount,mounted,ensure:key=>starters.get(key)?.(true)};
})();

 document.querySelectorAll("script[data-widget-src]").forEach((placeholder,index)=>{
 const section=placeholder.closest(".page").id;
 NexusApp.mount(section,"external-widget-"+index,()=>{const script=document.createElement("script");script.src=placeholder.dataset.widgetSrc;script.async=true;script.textContent=placeholder.textContent;placeholder.replaceWith(script);});
 });

NexusApp.openCoin=asset=>{
 const url=new URL(location.href);url.searchParams.set("asset",asset==="eth"?"eth":"btc");url.hash="coin-analysis";
 if(url.href!==location.href)history.pushState(null,"",url);
 document.querySelector('.sidebar-link[data-section="coin-analysis"]')?.click();
 document.dispatchEvent(new CustomEvent("nexus:coin"));
};
document.addEventListener("click",event=>{const button=event.target.closest("[data-open-coin]");if(button)NexusApp.openCoin(button.dataset.openCoin);});
NexusApp.mount("coin-analysis","coin-bundle",async()=>{
 await NexusApp.loadScript("/coin-analysis-data.js?v=20261027-workspace1");
 await NexusApp.loadScript("/coin-analysis.js?v=20261027-workspace1");
});
