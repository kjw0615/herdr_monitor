'use strict';
// 메인 화면(/) 종합 상황판. 데이터는 GET /api/dashboard를 주기적으로 읽는다.
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
// API 상태 → 화면 색 분류와 이름.
const STATUS={working:['working','작업 중'],starting:['working','시작 중'],waiting:['blocked','승인 대기'],error:['error','오류'],done:['done','응답 완료'],idle:['idle','대기'],finished:['idle','종료'],offline:['offline','연결 끊김']};
const cls=status=>(STATUS[status]||STATUS.idle)[0],label=status=>(STATUS[status]||STATUS.idle)[1];
const COLUMNS=[['working','작업'],['blocked','승인'],['error','오류'],['done','완료'],['idle','대기']];
const PROVIDERS=[['claude','클로드'],['codex','코덱스'],['agy','안티그래비티']];
const SIZE=72,H=18,GAP=5,MAX_FLOORS=8,RX=390,RY=440,FRONT=90,HOLD=8000,AUTO=11/1000,FRICTION=900,PER_PAGE=10,POLL=10000,DOUBLE=450;
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let data={auth:false,projects:[]},filter='',pinned='',hover='',page=0,failed=false;
let yaw=90,pitch=70,zoom=1,target=null,holdUntil=0,spin=0,drag=null,dragged=false,hovering=false,last=0;
const towers=new Map();

const projects=()=>data.projects;
const find=slug=>projects().find(p=>p.slug===slug);
const countOf=(p,group)=>p.sessions.filter(s=>cls(s.status)===group).length;
const reviews=p=>(data.attention?.requests||[]).filter(r=>r.projectSlug===p.slug).length;
const FILTERS={online:p=>p.online,working:p=>countOf(p,'working')>0,urgent:p=>countOf(p,'blocked')+countOf(p,'error')>0,reviews:p=>reviews(p)>0};
const dimmed=p=>!!filter&&!FILTERS[filter](p);
const clock=t=>new Date(t).toLocaleTimeString('en-GB');
const ago=t=>{if(!t)return '';const s=Math.max(0,Math.round((Date.now()-t)/1000));return s<10?'방금':s<60?s+'초 전':s<3600?Math.round(s/60)+'분 전':s<86400?Math.round(s/3600)+'시간 전':Math.round(s/86400)+'일 전'};
const until=t=>{const s=Math.round((t-Date.now())/1000);return !t||s<=0?'':s<3600?Math.ceil(s/60)+'분 뒤':s<86400?Math.round(s/3600)+'시간 뒤':Math.round(s/86400)+'일 뒤'};
// 목록을 다시 만들 때 키보드 포커스를 유지한다.
function fill(box,nodes){
 const key=box.contains(document.activeElement)?document.activeElement.dataset.key:'';
 box.replaceChildren(...nodes);
 if(key)[...box.querySelectorAll('[data-key]')].find(n=>n.dataset.key===key)?.focus({preventScroll:true});
}
function locked(){
 const wrap=el('div','locked'),b=el('button','login','로그인');b.type='button';b.dataset.key='login';b.onclick=()=>askPassword('/');
 wrap.append(el('span','empty','로그인 후 표시'),b);return wrap;
}

// ---- 비밀번호 모달 ----
let returnTo='/';
function askPassword(target){
 returnTo=target;$('authTitle').textContent=target==='/'?'로그인':(find(target.slice(1))?.name||target.slice(1).replace(/[-_]+/g,' ').toUpperCase())+' 모니터링 열기';
 $('password').value='';$('authError').textContent='';$('authOk').disabled=false;
 if(!$('auth').open)$('auth').showModal();
 $('password').focus();
}
$('authForm').onsubmit=async e=>{
 e.preventDefault();$('authOk').disabled=true;$('authError').textContent='';
 const to=returnTo;
 try{
  // 303을 따라가면 일회용 입장 쿠키가 먼저 소모되므로, 따라가지 않고 직접 이동한다.
  const res=await fetch('/login',{method:'POST',redirect:'manual',body:new URLSearchParams({password:$('password').value,returnTo:to})});
  if(res.type!=='opaqueredirect'){$('authError').textContent=res.status===401?'비밀번호가 올바르지 않습니다.':'로그인하지 못했습니다.';$('authOk').disabled=false;$('password').select();return}
  $('password').value='';$('auth').close();
  if(to==='/'){await loading;await refresh()}else location.assign(to);
 }catch{$('authError').textContent='서버에 연결하지 못했습니다.';$('authOk').disabled=false}
};
$('authCancel').onclick=()=>$('auth').close();
$('auth').onclose=()=>{$('password').value=''};
$('loginButton').onclick=()=>askPassword('/');
const openMonitor=slug=>askPassword('/'+slug);

