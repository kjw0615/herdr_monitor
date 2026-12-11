import path from 'node:path';
import {readLatestScreen} from './screen.mjs';
import {activityState} from './activity-state.mjs';
export const samePath=(a,b)=>!!a&&!!b&&path.resolve(a).replace(/\\/g,'/').toLowerCase()===path.resolve(b).replace(/\\/g,'/').toLowerCase();
const AGENT_LABELS={antigravity:'안티',claude:'클로드',codex:'코덱스'};
export function detectAgent(value){const s=String(value).toLowerCase();if(/(?:^|[\\/\s])codex(?:\.exe)?(?:$|\s)/.test(s))return 'codex';if(/(?:^|[\\/\s])claude(?:-code|\.exe)?(?:$|\s)/.test(s))return 'claude';if(/(?:^|[\\/\s])(?:antigravity|agy)(?:\.exe)?(?:$|\s)/.test(s))return 'antigravity';return null}
function attachArgv(argv){
 if(!Array.isArray(argv))return false;
 const program=path.win32.basename(String(argv[0]||'')).toLowerCase();
 if(program==='hc'||program==='hc.exe')return argv[1]==='attach';
 if(!/^(?:powershell|pwsh|cmd|bash|sh|zsh)(?:\.exe)?$/.test(program))return false;
 const flag=argv.findIndex(arg=>/^(?:-c|-command|\/c)$/i.test(arg));
 return flag>=0&&/^\s*(?:&\s*)?(?:"[^"]*[\\/]hc(?:\.exe)?"|'[^']*[\\/]hc(?:\.exe)?'|(?:[^\s"']*[\\/])?hc(?:\.exe)?)\s+attach(?:\s|$)/i.test(argv[flag+1]||'');
}
const isAttachWrapper=g=>attachArgv(g.argv)||attachArgv(g.foreground?.argv);
function nodeAgent(argv){
 if(!/^(?:node|node\.exe)$/i.test(path.win32.basename(argv?.[0]||'')))return null;
 const entry=String(argv[1]||'').replace(/\\/g,'/').toLowerCase();
 if(entry.endsWith('/@openai/codex/bin/codex.js'))return 'codex';
 if(entry.endsWith('/@anthropic-ai/claude-code/cli.js'))return 'claude';
 return null;
}
const sessionAgent=(g,fallback)=>detectAgent(g.status?.app)||detectAgent(g.foreground?.argv?.[0])
 ||detectAgent(g.foreground?.name)||nodeAgent(g.foreground?.argv)||detectAgent(g.argv?.[0])||detectAgent(fallback);
export function matchesSession(g,target,workspace){
 return g.state==='live'&&!isAttachWrapper(g)&&samePath(g.cwd,workspace)&&(g.name||target.id)===target.name
  &&(Number(g.created_ms)||0)===target.createdMs&&sessionAgent(g)===target.agent;
}
export async function discover({hcCall,workspace,visible=null,completed=new Map()}){
 const ls=JSON.parse(await hcCall(['ls','--json'])),out=[];
 for(const t of ls.terminals||[]){
  if(t.state!=='live'||!samePath(t.cwd,workspace))continue;
  const g=JSON.parse(await hcCall(['get',t.address]));
  const agent=sessionAgent(g,t.agent);
  if(!agent||isAttachWrapper(g)||!samePath(g.cwd,workspace)||g.state!=='live')continue;
  const wanted=visible===null||visible.has(t.address+':'+Number(g.created_ms||0));
  const {completionId:reportedCompletion}=activityState(g,'',agent);
  const capture=wanted||Boolean(reportedCompletion&&completed.get(t.address)!==reportedCompletion);
  let text='';if(capture)try{text=(await readLatestScreen({hcCall,address:t.address,agent,status:g.status?.state,followTerminal:wanted})).text||''}catch{text='최근 출력을 읽지 못했습니다.'}
  const {status,completionId}=activityState(g,text,agent);
  out.push({id:t.address,address:t.address,name:g.name||t.address,role:g.name||t.address,label:g.labels?.['display-name']||AGENT_LABELS[agent]||g.name||t.address,agent,createdMs:Number(g.created_ms)||0,state:g.state,status,statusMessage:typeof g.status?.msg==='string'?g.status.msg.slice(0,1000):'',completionId,turn:Number(g.turn)||0,cols:Number(g.cols)||0,...(capture?{text,screenUpdatedAt:Date.now()}:{})});
 }
 return out.slice(0,60);
}
