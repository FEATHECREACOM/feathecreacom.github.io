/* feathecrea 起動ロゴ演出（共通ファイル）
 * 使い方：各ゲームの <body> の先頭で読みこむだけ。
 *   <script src="../assets/feathecrea-logo.js?v=2"></script>
 * - ドットの羽が落ちて「feathecrea」の文字に組み直り、淡い金色の光が一度なでる。
 * - 無音。タップ／クリック／キー入力で飛ばせる。終わると自分で消える。
 * - アドレスの末尾に ?nologo をつけると流れない（開発中の確認用）。
 * - 終わったとき window に 'feathecrea-logo-done' イベントを出す。
 */
(function(){
'use strict';
if(window.__feathecreaLogo)return;
window.__feathecreaLogo=true;
try{if(/[?&]nologo\b/.test(location.search)){window.__feathecreaLogoDone=true;return;}}catch(e){}

var reduce=false;
try{reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches;}catch(e){}

// ---- 時間の決めごと（秒） ----
var T_FALL=1.25,T_REST=0.12,T_FORM=T_FALL+T_REST,D_SWEEP=0.28,D_RAND=0.12,D_MOVE=0.6;
var T_DONE=T_FORM+D_SWEEP+D_RAND+D_MOVE;      // 約2.4秒で文字が完成
var SHEEN=0.75;                                // 金色の光が通る時間
var T_END=T_DONE+0.05+SHEEN+0.25;              // ここから消えはじめる
var FADE=0.35,SKIP_FADE=0.18;
var T_SHIFT=reduce?T_END-1.2:0;                // 動きを減らす設定では完成した姿だけ見せる

var WHITE=[236,236,228],GOLD=[255,206,120];

var FONT={
f:["00110","01000","11110","01000","01000","01000","01000"],
e:["00000","00000","01110","10001","11111","10000","01110"],
a:["00000","00000","01110","00001","01111","10001","01111"],
t:["01000","01000","11110","01000","01000","01001","00110"],
h:["10000","10000","10110","11001","10001","10001","10001"],
c:["00000","00000","01110","10001","10000","10001","01110"],
r:["00000","00000","10110","11001","10000","10000","10000"]
};
var WORD="feathecrea";

var root=document.createElement('div');
root.setAttribute('aria-hidden','true');
root.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;background:#000;overflow:hidden;margin:0;padding:0;cursor:default;touch-action:none;-webkit-user-select:none;user-select:none';
var cv=document.createElement('canvas');
cv.style.cssText='display:block;image-rendering:crisp-edges;image-rendering:pixelated';
root.appendChild(cv);
var ctx,timeout;

var W,H,img,R,G,B,S,L,cx,cy;
var parts=[],sparks=[],dust=[];
var acc=0,last=0,skipAt=-1,ended=false,raf=0;   // acc＝実際に描けた時間の合計

function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

function buildFeather(len){
  var pts=[],wmax=len*0.13;
  for(var u=0;u<=len;u++){
    var s=u/len,bend=(s-0.5)*(s-0.5)*len*0.18-len*0.045;
    pts.push({u:u-len/2,v:bend,b:1});
    if(s>0.2){
      var sp=(s-0.2)/0.8;
      var w=wmax*Math.pow(Math.sin(Math.PI*Math.min(1,sp*0.97+0.03)),0.5)*(1-0.3*sp);
      for(var k=1;k<=Math.round(w);k++){
        for(var q=0;q<2;q++){
          var sg=q?1:-1,ww=sg<0?w:w*0.75;
          if(k>ww)continue;
          var n=Math.sin(u*0.9+sg*2)*Math.sin(u*0.23+1.7);
          if(n>0.8&&k>ww*0.45)continue;            // 羽の切れこみ
          var b=0.42+0.3*(1-k/ww);
          if(((u-k)%4+4)%4<1)b*=0.45;              // 羽枝のすじ
          pts.push({u:u-len/2,v:bend+sg*k,b:b});
        }
      }
    }
  }
  return pts;
}

function build(){
  var rnd=rng(20261206),i;
  parts=[];sparks=[];dust=[];
  var textW=(WORD.length*5+(WORD.length-1))*S;
  var x0=Math.round((W-textW)/2),y0=Math.round(cy-3.5*S);
  var targets=[];
  for(i=0;i<WORD.length;i++){
    var g=FONT[WORD.charAt(i)];
    for(var r=0;r<7;r++)for(var c=0;c<5;c++){
      if(g[r].charAt(c)!=='1')continue;
      for(var dy=0;dy<S;dy++)for(var dx=0;dx<S;dx++)targets.push({x:x0+(i*6+c)*S+dx,y:y0+r*S+dy});
    }
  }
  var fe=buildFeather(L),M=fe.length,perm=[];
  for(i=0;i<M;i++)perm.push(i);
  for(i=M-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),tmp=perm[i];perm[i]=perm[j];perm[j]=tmp;}
  for(i=0;i<targets.length;i++){
    var tg=targets[i],fp=fe[perm[i%M]];
    parts.push({u:fp.u,v:fp.v,fb:fp.b,tx:tg.x,ty:tg.y,
      delay:D_SWEEP*((tg.x-x0)/textW)+rnd()*D_RAND,
      kx:(rnd()*2-1)*L*0.25,ky:L*(0.25+rnd()*0.35),ph:rnd()*6.283});
  }
  for(i=0;i<30;i++){
    var side=rnd()<0.5?-1:1;
    sparks.push({x:cx+(rnd()*2-1)*L*0.45,y:cy+L*0.1,vx:side*(20+rnd()*55),vy:-(4+rnd()*22),b:0.3+rnd()*0.35});
  }
  for(i=0;i<36;i++)dust.push({x:rnd()*W,y:rnd()*H,v:2+rnd()*5,b:0.05+rnd()*0.09,ph:rnd()*6.283});
}

function resize(){
  var vw=Math.max(1,root.clientWidth||window.innerWidth),vh=Math.max(1,root.clientHeight||window.innerHeight);
  var unit=Math.max(1,Math.round(Math.min(vw,vh*1.4)/340));
  W=Math.ceil(vw/unit);H=Math.ceil(vh/unit);
  cv.width=W;cv.height=H;cv.style.width=(W*unit)+'px';cv.style.height=(H*unit)+'px';
  img=ctx.createImageData(W,H);
  R=new Float32Array(W*H);G=new Float32Array(W*H);B=new Float32Array(W*H);
  S=Math.max(1,Math.min(Math.floor(W*0.62/59),Math.floor(H*0.5/60)));
  L=18*S;cx=Math.round(W/2);cy=Math.round(H*0.47);
  build();
}

function plot(x,y,r,g,b){
  x=Math.round(x);y=Math.round(y);
  if(x<0||y<0||x>=W||y>=H)return;
  var i=y*W+x;
  if(r>R[i])R[i]=r;if(g>G[i])G[i]=g;if(b>B[i])B[i]=b;
}

function featherPose(t){
  var p=Math.max(0,Math.min(1,t/T_FALL)),e=1-(1-p)*(1-p);
  var drop=Math.min(H*0.32,L*2.6),sw=Math.PI*2*1.5*p;
  return {x:cx+L*0.5*Math.sin(sw)*(1-p),y:cy-drop*(1-e),
          a:-0.12+0.6*Math.cos(sw)*(1-p),fade:Math.max(0,Math.min(1,t/0.25))};
}

function frame(now){
  try{drawFrame(now);}catch(e){finish();}
}

function drawFrame(now){
  if(ended)return;
  // 読みこみで画面が固まっても演出が飛ばないよう、1コマで進む時間に上限をつける
  if(last)acc+=Math.min((now-last)/1000,0.05);
  last=now;
  var real=acc,t=real+T_SHIFT,i,p,n=W*H;

  // 消えていく処理（最後まで見た場合と、飛ばした場合）
  var op=1;
  if(skipAt>=0)op=1-(real-skipAt)/SKIP_FADE;
  else if(t>T_END)op=1-(t-T_END)/FADE;
  if(op<=0){finish();return;}
  root.style.opacity=op<1?String(op):'1';

  R.fill(0);G.fill(0);B.fill(0);

  for(i=0;i<dust.length;i++){
    var d=dust[i],dy=((d.y-t*d.v)%H+H)%H,db=d.b*(0.6+0.4*Math.sin(t*1.3+d.ph))*255;
    plot(d.x+Math.sin(t*0.4+d.ph)*3,dy,db,db,db);
  }

  var pose=featherPose(t),ca=Math.cos(pose.a),sa=Math.sin(pose.a);
  var rest=featherPose(T_FALL),cr=Math.cos(rest.a),sr=Math.sin(rest.a);
  var sheen=reduce?-1:(t-T_DONE-0.05)/SHEEN;
  var textW=(WORD.length*5+(WORD.length-1))*S,x0=(W-textW)/2;

  for(i=0;i<parts.length;i++){
    p=parts[i];
    var x,y,b,c2=WHITE[0],g2=WHITE[1],b2=WHITE[2];
    if(t<T_FORM+p.delay){
      var po=t<T_FALL?pose:rest,c=t<T_FALL?ca:cr,s=t<T_FALL?sa:sr;
      x=po.x+p.u*c-p.v*s;y=po.y+p.u*s+p.v*c;b=p.fb*po.fade;
    }else{
      var q=Math.min(1,(t-T_FORM-p.delay)/D_MOVE);
      var e=q<0.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2;
      var sx=rest.x+p.u*cr-p.v*sr,sy=rest.y+p.u*sr+p.v*cr;
      var mx=(sx+p.tx)/2+p.kx,my=Math.min(sy,p.ty)-p.ky;
      var a=(1-e)*(1-e),bb=2*(1-e)*e,cc=e*e;
      x=a*sx+bb*mx+cc*p.tx;y=a*sy+bb*my+cc*p.ty;
      b=p.fb+(1-p.fb)*e;
      if(q>=1)b*=0.88+0.12*Math.sin(t*3+p.ph);
      if(sheen>0&&sheen<1){
        var dxs=Math.abs((p.tx-x0)/textW-(sheen*1.3-0.15));
        if(dxs<0.15){var h=(1-dxs/0.15)*0.95;c2+=(GOLD[0]-c2)*h;g2+=(GOLD[1]-g2)*h;b2+=(GOLD[2]-b2)*h;b=Math.min(1,b+h*0.3);}
      }
    }
    plot(x,y,c2*b,g2*b,b2*b);
  }

  var ts=t-T_FALL;
  if(ts>0&&ts<0.5){
    for(i=0;i<sparks.length;i++){
      var sp=sparks[i],fb=sp.b*(1-ts/0.5)*255;
      plot(sp.x+sp.vx*ts*(1-ts*0.6),sp.y+sp.vy*ts+30*ts*ts,fb,fb,fb*0.96);
    }
  }

  var dd=img.data;
  for(i=0;i<n;i++){var o=i*4;dd[o]=R[i];dd[o+1]=G[i];dd[o+2]=B[i];dd[o+3]=255;}
  ctx.putImageData(img,0,0);
  raf=requestAnimationFrame(frame);
}

// ロゴが出ているあいだは、下のゲームに操作が届かないようにする
var PTR=['pointerdown','pointerup','pointermove','mousedown','mouseup','click','dblclick','touchstart','touchmove','touchend','contextmenu','wheel'];
var KEY=['keydown','keyup','keypress'];
function skip(){if(skipAt<0&&!ended)skipAt=acc;}
function onPtr(ev){
  ev.stopImmediatePropagation();
  if(ev.cancelable&&ev.type!=='wheel')ev.preventDefault();
  if(ev.type==='pointerdown'||ev.type==='touchstart'||ev.type==='mousedown')skip();
}
function onKey(ev){
  ev.stopImmediatePropagation();
  if(ev.type==='keydown'&&!ev.metaKey&&!ev.ctrlKey&&!ev.altKey)skip();
}
var OPT={capture:true,passive:false},k;
function onResize(){
  try{resize();}catch(e){finish();}
}

function finish(){
  if(ended)return;
  ended=true;
  clearTimeout(timeout);
  if(raf)cancelAnimationFrame(raf);
  cv.removeEventListener('contextlost',finish);
  for(var i=0;i<PTR.length;i++)window.removeEventListener(PTR[i],onPtr,OPT);
  for(i=0;i<KEY.length;i++)window.removeEventListener(KEY[i],onKey,OPT);
  window.removeEventListener('resize',onResize);
  if(root.parentNode)root.parentNode.removeChild(root);
  window.__feathecreaLogoDone=true;
  try{window.dispatchEvent(new Event('feathecrea-logo-done'));}catch(e){}
}

try{
  ctx=cv.getContext('2d');
  if(!ctx){finish();return;}
  (document.body||document.documentElement).appendChild(root);
  resize();
  cv.addEventListener('contextlost',finish);
  for(k=0;k<PTR.length;k++)window.addEventListener(PTR[k],onPtr,OPT);
  for(k=0;k<KEY.length;k++)window.addEventListener(KEY[k],onKey,OPT);
  window.addEventListener('resize',onResize);
  timeout=setTimeout(finish,15000);
  raf=requestAnimationFrame(frame);
}catch(e){finish();}
})();