// ---- 선택과 두 번 누르기 ----
// 첫 번째 누름에 타워가 정면으로 움직이므로, 두 번째 누름은 대상이 아니라 시간과 좌표로 판단한다.
let tap={slug:'',time:0,x:0,y:0};
function press(slug,e){
 tap={slug,time:e.detail?e.timeStamp:0,x:e.clientX,y:e.clientY};select(slug);
}
document.addEventListener('click',e=>{
 if(!tap.slug||!e.detail||e.timeStamp-tap.time>DOUBLE||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=8||!e.target.closest('#stage,#strip'))return;
 e.stopPropagation();const slug=tap.slug;tap={slug:'',time:0,x:0,y:0};
 if(!find(slug))return;
 pinned=slug;focusOn(slug);drawHub();drawPick();openMonitor(slug);
},true);

// 선택한 타워가 정면에 오도록 가장 짧은 방향으로 돌릴 각도를 정한다.
const yawFor=slug=>{const want=FRONT-(towers.get(slug)?.angle??0);return yaw+((want-yaw)%360+540)%360-180};
function focusOn(slug){
 spin=0;target=yawFor(slug);holdUntil=0;
 if(calm.matches){yaw=target;target=null;face()}
}
const pageOf=slug=>Math.floor(projects().findIndex(p=>p.slug===slug)/PER_PAGE);
function select(slug,toggle=true){
 // 이미 정면에 있는 선택을 다시 누를 때만 해제한다.
 const off=toggle&&pinned===slug&&Math.abs(yawFor(slug)-yaw)<18;
 pinned=off?'':slug;
 if(off){target=null;holdUntil=0}else{focusOn(slug);showPage(pageOf(slug))}
 drawHub();drawPick();
}

// ---- 헤더 배지(누르면 필터) ----
for(const [key,title,color] of [['online','온라인','online'],['working','작업 중','working'],['urgent','승인·오류','blocked'],['reviews','확인요청','done']]){
 const b=el('button','badge '+color);b.type='button';b.dataset.key=key;b.append(el('span','',title),el('b'));
 b.onclick=()=>{if(key==='reviews'&&!data.auth)return askPassword('/');filter=filter===key?'':key;draw()};$('badges').append(b);
}
function drawBadges(){
 const sum=group=>projects().reduce((a,p)=>a+countOf(p,group),0);
 const values={online:projects().filter(p=>p.online).length+'/'+projects().length,working:sum('working'),urgent:sum('blocked')+sum('error'),reviews:data.auth?data.attention.requests.length:'–'};
 for(const b of $('badges').children){b.querySelector('b').textContent=values[b.dataset.key];b.setAttribute('aria-pressed',String(filter===b.dataset.key))}
 $('loginButton').hidden=data.auth;
 $('status').textContent=failed?'갱신 실패':'';$('status').className='status'+(failed?' bad':'');
}

// ---- 사용량 ----
function drawUsage(){
 if(!data.auth)return fill($('usage'),[locked()]);
 const boxes=PROVIDERS.flatMap(([key,name])=>{
  const windows=data.usage?.[key]?.windows||[];if(!windows.length)return [];
  const box=el('div','ai');box.append(el('h3','',name));
  for(const w of windows){
   const left=Math.round(w.remainingPercent),title=[w.group,w.label].filter(Boolean).join(' ');
   const row=el('div','ubar '+(left<10?'error':left<25?'blocked':'online')),bar=el('i'),amount=el('b');amount.style.width=left+'%';bar.append(amount);
   bar.setAttribute('role','img');bar.setAttribute('aria-label',name+' '+title+' '+left+'% 남음');
   const text=el('span','',title);text.title=title;row.append(text,bar,el('em','',left+'%'),el('small','',until(w.resetsAt)));box.append(row);
  }
  return [box];
 });
 fill($('usage'),boxes.length?boxes:[el('p','empty','사용량 정보가 없습니다.')]);
}

