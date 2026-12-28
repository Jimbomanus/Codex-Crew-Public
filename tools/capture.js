window.renderAsset=function(index){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 function size(w,h,z=1){c.width=w*z;c.height=h*z;g.scale(z,z);g.imageSmoothingEnabled=false}
 const draw=(x,y,action,t,seed,small,style={})=>Art.draw(g,x,y,{action,t,seed,small,style:{...Art.defaults(seed,small),...style},faceDir:1,blink:false,look:0})
 if(index===0){
 size(64,64,16);g.fillStyle='#191c32';g.beginPath();g.roundRect(2,2,60,60,14);g.fill()
 g.fillStyle='#414764';g.fillRect(11,51,42,2);draw(32,52,'wave',.36,5,false)
 }else if(index===1||index===6){
 size(56*12,56*Art.actions.length)
 Art.actions.forEach((action,r)=>{for(let f=0;f<12;f++)draw(f*56+28,r*56+54,action,f/8,5,index===6)})
 }else if(index===4){
 size(336,124,3)
 for(let row=0;row<2;row++){
 g.fillStyle=row?'#20233b':'#f9f2df';g.fillRect(0,row*62,336,62)
 ;['idle','read','write','build','paint','test'].forEach((a,i)=>draw(i*56+28,row*62+55,a,.45,i+22,i>0,{palette:i,hat:[0,1,0,4,6,0][i]}))
 }
 }else{
 const t=index>=7?(index-7)/12:.45
 const cols=index===5?7:4,rows=index===5?3:2
 const w=cols*56+48,h=rows*64+58
 size(w,h,index===5?2:3)
 const seats=Array.from({length:cols*rows},(_,i)=>({x:52+56*(i%cols),y:104+64*Math.floor(i/cols)}))
 Office.draw(g,w,h,seats,t,index===3?1:0)
 seats.forEach(({x,y},i)=>draw(x,y,['write','read','audio','test','paint','build','web','debug'][i%8],t,i+5,i>0,i?{palette:i%12,hat:[0,1,0,0,6,4,0,0][i%8],phones:i===2?3:0}:{}))
 }
 return c.toDataURL().split(',')[1]
};void 0
