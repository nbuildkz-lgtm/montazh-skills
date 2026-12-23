// soz-reels қозғалтқышы: барлық анимация уақыттан (t) есептеледі, кадр сайын бірдей шығады
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), P=(t,a,d)=>clamp((t-a)/d);
const out=x=>1-Math.pow(1-x,4), io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, back=x=>{const c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const $=s=>document.querySelector(s), items=[]; window.SFX=[];
const sfx=(t,n,v=.3)=>SFX.push([t,n,v]);
function el(layer,cls,html=''){const e=document.createElement('div');e.className=cls;e.innerHTML=html;$(layer).appendChild(e);return e}
// Кез келген элемент: a — кіру, b — шығу уақыты, f(e,t) — қосымша қозғалыс
function add(layer,cls,html,a,b,css,f){const e=el(layer,'it '+cls,html);Object.assign(e.style,css||{});items.push({e,a,b,f});return e}
function inout(e,t,a,b,{dy=30,blur=14,s=.94}={}){const i=out(P(t,a,.42)),o=P(t,b-.24,.24);e.style.opacity=i*(1-o);
  e.style.transform=`translate(-50%,-50%) translateY(${(1-i)*dy-o*20}px) scale(${s+(1-s)*i})`;const bl=(1-i)*blur+o*12;e.style.filter=bl>.2?`blur(${bl}px)`:''}
// Жіңішке ақ сөздер: әр сөз өз уақытында [[сөз,уақыт],...]
function small(layer,words,b,x,y,size=58){const e=add(layer,'small',words.map(w=>`<span>${w[0]}</span>`).join(' '),words[0][1],b,{left:x+'px',top:y+'px',fontSize:size+'px'},(e,t)=>{
  const o=P(t,b-.24,.24);e.style.opacity=1-o;e.style.transform=`translate(-50%,-50%) translateY(${-o*20}px)`;
  [...e.children].forEach((c,i)=>{const k=out(P(t,words[i][1],.35));c.style.opacity=k;c.style.transform=`translateY(${(1-k)*22}px)`;c.style.filter=k<1?`blur(${(1-k)*8}px)`:''})});return e}
// Үлкен көк курсив: әріптер кезекпен шығады; ені maxW-дан аспайды; follow — басқа ілеседі
function big(layer,word,a,b,x,y,{size=260,maxW=940,follow=0,x0=540}={}){const e=add(layer,'big',[...word].map(c=>`<i>${c===' '?'&nbsp;':c}</i>`).join(''),a,b,{left:x+'px',top:y+'px',fontSize:size+'px'},(e,t)=>{
  const o=P(t,b-.24,.24),h=TRACK.head[Math.min(TRACK.n-1,Math.round(t*30))],dx=follow&&h?(h[0]-x0)*follow:0;
  e.style.opacity=1-o;e.style.transform=`translate(-50%,-50%) translateX(${dx}px) scale(${.9*e.k},${e.k}) translateY(${-o*30}px)`;e.style.filter=o?`blur(${o*14}px)`:'';
  [...e.children].forEach((c,i)=>{const k=out(P(t,a+i*.02,.36));c.style.opacity=k;c.style.transform=`translateY(${(1-k)*70}px) rotate(${(1-k)*6}deg)`;c.style.filter=k<.98?`blur(${(1-k)*16}px)`:''})});
  e.k=1;e.fit=()=>{const z=layer==='#back'?Math.max(...SHOTS.filter((s,i)=>s.from<b&&(SHOTS[i+1]||{from:DUR}).from>a).map(s=>Math.max(...s.z))):1;e.k=Math.min(1,maxW/z/(e.scrollWidth*.9))};HITS.push([a+.06,.8]);sfx(a-.05,'cin2',.22);sfx(a+.04,'thud',.3);return e}
// Толатын қалың сөз/сан: төменнен көк түс толады
function fill(layer,word,a,b,x,y,size=250,maxW=900,d=1){const e=add(layer,'fill',word,a,b,{left:x+'px',top:y+'px',fontSize:size+'px'},(e,t)=>{
  const i=back(P(t,a,.45)),o=P(t,b-.24,.24),f=io(P(t,a+.15,d))*120-10;e.style.opacity=Math.min(1,P(t,a,.12))*(1-o);e.style.transform=`translate(-50%,-50%) scale(${(.7+.3*i)*e.k})`;e.style.filter=o?`blur(${o*14}px)`:'';
  e.style.backgroundImage=`linear-gradient(0deg,#a9d6ff 0%,#5b93e0 ${f*.55}%,#2b4f96 ${f}%,rgba(255,255,255,.93) ${f+4}%,#fff 100%)`});e.k=1;e.fit=()=>{e.k=Math.min(1,maxW/e.scrollWidth)};HITS.push([a+.04,1.3]);sfx(a,'thud',.45);sfx(a,'boom',.3);return e}
// Іздеу жолағы: мәтін теріледі, батырма басылады
function search(text,btn,a,b,y,type=1.4){const e=add('#front','search',`<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg><span></span><b>${btn}</b>`,a,b,{left:'540px',top:y+'px'},(e,t)=>{inout(e,t,a,b);
  const n=Math.floor(P(t,a+.3,type)*text.length),s=e.children[1];s.innerHTML=text.slice(0,n)+`<u style="opacity:${Math.floor(t*4)%2||n<text.length?1:0}"></u>`;const c=P(t,a+.45+type,.25);e.children[2].style.transform=`scale(${1-.1*Math.sin(c*Math.PI)})`});
  sfx(a,'whoosh',.18);for(let i=0;i<text.length;i+=2)sfx(a+.3+i/text.length*type,'tick',.16);sfx(a+.5+type,'click',.5);return e}
const IC={key:'<circle cx="8" cy="15" r="4.5"/><path d="M11.5 12L20 3.5M16 7.500l3 3"/>',pin:'<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
 phone:'<path d="M6 3h3.500l1.500 5-2 1.500a12 12 0 0 0 5.500 5.500l1.500-2 5 1.500V18a3 3 0 0 1-3 3A16 16 0 0 1 3 6a3 3 0 0 1 3-3z"/>',car:'<path d="M3 16v-4l2.500-5.500h13L21 12v4zM3 12h18M5 16v2.500M19 16v2.500"/>',home:'<path d="M3 11.500L12 4l9 7.500M5.500 10v10h13V10M10 20v-6h4v6"/>',check:'<path d="M4 12.500l5.500 5.500L20 6.500"/>'};
const icon=n=>`<svg viewBox="0 0 24 24">${IC[n]}</svg>`;
function chip(ic,text,a,b,x,y,cls=''){const e=add('#front','chip '+cls,icon(ic)+`<span>${text}</span>`,a,b,{left:x+'px',top:y+'px'},(e,t)=>inout(e,t,a,b,{dy:40}));sfx(a,'pop',.35);return e}
function card(layer,src,label,a,b,x,y,w,h,rot,from=0){const e=add(layer,'card',`<img src="${src}">${label?`<em>${label}</em>`:''}`,a,b,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'},(e,t)=>{const i=out(P(t,a,.55)),o=P(t,b-.24,.24);
  e.style.opacity=i*(1-o);e.style.transform=`translate(-50%,-50%) translate(${(1-i)*from}px,${Math.sin(t*1.6+x)*6}px) perspective(1200px) rotateY(${rot*1.6}deg) rotate(${rot*.4}deg) scale(${.8+.2*i})`;e.style.filter=o?`blur(${o*12}px)`:i<.98?`blur(${(1-i)*14}px)`:'';e.firstChild.style.transform=`scale(${1.12-.06*P(t,a,3)})`});sfx(a,'whoosh',.2);return e}