// ---- 3D 캐러셀 ----
// 윗면과 옆면 4개로 직육면체를 만든다.
function box(){
 const b=el('div','box');
 const face=(name,w,h,x,y,tf)=>{const f=el('i','face '+name);Object.assign(f.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px',transformOrigin:'0 0',transform:tf});b.append(f)};
 face('t',SIZE,SIZE,0,0,'translateZ('+H+'px)');
 face('s a',SIZE,H,0,SIZE,'rotateX(90deg)');face('s b',SIZE,H,0,0,'rotateX(90deg)');face('s b',H,SIZE,0,0,'rotateY(-90deg)');face('s a',H,SIZE,SIZE,0,'rotateY(-90deg)');
 return b;
}
function createProject(slug){
 const tower=el('div','tower'),body=el('div','body'),iso=el('div','iso'),glow=el('div','glow'),pad=el('div','pad');tower.dataset.name=slug;iso.append(pad);
 const tag=el('div','tag'),button=el('button'),name=el('span'),note=el('em');button.type='button';button.append(name,note);tag.append(button);body.append(iso);tower.append(glow,body,tag);
 tower.onclick=e=>press(slug,e);tower.onmouseenter=()=>setHover(slug);tower.onmouseleave=()=>setHover('');
 const card=el('button','mini');card.type='button';card.dataset.name=slug;card.onclick=e=>press(slug,e);
 card.onmouseenter=()=>setHover(slug);card.onmouseleave=()=>setHover('');
 const row=el('tr');row.tabIndex=0;row.dataset.name=slug;row.onclick=()=>select(slug);
 row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(slug)}};
 $('world').append(tower);
 return {tower,body,iso,glow,label:button,name,note,tag,card,row,floors:[],angle:0,lift:0,tall:0};
}
// 프로젝트 목록과 세션 수가 바뀐 만큼만 타워, 카드, 표의 줄을 고친다.
let order='';
function reconcile(){
 const slugs=projects().map(p=>p.slug);
 for(const [slug,t] of towers)if(!slugs.includes(slug)){t.tower.remove();towers.delete(slug);if(pinned===slug)pinned=''}
 projects().forEach((p,i)=>{
  let t=towers.get(p.slug);if(!t){t=createProject(p.slug);towers.set(p.slug,t)}
  t.angle=i*360/slugs.length;
  const floors=Math.max(1,Math.min(MAX_FLOORS,p.sessions.length));
  while(t.floors.length<floors){const f=box();f.style.transform='translateZ('+(t.floors.length*(H+GAP)+4)+'px)';t.iso.append(f);t.floors.push(f)}
  while(t.floors.length>floors)t.floors.pop().remove();
  t.tall=floors*(H+GAP)+4;
 });
 if(order!==slugs.join()){
  order=slugs.join();
  $('matrix').tBodies[0].replaceChildren(...slugs.map(slug=>towers.get(slug).row));
  const pages=[];slugs.forEach((slug,i)=>{if(i%PER_PAGE===0)pages.push(el('div','page'));pages.at(-1).append(towers.get(slug).card)});
  $('strip').replaceChildren(...pages);showPage(page,false);
 }
 $('none').hidden=slugs.length>0||failed;
}
function setHover(slug){
 hover=slug;
 for(const [key,t] of towers){t.tower.classList.toggle('hot',key===hover);t.card.classList.toggle('hot',key===hover)}
}
function drawHub(){
 for(const p of projects()){
  const t=towers.get(p.slug),st=cls(p.status),urgent=countOf(p,'blocked')+countOf(p,'error'),working=countOf(p,'working');
  const text=!p.online?'PC 끊김':urgent?'확인 필요 '+urgent:working?'작업 중 '+working:label(p.status);
  t.tower.className='tower '+st+(pinned===p.slug?' front':'')+(dimmed(p)?' dim':'')+(hover===p.slug?' hot':'');
  t.floors.forEach(f=>f.className='box '+st);
  t.name.textContent=p.name;t.note.textContent=text;t.label.setAttribute('aria-label',p.name+', '+text+', 세션 '+p.sessions.length+'개');
  t.card.className='mini '+st+(dimmed(p)?' dim':'')+(hover===p.slug?' hot':'');
  const dots=el('div','dots'),num=el('div','num');
  dots.append(...p.sessions.map(s=>{const d=el('i','dot '+cls(s.status));d.title=s.label+' · '+label(s.status);return d}));
  num.append(el('span','','작업 '+working+'/'+p.sessions.length),el('span','',data.auth?'확인 '+reviews(p):ago(p.updatedAt)));
  t.card.title=p.name;t.card.replaceChildren(el('h3','',p.name),el('div','rep',label(p.status)),dots,num);
 }
 face();
}
// 정면(90도)에 가까울수록 크고 밝고 또렷하게, 뒤로 갈수록 작고 흐리게 그린다.
function face(){
 $('world').style.transform='scale('+zoom+')';
 const rad=Math.PI/180,flat=Math.cos(pitch*rad),rise=Math.sin(pitch*rad),ry=RY*flat,narrow=zoom<.55,rx=narrow?325:RX;
 Object.assign($('world').firstElementChild.style,{left:-rx+'px',top:-ry+'px',width:rx*2+'px',height:ry*2+'px'});
 for(const [slug,t] of towers){
  const turn=t.angle+yaw,x=Math.cos(turn*rad)*rx,y=Math.sin(turn*rad)*ry,depth=(Math.sin(turn*rad)+1)/2,picked=slug===pinned;
  const size=(.5+1.05*depth**2.2)*(picked?1.06:1),near=Math.max(0,(depth-.9)/.1),focus=picked?Math.max(depth,.85):depth;
  t.tower.style.transform='translate('+x+'px,'+y+'px)';t.tower.style.zIndex=Math.round(depth*1000)+1;
  t.body.style.transform='scale('+size+')';
  t.body.style.filter='blur('+(Math.max(0,.85-focus)*3.2).toFixed(2)+'px) brightness('+(.55+.5*focus).toFixed(2)+')';
  t.body.style.opacity=(.4+.6*focus).toFixed(2);
  t.iso.style.transform='rotateX('+pitch+'deg) rotateZ('+((turn-FRONT)*.5-22)+'deg)';
  t.glow.style.transform='scale('+size+')';t.glow.style.opacity=(near*.55).toFixed(2);
  t.note.hidden=!picked&&depth<(towers.size>10?.7:.3);
  const text=Math.max((narrow?.66:.8)/zoom,Math.min(1.25,size))*(picked?1.1:1);
  t.tag.style.transform='translateY('+-(t.tall*rise+36*flat+8)*size+'px) scale('+text+')';t.tag.style.opacity=(.55+.45*focus).toFixed(2);
 }
 spread();
}
// 화면에서 겹치는 이름표는 앞(아래)쪽을 두고 뒤쪽을 겹친 만큼 옮긴다.
function spread(){
 const first=towers.get(pinned);
 const items=[...towers.values()].map(t=>{const r=t.label.getBoundingClientRect(),unit=r.height/(t.label.offsetHeight||1);return {t,unit,left:r.left,right:r.right,top:r.top+t.lift*unit,height:r.height}}).sort((a,b)=>(b.t===first)-(a.t===first)||b.top-a.top);
 const placed=[],floor=$('stage').getBoundingClientRect().top+8;
 for(const i of items){
  const hit=top=>placed.find(o=>i.left<o.right+2&&i.right>o.left-2&&top<o.bottom&&top+i.height>o.top-2);
  let top=i.top;
  for(let o;(o=hit(top));)top=o.top-i.height-3;
  if(top<Math.min(i.top,floor)){top=i.top;for(let o;(o=hit(top));)top=o.bottom+3}
  placed.push({left:i.left,right:i.right,top,bottom:top+i.height});
  i.t.lift=i.unit?(i.top-top)/i.unit:0;i.t.label.style.transform='translateX(-50%) translateY('+-i.t.lift+'px)';
 }
}
function fit(){const r=$('stage').getBoundingClientRect();zoom=Math.max(.36,Math.min(1.5,r.width/940,r.height/540));face()}

