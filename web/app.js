(()=>{
'use strict'
const $=s=>document.querySelector(s),canvas=$('canvas'),stage=$('#stage'),panel=$('#panel'),badge=$('#badge'),tip=$('#tip'),article=$('article')
const bridge=window.webkit?.messageHandlers?.crew||window.crewHost
const post=(op,fields={})=>bridge?.postMessage({op,...fields})
const scene=new Scene(canvas)
const modes=['attached','floating','compact','office','minimal']
const cfg={mode:'attached',top:true,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,scale:2,panelWidth:364,panelHeight:422,officeScale:2,compactScale:1,theme:0,palette:-1,privacy:true,lift:145,focus:false,defaults:{},people:{}}
let live=[],rows=[],root='',selected='',tab='',scope='individual',demo=false,index=1,start=0,page=0,visible=true,frame,zoom=2,drag=null,hover,hoverTimer,clickTimer,hitKey='',layoutKey='',lastStep=-1
const view={action:'',speed:1,count:1,dir:1,layers:{}}
const elapsed=a=>{if(!a.started)return '';const sec=Math.max(0,Math.floor(((a.status==='active'?Date.now():a.updated)-a.started)/1000));return Math.floor(sec/60)+'m '+sec%60+'s'}
const name=a=>!demo&&a.parent&&a.name?a.name:scene.style(a).name||a.name||a.id.slice(-6)
const scaleKey=()=>cfg.mode==='office'?'officeScale':cfg.mode==='compact'?'compactScale':'scale'
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const grip=document.createElement('button')
grip.id='resize';grip.textContent='◢';grip.title='Drag to resize the crew';stage.append(grip)
const panelGrip=grip.cloneNode(true);panelGrip.id='panelResize';panelGrip.title='Drag to resize the panel';panel.append(panelGrip)
for(const handle of [grip,panelGrip]){
 handle.onpointerdown=e=>{
 e.preventDefault();post('resize');handle.setPointerCapture(e.pointerId)
 const sx=e.screenX,sy=e.screenY,start=zoom,pw=panel.offsetWidth,ph=panel.offsetHeight
 handle.onpointermove=ev=>{
 const dx=ev.screenX-sx,dy=ev.screenY-sy
 if(handle===grip){
 const delta=Math.abs(dx)>Math.abs(dy)?2*dx/scene.w:-dy/scene.h
 cfg[scaleKey()]=clamp(Math.round((start+delta)*4)/4,.5,8)
 }else{
 cfg.panelWidth=clamp(pw+2*dx,320,880)
 cfg.panelHeight=clamp(ph-dy,260,1000)
 }
 refresh()
 }
 handle.onlostpointercapture=()=>{post('release');handle.onpointermove=null;save();refresh(true)}
 }
}
const label=a=>a.status==='unknown'?'Unavailable':(['completed','cancelled','failed','closed'].includes(a.status)?a.status:(a.inferred?'~ ':'')+a.activity)
const chosen=()=>rows.find(a=>a.id===selected)||rows[0]
function save(){
 const value=JSON.stringify(cfg)
 if(bridge)post('save',{value});else try{localStorage.setItem('crew',value)}catch{}
}
function family(){
 const activity=new Map(live.map(a=>[a.id,a.updated]))
 const parents=new Map(live.map(a=>[a.id,a.parent]))
 for(const row of live){
 let p=row.parent
 for(let depth=0;p&&depth<32;depth++){activity.set(p,Math.max(activity.get(p)||0,row.updated));p=parents.get(p)}
 }
 const roots=live.filter(a=>!a.parent).sort((a,b)=>activity.get(b.id)-activity.get(a.id))
 const lead=roots.find(a=>a.id===root)||roots[0]
 if(!lead)return [{id:'waiting',name:'Codex',status:'unknown',activity:'idle',updated:Date.now()}]
 const list=[],seen=new Set()
 function add(a,depth){
 if(seen.has(a.id))return
 seen.add(a.id);list.push({...a,depth})
 live.filter(b=>b.parent===a.id).sort((a,b)=>(a.started||0)-(b.started||0)||a.id.localeCompare(b.id)).forEach(b=>add(b,depth+1))
 }
 add(lead,0);return list
}
function refresh(rebuild=false){
 rows=demo?Demo.rows(index,performance.now()-start,view):family()
 if(!rows.some(a=>a.id===selected))selected=rows[0].id
 scene.layout(rows,cfg,view,page)
 const w=bridge?screen.availWidth:innerWidth
 const available=bridge?screen.availHeight-44:innerHeight-30
 const pw=Math.min(cfg.panelWidth,w-12)
 const room=Math.max(50,available-36-(tab?Math.min(290,available*.55):0))
 zoom=Math.max(.1,Math.min(cfg[scaleKey()],(w-12)/scene.w,room/scene.h))
 const ch=Math.round(scene.h*zoom),cw=Math.round(scene.w*zoom),sw=Math.max(cw,180),sh=ch+35
 const ph=Math.max(136,Math.min(cfg.panelHeight,available-sh-15))
 panel.style.width=pw+'px'
 Object.assign(stage.style,{width:sw+'px',height:sh+'px'})
 Object.assign(canvas.style,{width:cw+'px',height:ch+'px'})
 panel.style.height=ph+'px';panel.hidden=!tab
 const active=rows.filter(a=>a.status==='active').length
 const state=demo?'DEMO':rows[0].id==='waiting'?'NO FEED':rows[0].status==='unknown'?'STALE':'LIVE'
 badge.className=demo?'demo':''
 badge.textContent=state+' · '+(scene.pages>1?(scene.page+1)+'/'+scene.pages+'  ›  '+rows.length:rows.length>1?active+' / '+rows.length:label(rows[0]))
 $('#source').textContent=state;$('#source').className=badge.className
 const layout={w:Math.max(sw,tab?pw+12:0),h:sh+(tab?ph+14:0),open:!!tab,mode:cfg.mode,lift:cfg.lift,top:cfg.top}
 const key=JSON.stringify(layout)
 if(key!==layoutKey){layoutKey=key;post('layout',layout)}
 if(tab&&rebuild)render()
 if(tab==='inspect'&&!rebuild&&document.activeElement?.tagName!=='SELECT')render()
 draw()
}
function hits(){
 if(!bridge)return
 const rects=[]
 for(const el of [badge,grip,...(tab?[panel]:[])]){const r=el.getBoundingClientRect();rects.push([r.x,r.y,r.width,r.height])}
 const r=canvas.getBoundingClientRect()
 if(cfg.mode==='office')rects.push([r.x,r.y,r.width,r.height])
 else for(const a of scene.actors.values()){
 const w=a.row.parent?12:18,h=a.row.parent?30:44
 rects.push([r.x+(a.x-w)*zoom,r.y+(a.y-h)*zoom,w*2*zoom,(h+2)*zoom])
 }
 const key=JSON.stringify(rects)
 if(key!==hitKey){hitKey=key;post('hits',{rects})}
}
function draw(){
 clearTimeout(frame)
 if(!visible)return
 scene.draw();hits()
 const idle=rows.every(a=>a.status!=='active')
 frame=setTimeout(()=>{
 const step=Math.floor((performance.now()-start)/2400)
 if(demo&&step!==lastStep){lastStep=step;refresh()}else{if(tab==='inspect'&&step!==lastStep&&document.activeElement?.tagName!=='SELECT'){lastStep=step;render()}draw()}
 },scene.moving||drag?17:cfg.reduce?800:idle?240:scene.actors.size>10?110:84)
}
function show(next){tab=next;tip.hidden=true;hover=null;clearTimeout(hoverTimer);refresh(true)}
function source(on){
 demo=on;start=performance.now();lastStep=-1;page=0;selected='';live=[];view.action='';view.speed=1;view.layers={};scene.actors.clear()
 post('listen',{on:!on});refresh(true)
}
function command(key){
 if(key==='office'){cfg.focus=false;set('mode',cfg.mode==='office'?(cfg.previous||'attached'):'office')}
 else if(key==='larger'||key==='smaller'){set(scaleKey(),clamp(zoom+(key==='larger'?.5:-.5),.5,8))}
 else if(key==='toggleLab'){if(demo&&bridge)command('live');else command('lab')}
 else if(key==='toggleInspector')show(tab==='inspect'?'':'inspect')
 else if(key==='float'){cfg.mode='floating';save();refresh(true)}
 else if(key==='live'){if(bridge){tab='';if(demo)source(false);else refresh()}}
 else if(key==='lab'){tab='lab';if(!demo)source(true);else refresh(true)}
 else show(key)
}
function pointer([x,y]){
 const b=canvas.getBoundingClientRect()
 scene.pointer=[(x-b.x)/zoom,(y-b.y)/zoom]
 const a=scene.hit(...scene.pointer)
 canvas.style.cursor=a?'grab':cfg.mode==='office'?'move':'default'
 if(a!==hover){
 hover=a;tip.hidden=true;clearTimeout(hoverTimer)
 if(a&&!drag&&!tab)hoverTimer=setTimeout(()=>{
 const r=a.row
 tip.textContent=[demo?'DEMO':'',name(r),label(r),elapsed(r),r.tool].filter(Boolean).join(' · ')
 tip.hidden=false
 },450)
 }
}
window.addEventListener('pointermove',e=>{
 pointer([e.clientX,e.clientY])
 if(!drag)return
 if(Math.hypot(e.screenX-drag.x,e.screenY-drag.y)>4||drag.moved){
 drag.moved=true;tip.hidden=true;clearTimeout(hoverTimer)
 if(drag.a)scene.drag=drag.a
 if(bridge&&!drag.internal)post('move')
 }
})
canvas.onpointerdown=e=>{
 if(e.button!==0)return
 pointer([e.clientX,e.clientY]);const a=scene.hit(...scene.pointer)
 if(!a&&cfg.mode!=='office')return
 if(a)selected=a.row.id
 drag={x:e.screenX,y:e.screenY,a,internal:!!a&&rows.length>1}
 canvas.setPointerCapture(e.pointerId);post('grab')
}
canvas.onpointerup=e=>{
 if(!drag)return
 const {a,moved,internal}=drag
 post('release');drag=null;scene.drag=null
 if(moved){
 if(!internal&&cfg.mode!=='office'&&bridge){cfg.mode='floating';save()}
 if(a){a.x=a.tx;a.y=a.ty;scene.react(a.row.id,'land',.65)}
 refresh()
 }else if(a){clearTimeout(clickTimer);clickTimer=setTimeout(()=>scene.react(a.row.id,'wave'),180)}
}
canvas.onpointercancel=()=>{post('release');drag=null;scene.drag=null}
canvas.ondblclick=()=>{clearTimeout(clickTimer);show('inspect')}
canvas.oncontextmenu=e=>{e.preventDefault();pointer([e.clientX,e.clientY]);if(hover)selected=hover.row.id;scope='individual';show('wardrobe')}
badge.onclick=()=>{if(scene.pages>1){page=(scene.page+1)%scene.pages;refresh()}else show(tab?'':'inspect')}
$('#close').onclick=()=>show('')
window.onkeydown=e=>{if(e.key==='Escape')show('')
 if(!bridge&&(e.metaKey||e.ctrlKey)&&e.shiftKey){
 const key={KeyO:'office',KeyI:'toggleInspector',KeyD:'toggleLab'}[e.code]
 if(key){e.preventDefault();command(key)}
 }}
window.onresize=()=>{if(rows.length){hitKey='';if(bridge)hits();else refresh()}}
function el(tag,text,parent=article,cls=''){const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e}
function btn(text,fn,parent,cls){const b=el('button',text,parent,cls);b.onclick=fn;return b}
function select(label,values,current,fn){
 const l=el('label',label),s=el('select','',l)
 for(const [i,v] of values.entries())s.add(new Option(v,i))
 s.selectedIndex=current;s.onchange=()=>fn(s.selectedIndex);return s
}
function toggle(label,value,fn){const i=el('input','',el('label',label));i.type='checkbox';i.checked=value;i.onchange=()=>fn(i.checked)}
function set(key,v){if(key==='mode'&&v==='office'&&cfg.mode!=='office'){cfg.previous=cfg.mode;cfg.focus=false}cfg[key]=v;save();refresh(true)}
function render(){
 const nav=$('nav'),footer=$('footer'),a=chosen()
 const scroll=article.scrollTop
 nav.replaceChildren();article.replaceChildren();footer.replaceChildren()
 for(const [k,v] of Object.entries({inspect:'Crew',wardrobe:'Closet',settings:'Settings',lab:'Demo lab'}))btn(v,()=>{article.scrollTop=0;command(k)},nav,k===tab?'active':'')
 const tools=()=>el('div','',article,'row')
 if(tab==='inspect'){
 const roots=live.filter(r=>!r.parent)
 if(roots.length>1)select('Thread',['Latest activity',...roots.map((r,i)=>(cfg.privacy?'Thread '+(i+1):r.id.slice(-8))+' · '+label(r))],roots.findIndex(r=>r.id===root)+1,i=>{root=roots[i-1]?.id||'';page=0;refresh(true)})
 el('h3',name(a)+'  /  '+label(a))
 const active=rows.filter(r=>r.status==='active').length,finished=rows.filter(r=>r.status==='completed').length
 el('small',active+' active  ·  '+finished+' completed  ·  '+rows.length+' in this tree')
 const fields=[a.status,a.role||Scene.roles[Scene.hash(a.id)%8]+' (style)',elapsed(a),a.model,a.tool,a.tokens!=null?a.tokens.toLocaleString()+' tokens':'',a.context!=null?a.context+'% last request / window':'',a.limit!=null?a.limit+'% primary limit used':'',a.reset?new Date(a.reset).toLocaleString()+' reset':'']
 el('p',fields.filter(Boolean).join(' · '))
 if(!demo)el('small',a.id==='waiting'?'Waiting for local session metadata':(cfg.privacy?'Local session':a.id.slice(-12))+' · '+new Date(a.updated).toLocaleTimeString()+(a.inferred?' · inferred activity':''))
 const row=tools()
 for(const key of ['pet','snack','wave'])btn(key[0].toUpperCase()+key.slice(1),()=>scene.react(a.id,key,1.8),row)
 btn('Dress up',()=>{scope='individual';show('wardrobe')},row)
 for(const r of rows){
 const b=btn('',()=>{selected=r.id;page=Math.max(0,Math.floor((rows.indexOf(r)-1)/15));refresh(true)},article,'person')
 b.style.paddingLeft=(8+Math.min(6,r.depth??(r.parent?(rows.find(q=>q.id===r.parent)?.parent?2:1):0))*12)+'px'
 el('i','',b).style.background=Art.colors[scene.style(r).palette]
 b.append(document.createTextNode(name(r)));el('span',label(r),b)
 if(r.id===a.id)b.style.borderColor='#67edc0'
 }
 }else if(tab==='wardrobe'){
 const scopes=['individual','lead','worker',...Scene.roles]
 select('Apply to',[name(a),'Lead default','Worker default',...Scene.roles],scopes.indexOf(scope),i=>{scope=scopes[i];render()})
 const store=scope==='individual'?cfg.people:cfg.defaults,key=scope==='individual'?(a.parent?a.id:'lead'):scope
 const model=scope==='individual'?a:scope==='lead'?rows[0]:{id:'sample-'+scope,parent:'sample',role:scope}
 const style=scene.style(model)
 const rack=el('div','',article,'rack')
 const portrait=el('canvas','',rack);portrait.width=56;portrait.height=56
 const preview=()=>{
 const g=portrait.getContext('2d');g.clearRect(0,0,56,56)
 const current={...scene.style(model),...store[key]}
 Art.draw(g,28,51,{action:'idle',t:.5,small:false,seed:Scene.hash(model.id),style:current})
 rack.style.setProperty('--swatch',Art.colors[current.palette])
 }
 const details=el('div','',rack)
 el('strong',scope==='individual'?name(a):scope==='worker'?'All workers':scope==='lead'?'Lead developer':scope,details)
 el('p',scope==='individual'?'Saved for this character.':'Individual choices take priority.',details)
 preview()
 const edit=(k,v)=>{store[key]||={};store[key][k]=v;save();refresh();preview()}
 if(scope==='individual'&&(demo||!a.parent)){
 const input=el('input','',el('label','Nickname'));input.maxLength=24;input.placeholder=name(a);input.value=store[key]?.name||'';input.oninput=()=>edit('name',input.value)
 }
 for(const [k,values] of Object.entries(Art.wardrobe))select(k,values,store[key]?.[k]??style[k],v=>edit(k,v))
 select('Personality',Scene.roles,store[key]?.personality??Scene.hash(a.id)%8,i=>edit('personality',i))
 const idles=['','idle','sit','tap','watch','sleep','stretch']
 select('Idle',['Automatic',...idles.slice(1)],Math.max(0,idles.indexOf(store[key]?.idle)),i=>edit('idle',idles[i]))
 const r=tools()
 btn('Shuffle',()=>{store[key]=Object.fromEntries(Object.entries(Art.wardrobe).map(([k,v])=>[k,Math.floor(Math.random()*v.length)]));save();refresh(true)},r)
 btn('Reset',()=>{delete store[key];save();refresh(true)},r)
 btn('Export',()=>download(JSON.stringify(store[key]||style)),r)
 btn('Import',()=>{if(bridge)post('import');else{const f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=async()=>preset(await f.files[0].text());f.click()}},r)
 }else if(tab==='settings'){
 select('Display',modes,modes.indexOf(cfg.mode),i=>set('mode',modes[i]))
 const scales=[1,2,3,4,5,6,7,8,.5,.75,1.25,1.5,1.75,2.5]
 if(!scales.includes(cfg[scaleKey()]))scales.push(cfg[scaleKey()])
 select('Pixel scale',scales.map(n=>n+'×'),scales.indexOf(cfg[scaleKey()]),i=>set(scaleKey(),scales[i]))
 const sizes=tools()
 btn('Smaller',()=>command('smaller'),sizes);btn('Larger',()=>command('larger'),sizes)
 btn('Reset sizes',()=>{Object.assign(cfg,{scale:2,officeScale:2,compactScale:1,panelWidth:364,panelHeight:422});save();refresh(true)},sizes)
 select('Office',Office.themes,cfg.theme,i=>{cfg.theme=i;cfg.focus=false;set('mode','office')})
 select('Crew colors',['Individual',...Art.wardrobe.palette],cfg.palette+1,i=>set('palette',i-1))
 if(bridge){
 const lift=el('input','',el('label','Offset · '+cfg.lift+' pt'));lift.type='range';lift.min=45;lift.max=450;lift.value=cfg.lift;lift.onchange=()=>set('lift',+lift.value)
 toggle('Always on top',cfg.top,v=>set('top',v))
 }
 toggle('Reduce motion',cfg.reduce,v=>set('reduce',v))
 toggle('Focus on lead',cfg.focus,v=>set('focus',v))
 toggle('Privacy',cfg.privacy,v=>set('privacy',v))
 el('small','Prompts, filenames and command text are always excluded.')
 const r=tools()
 btn('Gather',()=>{cfg.focus=false;set('mode','floating');for(const a of scene.actors.values())scene.react(a.row.id,'wave')},r)
 btn('To desks',()=>{cfg.focus=false;set('mode','office')},r)
 btn('Photo',photo,r)
 if(bridge)btn('Hide',()=>post('hide'),r)
 if(window.crewHost)btn('Quit Crew',()=>post('quit'),r)
 }else{
 select('Scenario',Demo.names,index,i=>{index=i;view.action='';cfg.focus=false;start=performance.now();page=0;refresh(true)})
 select('Animation',['Follow scenario',...Art.actions],Art.actions.indexOf(view.action)+1,i=>{view.action=Art.actions[i-1]||'';refresh(true)})
 select('Speed',['¼×','½×','1×','1½×','2×'],[.25,.5,1,1.5,2].indexOf(view.speed),i=>view.speed=[.25,.5,1,1.5,2][i])
 select('Cast size',Array.from({length:24},(_,i)=>String(i+1)),view.count-1,i=>{view.count=i+1;view.action||='idle';cfg.focus=false;refresh(true)})
 toggle('Face left',view.dir===-1,v=>view.dir=v?-1:1)
 for(const k of ['body','gear','tools','fx'])toggle(k,view.layers[k]!==false,v=>view.layers[k]=v)
 el('small','Scripted playback only. Use Settings for scale and office themes.')
 }
 el('span',demo?'SIMULATED  /  offline':cfg.privacy?'LOCAL  /  private':'LOCAL  /  metadata',footer)
 if(demo&&bridge)btn('Back to live',()=>command('live'),footer)
 else btn(cfg.mode==='office'?'Leave office':'Open office',()=>command('office'),footer)
 article.scrollTop=scroll
}
function preset(text){
 try{
 const obj=JSON.parse(text),out={}
 for(const [k,values] of Object.entries(Art.wardrobe))if(Number.isInteger(obj[k])&&values[obj[k]])out[k]=obj[k]
 if(typeof obj.name==='string')out.name=obj.name.slice(0,24)
 if(Number.isInteger(obj.personality)&&Scene.roles[obj.personality])out.personality=obj.personality
 if(['idle','sit','tap','watch','sleep','stretch'].includes(obj.idle))out.idle=obj.idle
 if(!Object.keys(out).length)throw Error()
 const a=chosen()
 if(scope==='individual')cfg.people[a.parent?a.id:'lead']=out;else cfg.defaults[scope]=out
 save();refresh(true)
 }catch{$('footer span').textContent='Invalid preset'}
}
function download(value,photo=false){
 if(bridge)return post('export',{value,photo})
 const a=document.createElement('a');a.download=photo?'Crew.png':'Crew.json';a.href=photo?'data:image/png;base64,'+value:'data:application/json,'+encodeURIComponent(value);a.click()
}
function photo(){
 for(const a of scene.actors.values())scene.react(a.row.id,'photo',2)
 setTimeout(()=>{const c=document.createElement('canvas');c.width=canvas.width*4;c.height=canvas.height*4;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(canvas,0,0,c.width,c.height);download(c.toDataURL().split(',')[1],true)},650)
}
window.Crew={boot({saved,demo:on}){
 try{Object.assign(cfg,JSON.parse(saved))}catch{}
 if(!bridge||on){cfg.mode='office';cfg.focus=false}
 source(on||!bridge)
 },snapshot(data){if(!demo){live=data;refresh()}},pointer,preset,command,refresh,visible(v){visible=v;refresh()}}
if(!bridge){let saved='{}';try{saved=localStorage.getItem('crew')||saved}catch{}
 document.body.className='browser';Crew.boot({saved,demo:true})}
})()
