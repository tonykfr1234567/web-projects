/* ==== 2026-12-03 FX 改版（只改前端視覺／互動；任何錯誤都不影響原功能） ==== */
/* ==== 2026-12-03 fix1：玻璃 canvas 放進 header／nav；visualViewport 釘住底部分頁列 ==== */
(function(){"use strict";try{
const D=document,H=D.documentElement,RMQ=matchMedia("(prefers-reduced-motion: reduce)"),FINEQ=matchMedia("(hover: hover) and (pointer: fine)");
const COARSE=matchMedia("(pointer: coarse)").matches;
const MOBILE=matchMedia("(max-width: 899.98px)");
const rm=()=>RMQ.matches;
H.classList.add("fx-on");
const DPR=()=>Math.min(window.devicePixelRatio||1,COARSE?1.5:2);
const P={x:-9999,y:-9999,tx:-9999,ty:-9999,s:0,ts:0};
let raf=0,needLoupe=false,holdUntil=0,dpr=1,W=0,Hh=0,wm=null,ctx2=null;
function req(){if(!raf&&!D.hidden)raf=requestAnimationFrame(frame)}
function kick(ms){holdUntil=Math.max(holdUntil,performance.now()+(ms||320));req()}
function standalone(){return !!(navigator.standalone||matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches)}
function vvBox(){const vv=window.visualViewport;if(vv&&Math.abs((vv.scale||1)-1)<0.02)return{l:vv.offsetLeft,t:vv.offsetTop,w:vv.width,h:vv.height,scale:vv.scale||1};return{l:0,t:0,w:innerWidth,h:innerHeight,scale:1}}
function toBg(x,y){const v=vvBox();return[x-v.l,y-v.t]}
function pinNav(){const v=vvBox();let gap=0;if(!standalone()&&MOBILE.matches)gap=Math.max(0,innerHeight-(v.h+v.t));H.style.setProperty("--vv-bottom",gap.toFixed(2)+"px");return v}
// ---------- 浮水印貼圖（讓壓紋玻璃的折射切片看得出來） ----------
function makeWatermark(w,h){const c=D.createElement("canvas");c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));const g=c.getContext("2d");
  g.fillStyle="#000";g.fillRect(0,0,c.width,c.height);g.save();g.translate(c.width/2,c.height/2);g.rotate(-0.21);g.fillStyle="#fff";g.textBaseline="middle";
  const rows=["OPS · Wi-Fi · DEV","PM CONSOLE · 待辦","OPS · 802.11 · FW"];g.font="800 54px -apple-system,system-ui,sans-serif";
  for(let i=-8;i<=8;i++){g.globalAlpha=i%2?0.55:0.8;const t=rows[(i+24)%3];const tw=g.measureText(t).width+90;for(let x=-c.width*1.2-(i*137%tw);x<c.width*1.2;x+=tw)g.fillText(t,x,i*92)}
  g.restore();return c}
// ---------- GLSL ----------
const COMMON=`#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform vec3 uPtr;uniform sampler2D uWm;
float sdRB(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 BG(vec2 p){
  vec2 q=p/uRes;vec3 c=vec3(.020,.031,.086);
  vec2 a=(q-vec2(.0,.08))*vec2(1.3,1.7);c+=vec3(.13,.83,.93)*.11*exp(-dot(a,a)*2.6);
  vec2 b=(q-vec2(1.,.85))*vec2(1.3,1.5);c+=vec3(.55,.36,.97)*.11*exp(-dot(b,b)*2.6);
  c+=vec3(.42,.72,1.)*texture(uWm,clamp(q,0.,1.)).r*.05;
  float G=26.;vec2 cell=floor(p/G);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cc=(cell+vec2(float(i),float(j))+.5)*G;vec2 v=cc-uPtr.xy;float d2=dot(v,v);
    float w=exp(-d2/(2.*105.*105.))*uPtr.z;
    vec2 dir=d2>1e-3?v*inversesqrt(d2):vec2(0.);
    vec2 ctr=cc+dir*w*15.;float r=1.1+w*2.3;
    float al=smoothstep(r+.75,r-.75,length(p-ctr));float k=smoothstep(0.,.55,w);
    c=mix(c,mix(vec3(.38,.45,.58),vec3(.22,.74,.97),k),al*mix(.34,1.,k));
  }
  return c;}
`;
const VS_FULL=`#version 300 es
in vec2 aPos;void main(){gl_Position=vec4(aPos*2.-1.,0.,1.);}`;
const FS_BG=COMMON+`
uniform vec4 uRib[6];uniform int uRibN;out vec4 o;
void main(){vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;vec3 c=BG(p);
  for(int k=0;k<6;k++){if(k>=uRibN)break;vec4 R=uRib[k];vec2 hb=R.zw*.5,ct=R.xy+hb;float rad=min(16.,min(hb.x,hb.y));float d=sdRB(p-ct,hb,rad);
    if(d<1.){float ph=(p.x-R.x)/14.;float cs=cos(ph*6.2831853);
      vec2 sp=p+vec2(cs*6.,0.);
      vec3 s=BG(sp+vec2(0.,-3.2))*.14+BG(sp+vec2(0.,-1.6))*.2+BG(sp)*.32+BG(sp+vec2(0.,1.6))*.2+BG(sp+vec2(0.,3.2))*.14;
      float ridge=pow(max(cs,0.),16.)*.13+pow(max(-sin(ph*6.2831853),0.),24.)*.05;
      s=s*.9+vec3(.62,.86,1.)*ridge+vec3(.015,.03,.06);
      s+=vec3(.5,.85,1.)*(1.-smoothstep(0.,1.4,abs(d+.7)))*.22;
      c=mix(c,s,smoothstep(.8,-.8,d));}}
  o=vec4(c,1.);}`;
const FS_LENS=COMMON+`
uniform vec2 uCvRes;uniform vec2 uOrigin;uniform vec4 uRect;uniform float uRad;uniform float uBend;out vec4 o;
void main(){vec2 p=vec2(gl_FragCoord.x,uCvRes.y*uDpr-gl_FragCoord.y)/uDpr;vec2 hb=uRect.zw*.5,ct=uRect.xy+hb;float r=min(uRad,min(hb.x,hb.y));vec2 lp=p-ct;
  float d=sdRB(lp,hb,r);float e=.75;
  vec2 g=vec2(sdRB(lp+vec2(e,0.),hb,r)-sdRB(lp-vec2(e,0.),hb,r),sdRB(lp+vec2(0.,e),hb,r)-sdRB(lp-vec2(0.,e),hb,r));
  vec2 n=g/max(length(g),1e-5);
  float a=smoothstep(.75,-.75,d);
  float ds=sdRB(lp-vec2(0.,8.),hb,r);float sh=(1.-smoothstep(-8.,26.,ds))*.42;
  vec4 oc=vec4(0.,0.,0.,sh);
  if(a>0.){float W=min(min(hb.x,hb.y),26.);float t=clamp(1.+d/W,0.,1.);
    float bend=uBend*t*t;vec2 base=ct+lp*.965;vec2 off=-n*bend;
    vec2 wr=uOrigin+base;
    vec3 col=vec3(BG(wr+off*1.12).r,BG(wr+off).g,BG(wr+off*.88).b);
    col=mix(col,vec3(.03,.06,.15),.30);
    vec2 L=normalize(vec2(-.55,-1.));float f=pow(t,3.);
    col+=vec3(.8,.95,1.)*f*(max(dot(n,L),0.)*.6+max(dot(n,-L),0.)*.32);
    col+=.035*smoothstep(0.,1.,1.-(p.y-uRect.y)/max(uRect.w,1.));
    oc=vec4(col*a,a)+oc*(1.-a);}
  o=oc;}`;
function prog(gl,vs,fs){const mk=(t,s)=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh};
  const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,vs));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,"aPos");gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const nm=gl.getActiveUniform(p,i).name.replace(/\[0\]$/,"");U[nm]=gl.getUniformLocation(p,nm)}return{p,U}}