// ---- 카드 넘기기 ----
const pageCount=()=>$('strip').children.length;
function showPage(n,smooth=true){
 page=Math.max(0,Math.min(pageCount()-1,n));
 const to=$('strip').children[page];
 if(to)$('strip').scrollTo({left:to.offsetLeft-$('strip').firstElementChild.offsetLeft,behavior:smooth&&!calm.matches?'smooth':'auto'});
 drawPager();
}
function drawPager(){$('pager').hidden=pageCount()<2;$('pageNo').textContent=(page+1)+' / '+pageCount();$('prev').disabled=!page;$('next').disabled=page>=pageCount()-1}
$('prev').onclick=()=>showPage(page-1);$('next').onclick=()=>showPage(page+1);
let slide=null,slid=false;
$('strip').addEventListener('pointerdown',e=>{if(e.button||e.pointerType==='touch'||pageCount()<2)return;slide={x:e.clientX,left:$('strip').scrollLeft,from:page,moved:false,id:e.pointerId}});
$('strip').addEventListener('pointermove',e=>{
 if(!slide||e.pointerId!==slide.id)return;
 const dx=e.clientX-slide.x;
 if(!slide.moved){if(Math.abs(dx)<6)return;slide.moved=true;$('strip').setPointerCapture(e.pointerId);$('strip').classList.add('drag')}
 $('strip').scrollLeft=slide.left-dx;
});
const release=e=>{
 if(!slide)return;
 const {moved,x,from}=slide;slide=null;if(!moved)return;
 slid=true;setTimeout(()=>slid=false);$('strip').classList.remove('drag');
 const dx=e.clientX-x;showPage(Math.abs(dx)>60?from+(dx<0?1:-1):from);
};
$('strip').addEventListener('pointerup',release);$('strip').addEventListener('pointercancel',release);
$('strip').addEventListener('click',e=>{if(slid)e.stopPropagation()},true);
// 손가락이나 휠로 넘겨도 쪽 번호를 맞춘다.
$('strip').addEventListener('scroll',()=>{const w=$('strip').clientWidth+6;if(!slide&&w>6){page=Math.round($('strip').scrollLeft/w);drawPager()}},{passive:true});

