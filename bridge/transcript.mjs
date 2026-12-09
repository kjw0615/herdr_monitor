// Bridge-side capture store: raw (redacted) screen captures plus the latest Session Desk request, kept
// within the Worker's 48,000-unit / 400-line budget. Never guesses overlap and never deletes lines it
// cannot account for; whatever is dropped is reported in the metadata.
export const MODE='bridge-captures-v1';
export const LIMITS={sessions:20,lines:400,chars:48000,requestChars:8000,requestLines:200,lineChars:2000};
export const SEP='── 화면 갱신 ──';
const DELIVERY=new Set(['sending','submitted','accepted','uncertain','failed']);
const ANSI=/\x1b\[[0-?]*[ -/]*[@-~]/g;
// A line over the cap is cut and the result is flagged, so callers report it (never a silent cut).
const clipLines=(text,max)=>{let clipped=false;const out=String(text).replace(ANSI,'').split(/\r?\n/).map(l=>{if(l.length<=max)return l;clipped=true;return l.slice(0,max)+'…'});out.clipped=clipped;return out};
const bullet=l=>/^\s*[•●]\s+\S/.test(l)&&!/(?:Working|Thinking|esc to interrupt)/i.test(l);
const norm=s=>String(s).replace(/\s+/g,' ').trim();

export function createTranscriptStore({generation=Date.now().toString(36)+Math.random().toString(36).slice(2,8),now=Date.now,limits={}}={}){
 const L={...LIMITS,...limits},sessions=new Map();let tick=0;
 const keyOf=k=>typeof k==='string'?k:[k.projectKey||'',k.id,k.createdMs].join(':');
 function entry(key,create=true){
  let e=sessions.get(key);
  if(!e&&create){
   e={blocks:[],nextSeq:1,seq:0,startedAt:now(),truncated:false,reason:'',reset:sessions.evicted?.delete(key)||false,lastAt:0,lastText:null,request:null,used:0};sessions.set(key,e);
   while(sessions.size>L.sessions){const old=[...sessions].filter(([k])=>k!==key).sort((a,b)=>a[1].used-b[1].used)[0];if(!old)break;sessions.delete(old[0]);(sessions.evicted??=new Set()).add(old[0])}
  }
  if(e)e.used=++tick;return e;
 }
 const total=blocks=>{const body=blocks.reduce((n,b)=>n+b.lines.length,0),lines=body+Math.max(0,blocks.length-1);return {lines,chars:blocks.reduce((n,b)=>n+b.lines.reduce((m,l)=>m+l.length,0),0)+SEP.length*Math.max(0,blocks.length-1)+Math.max(0,lines-1)}};
 function fit(e){
  const over=()=>{const t=total(e.blocks);return t.lines>L.lines||t.chars>L.chars?(t.lines>L.lines?'lines':'chars'):''};
  let why;
  while((why=over())){
   const pinned=e.request?.blockSeq,last=e.blocks.at(-1);
   const i=e.blocks.findIndex(b=>b!==last&&b.seq!==pinned);
   if(i>=0){e.blocks.splice(i,1);e.truncated=true;e.reason=why;continue}
   if(last.lines.length>1){const drop=Math.max(1,Math.min(last.lines.length-1,why==='lines'?total(e.blocks).lines-L.lines:Math.ceil((total(e.blocks).chars-L.chars)/80)));last.lines.splice(0,drop);last.skip+=drop;e.truncated=true;e.reason='single';continue}
   if(last.lines[0].length>1){last.lines[0]=last.lines[0].slice(-Math.max(1,L.chars-2000));e.truncated=true;e.reason='single';if(!over())break;continue}
   break;
  }
 }
 function addCapture(k,text,{observedAt=now()}={}){
  const e=entry(keyOf(k));text=String(text??'');
  if(!text.trim())return false;
  if(observedAt&&observedAt<e.lastAt)return false;                 // older read finishing late
  e.lastAt=Math.max(e.lastAt,observedAt||0);
  if(text===e.lastText)return false;
  const cl=clipLines(text,L.lineChars);if(cl.clipped){e.truncated=true;e.reason||='line'}
  e.lastText=text;e.blocks.push({seq:e.nextSeq++,type:'capture',lines:cl,skip:0,at:observedAt});e.seq++;fit(e);return true;
 }
 function addRequest(k,{commandId,text,prompt='',sentAt=now(),via=''}){
  const e=entry(keyOf(k));
  if(e.request?.commandId===commandId)return false;                // idempotent per command
  const baseline=new Set((e.lastText==null?[]:e.lastText.split(/\r?\n/)).filter(bullet).map(norm));
  let body=clipLines(String(text).slice(0,L.requestChars),L.lineChars),cut=String(text).length>L.requestChars;
  if(body.clipped){e.truncated=true;e.reason||='line'}
  if(body.length>L.requestLines){body=body.slice(0,L.requestLines);cut=true}
  const head='── Session Desk 요청 '+String(commandId).slice(0,8)+(via?' ('+via+')':'')+' ──';
  const lines=[head,...body,...(cut?['… 요청 본문이 길어 일부만 표시합니다 …']:[])];
  e.blocks.push({seq:e.nextSeq,type:'request',lines,skip:0,at:sentAt});
  e.request={commandId,blockSeq:e.nextSeq++,delivery:'sending',baseline,hadBaseline:e.lastText!=null,prompt:norm(prompt||text).slice(0,18),sentAt};
  e.lastText=null;                                                  // next capture is new information even if the screen looks the same
  e.seq++;fit(e);return true;
 }
 function setDelivery(k,commandId,status){
  const e=entry(keyOf(k),false);if(!e?.request||e.request.commandId!==commandId||!DELIVERY.has(status))return false;
  if(e.request.delivery!==status){e.request.delivery=status;e.seq++}return true;
 }
 // Legacy field name: true only means NEW bullet output appeared after the request (it may be a tool line or
 // progress). It is never evidence of an actual answer or of completion.
 function answerObserved(e){
  const r=e.request;if(!r)return false;
  const after=e.blocks.filter(b=>b.type==='capture'&&b.seq>r.blockSeq);
  for(const b of after){
   const ls=b.lines;let from=0;
   if(!r.hadBaseline){const i=ls.findIndex(l=>r.prompt.length>=5&&norm(l).includes(r.prompt));if(i<0)continue;from=i+1}
   for(let i=from;i<ls.length;i++)if(bullet(ls[i])&&!r.baseline.has(norm(ls[i])))return true;
  }
  return false;
 }
 function render(k){
  const e=entry(keyOf(k),false);if(!e||!e.blocks.length)return null;
  const lines=[],blocks=[];e.blocks.forEach((b,i)=>{if(i)lines.push(SEP);lines.push(...b.lines);blocks.push([b.seq,b.lines.length,b.skip])});
  let text=lines.join('\n');
  if(text.length>L.chars){text=text.slice(-L.chars);e.truncated=true;e.reason='single'}
  const r=e.request;
  return {text,transcript:{mode:MODE,generation,seq:e.seq,startedAt:e.startedAt,truncated:e.truncated,reason:e.reason,reset:e.reset,
   latestCommandId:r?.commandId||'',delivery:r?.delivery||'',requestIncluded:!!r&&e.blocks.some(b=>b.seq===r.blockSeq),answerObserved:answerObserved(e),blocks}};
 }
 return {addCapture,addRequest,setDelivery,render,has:k=>sessions.has(keyOf(k)),size:()=>sessions.size,generation,keyOf,prune(alive){for(const k of [...sessions.keys()])if(!alive.has(k))sessions.delete(k)}};
}