function setupGL(cv,vs,fs,alpha){const gl=cv.getContext("webgl2",{alpha,antialias:false,premultipliedAlpha:true,depth:false,stencil:false,powerPreference:"low-power"});if(!gl)return null;
  const pr=prog(gl,vs,fs);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  const va=gl.createVertexArray();gl.bindVertexArray(va);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return{gl,cv,...pr,tex,va}}
const PAD=28;
const bg=D.createElement("canvas");bg.id="fxBg";bg.setAttribute("aria-hidden","true");
D.body.insertBefore(bg,D.body.firstChild);
let A=null,Lenses=[];
const fb={cv:bg};
function attachLens(host,id){if(!host)return null;
  let cv=host.querySelector(":scope>.fx-lens");
  if(!cv){cv=D.createElement("canvas");cv.className="fx-lens";cv.id=id;cv.setAttribute("aria-hidden","true");host.insertBefore(cv,host.firstChild)}
  const o=setupGL(cv,VS_FULL,FS_LENS,true);if(!o){cv.remove();return null}
  o.host=host;cv.addEventListener("webglcontextlost",e=>{e.preventDefault();toFallback()},{once:true});return o}
function toFallback(){if(!A&&!Lenses.length)return;A=null;Lenses.forEach(o=>{if(o.cv&&o.cv.parentNode)o.cv.remove()});Lenses=[];H.classList.remove("fx-gl");H.classList.add("fx-nogl");const nb=D.createElement("canvas");nb.id="fxBg";nb.setAttribute("aria-hidden","true");if(bg.parentNode)bg.replaceWith(nb);else D.body.insertBefore(nb,D.body.firstChild);fb.cv=nb;ctx2=nb.getContext("2d");resize()}
try{A=setupGL(bg,VS_FULL,FS_BG,false);
  if(A){const hd=D.querySelector("body>header"),nv=D.getElementById("tabs");
    const Bh=attachLens(hd,"fxLensHeader"),Bn=attachLens(nv,"fxLensNav");
    if(Bh)Lenses.push(Bh);if(Bn)Lenses.push(Bn);
    if(!Bh&&!Bn){A=null}}
}catch(e){console.warn("[fx] WebGL2 shader 失敗，改用降級版",e);A=null;Lenses.forEach(o=>{if(o.cv)o.cv.remove()});Lenses=[]}
if(A){H.classList.add("fx-gl");bg.addEventListener("webglcontextlost",e=>{e.preventDefault();toFallback()},{once:true})}
else{H.classList.add("fx-nogl");ctx2=bg.getContext("2d")}
function bindWm(o){if(!o||!wm)return;o.gl.bindTexture(o.gl.TEXTURE_2D,o.tex);o.gl.texImage2D(o.gl.TEXTURE_2D,0,o.gl.RGBA,o.gl.RGBA,o.gl.UNSIGNED_BYTE,wm)}
function hostBox(host){const st=getComputedStyle(host);return{w:host.offsetWidth,h:host.offsetHeight,bt:parseFloat(st.borderTopWidth)||0,bl:parseFloat(st.borderLeftWidth)||0,br:parseFloat(st.borderRightWidth)||0,bb:parseFloat(st.borderBottomWidth)||0}}
function sizeLens(o){if(!o||!o.host)return;const b=hostBox(o.host),w=b.w,h=b.h,cw=Math.max(2,w+2*PAD),ch=Math.max(2,h+2*PAD);
  o.cssW=cw;o.cssH=ch;o.bl=b.bl;o.bt=b.bt;o.cv.style.left=-(PAD+b.bl)+"px";o.cv.style.top=-(PAD+b.bt)+"px";o.cv.style.width=cw+"px";o.cv.style.height=ch+"px";
  const bw=Math.round(cw*dpr),bh=Math.round(ch*dpr);if(o.cv.width!==bw||o.cv.height!==bh){o.cv.width=bw;o.cv.height=bh}}
