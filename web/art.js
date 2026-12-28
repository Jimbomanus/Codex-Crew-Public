/* Codex Crew • editable native-pixel puppet. Local grid 32×40, shoe line y=40.
 * Geometry is painted back-to-front. Only integral destination pixels reach Canvas.
 * The mini rig snaps shared edges but has hand-sized face and keyframe corrections. */
(function () {
  'use strict';
  const actions = ('idle blink watch stretch adjust tap sit think pace notes read write edit terminal search web debug test pass fail build install git paint model audio plan review delegate wait approval compact limit offline error done cancel sleep wake walk wave carry land snack pet photo give receive highfive concern goodbye coffee yawn clean water juggle book stretchBand mail inspect').split(' ');
  const wardrobe = {
    hat: ['None','Beanie','Ball cap','Wizard','Hard hat','Crown','Beret','Sprout','Cowboy','Sailor','Bunny','Top hat','Pom-pom'],
    hair: ['Circuit hood','Side sweep','Tidy bob','Waves','Spikes','Twin buns','Copper curls','Ponytail','Silver crop','Center part','Pixie'],
    outfit: ['Hoodie','Lab coat','Suit','Pajamas','Overalls','Sweater','Bomber','Artist apron','Varsity','Sailor','Raincoat','Parka'],
    glasses: ['None','Round','Square','Shades','Half moon','Monocle','Goggles','Cat eye','Rimless'],
    phones: ['None','Studio','Earbuds','Kitten','Comms','Vinyl','Antenna','Neon','Wing'],
    extra: ['None','Scarf','Backpack','Cape','Tool belt','Bow tie','Satchel','Badge','Neckerchief','Wings','Lanyard'],
    palette: ['Seafoam','Apricot','Iris','Bluebell','Peony','Honey','Lagoon','Lime','Lilac','Sky','Tangerine','Ice'],
    face: ['Sunny','Focused','Dreamy','Curious','Freckles','Daring']
  };
  const colors = ['#67edc0','#ffab76','#a79aff','#719bff','#ff829e','#ffda66','#20dacc','#bce868','#e897fc','#6ad9ff','#ff845d','#b3dcf9'];
  const shades = ['#259888','#b65846','#6853be','#435bc0','#bd4268','#c78032','#14898e','#609640','#a057bd','#288cbd','#c34642','#617fa8'];
  const K='#191c32', B='#303656', M='#4c567c', H='#7b8db9', I='#bcc7e5', W='#fffdf2', P='#ffe3c3', T='#ea987d', R='#fc6479', Y='#ffd768', G='#67edc0', C='#6bceff', V='#ac9bfe';
  const hairs = [[B,M,H],['#72405c','#af5663','#ff9e7d'],['#39336b','#664ea4','#ae8fe5'],['#815044','#cf7651','#ffd17a'],['#254e73','#267d95','#61dbc8'],['#533761','#994b88','#fe8fbc'],['#8e3846','#df6549','#ffb76a'],['#373358','#514775','#857db1'],['#7985ad','#afbfe1','#fffdf3'],['#7c4c48','#ad714d','#ecb574'],['#39447e','#586ada','#83bbff']];
  function defaults(seed=0,small=false) {
    let n=seed>>>0;
    function roll(m) {
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      return (n>>>8)%m;
    }
    const s={hat:0,hair:0,outfit:0,glasses:0,phones:0,extra:0,palette:0,face:0};
    if(small){
      s.hair=1+roll(10); s.outfit=roll(12); s.palette=roll(12); s.face=roll(6);
      switch(roll(4)){
        case 0:s.hat=1+roll(12);break;
        case 1:s.phones=1+roll(8);break;
        case 2:s.glasses=1+roll(8);break;
        case 3:s.extra=1+roll(10);break;
      }
    }
    return s;
  }
  const round=Math.round, sin=Math.sin, floor=Math.floor, PI=Math.PI;
  function draw(ctx,x,y,o={}) {
    const {small=false,seed=0,action:a='idle',faceDir=1,blink=false,layers={}}=o;
    const s=defaults(seed,small);
    if(o.style) for(const key in s) {
      const n=o.style[key];
      if(Number.isInteger(n) && wardrobe[key][n]) s[key]=n;
    }
    const gear=layers.gear!==false, tools=layers.tools!==false, body=layers.body!==false, fx=layers.fx!==false;
    const A=colors[s.palette], D=shades[s.palette];
    const hair=s.hair, [lo,mid,hi]=hairs[hair], hat=gear?(a==='build'?4:s.hat):0,
          phones=gear?(a==='audio'?(s.phones||1):s.phones):0,
          glasses=gear?(a==='review'?(s.glasses||1):s.glasses):0, extra=gear?s.extra:0;
    const t=Math.max(0,o.t||0), f=floor(t*12), phase=(seed%13)*.47;
    const wave=(rate,offset=0)=>sin(t*rate+offset);
    const loop=(frames,offset=0)=>frames[(f+offset)%frames.length];
    const seq=frames=>frames[Math.min(f,frames.length-1)];
    const k=small?.65:1, snap=v=>round(v*k);
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(faceDir<0?-1:1,1);
    let dx=0,dy=0,last;
    function r(x,y,w,h,c) {
      if(w<=0||h<=0)return;
      if(c!==last){last=c;ctx.fillStyle=c}
      x+=dx;y+=dy-40;
      if(small) {
        const X=snap(x), Z=snap(y);
        ctx.fillRect(X,Z,Math.max(1,snap(x+w)-X),Math.max(1,snap(y+h)-Z));
      } else ctx.fillRect(x,y,w,h);
    }
    const dot=(x,y,c)=>r(x,y,1,1,c);
    function line(x,y,u,v,c,w=1){
      let len=Math.max(Math.abs(u-x),Math.abs(v-y));
      if(!len)return r(x,y,w,w,c);
      for(let i=0;i<=len;i++)r(x+round(i*(u-x)/len),y+round(i*(v-y)/len),w,w,c);
    }
    // Pixel chamfers, specified by inset per scanline from the cap.
    function shape(x,y,w,h,c,edges=[1]){
      const n=edges.length;
      for(let i=0;i<n;i++){
        const d=edges[i];
        r(x+d,y+i,w-2*d,1,c);r(x+d,y+h-i-1,w-2*d,1,c);
      }
      r(x,y+n,w,h-2*n,c);
    }
    function box(x,y,w,h,c,b=K){
      shape(x,y,w,h,b);r(x+1,y+1,w-2,h-2,c);
    }
    function icon(x,y,rows,pal){
      rows.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(pal[row[i]])dot(x+i,y+j,pal[row[i]])});
    }
    function star(x,y,c,size=1){
      r(x-size,y,size*2+1,1,c);r(x,y-size,1,size*2+1,c);dot(x,y,W);
    }
    const step=['walk','pace'].includes(a);
    const sitting=['sit','sleep','limit'].includes(a)||a==='wait'&&t>1;
    const stretch=a==='stretch'&&t<1.3||a==='wake'&&t<.85;
    const happy=['pass','done','highfive','pet','photo','snack'].includes(a);
    const worried=['fail','concern','error','offline','limit'].includes(a);
    const keying=['write','terminal','wake'].includes(a);
    const reading=['read','notes','test','review','edit','plan','search','debug','paint','watch','model'].includes(a);
    const command=f%36, typing=a==='terminal'?command<11:(f+seed%9)%41<31;
    const turn=f%(38+seed%9), scan=Math.min(7,floor(turn/4));
    const gaze=a==='read'?(scan<4?-1:1):floor(f/4)%3-1;
    const stepFrame=floor(t*[10,12,14][seed%3])%8;
    const stride=[0,2,3,2,0,-1,-2,-1][stepFrame], bob=[-1,-1,0,0,-1,-1,0,0][stepFrame];
    let by=0,bx=0,hx=0,hy=0;
    if(step) by=bob;
    if(sitting) by=seq([0,1,2,4,3]);
    if(stretch) by=seq([0,1,0,-1,-2,-2,-2,-1,-1,0]);
    if(a==='land') by=seq([0,2,4,3,1,-1,0]);
    if(a==='carry') by=round(wave(5));
    if(a==='pass'||a==='done') by=seq([0,1,2,2,0,-3,-5,-6,-6,-5,-3,0,2,1,0]);
    if(a==='highfive') by=seq([0,1,2,-1,-3,-3,-2,0,1,0]);
    if(a==='audio') by=loop([0,0,1,1,0,-1]);
    if(a==='pet')by=seq([0,1,2,2,1,0]);
    if(a==='fail'||a==='error')by=seq([0,-2,-2,-1,1,1,0]);
    if(a==='pace')hx=1;
    if(a==='think')hx=wave(1.7)>0?1:0;
    if(a==='sleep')hy=2;
    if(a==='yawn'){hy=round(wave(5));hx=-1}
    if(a==='done'&&f>17&&f<20)hy=1;
    if(a==='wake')hy=seq([3,3,2,1,0,-1,0]);
    const breath=wave(2.6,phase)>.26?-1:0;
    if(!step && !by)hy+=breath;
    if(keying){
      if(!typing){hx=1;hy--; }
      else if(f%12>8)hy++;
    }
    if(a==='read'){hx=gaze;if(turn>31)hy--}
    if(a==='test')hy+=floor(f/10)%3-1;
    if(reading&&f%36>27)hy++;
    const armColor=[B,W,B,V,D,A,M,P,B,W,A,D][s.outfit], armShade=[M,I,M,I,B,D,H,T,D,I,Y,A][s.outfit];
    const feetY=Math.min(by,0);
    function shoe(d) {
      let lift=step?(d<0?[0,1,2,1,0,0,0,0]:[0,0,0,0,0,1,2,1])[stepFrame]:0;
      if(a==='tap'&&d>0)lift=loop([0,1,2,1,0,0,0,0]);
      if(a==='carry')lift=round(2+2*d*wave(9));
      if(sitting)lift=2+round(wave(4,d*1.4));
      const xx=d*(4+(step?stride:0))+(sitting?2:0), yy=40+feetY-lift;
      line(d*4-2,31+by,xx-2,yy-5,K,5);
      r(xx-1,yy-6,3,4,M);
      shape(xx-3,yy-5,8,5,K);r(xx-2,yy-4,4,2,B);r(xx+1,yy-3,3,1,H);
      r(xx-2,yy-2,6,1,I);r(xx-2,yy-3,2,1,A);
    }
    if(body){
      if(sitting){box(-10,26,6,12,M);box(-10,34,19,4,H);r(-8,37,2,3,K);r(5,37,2,3,K)}
      shoe(-1);shoe(1);
    }
    dx=bx;dy=by;
    if(gear) backGear();
    if(body) {
      shape(-9,21,18,14,K,[3,1]);shape(-8,22,16,12,armColor,[3,1]);
      r(-7,32,14,2,armShade);r(-7,26,2,6,armShade);
      outfit();
    }
    // Grip positions are in torso space. Props, cuffs and hand animation share them.
    let left=[-10,31],right=[10,31];
    if(step){left=[-9+stride,30+round(stride/2)];right=[9-stride,30-round(stride/2)]}
    if(a==='carry'){left=[-11,28+round(wave(8)*3)];right=[11,28-round(wave(8)*3)]}
    if(stretch||a==='done'||a==='photo'){left=[-14,17+round(wave(4))];right=[14,17+round(wave(4))]}
    if(['wave','goodbye','approval'].includes(a))right=[14+round(wave(13)*2),19+round(wave(6))];
    if(a==='highfive')right=[seq([10,11,13,16,18,18,17,14,12,10]),seq([31,29,25,20,17,17,19,22,26,31])];
    if(a==='adjust'){left=[-7,25+round(wave(9))];right=[7,25+round(wave(9))]}
    if(a==='watch'){left=[-3,28];right=[3,27+round(wave(8))]}
    if(a==='think'||a==='pace'||a==='concern')right=[4,23+round(wave(3))];
    if(sitting){left=[-5,30];right=[5,30]}
    if(a==='done'&&f>18){left=[-11,29];right=[11,29]}
    if(a==='pass')right=[13,23];
    pose();
    function arm(d,[u,v]){
      line(d*7-3,24,u-3,v-3,K,6);
      line(d*7-2,25,u-2,v-2,armColor,4);
      line(d*7-2,25,u-2,v-2,armShade,1);
      r(u-2,v+(v>26?-3:1),4,2,A);
    }
    function hand([u,v],d){
      shape(u-3,v-3,6,6,K);shape(u-2,v-2,4,4,P);if(!small){r(u-1,v-2,2,1,W);r(u-1,v+1,2,1,T)}
      if(v<24 && a!=='think')r(u-(d>0?2:-1),v,1,1,T);
    }
    if(body){arm(-1,left);arm(1,right)}
    dx+=hx;dy+=hy;
    if(body)head();
    if(gear) headGear();
    dx=bx;dy=by;
    if(tools) props();
    if(body){hand(left,-1);hand(right,1)}
    if(tools)foreground();
    if(fx)effects();
    ctx.restore();
    function head(){
      // Hood shell, temple bevels and recessed porcelain display.
      shape(-14,1,28,24,K,[8,5,3,2,1,1]);
      shape(-13,2,26,22,lo,[7,4,2,1,1]);
      shape(-13,2,26,19,mid,[7,4,2,1,1]);
      shape(-12,4,24,17,lo,[5,3,1,1]);
      r(-8,4,4,1,hi);r(-10,5,2,1,hi);
      shape(-11,8,23,15,K,[5,2,1]);shape(-10,9,21,13,I,[4,2,1]);
      shape(-9,10,20,11,W,[3,1]);
      hairShape();
      for(const d of [-1,1]){
        box(d===1?11:-15,12,4,8,lo);r(d===1?12:-14,13,2,5,mid);
        r(d===1?12:-14,14,2,3,A);
      }
      if(!hair){
        r(-5,5,8,3,K);r(-4,6,5,1,D);r(-4,6,3,1,A);dot(1,6,f%18<14?W:A);
        line(-5,3,-7,1,K,2);shape(-11,-1,6,4,K);r(-10,0,4,2,A);dot(-9,0,W);r(-3,1,7,1,H);
      }
      eyes();
    }
    function eyes(){
      if(small){
        const look=reading?gaze:(o.look||0)*faceDir;
        const shut=blink||a==='blink'&&f<2||a==='sleep'||a==='yawn'||a==='pet'||a==='wake'&&f<3;
        const put=(x,y,w,h,c)=>{
          if(last!==c){last=c;ctx.fillStyle=c}
          ctx.fillRect(x+snap(dx),y+snap(dy-40),w,h);
        };
        for(const d of [-1,1]){
          const u=d*3+look,v=reading||keying?9:8;
          put(d<0?-5:4,11,2,1,'#ffb2a1');
          if(shut)put(u,10,2,1,K);
          else if(happy||stretch){put(u,9,2,1,K);put(u+(d>0?1:0),10,1,1,K)}
          else {
            put(u,v,2,3,K);put(u+1,v+2,1,1,D);put(u,v,1,1,W);
            if(worried||s.face===3&&d===1)put(u,v-1,2,1,K);
            if(s.face===5||s.face===1)put(u+(d<0?1:-1),v,2,1,K);
          }
        }
        if(worried||a==='sleep'||a==='yawn')put(0,11,2,2,K);
        else if(happy){put(-1,11,3,1,K);put(0,12,1,1,R)}
        else {put(0,12,1,1,K);if(!keying&&s.face!==1){put(-1,11,1,1,K);put(1,11,1,1,K)}}
        return;
      }
      const glance=reading?gaze:(o.look||0)*faceDir;
      const vertical=reading||keying?1:(a==='think'||a==='approval'?-1:0);
      const shut=blink||a==='blink'&&f<2||a==='sleep'||a==='yawn'||a==='pet'||a==='wake'&&f<3;
      for(const d of [-1,1]){
        const u=(d<0?-5:5)+glance, v=13+vertical;
        r(d<0?-8:7,17,3,2,'#ffb2a1');
        if(s.face===4){dot(d<0?-8:7,17,T);dot(d<0?-6:9,18,T)}
        if(shut){r(u-1,16,4,1,K);if(a==='sleep')r(u,17,2,1,K)}
        else if(happy||stretch){r(u-1,15,4,1,K);r(u,14,2,1,K);r(u-1,16,1,1,K);dot(u+2,16,K)}
        else {
          const h=worried?5:s.face===2?3:4;
          shape(u-1,v,small?4:3,h,K,[0]);r(u,v+h-1,2,1,D);
          dot(u-1,v,K);dot(u,v,W);
          if(worried||s.face===3&&d===1)line(u-1,v-(d>0?2:1),u+2,v-(d>0?1:2),K);
          if(s.face===1||s.face===5)line(u-1,v-(d>0?1:2),u+2,v-(d>0?2:1),K);
        }
      }
      if(worried||a==='sleep'||a==='yawn')shape(0,18,3,3,K);
      else if(happy){r(-1,17,4,2,K);r(0,19,2,1,R)}
      else if(s.face===1||a==='think'||keying)r(0,18,2,1,K);
      else {dot(-1,17,K);dot(2,17,K);r(0,18,2,1,K)}
    }
    // Hairstyles share a crown and can be layered under any hat.
    function hairShape(){
      if(!hair)return;
      shape(-12,2,24,7,mid,[6,3,1]);
      function bang(x,y,n,h){
        shape(x,y,n,h,lo,[1]);shape(x,y-1,n-1,h,mid,[1]);r(x+1,y+1,Math.max(1,n-3),1,hi);
      }
      switch(hair){
        case 1:
          bang(-11,6,6,8);bang(-7,4,8,7);bang(-2,3,7,6);bang(7,6,5,6);
          line(1,3,-4,1,lo,2);r(-3,2,5,2,mid);break;
        case 2:
          for(let j=-10;j<9;j+=5)bang(j,6,6,5);
          for(const j of [-12,9])r(j,8,3,8,mid);break;
        case 3:
          bang(-12,5,7,9);bang(-8,2,8,9);bang(-2,1,8,8);bang(5,5,7,7);
          line(-1,4,5,2,hi);break;
        case 4: case 10:
          for(let j=-9;j<=6;j+=5){
            const y=hair===4?-2+(j+9)%4:0+(j+9)%3;
            line(j,y,j+3,4,K,4);line(j+1,y+1,j+4,4,mid,2);dot(j+1,y+1,hi);
          }
          bang(hair===4?-9:2,5,6,6);bang(hair===4?-6:6,4,7,5);break;
        case 5: case 7:
          for(const j of hair===5?[-15,7]:[-16]){
            const yy=-1+round(wave(5));
            shape(j,yy,9,10,K,[3,1]);shape(j+1,yy+1,7,8,mid,[2,1]);
            r(j+2,yy+2,3,1,hi);r(j+2,yy+7,5,2,A);
            if(hair===7){box(j-1,yy+9,6,7,mid);r(j,yy+10,1,3,hi)}
          }
          bang(-9,6,7,5);bang(-4,5,7,5);bang(5,6,6,6);break;
        case 6:
          for(let j=-12;j<=7;j+=4){
            bang(j,2+(j+8)%3,7,6);bang(j-1,6+(j+9)%2,6,5);
          }break;
        case 8:bang(-10,6,8,4);bang(5,6,6,5);r(-6,4,10,1,hi);break;
        case 9:
          for(let j=0;j<4;j++){bang(-5-j*2,4+j,5,5);bang(1+j*2,4+j,5,5)}break;
      }
    }
    function headGear(){
      if(phones && phones!==2){
        shape(-12,0,24,6,K,[6,3]);shape(-11,1,22,5,M,[6,2]);r(-6,1,12,1,A);
      }
      switch(hat){
        case 1:case 12:
          shape(-13,-3,26,12,K,[7,4,2,1]);shape(-12,-2,24,11,D,[6,3,1]);
          shape(-11,-2,20,9,A,[6,3,1]);box(-14,4,28,5,A);
          for(let j=-12;j<12;j+=3)r(j,5,1,3,D);
          r(4,5,5,3,W);r(5,6,3,1,D);
          if(hat===12){shape(-9,-7,8,7,K,[2,1]);shape(-8,-6,6,5,W);r(-7,-3,4,1,I)}
          break;
        case 2:
          shape(-13,-2,26,11,K,[6,3,1]);shape(-12,-1,24,9,D,[5,2,1]);shape(-5,-1,17,9,A,[4,2,1]);
          r(-2,-3,5,2,K);box(-5,5,23,4,D);r(-3,6,18,1,A);
          r(1,1,4,3,W);dot(2,2,D);break;
        case 3:
          for(let j=0;j<11;j++){
            const l=-6-Math.floor(j*.5), w=4+j*2;
            r(l,-9+j,w,2,K);r(l+1,-8+j,w-2,1,M);
          }
          line(-5,-8,-10,-6,K,2);r(-10,-5,2,2,Y);
          r(-9,1,19,4,D);box(-16,4,32,4,B);r(-13,5,24,1,V);box(-2,1,5,5,Y);star(0,-2,Y);
          break;
        case 4:
          shape(-13,-2,26,11,K,[7,4,2,1]);shape(-12,-1,24,9,'#e28d31',[6,3,1]);
          shape(-11,-1,20,8,Y,[6,2,1]);box(-3,-3,6,10,Y);r(-2,-2,1,7,W);
          box(-14,5,30,4,Y);r(-12,6,24,1,W);break;
        case 5:
          for(const j of [-8,-1,6]){box(j,-5,4,7,Y);dot(j+1,-4,W)}
          box(-8,-1,18,6,Y);r(-7,3,16,1,'#e28d31');shape(-1,0,4,4,R);dot(0,1,W);break;
        case 6:
          r(-6,-4,3,4,K);shape(-14,-2,25,9,K,[5,2,1]);shape(-13,-1,23,7,D,[4,1]);
          shape(-12,-1,19,5,A,[4,1]);r(-9,0,6,1,W);star(6,3,Y);break;
        case 7:
          line(0,2,round(wave(4)),-5,K,2);
          shape(-7,-7,8,5,K);shape(-6,-6,6,3,G);shape(2,-9,7,6,K);shape(3,-8,5,4,'#a5e360');dot(5,-7,W);break;
        case 8:
          box(-9,-4,19,11,'#aa6549');r(-7,-3,5,1,P);r(-8,2,17,3,D);
          box(-16,5,32,4,'#dc9e62');box(-17,2,5,6,'#dc9e62');box(12,2,5,6,'#dc9e62');break;
        case 9:
          shape(-12,-3,24,10,K,[5,2,1]);shape(-11,-2,22,8,W,[4,1]);box(-12,2,24,5,C);
          r(-9,3,18,1,W);box(-2,0,5,5,Y);break;
        case 10:
          for(const j of [-8,3]){
            const e=j===3?round(wave(5)):0;
            shape(j,-9+e,6,14,K,[2,1]);shape(j+1,-8+e,4,12,W);r(j+2,-6+e,2,8,T);
          }break;
        case 11:
          box(-8,-8,17,15,B);r(-6,-6,2,9,M);r(-7,1,15,3,A);box(-12,4,24,4,B);r(-10,5,19,1,H);break;
      }
      if(phones){
        for(const d of [-1,1]){
          const j=d<0?-17:11;
          if(phones===2){box(j+1,13,4,7,W);dot(j+2,14,D);continue}
          if(phones===3){
            for(let n=0;n<8;n++){r(d*12-(d>0?n:0),n-4,n+2,1,K);if(n>1)r(d*12-(d>0?n-1:-1),n-4,n-1,1,A)}
          }
          if(phones===6){r(j+2,3,2,11,K);box(j,1,5,5,A)}
          if(phones===8){line(j+2,14,j+4*d,8,K,4);line(j+3,14,j+4*d+1,9,W,2)}
          shape(j,10,7,12,K,[2,1]);shape(j+1,11,5,10,phones===5?B:D);r(j+2,12,3,7,A);
          if(phones===5||phones===7){shape(j+1,13,5,5,K);dot(j+3,15,A)}
          else r(j+2,12,1,4,W);
        }
        if(phones===4){line(14,19,9,22,K,2);box(5,20,6,4,M)}
      }
      if(glasses){
        const rim=glasses===8?H:glasses===6?D:K;
        for(const j of glasses===5?[1]:[-9,1]){
          const left=j===-9, top=glasses===4?15:12;
          if(glasses===3){shape(j,12,9,6,K);r(j+1,13,6,1,M);line(j+2,15,j+4,13,I);continue}
          if(glasses!==4)r(j+1,11,7,1,rim);
          const cut=glasses===1||glasses===5?1:0;
          r(j+1+cut,18,7-cut*2,1,rim);r(j,top+cut,1,6-(top-12)-cut*2,rim);r(j+8,top+cut,1,6-(top-12)-cut*2,rim);
          if(cut)for(const u of [j+1,j+7]){dot(u,12,rim);dot(u,17,rim)}
          if(glasses===7)r(left?j-1:j+7,10,3,3,rim);
          if(glasses===6)r(j+1,12,6,1,C);
          if(glasses===5)line(9,17,9,22,Y);
        }
        if(glasses!==5)r(-1,13,3,1,rim);
      }
    }
    function backGear(){
      switch(extra){
        case 2:box(-15,20,11,14,D);box(-15,26,8,7,A);r(-12,27,3,1,W);break;
        case 3:
          for(let j=0;j<Math.min(13,16-by);j++){
            const u=-8-round(j*.57)+round(wave(4,j*.35));
            r(u,23+j,16,2,K);r(u+1,23+j,14,1,j===11?A:D);
          }break;
        case 6:box(-13,27,12,9,'#95584a');box(-13,27,12,5,'#c68653');r(-10,30,3,2,Y);break;
        case 9:
          for(let d of [-1,1])for(let j=0;j<3;j++){
            const u=d*(15-j),v=22+j*3+round(wave(6));
            line(d*9,26+j,u,v,K,4);line(d*9+1,27+j,u+1,v+1,W,2);
          }break;
      }
    }
    function outfit(){
      switch(s.outfit){
        case 0:
          shape(-9,22,18,5,K);shape(-8,23,16,3,M);
          r(-4,25,1,4,A);r(4,25,1,5,A);
          r(-4,30,9,2,K);r(-3,30,7,1,M);r(0,26,1,8,H);
          r(5,27,2,2,A);dot(5,27,W);break;
        case 1: case 2:
          r(-3,24,7,9,s.outfit===1?B:W);line(-5,24,0,32,H);line(5,24,0,32,H);
          r(0,25,2,5,A);r(-6,28,3,3,D);r(-6,28,3,1,A);dot(3,31,K);break;
        case 3:
          r(0,24,1,10,W);for(const j of [26,29,32])dot(1,j,K);
          for(let j=-6;j<=4;j+=4)star(j,28+j%3,Y);break;
        case 4:
          r(-6,25,13,6,W);for(const j of [-5,4]){r(j,24,2,9,D);r(j,27,2,2,Y)}
          r(-5,29,11,4,D);r(-2,29,5,2,A);break;
        case 5:for(const j of [25,29,33])r(-7,j,14,2,W);break;
        case 6:case 8:
          r(-5,23,10,11,s.outfit===8?D:M);r(0,25,1,9,W);r(-7,32,14,1,A);
          r(3,26,3,3,A);dot(4,27,W);r(-5,29,3,1,B);break;
        case 7:
          r(-5,24,11,10,A);r(-3,28,7,4,D);r(-2,27,2,3,R);r(1,26,1,4,Y);dot(4,31,W);break;
        case 9:
          for(const d of [-1,1]){line(d*6,24,0,28,B,2);line(d*6,26,0,30,C)}
          r(-1,27,3,6,R);break;
        case 10:
          r(-7,31,14,2,Y);r(0,25,1,9,D);
          for(const j of [27,30]){r(-3,j,2,1,K);r(2,j,2,1,K)}break;
        case 11:
          for(const j of [27,30,33])r(-7,j,14,1,A);
          r(0,24,2,10,W);shape(-9,22,18,5,P);break;
      }
      switch(extra){
        case 1:box(-10,22,20,6,A);r(-7,26,5,6,D);r(-7,30,5,1,A);break;
        case 4:r(-8,29,16,4,K);box(-3,28,6,6,Y);r(-6,29,3,4,T);r(4,29,3,4,T);break;
        case 5:box(-5,24,5,5,A);box(1,24,5,5,A);r(-1,25,3,3,D);break;
        case 6:line(5,24,-7,32,'#c68653',2);break;
        case 7:box(1,25,5,6,W);r(2,26,3,2,A);dot(3,29,B);break;
        case 8:for(let j=0;j<5;j++)r(-6+j,24+j,12-2*j,1,j===4?D:A);break;
        case 10:line(-4,23,0,30,A);line(5,23,0,30,A);box(-2,28,6,6,W);r(-1,29,4,2,A);break;
      }
    }
    // Grip keyframes. Richer motions cycle at different periods to avoid a single
    // synchronous loop when a whole row is working on the same kind of task.
    function pose(){
      const rock=round(wave(5)), write=floor(f/3)%4;
      if(keying){
        left=[-7,31-loop([0,2,1,0,1,0,0])];right=[-1,31-loop([1,0,2,0,0])];
        if(!typing){left=[-8,32];right=[-2,30];}
        if(a==='terminal'&&command>=9&&command<14)right=[0,[29,27,28,32,31][command-9]];
      }
      switch(a){
        case 'read':left=[-9,31];right=turn<31?[9,31]:[Math.max(1,9-2*(turn-31)),27];break;
        case 'test':left=[-8,32];right=[5+loop([0,1,2,3,4,5,6,6,3,1]),21+3*(floor(f/10)%3)+rock];break;
        case 'review':case 'edit':case 'notes':case 'fail':
          left=[-8,32];right=[6+write,27+rock];break;
        case 'search':left=[-8,31];right=[10+round(3*wave(4)),28+rock];break;
        case 'web':left=[-6,32];right=[13,27+round(wave(4)*3)];break;
        case 'debug':left=[-9,31];right=[9+round(3*wave(4)),29+round(wave(6)*2)];break;
        case 'build':left=[-7,29];right=[loop([10,12,13,12,10,7,6,6,7,8,9]),loop([24,22,20,19,21,24,27,27,26,26,25])];break;
        case 'compact':case 'install':left=[-9,31];right=[9,27+round(wave(5)*3)];break;
        case 'git':left=[-8,32];right=[9,29+loop([0,0,0,-1,-3,-5,-5,-5,-4,-1])];break;
        case 'paint':case 'plan':case 'model':
          left=[-8,31];right=[6+round(wave(3)*3),29+round(wave(6)*2)];break;
        case 'audio':left=[-13,17];right=[7,29+rock];break;
        case 'delegate':left=[-8,31];right=[seq([6,8,10,12,14,15,16,16,16,14,12,11,10]),26];break;
        case 'give':right=[seq([7,10,12,14,15,16,16,16,16,16,14,12]),25];break;
        case 'receive':right=[seq([10,12,14,16,18,18,18,18,18,18,18,17,14,10,8,7]),27];break;
        case 'wait':case 'coffee':left=[-6,30];right=[8,27+round(wave(2.5)*3)];break;
        case 'approval':left=[-13,26];break;
        case 'limit':left=[-13,28];break;
        case 'offline':left=[-6,30];right=[6,30];break;
        case 'error':right=[13,18+round(wave(9))];break;
        case 'cancel':left=[-6,31];right=[8,seq([24,26,28,30,31,32])];break;
        case 'sleep':left=[-8,26];right=[9,26];break;
        case 'snack':right=[7,25+round(4*wave(5))];break;
        case 'photo':left=[-12,22];right=[12,22];break;
        case 'stretch':if(t>1.3){left=[-10,30];right=[10,30]}break;
        case 'goodbye':left=[-11,28];break;
        case 'yawn':right=[3,21+rock];break;
        case 'clean':left=[-5,28];right=[10+round(wave(6)*5),28];break;
        case 'water':right=[9,25+rock];break;
        case 'juggle':left=[-10,27+rock*2];right=[10,27-rock*2];break;
        case 'book':left=[-10,30];right=[9,30];break;
        case 'stretchBand':left=[-11-round(3*wave(5)),29];right=[11+round(3*wave(5)),29];break;
        case 'mail':left=[-8,31];right=[8,31];break;
        case 'inspect':left=[-6,30];right=[10,27+rock];break;
      }
    }
    function page(x,y,w=14,h=14,ink=H){
      box(x,y,w,h,W);r(x+1,y+h-2,w-2,1,I);
      r(x+w-4,y+1,3,3,I);dot(x+w-2,y+1,K);
      for(let j=3;j<h-3;j+=3)r(x+3,y+j,w-7+(j%2?0:1),1,ink);
    }
    function check(x,y,c){line(x,y+3,x+2,y+5,c,2);line(x+2,y+5,x+7,y,c,2)}
    function glass(x,y){
      line(x+3,y+3,x+8,y+8,K,3);line(x+4,y+4,x+8,y+8,D);
      shape(x-6,y-6,13,13,K,[4,2,1,1]);shape(x-5,y-5,11,11,H,[3,1,1]);
      shape(x-4,y-4,9,9,C,[2,1]);r(x-2,y-3,4,1,W);r(x-3,y-2,1,3,W);
      r(x-1,y+1,4,1,'#329ad0');dot(x+2,y+2,W);
    }
    function pencil(x,y,c){
      line(x,y,x+8,y-8,K,3);line(x+1,y+1,x+9,y-7,c,1);
      r(x+7,y-7,3,2,T);dot(x,y+2,K);dot(x+1,y+1,P);
    }
    function laptop(open,terminal){
      box(-11,32,26,4,M);r(-9,33,12,1,I);
      for(let j=-8;j<3;j+=3)dot(j,33,K);
      const n=Math.max(2,open),y=35-n;
      box(1,y,19,n,H);
      if(n<6)return;
      r(2,y+1,17,1,I);r(3,y+2,15,n-3,K);
      if(n<10)return;
      if(terminal){
        icon(4,y+3,['100','010','100'],{'1':G});
        r(8,y+4,Math.min(9,1+command),1,W);if(command<9)dot(9+command,y+4,A);
        for(let i=0;i<3;i++)if(command>12+i*5)r(4,y+7+i*2,4+(floor(f/36)+i*4)%9,1,i===2?C:H);
      }else{
        const chars=floor((f+seed%9)/41)*31+Math.min(31,(f+seed%9)%41);
        const scroll=floor(chars/9);
        for(let j=0;j<5;j++){
          const i=(scroll+j)%7,indent=i%3*2,len=j===4?1+chars%9:4+(i*3)%6;
          r(4+indent,y+3+j*2,len,1,[C,V,Y,A,C,R,G][i]);if(j===4&&f%6<4)dot(4+indent+len,y+3+j*2,W);
        }
      }
      dot(18,33,A);
    }
    function parcel(y){
      box(-9,y,18,37-y,'#c47a50');r(-8,y+1,16,2,'#ffc471');r(-7,y+3,4,33-y,'#efaa64');
      r(0,y+1,3,35-y,Y);r(-6,y+4,5,3,W);r(-5,y+5,3,1,H);
      if(f%30<22){line(-9,y,-13,y-3,K,3);line(7,y,11,y-3,K,3);line(-8,y,-12,y-3,Y);line(8,y,12,y-3,Y)}
    }
    function bug(x,y){
      const leg=f%2;
      for(const d of [-1,1]){
        line(x+d,y-2,x+d*3,y-4,K);r(x+d*4,y-1+leg,2,1,K);r(x+d*4,y+2-leg,2,1,K);
      }
      box(x-3,y-3,7,7,R);r(x,y,1,3,K);dot(x-1,y-2,W);dot(x+1,y-2,W);
    }
    function watch(x,y){
      box(x-3,y-3,7,7,B);r(x-2,y-2,5,5,A);r(x,y-2,1,3,K);
      line(x,y,x+round(2*wave(3)),y+round(2*wave(3,1.57)),K);
    }
    function props(){
      const [u,v]=right;
      switch(a){
        case 'read':case 'book':{
          const width=a==='read'?seq([4,6,9,10]):10;
          for(const j of [-width,0]){
            box(j,23,width+1,13,a==='book'?D:H);r(j+1,24,width-1,9,W);
            for(let n=0;n<4;n++)r(j+2,25+n*2,width-4,1,(a==='read'?n===scan%4&&(j===0)===(scan>=4):n===floor(f/5)%4)?A:H);
          }
          r(0,24,1,11,M);
          if(turn>=31){const edge=9-round((turn-31)*18/(6+seed%9));line(0,23,edge,21,I);r(Math.min(0,edge),23,Math.abs(edge),10,W);r(edge,22,1,10,I)}
          break;
        }
        case 'review':case 'edit':case 'notes':case 'fail':case 'test':{
          const testing=a==='test',review=a==='review';
          if(review)page(-12,23,13,13);
          box(-8,22,16,15,testing?'#a56b47':B);r(-7,23,14,13,W);
          if(testing)box(-4,20,8,4,I);
          else for(let j=-5;j<6;j+=3)r(j,21,1,4,M);
          for(let j=0;j<3;j++){
            const row=25+j*3;
            if(testing||review){r(-6,row,2,2,H);if(testing?floor(f/10)%3===j:f%30>j*8)r(-6,row,2,2,testing?Y:R)}
            r(-3,row,6+(j===2?0:2),1,I);
          }
          if(testing){r(-5,34,11,1,I);r(-5+floor(f/2)%9,34,3,1,B)}
          else{
            const row=25+floor(f/9)%3*3;
            r(-4,row,1+f%9,1,a==='edit'||review?R:B);
            if(a==='edit'&&f%36>27)r(5-f%9,row,f%9,2,W);
          }
          break;
        }
        case 'search':
          box(-12,24,18,11,'#aa6549');box(-10,22,8,5,Y);page(-8,20+round(wave(4)*2),12,11);
          box(-11,27,17,9,Y);r(-9,28,12,1,W);r(-6,31,6,2,'#bc7347');break;
        case 'web':{
          box(-10,22,23,15,W);r(-9,23,21,3,M);
          for(let j=0;j<3;j++)dot(-8+j*2,24,[R,Y,G][j]);
          for(let j=0;j<4;j++)r(-7,27+j*2,5+(j+floor(f/3))%5,1,j===0?D:H);
          shape(2,26,9,9,B,[3,1,1]);shape(3,27,7,7,C,[2,1]);
          for(let j=0;j<5;j++)r(4+(floor(f/2)+j)%4,28+j,2,1,G);
          r(3,30,7,1,W);break;
        }
        case 'debug':
          box(-13,28,13,9,R);box(-10,25,7,5,M);r(-12,29,11,2,T);r(-9,31,4,2,I);
          line(u,v,u+5,v-8,K,3);line(u+1,v+1,u+6,v-7,Y);
          shape(u+1,v-15,12,10,K,[3,1]);shape(u+2,v-14,10,8,W,[2,1]);
          for(let j=0;j<3;j++)line(u+3+j*3,v-13,u+5+j*3,v-8,I);
          bug(f%36<21?14+round(5*wave(5)):u+7,f%36<21?14+round(6*wave(7)):v-10);break;
        case 'build':{
          const count=3+floor(f/11)%4;
          for(let j=0;j<count;j++){
            const top=30-floor(j/3)*6,x=-9+(j%3)*6;
            box(x,top,7,7,[T,Y,A][j%3]);r(x+1,top+1,5,1,W);
          }
          const hammerX=loop([15,17,19,19,16,12,4,4,7,10,14]), hammerY=loop([14,12,11,11,13,17,20,20,20,18,16]);
          line(u,v,hammerX,hammerY,K,3);line(u+1,v,hammerX+1,hammerY+1,T);
          box(hammerX-4,hammerY-1,11,6,H);r(hammerX-3,hammerY,7,1,I);r(hammerX-3,hammerY,2,4,W);break;
        }
        case 'compact':case 'install':{
          const lift=f%30<22?Math.min(f%30,21-f%30):0;
          if(a==='compact'){
            for(let j=0;j<4;j++)page(-7,25-j*2+Math.min(5,lift),15,10);
            if(f%30>=22)box(-9,26,18,7,Y);
          }else{
            box(-4,26-lift,9,10,D);r(-3,27-lift,7,3,A);
            r(-1,27-lift,2,6,W);r(-2,33-lift,5,1,B);
          }
          parcel(27);break;
        }
        case 'git':
          page(-10,23,14,13);box(-6,21,15,16,W);r(-3,24,2,11,M);
          line(-2,32,4,28,D,2);r(4,25,2,5,D);if(f%26>13)line(4,28,-2,24,D);
          for(const [x,y,c] of [[-2,24,A],[-2,29,V],[-2,33,C],[4,25,R]])box(x-2,y-2,5,5,c);
          box(u-3,v-4,7,9,'#a96945');r(u-4,v+3,9,3,K);r(u-3,v+4,7,1,R);break;
        case 'paint':case 'plan':{
          for(const d of [-1,1])line(d*7,30,d*10,37,K,2);
          box(-7,20,19,15,'#af704e');r(-6,21,17,12,W);
          if(a==='paint'){
            const n=f%42;
            if(n>1)r(-5,22,Math.min(15,1+n),9,C);
            if(n>9)shape(-3,23,5,5,Y);
            if(n>15)for(let j=0;j<Math.min(n-15,6);j++)r(4-j,26+j,1+2*j,1,D);
            if(n>21)for(let j=0;j<5;j++)r(-3-j,28+j,1+2*j,1,G);
            shape(-14,27,12,9,K,[3,1]);shape(-13,28,10,7,P,[2,1]);r(-11,29,2,2,R);r(-12,32,2,2,C);
          }else{
            r(-1,23,8,1,H);r(0,23,1,8,H);r(0,30,6,1,H);
            for(const [x,y,c] of [[-5,22,Y],[4,22,R],[3,28,A]]){r(x,y,5,4,c);r(x+1,y+1,3,1,M)}
            r(-4+floor(f/16)%2*4,28,4,4,V);
          }break;
        }
        case 'model':{
          shape(-10,33,21,5,K);r(-8,34,17,2,D);r(-5,34,11,1,A);
          const corners=[];
          for(let j=0;j<4;j++)corners.push([round(8*wave(2,j*PI/2)),round(3*wave(2,(j+1)*PI/2))+23]);
          for(let j=0;j<4;j++){
            const [x,y]=corners[j],[z,b]=corners[(j+1)%4];
            for(let k=0;k<=8;k+=8){line(x,y+k,z,b+k,C);r(x-1,y+k-1,3,3,B);dot(x,y+k,W)}
            line(x,y,x,y+8,A);
          }break;
        }
        case 'audio':
          box(-10,24,21,12,B);
          for(let j=0;j<6;j++){
            const h=2+round(3+wave(8,j*1.1)*3);
            r(-8+j*2,34-h,1,h,j%3===0?Y:A);
          }
          for(let j=0;j<2;j++){r(5+j*3,26,1,8,H);r(4+j*3,29+round(wave(5,j)*2),3,2,W)}break;
        case 'delegate':
          box(-11,24,16,11,'#d08746');page(-9,21,13,12);box(-11,27,16,9,Y);r(-8,29,9,1,W);
          if(f<10)page(u-4,v-8,10,11);break;
        case 'give':if(f<5)page(u-3,v-8,10,12);break;
        case 'receive':if(f>=10)page(u-4,v-8,10,12);break;
        case 'wait':case 'coffee':
          if(a==='wait'&&f<15)break;
          box(u+1,v-3,6,6,A);box(u-5,v-5,9,9,W);r(u-4,v-4,7,2,'#985342');r(u-4,v+1,7,2,A);
          break;
        case 'approval':
          r(-15,12,3,18,K);r(-14,13,1,16,Y);box(-22,6,15,15,Y);r(-21,7,13,12,W);
          icon(-17,9+round(wave(5)),['01110','10001','00001','00010','00100','00000','00100'],{'1':B});break;
        case 'limit':{
          const n=floor(f/4)%6;dx-=7;
          for(let j=0;j<5;j++){r(-11+j,18+j,10-2*j,1,I);r(-11+j,27-j,10-2*j,1,I)}
          r(-12,17,12,2,K);r(-12,27,12,2,K);r(-10,19,8,1,Y);r(-6,22+n,1,2,Y);r(-7-round(n/2),26,2+n,1,Y);dx+=7;break;
        }
        case 'offline':
          for(const d of [-1,1]){
            line(d*13,36,d*9,30,K,3);line(d*13+1,37,d*9+1,31,H);
            box(d<0?-8:3,27,6,7,M);r(d<0?-4:3,28,2,5,A);
          }
          dot(-2,29,Y);dot(-2,31,Y);break;
        case 'cancel':laptop(seq([14,13,10,7,5,4,3]),false);break;
        case 'sleep':
          box(-13,26,26,5,'#be805b');box(-11,29,22,7,D);r(-10,30,20,2,A);
          for(let j=-7;j<9;j+=5)star(j,33,W);break;
        case 'snack':{
          const y=v-5;
          shape(u-4,y-4,10,10,K,[3,1]);shape(u-3,y-3,8,8,'#f0aa61',[2,1]);
          r(u-2,y-2,3,1,Y);dot(u-1,y,B);dot(u+2,y-1,B);dot(u+1,y+2,B);
          if(f>8)shape(u-5,y-5,5,5,W);break;
        }
        case 'goodbye':box(-17,26,12,10,'#b46947');r(-15,28,8,1,Y);r(-12,29,3,2,W);break;
        case 'clean':box(-11,32,30,5,'#b97d58');r(-10,33,28,1,P);box(u-4,v+2,10,4,C);break;
        case 'water':
          box(13,31,10,8,T);box(12,30,12,4,'#e28d31');r(17,21,2,10,D);
          shape(11,21,7,5,G);shape(18,18,7,6,'#a2db62');box(u-5,v-3,10,8,C);
          line(u+4,v,u+7,v-4,K,3);line(u+4,v,u+7,v-4,H);break;
        case 'stretchBand':r(left[0],28,right[0]-left[0],3,D);r(left[0],28,right[0]-left[0],1,A);break;
        case 'mail':
          page(-7,20+floor((1+wave(4))*3),14,11);box(-9,26,18,10,W);
          line(-8,27,0,33,D);line(7,27,0,33,D);box(-1,30,4,4,R);break;
      }
    }
    function foreground(){
      const [u,v]=right;
      if(keying){
        if(a==='wake'&&f<8)return;
        laptop(a==='wake'?Math.min(14,(f-6)*2):seq([6,9,12,14]),a==='terminal');
        r(-8,left[1],3,1,W);r(-2,v,2,1,W);
      }
      switch(a){
        case 'watch':watch(-5,27);break;
        case 'wait':if(f<15)watch(-5,27);break;
        case 'search':case 'inspect':glass(u-7,v-7);break;
        case 'review':case 'edit':case 'notes':case 'fail':case 'test':
          pencil(u-5,v+2,a==='review'||a==='fail'?R:Y);break;
        case 'paint':line(u-4,v-3,u+5,v+4,K,2);line(u-4,v-3,u+4,v+4,Y);shape(u-5,v-5,4,4,[R,A,C][floor(f/6)%3]);break;
        case 'plan':r(u-2,v-2,5,4,Y);r(u-1,v-1,3,1,M);break;
        case 'pass':r(u-1,v-6,3,5,K);r(u,v-5,1,4,P);break;
        case 'wave':case 'approval':case 'goodbye':case 'highfive':
          for(let j=-2;j<3;j+=2){r(u+j,v-4,2,3,K);r(u+j,v-3,1,2,P)}break;
        case 'photo':for(const [x,y] of [left,right]){line(x,y-1,x-2,y-5,P);line(x+1,y-1,x+3,y-5,P)}break;
      }
    }
    // Analytic particles. No timers or arrays survive a frame, so seeking,
    // scrubbing and rendering an exported atlas are deterministic.
    function effects(){
      const shimmer=1+Number(f%8<3);
      function burst(){
        for(let i=0;i<10;i++){
          const age=f-4-i%3;
          if(age<0||age>16)continue;
          const side=i%2?-1:1;
          const x=side*(11+round(age*(.44+i%3*.15)));
          const y=13+i%4*3-round(3*age-age*age*.19);
          r(x,y,1+(i+age)%2,2-(i+age)%2,[A,C,R,Y,G][i%5]);
        }
      }
      function heart(x,y){
        icon(x,y,['0110110','1221221','1232221','0122210','0012100','0001000'],{'1':'#a23563','2':R,'3':W});
      }
      function badge(c){
        const y=2+round(wave(4));
        shape(9,y,15,14,K,[4,2,1,1]);shape(10,y+1,13,12,c,[4,2,1]);
        if(c===G)check(12,y+3,K);
        else {line(13,y+3,19,y+9,W,2);line(13,y+9,19,y+3,W,2)}
      }
      switch(a){
        case 'think':case 'pace':{
          const y=-3+round(wave(3));
          if(f%78>63){
            shape(11,y-1,11,11,K,[3,1]);shape(12,y,9,9,Y,[3,1]);r(14,y+9,5,3,K);r(15,y+10,3,1,I);
            star(15,y+3,W);star(23,y-1,Y);
          }else if(f%78>42){
            for(let i=0;i<8;i++){
              const u=16+round(5*wave(4,i*PI/4)),v=y+5+round(5*wave(4,i*PI/4+PI/2));r(u,v,3,3,H);
            }
            shape(12,y+1,11,11,H,[3,1]);shape(15,y+4,5,5,K);dot(17,y+6,A);
          }else{
            box(8,y,17,10,W);r(11,y+9,5,2,K);r(11,y+8,4,2,W);r(10,y+10,2,2,K);
            for(let j=0;j<3;j++)r(11+j*4,y+4-(floor(f/3)%4===j?1:0),2,2,B);
          }break;
        }
        case 'pass':badge(G);star(-16,10,Y,shimmer);star(-12,3,A);break;
        case 'fail':badge(R);break;
        case 'done':burst();break;
        case 'build':if(f%11>=6)for(let j=0;j<4;j++)r(-2-j*2,24-j-(f%11-6),2,2,j%2?P:I);break;
        case 'model':star(10,18+round(wave(3)),Y,shimmer);break;
        case 'audio':
          for(let j=0;j<2;j++){
            const x=j?18:-20,y=12-(f+j*7)%14;
            r(x,y,1,6,A);r(x,y,3,2,A);r(x-2,y+5,3,2,A);
          }break;
        case 'limit':
          box(8,1,14,9,W);r(21,3,3,5,K);r(10,3,10,5,B);if(f%12<8)r(11,4,2,3,R);break;
        case 'offline':
          if(f%24<18){
            for(let j=0;j<3;j++){
              const x=10+j*2,y=2+j*3;
              r(x,y,11-j*4,2,H);r(x-2,y+1,2,2,H);r(21-j*2,y+1,2,2,H);
            }
            line(9,12,21,0,R,2);
          }
          if(f%9<3)star(0,29,Y);break;
        case 'error':{
          const y=1+round(wave(4));
          for(let j=0;j<7;j++)r(15-j,y+j*2,3+j*2,2,K);
          for(let j=0;j<6;j++)r(16-j,y+1+j*2,1+2*j,2,Y);
          r(16,y+4,2,5,K);r(16,y+10,2,2,K);break;
        }
        case 'concern':
          icon(14,4+round(wave(3)),['00100','01110','01110','11111','11221','01110'],{'1':C,'2':W});break;
        case 'sleep':case 'yawn':{
          for(let j=0;j<2;j++){
            const age=(f+j*11)%23,x=12+floor(age/4),y=8-floor(age*.66),n=3+floor(age/8);
            r(x,y,n+1,1,C);line(x+n,y,x,y+n,C);r(x,y+n,n+1,1,C);
          }break;
        }
        case 'wake':if(f<8){star(14,8,Y,shimmer);star(-14,4,W)}break;
        case 'land':if(f<7)for(const d of [-1,1])shape(d*(9+f),36-by-floor(f/3),4,3,I);break;
        case 'pet':heart(10,-2-floor(f%15/2));if(f%15>5)star(18,1,A);break;
        case 'snack':if(f%14>8)for(let j=0;j<3;j++)dot(10+j*2,23+j+(f%14-8),Y);break;
        case 'photo':star(15,4,W,shimmer);star(-15,8,Y,shimmer);break;
        case 'highfive':if(f>2&&f<9){star(20,12,Y,shimmer);star(24,16,W)}break;
        case 'wait':case 'coffee':
          if(a==='coffee'||f>=15){
            for(let j=0;j<2;j++){
              const age=(f+5*j)%10;
              r(right[0]-1+round(wave(4,j)),right[1]-7-age,1,2,I);
            }
          }break;
        case 'clean':star(-9,27,A,shimmer);star(18,29,W);break;
        case 'water':r(16,23+f%6,1,2,C);break;
        case 'juggle':
          for(let j=0;j<3;j++){
            const n=(f+6*j)%18;
            const x=-10+round(20*n/17),y=22-round(27*sin(n*PI/17));
            shape(x-3,y-3,7,7,K,[2,1]);shape(x-2,y-2,5,5,[A,Y,R][j]);dot(x-1,y-1,W);
          }break;
      }
    }

  }
  window.Art={actions,wardrobe,colors,defaults,draw};
})();
