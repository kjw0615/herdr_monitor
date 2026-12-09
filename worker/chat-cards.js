// 대화 카드 보기: 화면 캡처 원문(줄 배열)을 사용자 지시 / AI 답변 / 도구 실행 / hc 메시지로 "추정"해 나눈다.
// 원문은 건드리지 않고 화면 표시만 바꾼다. parseChat/renderChatInto 는 서로·바깥 변수를 참조하지 않아
// 함수 본문 그대로 페이지 스크립트에 넣을 수 있다(CHAT_SCRIPT).

export function parseChat(rawLines){
 const SEP='── 화면 갱신 ──';
 const ANSI=/\x1b\[[0-?]*[ -/]*[@-~]/g;
 const norm=s=>String(s).replace(/\s+/g,' ').trim();
 const isRule=l=>/^\s*[─━═\-_]{8,}\s*$/.test(l);
 const isNote=l=>/^… .* …$/.test(l.trim());
 const isNoise=l=>/^\s*(⏵|⚠\s*ai-usage|\?\s*for shortcuts|←\s*for agents|esc to (interrupt|cancel)|Press up to edit|[▸○]\s*(Worked|Thought) for|✻|※\s*recap|[✢✳✶✽]\s|[⠀-⣿])/.test(l)
  ||/^\s*[*·✢✳✶✻✽]\s+[A-Za-z][A-Za-z-]*(…|\.\.\.)(\s*\(.*\))?\s*$/.test(l)         // Claude 스피너: * Crystallizing… (2m 3s · …)
  ||/^\s*(?:(?:⎿|●)\s+)?Running\s+\d+\s+[A-Za-z ]{1,30}(…|\.\.\.)(\s*\(.*\))?\s*$/.test(l)   // 진행중: Running 1 shell command…
  ||/^\s*⎿\s+(Running|Waiting|Working|Thinking)\b[^\n]{0,60}(…|\.\.\.)(\s*\(.*\))?\s*$/.test(l)
  ||/^\s*(⎿|└)\s+Tip:/.test(l)||/^\s*●\s*\[\d{1,2}:\d{2}:\d{2}\]/.test(l)
  ||/^\s*[\w.\- ]+\s(low|medium|high|xhigh)\s*·\s/.test(l)||/\bauto\s*·\s.*\b(low|medium|high)\b/.test(l);
 const toolish=t=>/\s·\s\d+(\.\d+)?s$/.test(t)||/^(Ran|Explored|Edited|Edit|Wrote|Write|Searched|Listed|Called|Waited|Updated|Monitor|Bash|PowerShell)\b/.test(t)||/^[A-Za-z][\w.:-]*\(/.test(t);
 const isSys=t=>/^(Scheduled \d+ (timer|task)s?|Ran \d+ [A-Za-z ]{1,30}$|Working \(.*(esc to interrupt|\d+[smh])|Workingb.*\d+ background terminals? running|\d+ background terminals? running|Waiting for background terminal)/.test(t);
 const REQ=/^── Session Desk 요청 /;

 function parseBlock(lines){
  const clean=lines.map(x=>String(x).replace(ANSI,'').replace(/\s+$/,''));
  const first=clean.findIndex(l=>l.trim());
  if(first>=0&&REQ.test(clean[first])){
   const body=clean.slice(first+1).filter(l=>!isNote(l)).join('\n').trim();
   return body?[{kind:'user',via:'모니터 요청',head:'',text:body}]:[];
  }
  const msgs=[];let cur=null,blank=false;
  const start=(kind,text,extra)=>{cur={kind,lines:[text],...extra};msgs.push(cur);blank=false};
  for(const l of clean){
   if(isNote(l))continue;
   if(isRule(l)){cur=null;blank=false;continue}
   if(isNoise(l))continue;
   if(!l.trim()){if(cur)blank=true;continue}
   let m;
   const sysT=l.replace(/^\s*(?:[●•⎿└]\s*)?/,'');
   if(isSys(sysT)&&!/^(?:❯|›|>)/.test(l)){start('tool',sysT.replace(/\s*\(ctrl\+o to expand\)\s*$/,''));continue}
   if((m=l.match(/^(?:❯|›|>)\s?(.*)$/))){
    const text=m[1];
    if(!text.trim()||/^(Ask |Type your message|Try ")/.test(text)){cur=null;blank=false;continue}
    const h=text.match(/^<hc from="?([^">\s]+)"?[^>]*>(.*)$/);
    if(h){const open=!h[2].includes('</hc>');start('hc',h[2].replace('</hc>','').trim(),{from:h[1],open})}
    else start('user',text);
    continue;
   }
   if((m=l.match(/^[●•]\s+(.*)$/))){
    const text=m[1].replace(/\s*\(ctrl\+o to expand\)\s*$/,'');
    start(toolish(text)?'tool':'ai',text);
    continue;
   }
   if((m=l.match(/^\s*(?:⎿|└|│|├)\s?(.*)$/))){
    if(cur&&cur.kind==='tool')cur.lines.push(m[1]);
    else start('tool','(도구 결과)',{});
    continue;
   }
   const t=l.replace(/^ {1,2}/,'');
   if(cur&&cur.kind==='hc'&&cur.open){
    if(blank)cur.lines.push('');
    if(t.includes('</hc>')){cur.open=false;cur.lines.push(t.replace('</hc>','').trimEnd())}else cur.lines.push(t);
    blank=false;continue;
   }
   if(!cur){start('ai',t.trim());continue}
   if(blank&&(cur.kind==='tool'||cur.kind==='user'||cur.kind==='hc')){start('ai',t.trim());continue}
   if(blank)cur.lines.push('');
   cur.lines.push(t);blank=false;
  }
  return msgs.map(c=>{
   const head=c.lines[0],body=c.lines.slice(1).join('\n').trim();
   return c.kind==='tool'?{kind:'tool',head,text:body}:{kind:c.kind,from:c.from,head:'',text:c.lines.join('\n').trim()};
  }).filter(c=>c.head||c.text);
 }

 const blocks=[];let curB=[];
 for(const x of rawLines){if(x===SEP){blocks.push(curB);curB=[]}else curB.push(x)}
 blocks.push(curB);

 let out=[];
 const keyOf=m=>norm((m.head||'')+' '+(m.text||''));
 const same=(a,b)=>a.kind===b.kind&&(a.from||'')===(b.from||'');
 const related=(a,b)=>a===b||(Math.min(a.length,b.length)>=12&&(a.includes(b)||b.includes(a)));
 for(const bm of blocks.map(parseBlock)){
  bm.forEach(m=>{m.key=keyOf(m)});
  if(!bm.length)continue;

  // Match exact text first. A partial match must be next to a confirmed exact match.
  const matches=new Map();
  const exactPositions=new Map();
  const lower=Math.max(0,out.length-120);
  const exact=(old,card)=>same(old,card)&&old.key===card.key;
  const hasContext=(j,i)=>{
   if(bm[j].key.length>=40)return true;
   if(exactPositions.get(j+1)===i+1)return true;
   if(j===0)return i>=out.length-3;
   return out.slice(Math.max(0,i-3),i).some(m=>exact(m,bm[j-1]));
  };
  for(let j=bm.length-1;j>=0;j--){
   for(let i=out.length-1;i>=lower;i--){
    if(matches.has(i)||!exact(out[i],bm[j])||!hasContext(j,i))continue;
    matches.set(i,j);
    exactPositions.set(j,i);
    break;
   }
  }
  for(let j=0;j<bm.length;j++){
   if(exactPositions.has(j))continue;
   const prev=exactPositions.get(j-1),next=exactPositions.get(j+1);
   if(prev===undefined&&next===undefined)continue;
   const i=prev===undefined?next-1:prev+1;
   if(i<lower||i>=out.length||matches.has(i)||(next!==undefined&&next!==i+1))continue;
   if(same(out[i],bm[j])&&related(out[i].key,bm[j].key))matches.set(i,j);
  }
  if(!matches.size){out.push(...bm);continue}

  // An ordered match ending inside the previous history can be a scrolled or
  // shortened capture. Keep the known cards after it in their original order.
  let lastMatch=-1,lastPosition=-1,ordered=true;
  for(let i=lower;i<out.length;i++){
   if(!matches.has(i))continue;
   const j=matches.get(i);
   if(j<lastMatch)ordered=false;
   if(j>lastMatch){lastMatch=j;lastPosition=i}
   if(out[i].key.length>bm[j].key.length)bm[j]=out[i];
  }
  const historyEnd=ordered&&lastMatch===bm.length-1?lastPosition+1:out.length;
  const tail=out.slice(historyEnd);

  // Keep older-only cards before their next surviving neighbor.
  const history=bm.map(()=>[]);
  let before=Math.min(lastMatch+1,bm.length-1);
  for(let i=historyEnd-1;i>=0;i--){
   if(matches.has(i))before=Math.min(before,matches.get(i));
   else history[before].push(out[i]);
  }
  out=bm.flatMap((card,i)=>[...history[i].reverse(),card]).concat(tail);
 }
 return out;
}

// Status words are hints from the capture. Skip code and common negated or zero-count results.
export function chatHighlights(head,text){
 const rules=[
  ['error','오류·실패',/\b(?:errors?|fail(?:ed|ure)|fatal)\b|오류|실패/i],
  ['waiting','승인·확인 요청',/\b(?:approval|confirmation)\s+(?:is\s+)?(?:required|needed|requested|pending)\b|\b(?:awaiting|waiting for|requires?|needs?|request(?:ing|ed)?)\s+(?:(?:your|user)\s+)?(?:approval|confirmation)\b|\b(?:please\s+(?:approve|confirm)|(?:approve|confirm)\s*\?)|(?:승인|확인)(?:을|이)?\s*(?:요청|필요|대기|부탁|해\s*주)/i],
  ['done','완료·통과',/\b(?:passed|completed|succeeded)\b|완료|통과/i],
 ];
 const found=new Set();
 let fence='';
 for(const line of [head,...text.split('\n')]){
  const marker=line.trim().match(/^(\x60{3,}|~{3,})/)?.[1];
  if(marker){if(!fence)fence=marker;else if(marker.startsWith(fence))fence='';continue}
  if(fence)continue;
  const prose=line.replace(/\x60[^\x60]*\x60/g,'')
   .replace(/\b(?:0|no|without)\s+(?:errors?|failed|failures?)\b|(?:오류|실패)\s*(?:없|0\s*건)|\b(?:errors?|failed|failures?)\s*:\s*0\b/gi,'')
   .replace(/\b(?:not|never|0)\s+(?:yet\s+)?(?:passed|completed|succeeded)\b|(?:완료|통과)\s*(?:전(?:\s|$)|예정|하지\s*않)|\b(?:approval|confirmation)\s+(?:is\s+)?not\s+(?:required|needed)\b/gi,'');
  for(const [kind,,pattern] of rules)if(pattern.test(prose))found.add(kind);
 }
 return rules.filter(([kind])=>found.has(kind)).map(([kind,label])=>[kind,label]);
}

export function renderChatInto(box,panel,msgs,aiLabel){
 const MAX=60;
 const open=panel._chatOpen||(panel._chatOpen=new Set());
 const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const nodes=[];
 const addHighlights=(header,m)=>{
  for(const [kind,label] of chatHighlights(m.head,m.text))header.append(mk('span','chat-chip chat-chip-'+kind,label));
 };
 if(!msgs.length){nodes.push(mk('div','chat-empty','아직 구분할 대화가 없습니다. 원문 보기에서 화면을 확인하세요.'))}
 else{
  const shown=msgs.slice(-MAX);
  if(msgs.length>shown.length)nodes.push(mk('div','chat-note','… 이전 '+(msgs.length-shown.length)+'개 메시지는 생략되었습니다 …'));
  for(const m of shown){
   const key=m.kind+'|'+String(m.key||'').slice(0,60);
   if(m.kind==='tool'){
    const d=document.createElement('details');d.className='chat-card chat-tool';
    if(open.has(key))d.open=true;
    d.addEventListener('toggle',()=>{if(d.open)open.add(key);else open.delete(key)});
    const sm=mk('summary','chat-tool-head','⚙ '+(m.head||'도구 실행'));d.append(sm);addHighlights(sm,m);
    if(m.text)d.append(mk('div','chat-tool-body',m.text));
    nodes.push(d);continue;
   }
   const c=mk('div','chat-card chat-'+m.kind);
   const who=m.kind==='user'?(m.via||'사용자 지시'):m.kind==='hc'?('hc 메시지'+(m.from?' · '+m.from:'')):(aiLabel||'AI');
   const header=mk('div','chat-who');
   header.append(mk('span','chat-author',who));
   addHighlights(header,m);
   c.append(header,mk('div','chat-text',m.text));
   nodes.push(c);
  }
 }
 nodes.push(mk('div','chat-foot','화면 캡처를 해석해 나눈 보기입니다. 정확한 내용은 원문 보기에서 확인하세요.'));
 box.replaceChildren(...nodes);
}

export const CHAT_SCRIPT=[parseChat,chatHighlights,renderChatInto].map(f=>f.toString()).join('\n');

export const CHAT_CSS=String.raw`
.view-tabs{display:inline-flex;gap:0;border:1px solid var(--line);border-radius:8px;overflow:hidden}.view-tabs button{border:0;border-radius:0;background:transparent;color:var(--ink);padding:5px 11px;font-size:12px}.view-tabs button[aria-pressed="true"]{background:var(--green);color:var(--primary-ink,#fff);font-weight:650}
.session-panel .terminal.chatview{white-space:normal;overflow-wrap:anywhere;font:13px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column;gap:10px}
.chat-card{border-radius:10px;padding:10px 13px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#e6ede6;max-width:100%}
.chat-who{display:flex;flex-wrap:wrap;align-items:center;gap:3px 6px;font-size:11px;font-weight:700;letter-spacing:.3px;margin-bottom:4px}
.chat-author{opacity:.75}
.chat-chip{display:inline-block;margin-inline-start:4px;padding:1px 6px;border-radius:999px;background:var(--chat-chip-bg);color:var(--chat-chip-ink);font:600 10px/1.5 system-ui,sans-serif;letter-spacing:0;white-space:nowrap;vertical-align:middle}
.chat-who .chat-chip{margin-inline-start:0}
.chat-chip-error{--chat-chip-bg:rgba(214,68,58,.16);--chat-chip-ink:#ffb6ad}
.chat-chip-waiting{--chat-chip-bg:rgba(224,138,30,.16);--chat-chip-ink:#f3cd86}
.chat-chip-done{--chat-chip-bg:rgba(63,143,120,.2);--chat-chip-ink:#ade3cf}
.chat-tool:has(.chat-chip) .chat-tool-head{white-space:normal;overflow-wrap:anywhere}
.chat-text{white-space:pre-wrap;overflow-wrap:anywhere}
.chat-user{align-self:flex-end;background:rgba(115,160,95,.28);border-color:rgba(160,205,130,.45);max-width:92%}
.chat-ai{align-self:flex-start;max-width:96%}
.chat-hc{align-self:center;background:rgba(240,190,90,.14);border-color:rgba(240,190,90,.5);width:96%}
.chat-tool{background:transparent;border-style:dashed;padding:6px 11px;font-size:12px;opacity:.85}
.chat-tool-head{cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;list-style-position:inside}
.chat-tool[open] .chat-tool-head{white-space:normal;overflow-wrap:anywhere}
.chat-tool-body{margin:6px 0 0;padding:8px;background:rgba(0,0,0,.25);border-radius:6px;overflow-x:auto;white-space:pre;font:12px/1.6 ui-monospace,Consolas,monospace}
.chat-note,.chat-foot,.chat-empty{font-size:11px;color:#a9c09f;text-align:center}
`;