function resize(){const v=pinNav();dpr=DPR();W=v.w;Hh=v.h;
  const canvas=A?bg:fb.cv;canvas.style.left=v.l+"px";canvas.style.top=v.t+"px";canvas.style.width=W+"px";canvas.style.height=Hh+"px";
  const bw=Math.round(W*dpr),bh=Math.round(Hh*dpr);if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
  if(A){wm=makeWatermark(W,Hh);bindWm(A);Lenses.forEach(o=>{sizeLens(o);bindWm(o)})}
  kick(200)}
function visRib(el){if(!el)return null;const r=el.getBoundingClientRect();const[x,y]=toBg(r.left,r.top);if(r.width<2||r.height<2||y+r.height<-60||y>Hh+60)return null;return[x,y,r.width,r.height]}
function ribShapes(){const out=[];D.querySelectorAll("main .stats, #tab-todo .filters, main .donehd").forEach(el=>{if(out.length>=6)return;const r=visRib(el);if(r)out.push(r)});return out}
function barShape(host){const v=vvBox(),r=host.getBoundingClientRect(),b=hostBox(host);const[l,t]=toBg(r.left,r.top);const w=b.w,h=b.h;let x=PAD,y=PAD,bw=w,bh=h;
  if(l<=1){x-=60;bw+=60}if(v.w-(l+r.width)<=1)bw+=60;if(t<=1){y-=60;bh+=60}if(v.h-(t+r.height)<=1)bh+=60;
  return{x,y,w:bw,h:bh,rad:24,bend:host.id==="tabs"?14:16}}
function pillShape(host,btn){const b=hostBox(host),ins=Math.min(5,btn.offsetHeight*.1);return{x:PAD+b.bl+btn.offsetLeft+ins,y:PAD+b.bt+btn.offsetTop+ins,w:btn.offsetWidth-2*ins,h:btn.offsetHeight-2*ins,rad:999,bend:10}}
function hostShapes(o){const out=[barShape(o.host)];if(o.host.id==="tabs"){const on=o.host.querySelector("button.on");if(on)out.push(pillShape(o.host,on))}return out}
function drawLenses(){const ps=[P.x,P.y,P.s];
  for(const o of Lenses){if(!o.host||!o.host.isConnected)continue;sizeLens(o);
    const {gl,U,cv}=o,origin=toBg(cv.getBoundingClientRect().left,cv.getBoundingClientRect().top);
    gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(o.p);gl.bindVertexArray(o.va);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,o.tex);
    gl.uniform1i(U.uWm,0);gl.uniform2f(U.uRes,W,Hh);gl.uniform1f(U.uDpr,dpr);gl.uniform3f(U.uPtr,...ps);
    gl.uniform2f(U.uCvRes,o.cssW,o.cssH);gl.uniform2f(U.uOrigin,origin[0],origin[1]);
    for(const s of hostShapes(o)){gl.uniform4f(U.uRect,s.x,s.y,s.w,s.h);gl.uniform1f(U.uRad,s.rad);gl.uniform1f(U.uBend,s.bend);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}}