// ---- 매트릭스, 선택 상세, 처리할 것 ----
function drawMatrix(){
 const cell=(n,group)=>el('td',n?'on '+group:'zero',n);
 for(const p of projects()){
  const row=towers.get(p.slug).row,name=el('td','',p.name);name.title=p.name;row.className=dimmed(p)?'dim':'';
  row.replaceChildren(name,...(p.online?COLUMNS.map(([group])=>cell(countOf(p,group),group)):[Object.assign(el('td','zero','PC 연결 끊김'),{colSpan:5})]));
 }
 const total=el('tr');total.append(el('td','','합계'),...COLUMNS.map(([group])=>cell(projects().reduce((a,p)=>a+(p.online?countOf(p,group):0),0),group)));
 $('matrix').tFoot.replaceChildren(total);
}
function drawPick(){
 const p=find(pinned);
 for(const [slug,t] of towers){const on=String(slug===pinned);t.label.setAttribute('aria-pressed',on);t.card.setAttribute('aria-pressed',on);t.row.setAttribute('aria-selected',on)}
 $('selName').textContent=p?p.name+(p.online?' · PC 연결됨':' · PC 끊김'):'';
 if(!p)return fill($('sel'),[]);
 const open=el('button','go','모니터링 열기 →');open.type='button';open.dataset.key='open';open.onclick=()=>openMonitor(p.slug);
 const bar=el('div','openbar');bar.append(el('span','',[data.auth?'확인요청 '+reviews(p)+'건':'',p.updatedAt?ago(p.updatedAt)+' 갱신':''].filter(Boolean).join(' · ')),open);
 fill($('sel'),[bar,...p.sessions.map(s=>{
  const row=el('div','sess '+cls(s.status)),who=el('b','',s.label);who.append(el('em','',label(s.status)));
  row.append(el('i','dot '+cls(s.status)),who,el('small','',s.agent||''));return row;
 })]);
}
function drawTodo(){
 if(!data.auth){$('todoCount').textContent='';return fill($('todo'),[locked()])}
 const session=(list,status)=>list.map(x=>({slug:x.projectSlug,status,title:x.projectName+' · '+x.label,note:x.agent||'',kind:label(status)}));
 const items=[...session(data.attention.errors,'error'),...session(data.attention.waiting,'waiting'),
  ...data.attention.requests.map(r=>({slug:r.projectSlug,status:'done',title:r.projectName,note:r.title||r.name,kind:'확인요청'}))];
 $('todoCount').textContent=items.length+'건';
 fill($('todo'),items.length?items.map((i,n)=>{
  const b=el('button','todo '+cls(i.status)),text=el('span','',i.title);b.type='button';b.dataset.key=i.slug+i.kind+i.title+n;text.append(el('small','',i.note));b.title=i.note;
  b.append(el('i','dot '+cls(i.status)),text,el('em','',i.kind));b.onclick=()=>find(i.slug)&&select(i.slug,false);return b;
 }):[el('p','empty','처리할 항목이 없습니다.')]);
}

