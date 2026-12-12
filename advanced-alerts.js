// Local, opt-in alerts. All nine conditions run independently of the visible page.
(() => {
    const R=NexusAlerts, el=id=>document.getElementById(id), escape=NexusData.escape;
    const key='nexus-advanced-alerts-v1';
    const id=()=>crypto.randomUUID();
    const stamp=t=>NexusData.stamp(t).slice(0,19)+' UTC';
    const watchlist=()=>{
        try {
            const rows=JSON.parse(localStorage.getItem('nexus_watchlist'));
            return Array.isArray(rows)?[...new Set(rows.filter(x=>typeof x==='string'&&/^[a-z0-9-]{1,125}$/.test(x)))]:[];
        } catch {return [];}
    };
    function read() {
        const state=JSON.parse(localStorage.getItem(key));
        if(!state) return {rules:R.migrate(JSON.parse(localStorage.getItem('nexus_alerts'))),history:[],sound:false};
        if(!Array.isArray(state.rules)||!Array.isArray(state.history)) throw Error();
        return {rules:state.rules.filter(a=>R.rule(a)&&typeof a.id==='string'),
            history:state.history.filter(h=>h&&Number.isFinite(h.time)&&Number.isFinite(h.at)),sound:!!state.sound};
    }

    class Alerts {
        constructor() {
            this.samples=new Map();
            this.lastSeen=new Map();
            this.due=new Map();
            this.pending=new Set();
            this.checking=false;
            this.state={rules:[],history:[],sound:false};
            try {this.state=read();} catch {this.memoryOnly();}
            this.bind();
            this.fields();
            this.sync();
            setInterval(()=>this.check(),15000);
            document.addEventListener('visibilitychange',()=>{
                if(!document.hidden){this.check();this.render();}
            });
            window.addEventListener('storage',e=>{
                if(e.key===key||e.key===null) {
                    if(!this.localOnly) {try {const previous=this.state.rules; this.state=read();
                        for(const a of this.state.rules)if(!previous.some(p=>p.id===a.id&&p.version===a.version)){
                            this.due.delete(a.id);this.samples.delete(a.id);this.lastSeen.delete(a.id);
                        }
                        this.sync();} catch {this.memoryOnly();}}
                }
                if(e.key==='nexus_watchlist'||e.key===null)this.watchChanged();
            });
            document.addEventListener('nexus:watchlist',()=>this.watchChanged());
            NexusData.activate('advanced-alerts',()=>{this.render();this.check();});
        }
        memoryOnly(){
            this.localOnly=true;
            el('aa-storage').hidden=false;
        }
        async change(fn) {
            // Re-read under a shared origin lock so two open tabs cannot send the same alert.
            const apply=()=>{
                if(!this.localOnly) {try{this.state=read();}catch{this.memoryOnly();}}
                const event=fn(this.state);
                if(event===false){this.render();return;}
                if(!this.localOnly) {
                    try{localStorage.setItem(key,JSON.stringify(this.state));}
                    catch{this.memoryOnly();}
                }
                this.sync();
                if(event?.message)this.notify(event);
            };
            if(navigator.locks?.request) return navigator.locks.request(key,apply);
            apply();
        }
        bind() {
            el('aa-type').innerHTML=Object.entries(R.types).map(([value,t])=>`<option value="${value}">${escape(t.name)}</option>`).join('');
            el('aa-type').onchange=()=>this.fields();
            el('aa-form').onsubmit=e=>{e.preventDefault();this.add();};
            el('aa-permission').onclick=async()=>{
                try {await Notification.requestPermission();} catch {this.message('Browser notification permission is unavailable.');}
                this.render();
            };
            el('aa-sound').onchange=e=>{
                const sound=e.target.checked;
                if(sound)this.chime();
                this.change(state=>{state.sound=sound;});
            };
            el('aa-test').onclick=()=>this.notify({message:'Test notification · Advanced Alerts is ready.',id:'preview'});
            el('aa-check').onclick=async()=>{
                this.checking=true;el('aa-check').disabled=true;
                try {await this.check(true);} finally {this.checking=false;this.render();}
            };
            el('aa-list').onclick=e=>{
                const b=e.target.closest('button[data-action]');
                if(!b)return;
                this.change(state=>{
                    const row=state.rules.find(a=>a.id===b.dataset.id);
                    if(!row)return false;
                    if(b.dataset.action==='remove'){
                        state.rules=state.rules.filter(a=>a!==row);
                    } else {
                        row.active=!row.active;
                        row.latched=false;
                        row.version=id();
                        delete row.completed;
                        delete row.lastAt;
                    }
                    this.due.delete(row.id);this.samples.delete(row.id);this.lastSeen.delete(row.id);
                });
            };
            el('aa-clear').onclick=()=>{
                if(window.confirm('Clear all local alert history? Your rules will stay in place.')) this.change(state=>{state.history=[];});
            };
            el('aa-dismiss').onclick=()=>el('aa-toast').hidden=true;
            for(const button of document.querySelectorAll('[data-open-alerts]'))button.onclick=()=>{
                el('aa-toast').hidden=true;
                document.querySelector('.sidebar-link[data-section="advanced-alerts"]').click();
            };
            el('aa-watch-link').onclick=()=>document.querySelector('.sidebar-link[data-section="watchlist"]').click();
        }
        fields(keep=false) {
            const type=el('aa-type').value, spec=R.types[type], field=spec.field;
            const target=el('alert-target');
            if(!keep){target.value='';this.message('');}
            target.placeholder='e.g. '+spec.sample;
            target.removeAttribute('min'); target.removeAttribute('max');
            if(spec.bounded){target.min=0;target.max=100;}
            if(['sector','watch','oi'].includes(type))target.min=-100;
            el('aa-unit').textContent=spec.unit;
            el('aa-hint').textContent=spec.hint;
            el('aa-pair-wrap').hidden=field!=='pair';
            el('alert-symbol').disabled=field!=='pair';
            const select=el('aa-asset'),before=select.value;
            const options=field==='asset'?['BTC','ETH']:field==='watch'?watchlist():field==='sector'?R.sectors:null;
            select.disabled=!options;
            el('aa-choice-wrap').hidden=!options;
            el('aa-field-name').textContent=field==='sector'?'Sector':field==='watch'?'Watchlist coin':'ETF asset';
            if(options) {
                select.innerHTML=options.map(x=>`<option value="${escape(x)}">${escape(x)}</option>`).join('');
                if(keep&&options.includes(before))select.value=before;
            }
            const empty=options?.length===0;
            el('aa-watch-link').hidden=!empty;
            el('add-alert-btn').disabled=empty;
        }
        watchChanged(){
            if(el('aa-type').value==='watch')this.fields(true);
            for(const a of this.state.rules)if(a.type==='watch')this.due.delete(a.id);
            this.check();
        }
        message(text){el('aa-message').textContent=text;}
        async add(){
            const type=el('aa-type').value;
            const input=R.rule({type, symbol:el(R.types[type].field==='pair'?'alert-symbol':'aa-asset').value,
                target:el('alert-target').value, condition:el('alert-condition').value, repeat:el('aa-frequency').value==='repeat'});
            if(!input){this.message('Check your symbol and threshold. Prices must be positive.');return;}
            if(this.state.sound)this.unlock();
            const button=el('add-alert-btn');
            button.disabled=true;
            try{
                if(R.types[type].field==='pair') {
                    this.message('Checking trading pair…');
                    const quote=await NexusData.json(R.url({...input,type:'price'}),{ttl:15000,timeout:10000});
                    if(quote.symbol!==input.symbol||!(Number(quote.lastPrice)>0))throw Error();
                }
                await this.change(state=>{
                    if(state.rules.some(a=>a.type===type&&a.symbol===input.symbol&&a.target===input.target&&a.condition===input.condition)){
                        this.message('This rule already exists. You can resume or remove it below.');return false;
                    }
                    state.rules.unshift({...input,id:id(),latched:false});
                    el('alert-target').value='';
                    this.message((this.localOnly?'Added for this visit · ':'Saved · ')+R.label(input));
                });
            }catch{this.message('Cannot verify this USDT pair. Check the symbol or retry shortly.');}
            finally{button.disabled=el('aa-type').value==='watch'&&!watchlist().length;}
        }
        sync() {
            this.render();
            const wantsStream=this.state.rules.some(a=>a.active&&a.type==='price');
            if(wantsStream&&!this.ws&&!this.reconnect)this.connect();
            if(!wantsStream){
                clearTimeout(this.reconnect);this.reconnect=null;
                if(this.ws){
                    const ws=this.ws;
                    this.ws=null;ws.onclose=null;ws.onmessage=null;
                    if(ws.readyState===WebSocket.CONNECTING)ws.onopen=()=>ws.close();
                    else ws.close();
                }
            }
            this.check();
        }
        connect() {
            const retry=()=>{
                this.ws=null;
                this.reconnect=setTimeout(()=>{this.reconnect=null;this.sync();},15000);
            };
            try {
                this.ws=new WebSocket('wss://fstream.binance.com/market/ws/!miniTicker@arr');
                this.ws.onclose=retry;
                this.ws.onmessage=e=>{
                    let rows;
                    try {rows=JSON.parse(e.data);}catch{return;}
                    if(!Array.isArray(rows))return;
                    for(const a of this.state.rules) {
                        if(!a.active||a.type!=='price')continue;
                        const tick=rows.find(t=>t.s===a.symbol);
                        if(!tick)continue;
                        const sample=R.observation(a,{symbol:tick.s,lastPrice:tick.c,closeTime:tick.E});
                        if(sample)this.accept(a,sample);
                    }
                };
            }catch{retry();}
        }
        async check(force=false) {
            const now=Date.now(), requests=new Map();
            await Promise.all(this.state.rules.filter(a=>a.active).map(async a=>{
                const token=a.id+':'+(a.version||'');
                if(this.pending.has(token)||(!force&&this.due.get(a.id)>now))return;
                this.due.set(a.id,now+R.types[a.type].interval);
                const last=this.samples.get(a.id);
                if(!force&&a.type==='price'&&last?.at>now-15000)return;
                if(a.type==='watch'&&!watchlist().includes(a.symbol)){
                    this.status(a,'Coin removed from Watchlist');return;
                }
                this.pending.add(token);
                try{
                    const url=R.url(a);
                    if(!requests.has(url))requests.set(url,NexusData.json(url,{ttl:Math.min(60000,R.types[a.type].interval/2),force,timeout:22000}));
                    const raw=await requests.get(url);
                    const sample=R.observation(a,raw);
                    if(sample)await this.accept(a,sample);
                    else this.status(a,a.type==='etf'?'Pending or delayed report':'No fresh observation');
                }catch{
                    if(!(a.type==='price'&&this.samples.get(a.id)?.at>now-30000))this.status(a,'Feed unavailable · retry scheduled');
                }finally{this.pending.delete(token);}
            }));
        }
        current(a){
            return this.state.rules.some(r=>r.id===a.id&&r.active&&r.version===a.version);
        }
        status(a,message){
            if(!this.current(a))return;
            this.samples.set(a.id,{message});
            this.paint(a);
        }
        async accept(a,sample) {
            if(!this.current(a)||this.lastSeen.get(a.id)>sample.at||a.lastAt>sample.at)return;
            if(a.type==='watch'&&!watchlist().includes(a.symbol))return;
            this.lastSeen.set(a.id,sample.at);
            this.samples.set(a.id,sample);this.paint(a);
            const first=R.evaluate(a,sample);
            if(!first || (!first.fire && first.patch.latched===a.latched))return;
            await this.change(state=>{
                const row=state.rules.find(r=>r.id===a.id&&r.version===a.version);
                if(!row)return false;
                const next=R.evaluate(row,sample);
                if(!next||(!next.fire&&next.patch.latched===row.latched))return false;
                Object.assign(row,next.patch);
                if(!next.fire)return;
                row.completed=!row.repeat;
                const event={id:id(),time:Date.now(),at:sample.at,message:R.label(row)+' · Observed '+R.format(row.type,sample.value,true)};
                state.history.unshift(event);state.history.length=Math.min(100,state.history.length);
                return event;
            });
        }
        unlock(){
            try{
                if(!this.audio)this.audio=new (window.AudioContext||window.webkitAudioContext)();
                if(this.audio.state==='suspended')this.audio.resume().catch(()=>{});
            }catch{this.message('Sound is unavailable on this device.');}
        }
        chime(){
            this.unlock();
            if(!this.audio)return;
            const ctx=this.audio;
            for(const [offset,hz] of [[0,660],[.16,880]]){
                const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+offset;
                osc.frequency.value=hz;
                gain.gain.setValueAtTime(.001,t);
                gain.gain.exponentialRampToValueAtTime(.12,t+.015);
                gain.gain.exponentialRampToValueAtTime(.001,t+.25);
                osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.26);
            }
        }
        notify(event){
            el('aa-toast-text').textContent=event.message;
            el('aa-toast').hidden=false;
            clearTimeout(this.toastTimer);
            this.toastTimer=setTimeout(()=>el('aa-toast').hidden=true,12000);
            if('Notification' in window && Notification.permission==='granted'){
                try{new Notification('Alpha Nexus · Alerts',{body:event.message,tag:event.id});}
                catch{this.message('System notifications are unavailable here. In-page alerts remain on.');}
            }
            if(this.state.sound)this.chime();
        }
        paint(a){
            const output=el('aa-value-'+a.id);
            if(!output||!a.active)return;
            const v=this.samples.get(a.id);
            output.textContent=v?.message||(!v?'Checking…':R.format(a.type,v.value,true)+' · '+(a.type==='etf'?stamp(v.at).slice(0,10)+' report':stamp(v.at)));
        }
        render(){
            const {rules,history,sound}=this.state;
            const active=rules.filter(a=>a.active).length;
            el('aa-count').textContent=active+' active · '+rules.length+' saved';
            el('aa-total').textContent=history.length+' / 100';
            el('aa-check').disabled=!active||this.checking;
            el('aa-clear').disabled=!history.length;
            el('aa-sound').checked=sound;
            const permission='Notification' in window?Notification.permission:'unsupported';
            el('aa-permission').disabled=permission!=='default';
            el('aa-permission').textContent=({granted:'Notifications on',denied:'Blocked in browser',unsupported:'Browser alerts unavailable'})[permission]||'Enable notifications';
            el('aa-list').innerHTML=rules.length?rules.map(a=>{
                const status=a.completed?'Triggered':!a.active?'Paused':a.latched?'Waiting for reset':'Active';
                return `<li><div><strong>${escape(R.label(a))}</strong>
                    <div class="aa-meta"><span class="aa-state ${a.active?'aa-on':''}">${status}</span>${a.repeat?'Recurring':'Once'}</div>
                    <small id="aa-value-${escape(a.id)}"></small></div>
                    <div class="aa-buttons"><button type="button" data-action="toggle" data-id="${escape(a.id)}">${a.active?'Pause':a.completed?'Rearm':'Resume'}</button>
                    <button type="button" data-action="remove" data-id="${escape(a.id)}">Remove</button></div></li>`;
            }).join(''):'<li class="aa-empty">No rules yet. Create your first alert above.</li>';
            for(const a of rules)this.paint(a);
            el('aa-history').innerHTML=history.length?history.map(h=>`<li><div><strong>${escape(h.message)}</strong><small>Triggered ${stamp(h.time)} · Observation ${stamp(h.at)}</small></div></li>`).join(''):'<li class="aa-empty">Triggered alerts will appear here.</li>';
        }
    }
    window.nexusAlertManager=new Alerts();
})();
