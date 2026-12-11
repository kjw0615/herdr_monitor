// 대화 카드 보기: 화면 캡처 원문(줄 배열)을 사용자 지시 / AI 답변 / 도구 실행 / hc 메시지로 "추정"해 나눈다.
// 원문은 건드리지 않고 화면 표시만 바꾼다. parseChat/renderChatInto 는 서로·바깥 변수를 참조하지 않아
// 함수 본문 그대로 페이지 스크립트에 넣을 수 있다(CHAT_SCRIPT).

export function parseChat(rawLines,agent){
 const codex=agent==='codex';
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
  ||/^\s*[\w.\- ]+\s(low|medium|high|xhigh)\s*·\s/.test(l)||/\bauto\s*·\s.*\b(low|medium|high)\b/.test(l)
  ||(codex&&/^\s*(?:>_ OpenAI Codex \(v|(?:[•●]\s+)?Working \([^)]*esc to interrupt|(?:▸\s+)?Worked for \d|\d+(?:h|m)\s+\d+% left\s+·|weekly \d+% left\s+·|[▸▾]\s+\d+ tool calls?\s+·\s+Running\b)/.test(l));
 const toolish=t=>/\s·\s\d+(\.\d+)?s$/.test(t)||/^(Ran|Explored|Edited|Edit|Wrote|Write|Searched|Listed|Called|Waited|Updated|Monitor|Bash|PowerShell)\b/.test(t)||/^[A-Za-z][\w.:-]*\(/.test(t);
 const isSys=t=>/^(Scheduled \d+ (timer|task)s?|Ran \d+ [A-Za-z ]{1,30}$|Working \(.*(esc to interrupt|\d+[smh])|Workingb.*\d+ background terminals? running|\d+ background terminals? running|Waiting for background terminal)/.test(t);
 const REQ=/^── Session Desk 요청 /;

 function parseBlock(lines){
  const clean=lines.map(x=>String(x).replace(ANSI,'').replace(/\s+$/,''));
  const first=clean.findIndex(l=>l.trim());
  if(first>=0&&REQ.test(clean[first])){
   const body=clean.slice(first+1).filter(l=>!isNote(l)).join('\n').trim();
   return body?[{kind:'user',via:'모니터 요청',head:'',text:body,...(codex?{pending:true}:{})}]:[];
  }
  const banner=codex&&clean.findIndex(l=>/^\s*>_ OpenAI Codex \(v/.test(l));
  const msgs=[];let cur=null,blank=false;
  // 맨 아래 입력창의 제출 전 초안: 마지막 프롬프트 줄이고 그 뒤에 AI 출력(●/⎿)이 없으면 카드로 만들지 않는다.
  const PROMPT=/^(?:❯|›|>)(?:\s|$)/;
  let lastPrompt=-1;
  clean.forEach((l,i)=>{if(PROMPT.test(l))lastPrompt=i});
  const outputAfter=lastPrompt>=0&&clean.slice(lastPrompt+1).some(l=>/^\s*[●•⎿└]\s/.test(l)&&!isNoise(l));
  let draft=false,idx=-1;
  const start=(kind,text,extra)=>{cur={kind,lines:[text],...extra};msgs.push(cur);blank=false};
  for(const l of clean){
   idx++;
   if(isNote(l))continue;
   if(isRule(l)){cur=null;blank=false;draft=false;continue}
   if(isNoise(l)||(codex&&banner>=0&&idx>banner&&idx<=banner+2&&/^\s{2,}(?:[~./\\]|[A-Za-z]:[\\/]|permissions:)/.test(l)))continue;
   if(draft)continue;
   if(!l.trim()){if(cur)blank=true;continue}
   let m;
   const sysT=l.replace(/^\s*(?:[●•⎿└]\s*)?/,'');
   if(isSys(sysT)&&!/^(?:❯|›|>)/.test(l)){start('tool',sysT.replace(/\s*\(ctrl\+o to expand\)\s*$/,''));continue}
   if((m=l.match(/^(?:❯|›|>)\s?(.*)$/))){
    const text=m[1];
    if(!text.trim()||/^(Ask |Type your message|Try ")/.test(text)){cur=null;blank=false;continue}
    const h=text.match(/^<hc from="?([^">\s]+)"?[^>]*>(.*)$/);
    if(h){const open=!h[2].includes('</hc>');start('hc',h[2].replace('</hc>','').trim(),{from:h[1],open})}
    else if(idx===lastPrompt&&!outputAfter){draft=true;cur=null;blank=false}
    else start('user',text);
    continue;
   }
   if(codex&&(m=l.match(/^\s*[▸▾]\s+((?:Ran|Explored|Edited|Searched|Called)\b.*)$/))){start('tool',m[1]);continue}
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
  if(codex&&bm[0].pending){out.push(...bm);continue}

  // Match exact text first. A partial match must be next to a confirmed exact match.
  const matches=new Map();
  const exactPositions=new Map();
  const lower=Math.max(0,out.length-120);
  const exact=(old,card)=>!old.pending&&same(old,card)&&old.key===card.key;
  const hasContext=(j,i)=>{
   if(bm[j].key.length>=40)return true;
   if(exactPositions.get(j+1)===i+1)return true;
   if(j===0)return i>=out.length-3;
   return out.slice(Math.max(0,i-3),i).some(m=>exact(m,bm[j-1]));
  };
  let ceiling=out.length;
  for(let j=bm.length-1;j>=0;j--){
   for(let i=(codex?ceiling:out.length)-1;i>=lower;i--){
    if(matches.has(i)||!exact(out[i],bm[j])||!hasContext(j,i))continue;
    matches.set(i,j);
    exactPositions.set(j,i);
    if(codex)ceiling=i;
    break;
   }
  }
  for(let j=0;j<bm.length;j++){
   if(exactPositions.has(j))continue;
   const prev=exactPositions.get(j-1),next=exactPositions.get(j+1);
   if(prev===undefined&&next===undefined)continue;
   const i=prev===undefined?next-1:prev+1;
   if(i<lower||i>=out.length||matches.has(i)||out[i].pending||(next!==undefined&&next!==i+1))continue;
   if(same(out[i],bm[j])&&related(out[i].key,bm[j].key))matches.set(i,j);
  }
  const consumed=new Set();
  if(codex){
   // A request block may survive after the capture that preceded it was evicted.
   // Reconcile it with an unmatched terminal prompt at that prompt's position.
   const matchedCards=new Set(matches.values());
   const lastAnchor=Math.max(-1,...matchedCards);
   let nextRequest=0;
   for(let j=lastAnchor+1;j<bm.length;j++){
    if(bm[j].kind!=='user')continue;
    const i=out.findIndex((m,k)=>k>=nextRequest&&m.pending&&m.key===bm[j].key);
    if(i<0)continue;
    bm[j].via=out[i].via;
    consumed.add(i);
    nextRequest=i+1;
   }

   // When Codex collapses its work log, the last answer replaces its partial
   // text. Match that expansion only within an already matched turn.
   const j=bm.length-1;
   const turn=bm.findLastIndex(m=>m.kind==='user'||m.kind==='hc');
   const oldTurn=exactPositions.get(turn);
   if(bm[j].kind==='ai'&&!matchedCards.has(j)&&oldTurn!==undefined
      &&!out.slice(oldTurn+1).some(m=>m.kind==='user'||m.kind==='hc')){
    const i=out.findLastIndex(m=>m.kind==='ai');
    const latestAnchor=Math.max(-1,...matches.keys());
    if(i>latestAnchor&&Math.min(out[i].key.length,bm[j].key.length)>=8
      &&(bm[j].key.startsWith(out[i].key)||out[i].key.startsWith(bm[j].key)))matches.set(i,j);
   }
  }
  // 입력 중 초안이 자라는 경우: 기록 끝의 사용자 카드가 새 캡처 끝 사용자 카드의 앞부분/연장이면 교체한다.
  const lastOld=out[out.length-1],lastNew=bm[bm.length-1];
  if(!codex&&lastOld&&lastNew&&lastOld.kind==='user'&&lastNew.kind==='user'&&lastOld.key!==lastNew.key&&(lastNew.key.startsWith(lastOld.key)||lastOld.key.startsWith(lastNew.key))&&!matches.has(out.length-1))out.pop();
  if(!matches.size){out=out.filter((_,i)=>!consumed.has(i)).concat(bm);continue}

  // An ordered match ending inside the previous history can be a scrolled or
  // shortened capture. Keep the known cards after it in their original order.
  let lastMatch=-1,lastPosition=-1,ordered=true;
  for(let i=lower;i<out.length;i++){
   if(!matches.has(i))continue;
   const j=matches.get(i);
   if(j<lastMatch)ordered=false;
   if(j>lastMatch){lastMatch=j;lastPosition=i}
   if(out[i].key.length>bm[j].key.length)bm[j]=out[i];
   else if(codex&&out[i].via)bm[j].via=out[i].via;
  }
  const historyEnd=ordered&&lastMatch===bm.length-1?lastPosition+1:out.length;
  let tail=out.slice(historyEnd).filter((_,i)=>!consumed.has(historyEnd+i));
  // 사라진 초안 정리: 새 캡처 맨 아래가 알려진 카드로 끝나는데 기록 끝에 응답 없이 남은 사용자 카드 하나는 초안으로 보고 지운다.
  if(!codex&&ordered&&lastMatch===bm.length-1&&tail.length===1&&tail[0].kind==='user'&&!matches.has(out.length-1))tail=[];

  // Keep older-only cards before their next surviving neighbor.
  const history=bm.map(()=>[]);
  let before=Math.min(lastMatch+1,bm.length-1);
  for(let i=historyEnd-1;i>=0;i--){
   if(consumed.has(i))continue;
   if(matches.has(i))before=Math.min(before,matches.get(i));
   else history[before].push(out[i]);
  }
  out=bm.flatMap((card,i)=>[...history[i].reverse(),card]).concat(tail);
 }
 return out;
}

export function renderChatInto(box,panel,msgs,aiLabel){
 const MAX=60;
 const open=panel._chatOpen||(panel._chatOpen=new Set());
 const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const nodes=[];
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
    const sm=mk('summary','chat-tool-head','⚙ '+(m.head||'도구 실행'));d.append(sm);
    if(m.text)d.append(mk('div','chat-tool-body',m.text));
    nodes.push(d);continue;
   }
   const c=mk('div','chat-card chat-'+m.kind);
   const who=m.kind==='user'?(m.via||'사용자 지시'):m.kind==='hc'?('hc 메시지'+(m.from?' · '+m.from:'')):(aiLabel||'AI');
   c.append(mk('div','chat-who',who),mk('div','chat-text',m.text));
   nodes.push(c);
  }
 }
 box.replaceChildren(...nodes);
}

export const CHAT_SCRIPT=[parseChat,renderChatInto].map(f=>f.toString()).join('\n');

export const CHAT_CSS=String.raw`
.view-tabs{display:inline-flex;gap:0;border:1px solid var(--line);border-radius:8px;overflow:hidden}.view-tabs button{border:0;border-radius:0;background:transparent;color:var(--ink);padding:5px 11px;font-size:12px}.view-tabs button[aria-pressed="true"]{background:var(--green);color:var(--primary-ink,#fff);font-weight:650}
.session-panel .terminal.chatview{white-space:normal;overflow-wrap:anywhere;font:13px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column;gap:10px}
.chat-card{border-radius:10px;padding:10px 13px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#e6ede6;max-width:100%}
.chat-who{font-size:11px;font-weight:700;letter-spacing:.3px;margin-bottom:4px;opacity:.75}
.chat-text{white-space:pre-wrap;overflow-wrap:anywhere}
.chat-user{align-self:flex-end;background:#3f6b2c;border-color:#9fd273;border-right-width:4px;color:#f4fbe9;max-width:88%}
.chat-user .chat-who{color:#d7ef9b;opacity:1}
.chat-ai{align-self:flex-start;background:#26384a;border-color:#6f95b8;border-left-width:4px;color:#e8f0f7;max-width:92%}
.chat-ai .chat-who{color:#9cc4e6;opacity:1}
.chat-hc{align-self:center;background:#4a3a1c;border-color:#e0a83c;color:#fbefd2;width:96%}
.chat-hc .chat-who{color:#f2c25c;opacity:1}
.chat-tool{background:#1d2a25;border:1px dashed #58736a;color:#a9c0b6;padding:6px 11px;font-size:12px}
.chat-tool-head{cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;list-style-position:inside}
.chat-tool[open] .chat-tool-head{white-space:normal;overflow-wrap:anywhere}
.chat-tool-body{margin:6px 0 0;padding:8px;background:rgba(0,0,0,.25);border-radius:6px;overflow-x:auto;white-space:pre;font:12px/1.6 ui-monospace,Consolas,monospace}
.chat-note,.chat-foot,.chat-empty{font-size:11px;color:#a9c09f;text-align:center}
`;