function drawGL(){const v=pinNav();if(Math.abs(v.w-W)>0.5||Math.abs(v.h-Hh)>0.5)resize();
  const ps=[P.x,P.y,P.s];const {gl,U}=A;gl.viewport(0,0,bg.width,bg.height);gl.useProgram(A.p);gl.bindVertexArray(A.va);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,A.tex);
  gl.uniform1i(U.uWm,0);gl.uniform2f(U.uRes,W,Hh);gl.uniform1f(U.uDpr,dpr);gl.uniform3f(U.uPtr,...ps);
  const rb=ribShapes(),arr=new Float32Array(24);rb.forEach((r,i)=>arr.set(r,i*4));gl.uniform4fv(U.uRib,arr);gl.uniform1i(U.uRibN,rb.length);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  drawLenses()}
function draw2D(){pinNav();const g=ctx2;if(!g)return;g.setTransform(dpr,0,0,dpr,0,0);const gr=g.createRadialGradient(0,Hh*.08,0,0,Hh*.08,Math.max(W,Hh)*.7);gr.addColorStop(0,"#0b2a3e");gr.addColorStop(1,"#050816");g.fillStyle=gr;g.fillRect(0,0,W,Hh);
  const G=26,sg=2*105*105;for(let y=G/2;y<Hh+G;y+=G)for(let x=G/2;x<W+G;x+=G){const vx=x-P.x,vy=y-P.y,d2=vx*vx+vy*vy,w=Math.exp(-d2/sg)*P.s,d=Math.sqrt(d2)||1,k=Math.min(1,w/.55);
    const cx=x+vx/d*w*15,cy=y+vy/d*w*15,r=1.1+w*2.3;const R=Math.round(97+(56-97)*k),Gc=Math.round(115+(189-115)*k),Bc=Math.round(148+(248-148)*k);
    g.fillStyle=`rgba(${R},${Gc},${Bc},${.34+.66*k})`;g.beginPath();g.arc(cx,cy,r,0,6.2832);g.fill()}}
// ---------- 5 三層景深：stats＋（滑鼠）卡片 ----------
const GEO=`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M24 4 41 14v20L24 44 7 34V14z" opacity=".55"/><path d="M14 22a14 14 0 0 1 20 0M18 27a8 8 0 0 1 12 0"/><circle cx="24" cy="32" r="2.4" fill="currentColor" stroke="none"/></svg>`;
function layers(el,isStat){if(el.querySelector(":scope>.fx-geo"))return;if(isStat){const pl=D.createElement("i");pl.className="fx-plate";el.insertBefore(pl,el.firstChild)}const g=D.createElement("i");g.className="fx-geo";g.setAttribute("aria-hidden","true");g.innerHTML=GEO;el.appendChild(g)}
function setTilt(el,rx,ry){el.style.setProperty("--rx",rx.toFixed(2)+"deg");el.style.setProperty("--ry",ry.toFixed(2)+"deg");el.style.setProperty("--sx",(-ry*1.3).toFixed(1)+"px");el.style.setProperty("--sy",(6+rx*1.3).toFixed(1)+"px")}
function clearTilt(el){["--rx","--ry","--sx","--sy"].forEach(k=>el.style.removeProperty(k))}
let hov=null,hovEv=null;
function tiltPass(){const stats=D.querySelectorAll("main .stat");stats.forEach(s=>layers(s,true));if(rm()){stats.forEach(clearTilt);return}
  if(!FINEQ.matches){stats.forEach(s=>{const r=s.getBoundingClientRect();if(r.bottom<0||r.top>Hh)return;const cy=(r.top+r.height/2)/Hh,cx=(r.left+r.width/2)/W;setTilt(s,Math.max(-7,Math.min(7,(.5-cy)*12)),(cx-.5)*-9)})}
  if(hov&&hovEv){const r=hov.getBoundingClientRect(),x=(hovEv.clientX-r.left)/r.width,y=(hovEv.clientY-r.top)/r.height,m=hov.classList.contains("stat")?9:5;setTilt(hov,(.5-y)*m,(x-.5)*m);hov.style.setProperty("--mx",(x*100).toFixed(1)+"%");hov.style.setProperty("--my",(y*100).toFixed(1)+"%")}}
D.addEventListener("pointermove",e=>{if(e.pointerType!=="mouse"||rm())return;const t=e.target.closest&&e.target.closest("main .stat, main .card");
  if(t!==hov){if(hov){clearTilt(hov);hov.classList.remove("fx3d-on")}hov=t;if(t&&t.classList.contains("card")&&!t.closest(".col")){layers(t,false);t.classList.add("fx3d-on")}else if(t&&t.classList.contains("card"))hov=null}
  hovEv=e},{passive:true});
