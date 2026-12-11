// 데스크톱(641px 이상) 모니터링의 창 방식 UI. 세션 패널을 창으로 띄우고, 이동·크기 조절·스냅·최대화와 창별 입력창을 담당한다.
// windowDesk 는 함수 본문 그대로 페이지 스크립트에 들어가므로 페이지의 전역($, el, sessions, selected 등)만 사용한다.

export function windowDesk(){
 const MIN_W=260,MIN_H=180,GAP=10,EDGE=24,T=1/3;
 const LEFT=[0,0,.5,1],RIGHT=[.5,0,.5,1];
 const LAYOUTS=[
  ['1 : 1',[LEFT,RIGHT]],
  ['2 : 1',[[0,0,2*T,1],[2*T,0,T,1]]],
  ['3열',[[0,0,T,1],[T,0,T,1],[2*T,0,T,1]]],
  ['좌1 + 우2',[LEFT,[.5,0,.5,.5],[.5,.5,.5,.5]]],
  ['상1 + 하2',[[0,0,1,.5],[0,.5,.5,.5],[.5,.5,.5,.5]]],
  ['2 x 2',[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5]]],
  ['좌 · 중(큼) · 우',[[0,0,.25,1],[.25,0,.5,1],[.75,0,.25,1]]]
 ];
 // 창 위치·제외·최대화는 receiptKey(프로젝트:세션:생성시각)로 보관해 패널을 다시 만들어도 유지한다.
 const geo=new Map(),off=new Set(),drafts=new Map();
 const media=window.matchMedia?.('(min-width:641px)');
 let on=false,maxKey='',zTop=1,focusWanted='',entered=false;
 const grid=$('terminalGrid');
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const find=id=>sessions().find(s=>s.id===id);
 const panelOf=id=>[...grid.children].find(p=>p.dataset.sessionId===id);
 const panels=()=>[...grid.children];
 const excluded=s=>off.has(receiptKey(s));
 const shown=list=>list.filter(s=>!excluded(s));
 const maxedId=()=>sessions().find(s=>receiptKey(s)===maxKey&&!excluded(s))?.id||'';
 const visible=()=>{if(document.hidden||location.pathname==='/requests'||$('monitorPage').hidden)return[];const m=maxedId();return shown(sessions()).filter(s=>(!m||s.id===m)&&(!viewObserver||inView.has(s.id)))};

 // ── 초안: 세션마다 localStorage, 저장할 수 없으면 메모리 ──
 function readDraft(id){const k=draftKey(id);try{return localStorage.getItem(k)??''}catch{return drafts.get(k)||''}}
 function writeDraft(id,v){const k=draftKey(id);drafts.set(k,v);try{localStorage.setItem(k,v)}catch{}}

 // ── 창 위치 ──
 const size=()=>({W:grid.clientWidth,H:grid.clientHeight});
 function put(panel){
  const g=geo.get(panel.dataset.winKey),{W,H}=size();if(!g||!W||!H)return;
  g.w=clamp(g.w,Math.min(MIN_W,W),W);g.h=clamp(g.h,Math.min(MIN_H,H),H);g.x=clamp(g.x,0,W-g.w);g.y=clamp(g.y,0,H-g.h);
  Object.assign(panel.style,{left:g.x+'px',top:g.y+'px',width:g.w+'px',height:g.h+'px',zIndex:g.z});
  grow(panel);
 }
 // 작업판 크기가 바뀌면 창도 같은 비율로 옮기고 늘린다.
 let lastW=0,lastH=0;
 function rescale(){
  const {W,H}=size();if(!W||!H)return;
  if(lastW&&(W!==lastW||H!==lastH))for(const g of geo.values()){g.x*=W/lastW;g.w*=W/lastW;g.y*=H/lastH;g.h*=H/lastH}
  lastW=W;lastH=H;
 }
 function snap(panel,[fx,fy,fw,fh]){
  const {W,H}=size(),g=geo.get(panel.dataset.winKey);if(!g)return;
  Object.assign(g,{x:GAP+fx*(W-GAP),y:GAP+fy*(H-GAP),w:fw*(W-GAP)-GAP,h:fh*(H-GAP)-GAP});put(panel);
 }
 function front(panel){const g=geo.get(panel.dataset.winKey);if(!g)return;g.z=++zTop;panel.style.zIndex=g.z}
 function gridZones(n){const cols=n<=3?n:Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);return Array.from({length:n},(_,i)=>[i%cols/cols,Math.floor(i/cols)/rows,1/cols,1/rows])}
 // 우선순위: 승인·입력 필요 → 작업 중 → 대기·완료. 높은 창부터 큰 칸에 넣고, 창이 칸보다 많으면 마지막 칸을 나눠 쓴다.
 const priority=s=>['blocked','needs_input','waiting_for_input'].includes(s?.status)?0:['working','running'].includes(s?.status)?1:2;
 function applyAll(zones){
  if(maxKey)setMax('');
  const list=panels().map(p=>[p,find(p.dataset.sessionId)]).filter(x=>x[1]).sort((a,b)=>priority(a[1])-priority(b[1]));if(!list.length)return;
  const slots=[...zones].sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
  if(list.length>slots.length){
   const [x,y,w,h]=slots.pop(),n=list.length-slots.length,cols=clamp(Math.floor(w*(size().W-GAP)/(MIN_W+GAP)),1,n),rows=Math.ceil(n/cols);
   for(let i=0;i<n;i++)slots.push([x+i%cols*w/cols,y+Math.floor(i/cols)*h/rows,w/cols,h/rows]);
  }
  list.forEach(([p],i)=>{front(p);snap(p,slots[i])});
  focus(list[0][0].dataset.sessionId);
 }
 function smart(){
  menu(null);
  const n=panels().length;if(!n)return;
  applyAll(n<=4?[[[0,0,1,1]],LAYOUTS[1][1],LAYOUTS[3][1],LAYOUTS[5][1]][n-1]:gridZones(n));
 }

 // ── 선택·최대화·제외 ──
 function focus(id){
  const p=panelOf(id);if(!p)return;front(p);if(selected!==id)pick(id);
  p.querySelector('.win-say textarea')?.focus({preventScroll:true});
 }
 function setMax(id){
  const s=id?find(id):null;maxKey=s?receiptKey(s):'';menu(null);render();queueView();
  if(s)focus(s.id);
 }
 function exclude(id){
  const s=find(id);if(!s)return;off.add(receiptKey(s));menu(null);
  if(maxKey===receiptKey(s))maxKey='';
  if(selected===id){const next=shown(sessions())[0];if(next){selected=next.id;loadDraft()}}
  render();queueView();
 }
 // 상단 칩: 제외한 창은 되살리고 맨 앞으로 가져온다. 최대화 중이면 그 세션으로 바꾼다.
 function open(id){
  const s=find(id);if(!s)return;off.delete(receiptKey(s));
  if(maxKey)maxKey=receiptKey(s);
  if(selected!==id){selected=id;loadDraft()}
  focusWanted=id;render();queueView();
 }

 // ── 포인터: 4px 넘게 움직여야 드래그로 본다(제목줄 더블클릭이 창을 밀지 않도록) ──
 function track(panel,handle,e,move,end){
  handle.setPointerCapture(e.pointerId);
  const x=e.clientX,y=e.clientY;let moved=false;
  const step=ev=>{const dx=ev.clientX-x,dy=ev.clientY-y;if(!moved&&Math.hypot(dx,dy)<=4)return;moved=true;panel._dragged=true;move(dx,dy,ev);put(panel)};
  const stop=ev=>{handle.removeEventListener('pointermove',step);handle.removeEventListener('pointerup',stop);handle.removeEventListener('pointercancel',stop);end?.(ev.type==='pointerup'&&moved);if(moved)focus(panel.dataset.sessionId)};
  handle.addEventListener('pointermove',step);handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);
 }
 function startMove(panel,handle,e){
  const g=geo.get(panel.dataset.winKey);if(!g)return;const {x,y}=g;let side=null;
  track(panel,handle,e,(dx,dy,ev)=>{
   g.x=x+dx;g.y=y+dy;
   const r=grid.getBoundingClientRect();side=ev.clientX<=r.left+EDGE?LEFT:ev.clientX>=r.right-EDGE?RIGHT:null;
   guide.hidden=!side;if(side)Object.assign(guide.style,{left:(side===LEFT?r.left+6:r.left+r.width/2+3)+'px',top:(r.top+6)+'px',width:(r.width/2-9)+'px',height:(r.height-12)+'px'});
  },ok=>{guide.hidden=true;if(ok&&side)snap(panel,side)});
 }
 function startResize(panel,dir,handle,e){
  const g=geo.get(panel.dataset.winKey);if(!g)return;const {x,y,w,h}=g,{W,H}=size();
  track(panel,handle,e,(dx,dy)=>{
   if(dir.includes('e'))g.w=clamp(w+dx,MIN_W,W-x);
   if(dir.includes('s'))g.h=clamp(h+dy,MIN_H,H-y);
   if(dir.includes('w')){g.w=clamp(w-dx,MIN_W,x+w);g.x=x+w-g.w}
   if(dir.includes('n')){g.h=clamp(h-dy,MIN_H,y+h);g.y=y+h-g.h}
  });
 }

 // ── 창별 입력창: 2~6줄은 위로 커지고 7줄부터 스크롤. 아주 낮은 창은 대화 영역을 남긴다 ──
 function grow(panel){
  const t=panel.querySelector('.win-say textarea');if(!on||!t||!t.offsetParent)return;
  const max=clamp(panel.clientHeight-130,56,136);
  t.style.height='56px';const need=t.scrollHeight+2;
  t.style.height=clamp(need,56,max)+'px';t.style.overflowY=need>max?'auto':'hidden';
 }
 function canSend(s){return !busy&&data?.auth===true&&online()&&!!s?.canSend&&s.state==='live'}
 // 전송은 기존 확인창과 전송 경로를 그대로 쓴다. 공용 입력창에 내용을 옮겨 담아 호출한다.
 function ask(id){
  const input=panelOf(id)?.querySelector('.win-say textarea');if(!input||!input.value.trim()&&!attach.items(id).length||attach.preparing(id)||$('sendDialog').open)return;
  if(selected!==id){selected=id;loadDraft()}
  $('prompt').value=input.value;countChars();render();previewPrompt();
 }
 function enable(){
  if(!on)return;
  for(const p of panels()){
   const s=find(p.dataset.sessionId),t=p.querySelector('.win-say textarea'),b=p.querySelector('.win-say .primary');if(!s||!t||!b)continue;
   const v=readDraft(s.id);if(t.value!==v){t.value=v;grow(p)}
   t.placeholder=s.canSend?s.label+'에게 보낼 내용':'모니터링 전용 세션';
   b.disabled=!ready(s,t.value);attach.show(p.querySelector('.win-say .attach-chips'),p.querySelector('.win-say .attach-button'),s.id);
  }
 }

 const ready=(s,text)=>canSend(s)&&!attach.preparing(s.id)&&(!!text.trim()||!!attach.items(s.id).length);

 // ── 스크롤 위치: 맨 아래를 보고 있었다면 창 크기가 바뀌어도 맨 아래에 붙여 둔다 ──
 // 크기가 바뀐 뒤에는 이전 위치를 알 수 없으므로 스크롤할 때마다 기억해 둔다. 숨겨졌던 창은 보던 위치로 되돌린다.
 const sizes=typeof window.ResizeObserver==='function'?new window.ResizeObserver(entries=>{
  if(!on)return;
  for(const {target:sc} of entries){if(!sc.clientHeight)continue;if(sc._stick)sc.scrollTop=sc.scrollHeight;else if(!sc.scrollTop&&sc._top)sc.scrollTop=sc._top}
 }):null;
 function keepScroll(sc){
  sc._stick=true;
  sc.addEventListener('scroll',()=>{if(!sc.clientHeight)return;sc._top=sc.scrollTop;sc._stick=sc.scrollHeight-sc.scrollTop-sc.clientHeight<8});
  sizes?.observe(sc);
 }

 // ── 패널에 창 요소를 한 번만 붙인다 ──
 function decorate(panel){
  if(panel._win)return;panel._win=true;
  const id=panel.dataset.sessionId,head=panel.querySelector('.panelhead'),close=panel.querySelector('.panel-exclude');
  const snapBtn=el('button','□','btn snap-button');snapBtn.type='button';snapBtn.title='최대화·스냅 레이아웃';snapBtn.setAttribute('aria-haspopup','dialog');snapBtn.setAttribute('aria-label','최대화·스냅 레이아웃');
  snapBtn.onclick=()=>{front(panel);menu(id,snapBtn)};
  snapBtn.onpointerenter=e=>{if(e.pointerType!=='mouse')return;clearTimeout(timer);timer=setTimeout(()=>menu(id,snapBtn),350)};
  snapBtn.onpointerleave=e=>{if(e.pointerType==='mouse')closeSoon()};
  close.before(snapBtn);
  for(const sc of panel.querySelectorAll('.terminal'))keepScroll(sc);
  const form=el('form','','win-say'),input=el('textarea',''),send=el('button','전송','btn primary');
  input.rows=2;input.maxLength=8000;input.setAttribute('aria-label','보낼 내용');send.disabled=true;
  input.oninput=()=>{writeDraft(id,input.value);if(selected===id){pending=null;$('prompt').value=input.value;countChars()}send.disabled=!ready(find(id),input.value);grow(panel)};
  // 한글 조합 중의 Enter 는 글자 확정이므로 넘긴다. Shift+Enter 는 줄바꿈.
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!e.repeat)ask(id)}};
  input.onfocus=()=>{front(panel);if(selected!==id){markSeen(id);pick(id)}};
  form.onsubmit=e=>{e.preventDefault();ask(id)};
  const chips=el('div','','attach-chips'),clip=el('button','📎','btn attach-button'),file=el('input','');
  clip.type='button';clip.disabled=true;clip.title='이미지 첨부 (Ctrl+V 로 붙여넣기)';clip.setAttribute('aria-label','이미지 첨부');
  file.type='file';file.accept='image/png,image/jpeg,image/webp';file.multiple=true;file.hidden=true;attach.bind(input,clip,file,()=>id);
  form.append(chips,clip,file,input,send);panel.append(form);
  for(const dir of ['n','s','e','w','ne','nw','se','sw']){
   const rz=el('div','','rz '+dir);rz.dataset.dir=dir;panel.append(rz);
   rz.addEventListener('pointerdown',e=>{if(on&&e.button===0){e.preventDefault();startResize(panel,dir,rz,e)}});
  }
  panel.addEventListener('pointerdown',e=>{
   if(!on)return;panel._dragged=false;front(panel);
   // Ctrl+드래그는 창 어디에서든 이동한다.
   if(!maxKey&&e.button===0&&e.ctrlKey){e.preventDefault();e.stopPropagation();panel._dragged=true;startMove(panel,panel,e)}
  },true);
  head.addEventListener('pointerdown',e=>{if(on&&!maxKey&&e.button===0&&!e.target.closest('button')){e.preventDefault();startMove(panel,head,e)}});
  head.addEventListener('dblclick',e=>{if(on&&!e.ctrlKey&&!e.target.closest('button'))setMax(maxKey?'':id)});
  // 창 어디를 눌러도 바로 입력할 수 있게 한다(버튼·글자 선택·이동 직후는 제외).
  panel.addEventListener('click',e=>{
   if(!on||panel._dragged||e.ctrlKey||e.target.closest('button,textarea,a,.rz')||String(window.getSelection?.()||''))return;
   focus(id);
  });
 }

 // ── 스냅 팝업(하나를 돌려 쓴다)과 가장자리 가이드. 패널 목록을 건드리지 않도록 body 에 둔다 ──
 const guide=el('div','','snap-guide');guide.hidden=true;
 const popup=el('div','','snap-menu');popup.hidden=true;popup.setAttribute('role','dialog');popup.setAttribute('aria-label','스냅 레이아웃');
 const popHead=el('div','','snap-menu-head'),hint=el('span','','small'),maxBtn=el('button','□ 최대화','btn'),layouts=el('div','','snap-layouts');maxBtn.type='button';
 popHead.append(hint,maxBtn);popup.append(popHead,layouts);document.body.append(guide,popup);
 let target='',opener=null,timer=0;
 function menu(id,button){
  clearTimeout(timer);target=id||'';popup.hidden=!id;if(!id)return;opener=button;
  maxBtn.textContent=maxedId()===id?'❐ 최대화 해제':'□ 최대화';
  hint.textContent='칸 클릭: '+(find(id)?.label||'')+' 창만 이동 · 아래 버튼: 전체 배치';
  const r=button.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;
  popup.style.left=clamp(r.right-w,8,Math.max(8,window.innerWidth-w-8))+'px';
  popup.style.top=clamp(r.bottom+6,8,Math.max(8,window.innerHeight-h-8))+'px';
 }
 function closeSoon(){clearTimeout(timer);timer=setTimeout(()=>menu(null),350)}
 popup.onpointerenter=()=>clearTimeout(timer);
 popup.onpointerleave=e=>{if(e.pointerType==='mouse')closeSoon()};
 maxBtn.onclick=()=>{const id=target;menu(null);if(id)setMax(maxedId()===id?'':id)};
 for(const [name,zones] of LAYOUTS){
  const box=el('div','','snap-layout'),mini=el('div','','snap-mini');
  zones.forEach((z,i)=>{
   const b=el('button',String(i+1));b.type='button';b.setAttribute('aria-label',name+' 레이아웃 '+(i+1)+'번 칸');
   Object.assign(b.style,{left:'calc('+z[0]*100+'% + 2px)',top:'calc('+z[1]*100+'% + 2px)',width:'calc('+z[2]*100+'% - 4px)',height:'calc('+z[3]*100+'% - 4px)'});
   b.onclick=()=>{const id=target,p=panelOf(id);menu(null);if(!p)return;if(maxKey)setMax('');front(p);snap(p,z);focus(id)};mini.append(b);
  });
  const all=el('button',name+' 전체 적용','btn');all.type='button';all.onclick=()=>{menu(null);applyAll(zones)};
  box.append(mini,all);layouts.append(box);
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.hidden){menu(null);opener?.focus()}});
 document.addEventListener('pointerdown',e=>{if(!popup.hidden&&!popup.contains(e.target)&&!e.target.closest?.('.snap-button'))menu(null)},true);
 const ctrl=e=>document.body.classList.toggle('ctrl',on&&e.ctrlKey);
 document.addEventListener('keydown',ctrl);document.addEventListener('keyup',ctrl);window.addEventListener?.('blur',()=>document.body.classList.remove('ctrl'));
 $('smartArrange').onclick=smart;

 // render() 가 패널을 만든 뒤 호출한다.
 function sync(){
  for(const p of panels()){
   const s=find(p.dataset.sessionId),close=p.querySelector('.panel-exclude');
   if(close){const text=on?'×':'보기에서 제외';if(close.textContent!==text)close.textContent=text;close.setAttribute('aria-label',(s?.label||'')+(on?' 창 숨기기':' 보기에서 제외'));if(on)close.hidden=false}
   if(!on||!s)continue;
   decorate(p);p.dataset.winKey=receiptKey(s);
  }
  if(!on)return;
  rescale();
  // 처음 들어오면 맨 앞 세션을 집중 모드(최대화)로 보여준다.
  if(!entered){const first=panels().map(p=>find(p.dataset.sessionId)).find(s=>s&&!excluded(s));if(first){entered=true;maxKey=receiptKey(first);if(selected!==first.id){selected=first.id;loadDraft()}}}
  const {W,H}=size(),m=maxedId();if(!m)maxKey='';
  document.body.classList.toggle('maxed',!!m);
  if(W&&H){
   const fresh=panels().filter(p=>!geo.has(p.dataset.winKey));
   // 처음에는 나란히·격자로 놓고, 나중에 생긴 창은 조금씩 비껴 놓는다.
   const first=fresh.length&&!geo.size?gridZones(fresh.length):null;
   fresh.forEach((p,i)=>{const n=geo.size;geo.set(p.dataset.winKey,{x:20+n%6*40,y:16+n%5*28,w:380,h:Math.max(MIN_H,H-80),z:++zTop});if(first)snap(p,first[i])});
  }
  for(const p of panels()){const max=p.dataset.sessionId===m;p.classList.toggle('maximized',max);p.classList.toggle('behind',!!m&&!max);put(p)}
  enable();
  if(focusWanted){const id=focusWanted;focusWanted='';const p=panelOf(id);if(p){front(p);const sc=activeScroller(p);if(sc)sc.scrollTop=sc.scrollHeight;p.querySelector('.win-say textarea')?.focus({preventScroll:true})}}
 }
 // 641px 경계를 넘으면 기존 화면과 창 화면을 오간다.
 function setMode(){
  const next=!!media?.matches;if(next===on)return false;on=next;
  document.body.classList.toggle('desk',on);
  if(!on){document.body.classList.remove('maxed','ctrl');menu(null);for(const p of panels()){p.classList.remove('maximized','behind');p.removeAttribute('style')}$('composePanel').querySelector('.composer').append($('notice'))}
  else $('viewer').append($('notice'));
  return true;
 }
 media?.addEventListener?.('change',()=>{if(setMode()){render();queueView()}});
 if(typeof window.ResizeObserver==='function')new window.ResizeObserver(()=>{if(!on)return;rescale();if(panels().some(p=>!geo.has(p.dataset.winKey)))sync();else for(const p of panels())put(p)}).observe(grid);
 setMode();
 return {get on(){return on},shown,visible,excluded,sync,enable,open,exclude,focus,maxedId};
}