// ---- 이벤트 로그 ----
function eventText(e){
 if(e.type==='project_offline')return ['','PC 연결 끊김','offline'];
 if(e.type==='project_reconnected')return ['','PC 다시 연결','working'];
 const who=e.sessionLabel||'';
 if(e.type==='session_added')return [who,'세션 추가 · '+label(e.status),cls(e.status)];
 if(e.type==='session_removed')return [who,'세션 종료','idle'];
 if(e.type==='session_completed')return [who,'작업 완료','done'];
 return [who,label(e.status),cls(e.status)];
}
function drawLog(){
 $('log').classList.toggle('locked-log',!data.auth);
 if(!data.auth){fill($('alerts'),[locked()]);$('rows').replaceChildren();return}
 const {errors,waiting}=data.attention,urgent=errors[0]?['error','오류',errors[0]]:waiting[0]?['blocked','승인 대기',waiting[0]]:null;
 const done=data.events.find(e=>e.type==='session_completed');
 const alert=(color,kind,slug,text)=>{const b=el('button','alert '+color);b.type='button';b.dataset.key=kind;b.append(el('strong','',kind),el('span','',text));b.title=text;b.onclick=()=>find(slug)&&select(slug,false);return b};
 const alerts=[];
 if(urgent)alerts.push(alert(urgent[0],urgent[1],urgent[2].projectSlug,urgent[2].projectName+' · '+urgent[2].label));
 if(done)alerts.push(alert('done','최근 완료',done.projectSlug,done.projectName+' · '+done.sessionLabel));
 fill($('alerts'),alerts.length?alerts:[el('p','empty','알림이 없습니다.')]);
 $('rows').replaceChildren(...data.events.map(e=>{
  const [who,what,color]=eventText(e),row=el('tr',color);
  const day=new Date(e.at).toDateString()===new Date().toDateString()?'':new Date(e.at).toLocaleDateString('ko-KR',{month:'numeric',day:'numeric'})+' ';
  for(const v of [day+clock(e.at),e.projectName,who,e.agent||'',what])row.append(el('td','',v));
  row.onclick=()=>find(e.projectSlug)&&select(e.projectSlug,false);return row;
 }));
}

function draw(){drawBadges();drawHub();drawMatrix();drawPick();drawTodo();drawUsage();drawLog()}

