(()=>{
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
const finish=['completed','failed','cancelled','closed']
const roles={Architect:{glasses:1},Speedcoder:{phones:1},Debugger:{extra:4},Researcher:{extra:1},Tester:{hat:4},Designer:{outfit:7},Reviewer:{glasses:2},Builder:{outfit:4,extra:4}}

const actions={completed:'done',failed:'error',closed:'goodbye',cancelled:'cancel'}
const now=()=>performance.now()/1000
class Scene {
 constructor(canvas){
 this.canvas=canvas; this.ctx=canvas.getContext('2d');this.actors=new Map;this.pointer=[-1,-1];this.time=0;this.last=now();this.particles=[];this.queue=[]
 }
 style(a){
 const c=this.cfg,seed=hash(a.parent?a.id:'lead'),small=!!a.parent
 const role=a.role in roles?a.role:Object.keys(roles)[seed%8]
 const base=Art.defaults(seed,small)
 const prefs=Object.assign({},base,small?roles[role]:{},c.defaults[small?'worker':'lead'],c.defaults[role],c.people[small?a.id:'lead'])
 if(c.palette>=0)prefs.palette=c.palette
 return prefs
 }
 layout(rows,c,viewer,page){
 this.cfg=c;this.viewer=viewer;this.rows=rows
 const office=c.mode==='office',minimal=c.mode==='minimal'||c.focus
 const group=(rows.length>16&&!office&&!viewer.action)||rows.length>32
 this.pages=group?Math.ceil((rows.length-1)/15):1
 this.page=Math.min(page,this.pages-1)
 const seen=minimal?rows.slice(0,1):group?[rows[0],...rows.slice(1+15*this.page,16+15*this.page)]:rows
 const n=seen.length,cols=n<=3?n:n<=8?Math.min(n,office?4:8):Math.min(8,Math.ceil(Math.sqrt(n*1.6)))
 const pitch=office?56:n<=3?68:56
 const nr=Math.ceil(n/Math.max(1,cols))
 this.w=office?Math.max(4,cols)*56+48:Math.max(84,cols*pitch+8)
 this.h=office?nr*64+58:nr*60+4
 const seats=[]
 const time=now()
 const previous=this.known||new Set
 this.known=new Set(rows.map(r=>r.id))
 const fresh=rows[0].id!==this.root
 if(fresh){this.queue=[];this.particles=[];this.actors.clear()}
 this.root=rows[0].id
 for(const [i,row] of seen.entries()){
 const r=Math.floor(i/cols),num=Math.min(cols,n-r*cols)
 const x=this.w/2+(i%cols-(num-1)/2)*pitch,y=office?104+64*r:58+60*r
 seats.push({x,y,activity:actions[row.status]||row.activity})
 let a=this.actors.get(row.id)
 if(!a){
 a={seed:hash(row.parent?row.id:'lead'),x:row.parent&&!c.reduce?x-23:x,y,action:'',since:time,born:time,until:0}
 this.actors.set(row.id,a)
 if(row.parent&&!fresh&&!previous.has(row.id)&&row.status==='active'&&!c.reduce&&!viewer.action){this.react(row.parent,'delegate',0.85)}
 }
 if(row.parent&&a.row&&a.row.status==='active'&&row.status==='completed'&&!viewer.action&&!c.reduce){
 this.queue.push(a)
 }
 if(a.row&&a.row.status==='active'&&row.status==='failed'&&row.parent&&!c.reduce){
 this.react(row.parent,'concern',1.4)
 }
 a.row=row;a.tx=x;a.ty=y;a.style=this.style(row)
 if(Math.abs(a.y-y)>100||c.reduce){a.x=x;a.y=y}
 }
 this.seats=seats
 for(const [id] of this.actors)if(!seen.some(r=>r.id===id))this.actors.delete(id)
 this.queue=this.queue.filter(a=>!c.reduce&&!viewer.action&&a.row.status==='completed'&&this.actors.has(a.row.parent)&&this.actors.has(a.row.id))
 if(!this.queue.includes(this.delivery?.sender))this.delivery=null
 if(this.canvas.width!==this.w||this.canvas.height!==this.h){this.canvas.width=this.w;this.canvas.height=this.h}
 }
 react(id,action,duration=1.35){const a=this.actors.get(id);if(a){a.override=action;a.until=now()+duration;a.since=now()}}
 hit(x,y){return [...this.actors.values()].reverse().find(a=>Math.abs(a.x-x)<(a.row.parent?12:18)&&y<=a.y+2&&y>a.y-(a.row.parent?29:43))}
 // Only approach a neighbor on an unobstructed row. Send the sheet
 // across longer distances so the courier never walks through a desk.
 handoff(){
 const sender=this.queue[0]
 if(!sender)return
 const receiver=this.actors.get(sender.row.parent)
 if([sender,receiver].includes(this.drag)||['failed','cancelled','closed'].includes(receiver.row.status)){
 this.queue.shift();this.delivery=null;return
 }
 const dx=sender.tx-receiver.tx,side=Math.sign(dx)||1
 const near=sender.ty===receiver.ty&&Math.abs(dx)<=68
 const x=near?receiver.tx+side*(receiver.row.parent?26:34):sender.tx
 if(!this.delivery)this.delivery={sender,receiver}
 const d=this.delivery
 if(d.start==null&&Math.abs(sender.x-x)<1&&Math.abs(sender.y-sender.ty)<1&&Math.abs(receiver.x-receiver.tx)<1&&Math.abs(receiver.y-receiver.ty)<1)d.start=this.time
 d.t=d.start==null?0:this.time-d.start
 d.x=x;d.side=side
 if(d.t>=1.4){
 this.queue.shift();this.delivery=null
 sender.celebrate=this.time+1.5
 return
 }
 return d
 }
 draw(time=now()){
 const ctx=this.ctx,c=this.cfg,v=this.viewer,dt=Math.min(.25,Math.max(0,time-this.last));this.last=time
 this.time+=dt*(v.speed||1)
 ctx.clearRect(0,0,this.w,this.h)
 if(c.mode==='office')Office.draw(ctx,this.w,this.h,this.seats,c.reduce?0:this.time,c.theme)
 const delivery=this.handoff()
 this.moving=!!delivery
 for(const a of this.actors.values()){
 const row=a.row,small=!!row.parent,s=a.style
 let target=actions[row.status]||row.activity||'idle',dir=1,x=a.tx,y=a.ty
 if(!Art.actions.includes(target))target='think'
 const age=(Date.now()-row.updated)/1000
 if(target==='idle'&&!v.action){
 target=s.idle|| (age>300?'sleep':Motion.idle(a.seed,time))
 }
 if(!v.action&&finish.includes(row.status)&&age>5)target=age>300?'sleep':'idle'
 if(this.queue.includes(a))target='idle'
 if(a.celebrate>this.time&&row.status==='completed')target='done'
 if(a.until>time)target=a.override
 const paired=delivery&&(a===delivery.sender||a===delivery.receiver)
 if(paired){
 const giving=a===delivery.sender
 if(giving)x=delivery.x
 if(delivery.start!=null){
 dir=giving?-delivery.side:delivery.side
 target=giving?'give':'receive'
 }
 }
 if(this.drag===a){x=Math.max(22,Math.min(this.w-22,this.pointer[0]));y=Math.max(42,Math.min(this.h-1,this.pointer[1]+13));target='carry';a.x=x;a.y=y}
 const distance=Math.hypot(x-a.x,y-a.y)
 if(distance>1&&!c.reduce){
 const step=Math.min(1,dt*Math.max(92,distance*6)/distance)
 dir=x<a.x?-1:1;a.x+=(x-a.x)*step;a.y+=(y-a.y)*step
 target='walk';this.moving=true
 }else{a.x=x;a.y=y}
 const marker=Motion.transition(a,target,time,this.time,paired||v.action||a.until>time||distance>1)
 if(marker&&marker!=='paper'&&!c.reduce&&v.layers.fx!==false&&this.particles.length<48){
 this.particles.push({kind:marker,x:a.x,y:a.y,t:this.time})
 }
 let tempo=[1,1.14,.91,.82,1.06,.96,1.08,.88][s.personality??(a.seed%8)]
 let t=c.reduce?.25:Math.floor((this.time-a.offset)*(v.action?1:tempo)*12)/12
 if(paired&&delivery.start!=null)t=delivery.t
 const mx=this.pointer[0],look=mx>=0?Math.sign(mx-a.x):Math.round(Math.sin(time*.7+a.seed))
 const blink=!c.reduce&&(time+a.seed%7)%(3+(a.seed%17)/10)<.14
 const options={small,seed:a.seed,action:a.action,t,faceDir:v.action?v.dir:dir,look,blink,style:s,layers:v.layers}
 // Reuse a pixel frame across display-rate movement updates.
 const key=[a.action,t,options.faceDir,look,blink].join('/')
 if(!a.tile){a.tile=document.createElement('canvas');a.tile.width=a.tile.height=56}
 if(key!==a.key||a.lastStyle!==s||a.layerKey!==JSON.stringify(v.layers)){
 const g=a.tile.getContext('2d');g.clearRect(0,0,56,56);Art.draw(g,28,55,options)
 a.key=key;a.lastStyle=s;a.layerKey=JSON.stringify(v.layers)
 }
 ctx.drawImage(a.tile,Math.round(a.x)-28,Math.round(a.y)-55)
 }
 this.particles=this.particles.filter(m=>this.time-m.t<.46)
 for(const m of this.particles){
 const k=(this.time-m.t)/.46
 ctx.fillStyle=m.kind==='dust'?'#99abc5':'#ffd875'
 for(let i=-1;i<=1;i+=2)ctx.fillRect(Math.round(m.x+i*(10+k*9)),Math.round(m.y-(m.kind==='dust'?1:25)-7*Math.sin(k*Math.PI)),k<.5?2:1,1)
 }
 if(delivery&&delivery.t>=5/12&&delivery.t<10/12&&v.layers.tools!==false){
 const {sender,receiver,side,t}=delivery
 const k=(t*12-5)/5,scale=receiver.row.parent?.65:1
 const x0=sender.x-side*10,x1=receiver.x+side*18*scale
 const x=Math.round(x0+(x1-x0)*k)
 const rise=Math.min(23,5+Math.abs(x1-x0)*.18)
 const y=Math.round((sender.y-11)*(1-k)+(receiver.y-15*scale)*k-rise*Math.sin(k*Math.PI))
 ctx.fillStyle='#191c32';ctx.fillRect(x-4,y-4,8,9)
 ctx.fillStyle='#fff7da';ctx.fillRect(x-3,y-3,6,7)
 ctx.fillStyle='#7988a5';ctx.fillRect(x-2,y-2,4,1);ctx.fillRect(x-2,y,3,1)
 }
 }
}
window.Scene=Scene;Scene.roles=Object.keys(roles);Scene.hash=hash
})()