D.addEventListener("pointerleave",()=>{if(hov){clearTilt(hov);hov.classList.remove("fx3d-on")}hov=null},{passive:true});
// ---------- 主迴圈 ----------
function ptrFromEvent(e){const[x,y]=toBg(e.clientX,e.clientY);P.tx=x;P.ty=y;P.ts=1;if(loupeOn){lp.x=e.clientX;lp.y=e.clientY;lp.touch=e.pointerType!=="mouse";needLoupe=true}kick(160)}
function frame(now){raf=0;const k=rm()?1:.2;
  if(P.x<-9000&&P.tx>-9000){P.x=P.tx;P.y=P.ty}P.x+=(P.tx-P.x)*k;P.y+=(P.ty-P.y)*k;P.s+=((rm()?0:P.ts)-P.s)*.12;
  const moving=Math.abs(P.tx-P.x)>.3||Math.abs(P.ty-P.y)>.3||Math.abs((rm()?0:P.ts)-P.s)>.004;
  try{if(A)drawGL();else draw2D()}catch(e){console.warn("[fx] draw",e)}
  tiltPass();if(needLoupe){needLoupe=false;loupeSample()}
  if(moving||now<holdUntil)req()}
addEventListener("pointermove",ptrFromEvent,{passive:true});
addEventListener("pointerdown",ptrFromEvent,{passive:true});
addEventListener("touchmove",e=>{const t=e.touches[0];if(!t)return;const[x,y]=toBg(t.clientX,t.clientY);P.tx=x;P.ty=y;P.ts=1;if(loupeOn){lp.x=t.clientX;lp.y=t.clientY;lp.touch=true;needLoupe=true}kick(160)},{passive:true});
addEventListener("touchend",()=>{P.ts=0;kick(200)},{passive:true});
D.addEventListener("pointerleave",()=>{P.ts=0;kick(200)},{passive:true});
H.addEventListener("mouseleave",()=>{P.ts=0;kick(200)},{passive:true});
addEventListener("scroll",()=>kick(400),{passive:true,capture:true});
let rt=0;addEventListener("resize",()=>{clearTimeout(rt);rt=setTimeout(resize,80)},{passive:true});
if(window.visualViewport){visualViewport.addEventListener("resize",()=>kick(400),{passive:true});visualViewport.addEventListener("scroll",()=>kick(400),{passive:true})}
D.addEventListener("visibilitychange",()=>{if(!D.hidden)kick(200)});
RMQ.addEventListener&&RMQ.addEventListener("change",()=>kick(200));
MOBILE.addEventListener&&MOBILE.addEventListener("change",resize);
new MutationObserver(()=>kick(200)).observe(D.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","class"]});
addEventListener("transitionend",()=>kick(80),{passive:true});
const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>kick(80)):null;
if(ro){const hd=D.querySelector("body>header"),nv=D.getElementById("tabs");if(hd)ro.observe(hd);if(nv)ro.observe(nv)}
resize();
// ---------- 4 7×7 光學取色放大鏡（預設關閉） ----------
let loupeOn=false;const lp={x:0,y:0,touch:false};
const lw=D.createElement("div");lw.id="fxLoupe";lw.setAttribute("aria-hidden","true");lw.innerHTML='<canvas width="224" height="224"></canvas><div class="hex"><i></i><span>#000000</span></div>';D.body.appendChild(lw);
const lc=lw.querySelector("canvas"),lg=lc.getContext("2d"),lhex=lw.querySelector(".hex span"),ldot=lw.querySelector(".hex i");
const btnL=D.createElement("button");btnL.type="button";btnL.className="iconbtn";btnL.id="btnLoupe";btnL.title="7×7 取色放大鏡（開／關）";btnL.setAttribute("aria-label","取色放大鏡");btnL.setAttribute("aria-pressed","false");btnL.textContent="◎";
const ref=D.getElementById("btnRefresh");if(ref&&ref.parentNode)ref.parentNode.insertBefore(btnL,ref);
btnL.addEventListener("click",e=>{e.preventDefault();loupeOn=!loupeOn;btnL.setAttribute("aria-pressed",String(loupeOn));lw.classList.toggle("on",loupeOn);if(loupeOn){const r=btnL.getBoundingClientRect();lp.x=r.left+r.width/2;lp.y=r.bottom+40;lp.touch=!FINEQ.matches;needLoupe=true;kick(80)}});
const parseC=s=>{const m=/rgba?\(([^)]+)\)/.exec(s||"");if(!m)return null;const v=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return[v[0],v[1],v[2],v.length>3?v[3]:1]};
function readBlock(o,cv,x0,y0,n){const gl=o.gl,px=new Uint8Array(n*n*4);const sx=Math.max(0,Math.min(cv.width-n,x0)),sy=Math.max(0,Math.min(cv.height-n,cv.height-y0-n));gl.readPixels(sx,sy,n,n,gl.RGBA,gl.UNSIGNED_BYTE,px);return{px,sx,sy,n,cvH:cv.height}}
function lensUnder(x,y){for(const o of Lenses){const r=o.cv.getBoundingClientRect();if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom)return{o,r}}return null}
function loupeSample(){const cx=Math.round(lp.x),cy=Math.round(lp.y),N=7,cols=[];let blkA=null,blkB=null,lensInfo=null;
  const base=[5,8,22];
  if(A){const dn=Math.ceil(N*dpr)+2;const[bx,by]=toBg(cx-3,cy-3);const x0=Math.round(bx*dpr)-1,y0=Math.round(by*dpr)-1;try{blkA=readBlock(A,bg,x0,y0,dn)}catch(e){}
    lensInfo=lensUnder(cx,cy);if(lensInfo){const r=lensInfo.r,lx=Math.round((cx-3-r.left)*dpr)-1,ly=Math.round((cy-3-r.top)*dpr)-1;try{blkB=readBlock(lensInfo.o,lensInfo.o.cv,lx,ly,dn);blkB.local=true;blkB.originX=cx-3-r.left;blkB.originY=cy-3-r.top}catch(e){}}}
  else if(ctx2){try{const[bx,by]=toBg(cx-3,cy-3);const id=ctx2.getImageData(Math.round(bx*dpr),Math.round(by*dpr),Math.ceil(7*dpr),Math.ceil(7*dpr));blkA={img:id}}catch(e){}}
  const cache=new Map();const cs=el=>{let v=cache.get(el);if(!v){v=parseC(getComputedStyle(el).backgroundColor);cache.set(el,v)}return v};
  const pick=(blk,x,y)=>{if(!blk)return null;if(blk.img){const[bx,by]=toBg(cx-3,cy-3);const[wx,wy]=toBg(x,y);const ix=Math.floor((wx-bx)*dpr),iy=Math.floor((wy-by)*dpr),i=(iy*blk.img.width+ix)*4,d=blk.img.data;return i>=0&&i<d.length?[d[i],d[i+1],d[i+2],d[i+3]/255]:null}
    let dx,dy;if(blk.local){const r=lensInfo.r;dx=Math.floor((x-r.left)*dpr)-blk.sx;const dyTop=Math.floor((y-r.top)*dpr);dy=(blk.cvH-1-dyTop)-blk.sy}
    else{const[wx,wy]=toBg(x,y);dx=Math.floor((wx+.5)*dpr)-blk.sx;const dyTop=Math.floor((wy+.5)*dpr);dy=(blk.cvH?blk.cvH-1-dyTop:bg.height-1-dyTop)-blk.sy}
    if(dx<0||dy<0||dx>=blk.n||dy>=blk.n)return null;const i=(dy*blk.n+dx)*4,p=blk.px;return[p[i],p[i+1],p[i+2],p[i+3]/255]};
  for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const x=cx+i,y=cy+j;let c=(pick(blkA,x,y)||base.concat(1)).slice(0,3);
    const b=pick(blkB,x,y);if(b&&b[3]>0){c=c.map((v,k)=>b[k]+v*(1-b[3]))}
    const el=D.elementFromPoint(x,y);if(el){const chain=[];for(let e=el;e&&e!==D.body&&e!==H;e=e.parentElement)chain.push(e);
      for(let k=chain.length-1;k>=0;k--){const bc=cs(chain[k]);if(bc&&bc[3]>0.01)c=c.map((v,q)=>bc[q]*bc[3]+v*(1-bc[3]))}}
    cols.push(c.map(v=>Math.max(0,Math.min(255,Math.round(v)))))}
  const S2=lc.width,cell=S2/N;lg.clearRect(0,0,S2,S2);lg.save();lg.beginPath();lg.arc(S2/2,S2/2,S2/2,0,6.2832);lg.clip();
  cols.forEach((c,k)=>{lg.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;lg.fillRect((k%N)*cell,Math.floor(k/N)*cell,cell+.5,cell+.5)});
  lg.strokeStyle="rgba(255,255,255,.16)";lg.lineWidth=1;for(let q=1;q<N;q++){lg.beginPath();lg.moveTo(q*cell,0);lg.lineTo(q*cell,S2);lg.moveTo(0,q*cell);lg.lineTo(S2,q*cell);lg.stroke()}
  const c0=3*cell;lg.lineWidth=4;lg.strokeStyle="#000";lg.strokeRect(c0+1,c0+1,cell-2,cell-2);lg.lineWidth=2;lg.strokeStyle="#fff";lg.strokeRect(c0+1,c0+1,cell-2,cell-2);lg.restore();
  const m=cols[24],hx="#"+m.map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase();lhex.textContent=hx;ldot.style.background=hx;
  const bw=120,bh=150;let X=cx+(lp.touch?-bw/2:22),Y=cy+(lp.touch?-bh-34:22);if(X+bw>innerWidth)X=cx-bw-22;if(Y+bh>innerHeight)Y=cy-bh-22;X=Math.max(4,Math.min(innerWidth-bw-4,X));Y=Math.max(4,Y);lw.style.transform=`translate(${X}px,${Y}px)`}
