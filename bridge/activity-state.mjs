import {createHash} from 'node:crypto';
export function activityState(terminal,text,agent){
 const reported=terminal.status?.state||(typeof terminal.status==='string'?terminal.status:null);
 if(reported){return {status:reported,completionId:reported==='done'?'reported:'+Number(terminal.turn||0)+':'+Number(terminal.status_ms||0):''}}
 const footer=String(text).split(/\r?\n/).slice(-12).join('\n');
 if(/[•◦]\s*Working|esc to interrupt/i.test(footer))return {status:'working',completionId:''};
 if(agent==='codex'){
  const matches=[...String(text).matchAll(/^\s*Worked for [^\r\n]+/gm)],last=matches.at(-1);
  if(last){const prefix=String(text).slice(0,last.index);const starts=[...prefix.matchAll(/(?:^|\n)[•●] /g)];const answer=starts.length?prefix.slice(starts.at(-1).index):prefix.slice(-500);return {status:'done',completionId:'codex:'+createHash('sha256').update((last[0]+answer).replace(/\s+/g,'')).digest('hex').slice(0,32)}}
 }
 return {status:'idle',completionId:''};
}
