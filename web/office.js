// Codex Crew • the rooftop workshop. Coordinates are whole sprite pixels.
(() => {
  'use strict';
  const themes = ['Modern developer studio','Cozy nighttime office','Futuristic laboratory','Retro computer room','Space station'];
  // wall, baseboard, floor and joint, desktop and apron, fabric, accent, sky and horizon
  const colors = [
    'e8bd96 936d79 c78d76 b87c70 ffcd8c b36653 39848c 67edc0 65bdf0 ffe1b4',
    '584464 352f52 674965 573e5c cb7963 7f4757 b55365 ffb562 272557 ae597f',
    'afc7df 6373a2 8299be 7388ad edffff 798ab7 5168bf 63fff0 648bee a1f9fb',
    'd9a673 764362 996075 86506a e9b884 97565b c96646 a2f58f e97371 ffe18e',
    '54557c 282e50 404465 343756 a5a6d7 665f97 7555ab f6a3dd 131632 423571'
  ].map(row=>row.split(' ').map(s=>'#'+s));
  const ink='#191c32', dark='#343655', steel='#595c7a', mist='#afb7ce',
        ivory='#fff3d4', gold='#ffc263', red='#ef7260', teal='#2b756c', mint='#68edba',
        shade='#201a403d', light='#ffffff35';
  let ctx,wall,trim,floor,joint,top,edge,cloth,accent,sky,horizon,mode;
  function r(x,y,w,h,c) {
    ctx.fillStyle=c; ctx.fillRect(x,y,w,h);
  }
  // One-pixel chamfers and a bevel on the north edge.
  function box(x,y,w,h,c,outline=ink) {
    r(x+1,y,w-2,h,outline); r(x,y+1,w,h-2,outline);
    r(x+1,y+1,w-2,h-2,c);
    if(h>=5) r(x+2,y+1,w-4,1,light);
  }
  function oval(x,y,w,h,c){
    for(let i=0;i<h;i++){
      const n=Math.floor(w*.5*(1-Math.sqrt(1-((i+.5)*2/h-1)**2)));
      r(x+n,y+i,w-n*2,1,c);
    }
  }
  function plant(x,y,s=1,bloom=false) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    oval(-5,-2,11,3,shade);
    r(-1,-14,2,11,teal);
    for(const [u,v,d] of [[-1,-16,1],[-5,-14,-1],[3,-12,1],[-6,-10,-1],[1,-9,1]]){
      const a=u+(d>0?-2:1);
      r(u,v,4,4,'#25505a'); r(a,v+2,4,3,teal);
      r(u,v,3,2,'#61b877'); r(u,v,2,1,'#b3e985');
    }
    if(bloom)for(let [u,v] of [[-4,-13],[3,-12],[0,-16]]){
      r(u-1,v,3,1,red);r(u,v-1,1,3,red);r(u,v,1,1,gold);
    }
    box(-4,-6,9,6,'#dd7652');r(-4,-5,9,1,gold);r(-2,-4,2,3,'#ffb171');
    ctx.restore();
  }
  function books(x,y,n) {
    const spines=[red,gold,teal,ivory,'#7584c1'];
    for(let i=0;i<n;i++) {
      const h=4+(i*3+n)%4;
      r(x+i*3,y-h,3,h,dark);r(x+i*3,y-h,2,h,spines[(i+n)%5]);
      r(x+i*3,y-h+1,2,1,light);
    }
  }
  function mug(x,y,c) {
    r(x+4,y-4,2,3,ink);r(x+4,y-3,1,1,c);
    r(x,y-5,5,5,ink);r(x+1,y-4,3,3,c);r(x+1,y-4,3,1,'#84454b');
  }
  function lounge(){
    plant(17,54,2);
    // Recessed bookcase and a little framed landscape.
    box(22,6,36,19,edge);r(24,8,32,15,dark);
    books(25,15,7); books(49,15,2);books(40,23,5);
    r(24,15,32,1,top);box(27,16,10,7,'#88ced9');r(28,20,8,2,teal);r(33,17,2,2,gold);
    oval(18,44,47,14,shade);
    box(24,32,34,18,cloth);r(25,49,3,4,ink);r(54,49,3,4,ink);
    for(let x of [26,41]){
      box(x,33,15,9,cloth,dark);box(x,42,15,6,cloth,dark);
      r(x+2,43,11,1,light);r(x+6,37,2,1,shade);
    }
    box(27,37,8,7,gold); r(29,38,2,4,ivory);
    box(47,37,8,7,red);r(49,39,4,1,ivory);
    for(let x of [22,55])box(x,40,5,10,cloth);
    // Reading lamp
    oval(61,49,14,4,shade);r(63,49,10,2,ink);r(67,30,2,19,dark);
    oval(57,18,22,22,'#ffe68f33');
    for(let i=0;i<4;i++)r(64-i,23+2*i,8+i*2,2,gold);
    r(61,30,14,2,ivory);r(65,24,2,6,ivory);
    oval(60,5,16,16,ink);oval(61,6,14,14,ivory);
    for(let i=0;i<4;i++)r(68+[0,5,0,-5][i],13+[-5,0,5,0][i],1,1,edge);
  }
  function meeting(x){
    ctx.save();ctx.translate(x,0);
    box(1,6,38,22,ivory);r(3,26,34,1,mist);r(24,25,5,1,red);
    for(let i=0;i<3;i++){
      const u=5+i*10;
      r(u,10,6,2,[teal,red,steel][i]);r(u,14,5,1,steel);
      r(u,16,3+i,1,mist);r(u+i,19,4,4,[gold,'#f69a80',mint][i]);
    }
    oval(-2,45,43,12,shade);
    for(const u of [0,30]){
      r(u+1,44,2,9,ink);r(u+8,44,2,9,ink);
      box(u,34,11,13,cloth);box(u,44,11,5,cloth);
    }
    box(13,50,14,4,dark);r(18,43,4,9,dark);
    oval(6,37,28,12,ink);oval(7,37,26,11,edge);oval(7,36,26,10,top);
    mug(11,42,red); r(21,39,7,5,ivory);r(22,40,5,1,steel); r(22,42,3,1,steel);
    // Cooler
    box(42,32,13,20,'#b2c2d6');box(43,21,11,13,'#5295d8');
    r(44,23,9,2,'#94ecfb');r(45,24,2,6,light);r(43,33,11,2,ivory);
    r(45,36,7,9,steel);r(46,37,2,2,red);r(49,37,2,2,'#56eefa');r(46,43,5,1,mist);
    box(58,12,18,40,steel);
    for(let i=0;i<6;i++){
      r(60,15+6*i,14,5,ink);
      for(let j=0;j<3;j++)r(61+j*2,16+i*6,1,3,dark);
    }
    ctx.restore();
  }
  function view(w){
    const width=w-164;
    ctx.save();ctx.translate(82,5);
    box(-3,-2,width+6,36,trim);r(0,0,width,31,sky);
    ctx.beginPath();ctx.rect(0,0,width,31);ctx.clip();
    for(let i=0;i<10;i++){
      ctx.globalAlpha=(i+1)/10;r(0,1+i*3,width,3,horizon);
    }
    ctx.globalAlpha=1;
    const night=mode===1||mode===4;
    if(night)for(let i=0;i<width;i+=3)r(i,(i*17)%19,1,1,light);
    oval(12,4,11,11,ivory);
    if(mode===1)oval(15,3,9,9,sky);
    if(mode===4){
      oval(width-50,3,36,36,'#58a1db');oval(width-47,5,34,35,'#4062ab');
      for(let i=0;i<7;i++)r(width-50+i*3,14+i,19,2,'#72daba');
      r(0,26,width,5,dark);
    }else{
      for(let x=0;x<width;x+=6)r(x,14+x*7%11,6,18,night?'#544579':'#98a9d0');
      for(let x=0;x<width;x+=10){
        const y=16+(x*3+7)%13;
        r(x,y,10,16,night?dark:'#657da5');r(x+1,y-2,4,2,night?dark:'#657da5');
        r(x,y,2,16,light);
        for(let i=0;i<4;i++)for(let j=0;j<2;j++)
          r(x+3+j*3,y+2+i*3,2,1,(i+j+x)%3?light:gold);
      }
    }
    for(let x=10;x<width;x+=36)for(let i=0;i<15;i++)r(x-i,2*i,5,2,'#fffdf122');
    ctx.restore();
    for(let x=0;x<=4;x++)r(81+Math.round(x*width/4),4,2,33,dark);
    r(81,12,width+2,1,dark);r(78,36,width+8,3,dark);r(79,36,width+6,1,top);
    plant(88,36,1,true);books(w-101,36,5);
    for(let x of [w/2-24,w/2+24]){
      r(x,2,1,12,ink);
    }
  }
  function desk({x,y},i) {
    ctx.save();ctx.translate(x,y);
    oval(-27,-9,53,12,shade);
    for(let u of [-23,12]){
      box(u,-21,6,18,steel);r(u+1,-16,1,11,mist);r(u-1,-5,9,2,ink);
    }
    box(-25,-26,45,11,edge);
    r(-24,-25,43,7,top);r(-24,-19,43,1,light);
    if(mode===2||mode===4)r(-23,-17,41,1,accent);
    box(-22,-15,11,10,edge);
    for(let j=0;j<2;j++){r(-21,-14+4*j,9,3,top);r(-18,-13+4*j,3,1,dark)}
    r(-20,-24,11,2,ink);r(-16,-28,3,5,dark);
    box(-26,-43,23,16,mode===3?top:steel);r(-24,-41,19,12,ink);
    r(-9,-29,3,1,accent);
    box(-21,-23,14,5,mist);
    for(let j=0;j<6;j++)r(-20+2*j,-22,1,2,steel);
    r(-17,-20,6,1,ivory);
    if(i%3===1)plant(7,-24);
    else mug(5,-24,i%2?gold:ivory);
    // Swivel chair pulled out slightly on the right
    r(7,-9,14,2,dark);r(13,-15,2,8,ink);
    for(let j=0;j<2;j++)r(7+j*11,-7,3,3,ink);
    box(5,-16,18,6,cloth);box(11,-29,12,16,cloth);
    r(13,-26,8,2,light);r(13,-18,8,2,shade);
    ctx.restore();
  }
  function room(w,h,seats){
    box(0,0,w,h,trim);r(3,3,w-6,43,wall);
    for(let x=6;x<w-5;x+=16)r(x,3,1,41,'#201a4014');
    r(3,41,w-6,5,trim);r(3,45,w-6,1,dark);
    r(3,46,w-6,h-51,floor);
    for(let y=47;y<h-5;y+=8){
      if(mode===2||mode===4){
        if((y-47)%16)continue;
        r(3,y,w-6,1,joint);
        for(let x=10;x<w-8;x+=32){r(x,y,1,Math.min(16,h-y-5),joint);r(x+2,y+2,2,1,joint)}
      }else{
        r(3,y,w-6,1,joint);
        for(let x=6+y*23%39;x<w-6;x+=39){
          r(x,y,1,Math.min(8,h-y-5),joint);
          if(x<w-17&&y<h-10)r(x+3,y+4,3+x%9,1,joint);
        }
      }
    }
    r(3,46,w-6,4,shade);r(3,46,3,h-51,shade);r(w-6,46,3,h-51,shade);
    if(mode===0||mode===2||mode===3){
      for(let x=0;x<4;x++)for(let j=0;j<18;j++)
        r(82+Math.floor(x*(w-164)/4)-j,50+2*j,Math.floor((w-164)/4)-2,2,'#fff6b422');
    }
    r(2,h-5,w-4,1,light);r(2,h-2,w-4,1,dark);
    lounge();view(w);meeting(w-83);
    // Fill the margins of sparse rows with furniture, leaving the center aisle open.
    for(let y=104;y<h;y+=64) {
      plant(14,y-10);plant(w-15,y-10,1,true);
      let margin=w/2;
      for(const s of seats)if(Math.abs(s.y-y)<20)margin=Math.min(margin,s.x,w-s.x);
      if(margin<95)continue;
      box(31,y-32,32,25,edge);r(32,y-31,30,6,top);r(33,y-24,28,15,dark);
      books(34,y-17,7);books(42,y-10,6);r(33,y-17,28,1,top);plant(39,y-29);
      // A turntable
      box(46,y-36,15,7,steel);oval(47,y-35,9,5,ink);r(50,y-34,3,2,red);r(58,y-34,1,3,ivory);
      oval(w-71,y-25,44,21,shade);oval(w-69,y-26,40,20,cloth);
      oval(w-66,y-25,34,17,light);oval(w-64,y-24,30,15,cloth);
      plant(w-47,y-17,2);
    }
    seats.forEach(desk);
  }
  function animate(w,seats,t){
    const sec=Math.floor(t*4);
    const now=new Date();
    for(const [a,n] of [[now.getMinutes()/30,5],[(now.getHours()+now.getMinutes()/60)/6,3]]){
      for(let i=0;i<=n;i++)r(68+Math.round(i*Math.sin(a*Math.PI)),13-Math.round(i*Math.cos(a*Math.PI)),1,1,dark);
    }
    r(68,13,1,1,red);
    for(let i=0;i<6;i++){
      r(w-15,16+i*6,2,2,(sec+3*i)%7<2?steel:mint);
      r(w-12,16+i*6,2,2,(sec*3+i)%5<2?gold:steel);
    }
    r(w-38+sec%3,30-sec%7,1,1,ivory);
    for(const x of [w/2-24,w/2+24]){
      for(let i=0;i<4;i++)oval(x-8-i*2,15-i,17+i*4,11+i*5,'#ffec8319');
      box(x-4,13,9,5,cloth);r(x-6,17,13,2,ink);r(x-4,19,9,1,ivory);
    }
    // A calico curled up on the sofa, breathing in its sleep.
    const rise=Math.floor(t*.65)%2;
    oval(34,39-rise,14,6+rise,ink);oval(35,40-rise,12,4+rise,ivory);
    r(42,40-rise,3,2,edge);r(36,37,2,3,ink);r(40,37,2,3,ink);
    box(35,38,8,7,gold);r(37,41,1,1,ink);r(40,41,1,1,ink);
    r(38,42,2,2,ivory);r(42,43,5,1,gold);
    // A passing tram of lights in the distance.
    const u=85+Math.floor(t*7)%(w-176);
    if((u-81)%((w-164)/4)>4)r(u,8,2,1,ivory);
    seats.forEach(({x,y,activity},i)=>{
      const tick=Math.floor(t*3+i*1.5);
      if(['idle','sleep','wait','offline','cancel','goodbye'].includes(activity)){
        r(x-23,y-32,3,1,activity==='offline'?red:steel);
      }else if(['pass','done','fail','error'].includes(activity)){
        const ok=activity==='pass'||activity==='done';
        for(let j=0;j<7;j++){
          if(ok)r(x-23+j,y-36+(j<2?j:4-j),2,2,mint);
          else {r(x-23+j,y-39+j,2,2,red);r(x-23+j,y-33-j,2,2,red)}
        }
      }else if(['read','review','search','web','plan','notes'].includes(activity)){
        r(x-23,y-40,10,10,ivory);
        for(let j=0;j<4;j++)r(x-22,y-39+j*2,8-j%3,1,j===tick%4?teal:mist);
      }else if(['test','debug','build','install'].includes(activity)){
        for(let j=0;j<3;j++){
          const color=j===tick%3?gold:steel;
          r(x-23,y-40+j*3,2,2,color);r(x-20,y-40+j*3,6,1,color);
        }
        r(x-23+tick%8,y-31,3,1,accent);
      }else if(activity==='terminal'||activity==='git'||mode===3) {
        r(x-23,y-40,1,3,accent);r(x-22,y-39,1,1,accent);
        r(x-20,y-40,4+tick%9,1,accent);
        r(x-20,y-37,10,1,accent);
        if(tick%2)r(x-23,y-34,3,2,accent);
      }else if(['audio','paint','model'].includes(activity)){
        for(let j=0;j<7;j++){
          const n=Math.round(4+3*Math.sin(j+tick*.6));r(x-23+2*j,y-30-n,1,n,j%3?accent:gold);
        }
      }else{
        for(let j=0;j<5;j++){
          const indent=(i+j)%3;
          const len=3+(j===4?tick:j*7+i)%6;
          r(x-23+indent,y-40+2*j,len,1,j%2?mist:accent);
          if(j<4)r(x-22+indent+len,y-40+2*j,3,1,j===2?gold:red);
          else if(tick%2)r(x-22+indent+len,y-32,1,2,ivory);
        }
      }
      if(i%3!==1)for(let k=0;k<3;k++){
        const step=(sec+2*k+i)%8;
        r(x+7+Math.round(Math.sin(step)),y-30-step,1,1,step>4?light:'#fff4daaa');
      }
    });
  }
  // Rasterize the furniture once. Only small animated marks change per frame.
  let bitmap,key;
  function draw(context,w,h,seats,t,theme=0){
    mode=colors[theme]?Number(theme):0;
    [wall,trim,floor,joint,top,edge,cloth,accent,sky,horizon]=colors[mode];
    const next=[w,h,mode,...seats.map(s=>s.x+':'+s.y)].join(',');
    if(next!==key){
      if(!bitmap)bitmap=document.createElement('canvas');
      bitmap.width=w;bitmap.height=h;ctx=bitmap.getContext('2d');
      room(w,h,seats);
      key=next;
    }
    ctx=context;ctx.drawImage(bitmap,0,0);ctx.save();
    animate(w,seats,t);ctx.restore();ctx=null;
  }
  window.Office={draw,themes};
})();