// ---------- 3 彈性節點貝塞爾線（卡片詳情） ----------
const SPAN=72;
function bez(a,b){return[a,{x:a.x+SPAN,y:a.y},{x:b.x-SPAN,y:b.y},b]}
function bpt(c,t){const u=1-t;return{x:u*u*u*c[0].x+3*u*u*t*c[1].x+3*u*t*t*c[2].x+t*t*t*c[3].x,y:u*u*u*c[0].y+3*u*u*t*c[1].y+3*u*t*t*c[2].y+t*t*t*c[3].y}}
function lut(c){const L=[0];let p=bpt(c,0);for(let i=1;i<=64;i++){const q=bpt(c,i/64);L.push(L[i-1]+Math.hypot(q.x-p.x,q.y-p.y));p=q}return L}
function tAt(L,s){const tot=L[64];s=Math.max(0,Math.min(tot,s));let lo=0,hi=64;while(hi-lo>1){const m=(lo+hi)>>1;if(L[m]<s)lo=m;else hi=m}const seg=L[hi]-L[lo]||1;return(lo+(s-L[lo])/seg)/64}
let flow=null;
function srcKind(s){const u=(s&&s.url)||"",l=(s&&s.label)||"";if(/mail\.google|gmail/i.test(u)||/^📧|Gmail|mail/i.test(l))return"📧 Gmail";if(/teams/i.test(u+l))return"💬 Teams";if(/chat\.google/i.test(u))return"💬 GChat";if(/calendar/i.test(u+l))return"📅 行事曆";if(/rm\.acmetech/i.test(u))return null;if(/docs\.google|drive\.google/i.test(u))return"📄 Drive";return"🔗 連結"}
function buildFlow(sh,id){const t=(typeof S!=="undefined"&&S.todos)?S.todos.get(id):null;if(!t)return;
  const kinds=[...new Set((t.sources||[]).map(srcKind).filter(Boolean))];const stx={email:"📧 Email",gchat:"💬 GChat",teams:"💬 Teams",calendar:"📅 行事曆","口頭交辦":"🗣 口頭交辦",wechat:"💬 WeChat"};
  if(!kinds.length)kinds.push(stx[t.source_type]||("📥 "+(t.source_type||"來源")));
  let rms=[];try{rms=typeof rmIdsOfCard==="function"?rmIdsOfCard(t):[]}catch(e){}
  const right=rms.length?rms.slice(0,4).map(n=>"🔖 #"+n):["⏱ "+(t.status||"狀態")];
  const box=D.createElement("div");box.className="fx-flow";box.innerHTML=`<div class="h"><span>關聯流向：來源 → 卡片 → ${rms.length?"Redmine":"狀態"}</span><span>可拖拽節點</span></div><canvas aria-label="關聯流向圖"></canvas>`;
  const meta=sh.querySelector(".meta");(meta||sh.firstChild).after(box);
  const cv=box.querySelector("canvas"),g=cv.getContext("2d");const nodes=[],edges=[];
  const mk=(label,col,row,rows,hue)=>{const n={label,col,row,rows,hue,x:0,y:0,w:0,h:28,user:false};nodes.push(n);return n};
  const c=mk(t.id,1,0,1,"#38bdf8");kinds.slice(0,4).forEach((k,i,a)=>edges.push([mk(k,0,i,a.length,"#a78bfa"),c]));right.forEach((k,i,a)=>edges.push([c,mk(k,2,i,a.length,rms.length?"#f59e0b":"#34d399")]));
  edges.forEach(e=>e.ph=Math.random());
  let w=0,h=170,cd=1;
  function layout(){w=cv.clientWidth;cd=Math.min(devicePixelRatio||1,2);cv.width=w*cd;cv.height=h*cd;g.font="600 12px -apple-system,system-ui,sans-serif";
    nodes.forEach(n=>{n.w=Math.min(w*.3,g.measureText(n.label).width+24);if(!n.user){const xs=[n.w/2+10,w/2,w-n.w/2-10];n.x=xs[n.col];n.y=h*(n.row+1)/(n.rows+1)}})}
  const port=(n,side)=>({x:n.x+(side>0?n.w/2:-n.w/2),y:n.y});
  let drag=null,last=performance.now(),run=true;
  function hit(x,y){for(let i=nodes.length-1;i>=0;i--){const n=nodes[i];if(Math.abs(x-n.x)<=n.w/2&&Math.abs(y-n.y)<=n.h/2)return n}return null}
  const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  cv.addEventListener("pointerdown",e=>{const p=pos(e),n=hit(p.x,p.y);if(!n)return;drag={n,dx:n.x-p.x,dy:n.y-p.y};cv.setPointerCapture(e.pointerId);cv.classList.add("drag");e.preventDefault()});
  cv.addEventListener("pointermove",e=>{if(!drag)return;const p=pos(e);drag.n.x=Math.max(drag.n.w/2,Math.min(w-drag.n.w/2,p.x+drag.dx));drag.n.y=Math.max(14,Math.min(h-14,p.y+drag.dy));drag.n.user=true;if(rm())draw(0)});
  const end=()=>{drag=null;cv.classList.remove("drag")};cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);
  cv.addEventListener("dblclick",()=>{nodes.forEach(n=>n.user=false);layout();if(rm())draw(0)});
  function rr(x,y,ww,hh,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+ww,y,x+ww,y+hh,r);g.arcTo(x+ww,y+hh,x,y+hh,r);g.arcTo(x,y+hh,x,y,r);g.arcTo(x,y,x+ww,y,r);g.closePath()}
  function draw(dt){g.setTransform(cd,0,0,cd,0,0);g.clearRect(0,0,w,h);
    edges.forEach(e=>{const a=port(e[0],1),b=port(e[1],-1),C=bez(a,b);
      const grd=g.createLinearGradient(a.x,a.y,b.x,b.y);grd.addColorStop(0,e[0].hue);grd.addColorStop(1,e[1].hue);
      g.strokeStyle=grd;g.globalAlpha=.55;g.lineWidth=2;g.beginPath();g.moveTo(a.x,a.y);g.bezierCurveTo(C[1].x,C[1].y,C[2].x,C[2].y,b.x,b.y);g.stroke();g.globalAlpha=1;
      if(rm())return;const L=lut(C),tot=L[64]||1;e.ph=(e.ph+dt*70/tot)%1;
      for(let k=0;k<3;k++){const u=(e.ph+k/3)%1,tt=tAt(L,u*tot),p=bpt(C,tt),al=Math.min(1,u/.14)*Math.min(1,(1-u)/.14);
        g.globalAlpha=al;g.fillStyle="#e0f2fe";g.shadowColor="#38bdf8";g.shadowBlur=10;g.beginPath();g.arc(p.x,p.y,2.6,0,6.2832);g.fill();g.shadowBlur=0}g.globalAlpha=1});
    nodes.forEach(n=>{rr(n.x-n.w/2,n.y-n.h/2,n.w,n.h,14);g.fillStyle="rgba(8,14,34,.92)";g.fill();g.strokeStyle=n.hue;g.lineWidth=1.4;g.stroke();
      [-1,1].forEach(s=>{const p=port(n,s);g.fillStyle=n.hue;g.beginPath();g.arc(p.x,p.y,3.2,0,6.2832);g.fill()});
      g.fillStyle="#e2e8f0";g.textAlign="center";g.textBaseline="middle";let lb=n.label;while(g.measureText(lb).width>n.w-16&&lb.length>2)lb=lb.slice(0,-2)+"…";g.fillText(lb,n.x,n.y+.5)})}
  function loop(now){if(!run)return;if(!box.isConnected){run=false;return}const dt=Math.min(.05,(now-last)/1000);last=now;if(!D.hidden)draw(dt);requestAnimationFrame(loop)}
  layout();if(rm())draw(0);else requestAnimationFrame(loop);
  const ro2=new ResizeObserver(()=>{layout();if(rm())draw(0)});ro2.observe(cv);flow={box,stop(){run=false;ro2.disconnect()}}}