// ---- 데이터 읽기 ----
let loading=null,loaded=false;
// 표시용 이름(모니터링 사이드바와 동일): default_settings -> DEFAULT SETTINGS. 받은 직후 한 번만 바꾼다.
const projectTitle=name=>String(name||'').replace(/[-_]+/g,' ').trim().toUpperCase();
function titled(next){
 for(const p of next.projects)p.name=projectTitle(p.name||p.slug);
 for(const list of [next.events,...Object.values(next.attention||{})])
  for(const x of Array.isArray(list)?list:[])if(x.projectName||x.projectSlug)x.projectName=projectTitle(x.projectName||x.projectSlug);
 return next;
}
function refresh(){
 return loading||=(async()=>{
  try{
   const res=await fetch('/api/dashboard',{cache:'no-store'});if(!res.ok)throw Error(res.status);
   const next=await res.json();if(!Array.isArray(next.projects))throw Error('format');
   data=titled(next);failed=false;if(!data.auth&&filter==='reviews')filter='';
   reconcile();
   // 처음 읽었을 때는 확인이 가장 급한 프로젝트를 정면에 둔다.
   if(!loaded){
    loaded=true;const first=projects().find(p=>p.status==='error')||projects().find(p=>p.status==='waiting');
    if(first){pinned=first.slug;yaw=yawFor(pinned);showPage(pageOf(pinned),false)}
   }
  }catch{failed=true}
  try{draw()}finally{loading=null}
 })();
}

// ---- 회전, 틸트, 관성 ----
$('stage').addEventListener('pointerdown',e=>{if(e.button)return;spin=0;drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false,id:e.pointerId,px:e.clientX,pt:e.timeStamp,v:0}});
$('stage').addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 // 클릭과 구분되도록 조금 움직인 뒤부터 회전한다.
 if(!drag.moved){if(Math.hypot(dx,dy)<5)return;drag.moved=true;target=null;holdUntil=0;$('stage').setPointerCapture(e.pointerId);$('stage').classList.add('drag')}
 const dt=e.timeStamp-drag.pt;
 if(dt>0){drag.v=drag.v*.4+(-(e.clientX-drag.px)*.35/dt)*.6;drag.px=e.clientX;drag.pt=e.timeStamp}
 yaw=drag.yaw-dx*.35;pitch=Math.max(58,Math.min(78,drag.pitch-dy*.2));face();
});
// 놓는 순간의 속도를 관성으로 넘긴다. 멈춘 채 잠시 있다가 놓으면 돌지 않는다.
const drop=e=>{
 if(!drag)return;
 dragged=drag.moved;if(drag.moved&&e.type==='pointerup'&&e.timeStamp-drag.pt<80&&!calm.matches)spin=Math.max(-.6,Math.min(.6,drag.v));
 drag=null;$('stage').classList.remove('drag');setTimeout(()=>dragged=false);
};
$('stage').addEventListener('pointerup',drop);$('stage').addEventListener('pointercancel',drop);
$('stage').addEventListener('click',e=>{if(dragged)e.stopPropagation()},true);
$('stage').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hovering=true});
$('stage').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hovering=false});
function rotate(now){
 const dt=Math.min(50,now-(last||now));last=now;
 if(!drag){
  if(target!==null){
   const left=target-yaw;
   if(Math.abs(left)<.2){yaw=target;target=null;holdUntil=now+HOLD}else yaw+=left*(1-Math.exp(-dt/180));
   face();
  }
  else if(spin){yaw+=spin*dt;spin*=Math.exp(-dt/FRICTION);if(Math.abs(spin)<AUTO)spin=0;face()}
  // 모달이 열려 있거나 키보드로 스테이지를 조작하는 동안에는 멈춘다.
  else if(!hovering&&!calm.matches&&!$('auth').open&&now>holdUntil&&!$('stage').querySelector(':focus-visible')){yaw+=AUTO*dt;face()}
 }
 requestAnimationFrame(rotate);
}

const head=el('tr');head.append(el('th','','프로젝트'),...COLUMNS.map(([,t])=>el('th','',t)));$('matrix').tHead.append(head);
const tick=()=>{$('time').textContent=clock(Date.now());$('date').textContent=new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'})};
tick();setInterval(tick,1000);
new ResizeObserver(fit).observe($('stage'));
new ResizeObserver(()=>showPage(page,false)).observe($('strip'));
refresh();
setInterval(()=>{if(!document.hidden&&!slide)refresh()},POLL);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
requestAnimationFrame(rotate);
