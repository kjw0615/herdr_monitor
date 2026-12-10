import {readFile,appendFile} from 'node:fs/promises';
import path from 'node:path';
import {matchesSession} from './discovery.mjs';
import {readLatestScreen} from './screen.mjs';
export const normalize=s=>String(s).replace(/\s+/g,' ').trim();
export function pendingInput(text,prompt){
 const lines=String(text).split(/\r?\n/),inputs=lines.filter(l=>/^(?:›|>)\s/.test(l));
 const last=inputs.at(-1)?.replace(/^(?:›|>)\s*/, '')||'';
 const prefix=normalize(prompt).slice(0,18);
 return prefix.length>=5&&normalize(last).startsWith(prefix);
}
export function activity(text){return /(?:• Working|esc to interrupt|✻|✶|✽|✢|✳|⏳)/i.test(String(text))}
export function responseAfterPrompt(text,prompt){const haystack=String(text).replace(/\s+/g,''),needle=String(prompt).replace(/\s+/g,''),at=haystack.lastIndexOf(needle);return at>=0&&/[•●][^•●]/.test(haystack.slice(at+needle.length))}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export function mailboxEntry(c,target){return '\n\n---\n\n## remote-'+c.id+'\n\n발신자: 사용자 · Session Desk\n수신자: '+target.label+' ('+target.name+' / '+target.address+')\n일시: '+new Date().toISOString()+'\n\n'+c.text+'\n\n전달 규칙: 사용자의 원격 요청입니다. 기존 AGENTS.md와 승인 경계를 유지하세요. 이 요청을 이번 알림 직후 message.md 파일에서 실제로 다시 읽고 처리하세요. 과거 읽기 결과로 새 요청이 없다고 판단하지 마세요. 본인 수신 항목만 삭제하고 결과/차단 사유를 message.md 끝에 `답장: remote-'+c.id+'`로 기록하세요. 변경 파일과 검증 결과를 포함하고 다른 메시지/사용 규칙은 보존하세요.\n';}
export async function deliver({command:c,target,hcCall,workspace,wait=pause,onScreen=async()=>{}}){
 const before=JSON.parse(await hcCall(['get',target.address]));
 if(c.attachmentIds?.length&&!matchesSession(before,target,workspace))return {status:'failed',detail:'Attachment target changed before delivery.'};
 const state=before.status?.state||before.status;
 if(state==='blocked')return {status:'failed',detail:'승인/입력 대기 중인 세션입니다. 기존 대기 항목을 먼저 확인하세요.'};
 let beforeText='';try{beforeText=JSON.parse(await hcCall(['read',target.address,'--json','--lines','0'])).text||''}catch{}
 const claude=target.agent==='claude';let prompt=c.text;
 if(claude){
  const mailbox=path.join(workspace,'message.md');let old='';try{old=await readFile(mailbox,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
  if(!old.includes('## remote-'+c.id))await appendFile(mailbox,mailboxEntry(c,target),'utf8');
  prompt='message.md 확인';
 }
 await hcCall(['send','--',target.address,prompt]);
 let retried=false,text='',after=before;
 for(let i=0;i<6;i++){
  if(i)await wait(500);
  after=JSON.parse(await hcCall(['get',target.address]));
  text=(await readLatestScreen({hcCall,address:target.address,agent:target.agent,status:after.status?.state})).text||'';
  // Publishing a screen must never cause a prompt to be retried or interrupted.
  try{await onScreen({text,session:after})}catch{}
  if(pendingInput(text,prompt)){
   if(!retried&&(after.status?.state||after.status)!=='blocked'){
    // Only the exact prompt left in the compose line permits one extra Enter.
    await hcCall(['keys',target.address,'enter']);retried=true;continue;
   }
   return {status:'uncertain',detail:'입력창에 요청이 남아 있어 실행을 확인하지 못했습니다. 세션을 확인하세요. 자동 재전송하지 않습니다.'};
  }
  if(Number(after.turn)>Number(before.turn)||(!activity(beforeText)&&activity(text))||(text!==beforeText&&responseAfterPrompt(text,prompt))){return {status:'accepted',detail:'세션에서 새 실행/접수를 확인했습니다.'+(retried?' 남아 있던 입력은 Enter 한 번으로 제출했습니다.':'')+(claude?' 결과는 출력과 message.md에서 확인하세요.':' 작업 완료는 출력에서 확인하세요.')}}
 }
 return {status:'submitted',detail:'입력 제출은 확인했으나 새 작업 시작은 아직 확인되지 않았습니다. 작업 중인 세션에서는 다음 입력으로 대기할 수 있습니다.'};
}