export const DESK_SCRIPT=windowDesk.toString();

export const DESK_CSS=String.raw`
.desk-only{display:none}
.rz,.win-say,.session-panel .panelhead .snap-button{display:none}
@media(min-width:641px){
body.desk{--title:#dbe1e8;--title-on:#3f5871;--title-on-ink:#fff;--pick:#5b6b78;--desk-bg:#e9ebe8;height:100dvh;overflow:hidden}
:root[data-theme="dark"] body.desk{--title:#2b3a31;--title-on:#4d7335;--pick:#8bc34a;--desk-bg:#0c120f}
body.desk .desk-only{display:inline-block}
body.desk aside{overflow-y:auto}
body.desk main{height:100dvh;display:flex;flex-direction:column;overflow:auto;padding-top:12px;padding-bottom:10px}
body.desk main>*{flex-shrink:0}
body.desk #monitorPage:not([hidden]){flex:1 0 480px;min-height:0;display:flex;flex-direction:column}
body.desk #monitorPage>*{flex-shrink:0}
body.desk #monitorPage .cards{max-height:24dvh;overflow:auto}
body.desk #individualView,body.desk #allView,body.desk #singleView,body.desk #composePanel,body.desk .foot{display:none}
body.desk #monitorPage>#workspace{flex:1 1 0;min-height:0;display:flex;flex-direction:column;margin-top:10px}
body.desk #monitorPage #viewer{flex:1 1 0;min-height:0;display:flex;flex-direction:column}
body.desk #notice:not(:empty){margin-top:6px;font-size:12px}
body.desk #monitorPage #terminalGrid{display:block;position:relative;isolation:isolate;flex:1 1 0;min-height:0;height:auto;overflow:hidden;border:1px solid var(--line);border-radius:12px;background:var(--desk-bg)}
body.desk #monitorPage #terminalGrid>.session-panel{position:absolute;display:flex;flex-direction:column;height:auto;max-height:none;margin:0;border-radius:10px;overflow:hidden;box-shadow:0 4px 14px #0000001f}
body.desk #monitorPage #terminalGrid>.session-panel.selected{border-color:var(--pick);box-shadow:0 8px 24px #00000040}
body.desk #monitorPage #terminalGrid>.session-panel.maximized{left:0!important;top:0!important;width:100%!important;height:100%!important;border:0;box-shadow:none}
body.desk #monitorPage #terminalGrid>.session-panel.behind{display:none}
body.desk .session-panel .panelhead{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;padding:6px 8px 6px 12px;min-height:42px;background:var(--title);cursor:move;user-select:none;touch-action:none;overflow:hidden}
body.desk .session-panel .panelhead h2{flex:1 1 0;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body.desk .session-panel.selected .panelhead{background:var(--title-on);color:var(--title-on-ink)}
body.desk .session-panel.selected .panelhead h2{color:var(--title-on-ink)}
body.desk .session-panel .panelhead>button{flex-shrink:0}
body.desk .session-panel .panelhead .snap-button{display:inline-block}
body.desk .session-panel .snap-button,body.desk .session-panel .panel-exclude{background:transparent;border-color:transparent;color:inherit;font-size:15px;padding:2px 10px}
body.desk .session-panel .snap-button:hover{background:#7f8c8d55}
body.desk .session-panel .panel-exclude:hover{background:#d9534f;color:#fff}
body.desk .session-panel .more{margin:0}body.desk .session-panel .panelhead{gap:4px}
.session-panel .panelhead .more-button,body.desk .session-panel .panelhead .snap-button,body.desk .session-panel .panelhead .panel-exclude{display:inline-grid;place-items:center;width:30px;height:30px;min-height:0;padding:0;border:0;border-radius:8px;background:transparent;color:inherit;font-size:0;line-height:0}
.session-panel .panelhead .more-button::before,body.desk .session-panel .panelhead .snap-button::before,body.desk .session-panel .panelhead .panel-exclude::before{content:'';width:16px;height:16px;background:currentColor;-webkit-mask:var(--icon) center/contain no-repeat;mask:var(--icon) center/contain no-repeat}
.session-panel .panelhead .more-button{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 8h.01M8 8h.01M12.5 8h.01'/%3E%3C/svg%3E")}body.desk .session-panel .panelhead .snap-button{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 3.5h9v9h-9z'/%3E%3C/svg%3E")}body.desk .session-panel .panelhead .panel-exclude{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 4l8 8M12 4l-8 8'/%3E%3C/svg%3E")}
.session-panel .panelhead .more-button:hover,body.desk .session-panel .panelhead .snap-button:hover,body.desk .session-panel .panelhead .panel-exclude:hover,.session-panel .panelhead .more-button[aria-expanded="true"]{background:#7f8c8d47}
body.desk .session-panel:not(.maximized) .more{display:none}
body.desk .session-panel.maximized .panelhead{cursor:default;touch-action:auto;flex-wrap:nowrap;justify-content:flex-end;overflow:visible}
body.desk .session-panel .snap-button{order:1}body.desk .session-panel .panel-exclude{order:2}
body.desk .session-panel .terminalbar{display:none}
body.desk #monitorPage #terminalGrid>.session-panel .terminal{height:0;min-height:0;flex:1 1 0;overflow-y:auto}
body.desk #monitorPage #terminalGrid>.session-panel .terminal[hidden]{display:none}
body.desk .session-panel .win-say{display:flex;align-items:flex-end;gap:6px;padding:8px;border-top:1px solid var(--line);background:var(--surface-soft,var(--surface));flex-shrink:0}
body.desk .win-say textarea{flex:1 1 0;width:auto;margin:0;min-width:0;height:56px;min-height:0;line-height:20px;padding:7px 10px;resize:none;overflow-y:hidden;border:1px solid var(--line);border-radius:8px}
body.desk .win-say button{flex:0 0 auto;width:auto;margin:0;padding:6px 14px}
body.desk .session-panel .rz{display:block;position:absolute;z-index:3;touch-action:none}
body.desk .session-panel.maximized .rz{display:none}
.rz.n,.rz.s{left:12px;right:12px;height:6px;cursor:ns-resize}.rz.e,.rz.w{top:12px;bottom:12px;width:6px;cursor:ew-resize}
.rz.n{top:0}.rz.s{bottom:0}.rz.e{right:0}.rz.w{left:0}
.rz.ne,.rz.nw,.rz.se,.rz.sw{width:12px;height:12px}
.rz.ne{top:0;right:0;cursor:nesw-resize}.rz.sw{bottom:0;left:0;cursor:nesw-resize}.rz.nw{top:0;left:0;cursor:nwse-resize}.rz.se{bottom:0;right:0;cursor:nwse-resize}
body.desk.ctrl:not(.maxed) .session-panel,body.desk.ctrl:not(.maxed) .session-panel *{cursor:move!important}
body.desk .card.excluded .small::after{content:' · 숨김'}
:root[data-theme="light"] body.desk .session-panel .terminal.chatview{background:#fff;color:var(--ink)}
:root[data-theme="light"] body.desk .session-panel .chat-card{background:#fff;border-color:#dde1db;color:#1d2b23}
:root[data-theme="light"] body.desk .session-panel .chat-user{background:#eef2f7;border-color:#cfd9e6}
:root[data-theme="light"] body.desk .session-panel .chat-hc{background:#fdf4e1;border-color:#e0b866}
:root[data-theme="light"] body.desk .session-panel .chat-tool{background:#f7f8f7;color:#5d6b63;border-color:#cbd2cd}
:root[data-theme="light"] body.desk .session-panel .chat-who{color:#6c7a72}
:root[data-theme="light"] body.desk .session-panel .chat-hc .chat-who{color:#8a5d0c}
:root[data-theme="light"] body.desk .session-panel .chat-tool-body{background:#eceeec;color:#1d2b23}
:root[data-theme="light"] body.desk .session-panel .chat-note,:root[data-theme="light"] body.desk .session-panel .chat-empty{color:#6c7a72}
}
.snap-guide{position:fixed;z-index:50;border:2px solid #5b6b78;border-radius:10px;background:#5b6b78;opacity:.25;pointer-events:none}
.snap-menu{position:fixed;z-index:100;width:min(600px,calc(100% - 16px));max-height:calc(100% - 16px);overflow:auto;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 40px #0005;padding:12px}
.snap-guide[hidden],.snap-menu[hidden]{display:none}
.snap-menu-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.snap-menu button{font-size:11px}
.snap-layouts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.snap-layout{display:flex;flex-direction:column;gap:5px}
.snap-layout>.btn{padding:3px 6px}
.snap-mini{position:relative;height:64px}
.snap-mini button{position:absolute;padding:0;border-radius:4px;border:1px solid var(--line);background:var(--selection);color:var(--muted)}
.snap-mini button:hover,.snap-mini button:focus-visible{background:var(--green);color:var(--primary-ink,#fff)}
`;