// Жарқыраған сызық (маршрут)
function route(layer,d,a,dur,b){const e=add(layer,'route',`<svg viewBox="0 0 1080 1920"><path class="g" d="${d}"/><path d="${d}"/><circle r="13"/></svg>`,a,b,{},(e,t)=>{const p=e.querySelectorAll('path'),L=p[1].getTotalLength(),k=io(P(t,a,dur));
  p.forEach(q=>{q.style.strokeDasharray=L;q.style.strokeDashoffset=L*(1-k)});const m=p[1].getPointAtLength(L*k),c=e.querySelector('circle');c.setAttribute('cx',m.x);c.setAttribute('cy',m.y);e.style.opacity=P(t,a,.1)*(1-P(t,b-.24,.24))});return e}
// Өлшеу сызығы (бассейн/көлік ұзындығы сияқты)
function measure(text,a,b,x0,x1,y){const e=add('#front','measure',`<div></div><span>${text}</span>`,a,b,{left:x0+'px',top:y+'px',width:(x1-x0)+'px'},(e,t)=>{const k=io(P(t,a,.7)),o=1-P(t,b-.24,.24);e.style.opacity=o;e.firstChild.style.width=k*100+'%';e.children[1].style.opacity=P(t,a+.35,.3)});sfx(a,'cin1',.2);return e}
const HITS=[];                      // [уақыт, күш] — үлкен сөз түскенде камера соққысы
let SHOTS=[];                       // [{from, z:[бас,соң], o:[x,y]}] — камера
const load=(im,src)=>{if(im.dataset.s===src)return;im.dataset.s=src;im.src=src;return im.decode().catch(()=>{})};
window.render=async t=>{const n=Math.min(TRACK.n-1,Math.round(t*30)),f=String(n).padStart(5,'0');
  await Promise.all([load($('#bg'),`media/bg/${f}.jpg`),TRACK.head[n]&&load($('#man'),`media/man/${f}.png`)]);$('#man').style.display=TRACK.head[n]?'':'none';
  let i=SHOTS.length-1;while(i&&t<SHOTS[i].from-.001)i--;const s=SHOTS[i],end=(SHOTS[i+1]||{from:DUR}).from,k=(t-s.from)/(end-s.from);let z=s.z[0]+(s.z[1]-s.z[0])*k,bl=0;
  if(i&&!s.soft){const q=1-out(P(t,s.from,.3));z+=q*.16;bl=q*26}   // кесу: бұлдыр ауысу
  if(SHOTS[i+1]&&!SHOTS[i+1].soft){const q=P(t,end-.12,.12);bl=Math.max(bl,q*20);z+=q*.05}
  if(s.soft){const q=1-out(P(t,s.from,.24));z+=(SHOTS[i-1].z[1]-s.z[0])*q;bl=Math.max(bl,q*9)}
  let sx=0,sy=0,ro=0;for(const [h,w] of HITS){const d=t-h;if(d>=0&&d<.4){const q=Math.pow(1-d/.4,2)*w;z+=.045*q;sx+=Math.sin(d*75)*9*q;sy+=Math.cos(d*62)*12*q;ro+=Math.sin(d*50)*.35*q}}
  const fl=i&&!s.soft?1-P(t,s.from,.16):0;$('#flash').style.opacity=fl*.5;
  const c=$('#cam');c.style.transformOrigin=s.o.map(v=>v+'px').join(' ');c.style.transform=`translate(${sx}px,${sy}px) rotate(${ro}deg) scale(${z})`;$('#mb').setAttribute('stdDeviation',`${bl*.3} ${bl}`);c.style.filter=bl>.3?'url(#smear)':'';
  if(window.HOOK)HOOK(t);
  for(const q of items){const on=t>=q.a&&t<q.b;q.e.style.display=on?'':'none';if(on)(q.f||((e,t)=>inout(e,t,q.a,q.b)))(q.e,t)}};
window.READY=(async()=>{await document.fonts.load('400 50px Lora');await document.fonts.load('300 50px Inter');await document.fonts.load('800 50px Inter');await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.src).map(i=>i.decode().catch(()=>{})));items.forEach(q=>q.e.fit&&q.e.fit())})();