const sheet=D.getElementById("sheet");
if(sheet)new MutationObserver(()=>{const nw=sheet.querySelector("#dNonWork");if(!nw){if(flow){flow.stop();flow=null}return}if(sheet.querySelector(".fx-flow"))return;if(flow){flow.stop();flow=null}try{buildFlow(sheet,nw.getAttribute("data-nw"))}catch(e){console.warn("[fx] flow",e)}}).observe(sheet,{childList:true});
window.__fx={version:"20261203-fix1",gl:!!A,lenses:Lenses.length,pin(){const nv=D.getElementById("tabs"),hd=D.querySelector("body>header"),cv=nv&&nv.querySelector(".fx-lens"),on=nv&&nv.querySelector("button.on");
  const nr=nv?nv.getBoundingClientRect():null,cr=cv?cv.getBoundingClientRect():null,hr=hd?hd.getBoundingClientRect():null,or_=on?on.getBoundingClientRect():null;
  return{position:nv?getComputedStyle(nv).position:"",nav:nr,lens:cr,header:hr,pill:or_,lensInNav:!!(cv&&cv.parentElement===nv),headerLensIn:!!(hd&&hd.querySelector(":scope>.fx-lens")),vv:vvBox(),vvBottom:H.style.getPropertyValue("--vv-bottom"),innerHeight,gapNav:nr?Math.round((innerHeight-nr.bottom)*10)/10:null}}};
}catch(e){console.warn("[fx] 停用",e)}})();
