import path from 'node:path';
import {samePath} from './discovery.mjs';
import {LOCAL_TERMINAL,sessionOptions} from '../shared/session-create.mjs';

const launch={
 antigravity:['agy','--dangerously-skip-permissions'],
 claude:['claude','--permission-mode','auto'],
 codex:['codex','--dangerously-bypass-approvals-and-sandbox'],
};

async function launchInApp({appCall,hcCall,workspace,argv,displayName}){
 let spaces;
 try{({spaces}=JSON.parse(await appCall(['ls'])))}
 catch(error){
  if(error?.code==='ENOENT'||/no Herdr window/i.test(error?.stderr||''))return null;
  throw error;
 }
 if(!Array.isArray(spaces))throw Error('Invalid Herdr space listing');
 const {terminals}=JSON.parse(await hcCall(['ls','--json']));
 const addresses=new Set(terminals.filter(t=>t.state==='live'&&samePath(t.cwd,workspace)).map(t=>t.address));
 const local=spaces.filter(space=>!space.machine);
 const space=local.find(space=>space.tabs?.some(tab=>tab.terminals?.some(pane=>addresses.has(pane.terminal))))
  ||local.find(space=>samePath(space.folder,workspace));
 const options={folder:workspace,argv,focus:false};
 const command=space?['tab.new',{...options,space:space.id,name:displayName}]
  :['space.new',{...options,name:path.basename(workspace),tab:displayName}];
 // An app-owned pane provides the current OSC palette when the program first queries it.
 const result=JSON.parse(await appCall(['do',command[0],JSON.stringify(command[1])]));
 if(!LOCAL_TERMINAL.test(result?.terminal||''))return result;
 const terminal=result.terminal;
 try{await hcCall(['label',terminal,'display-name='+displayName])}catch{/* The app tab already carries the name. */}
 try{
  const current=JSON.parse(await hcCall(['get',terminal]));
  return {address:terminal,state:current.state};
 }catch{return {address:terminal}}
}

export async function launchSession({request,workspace,hcCall,appCall}){
 const options=sessionOptions(request);
 if(!options)return {status:'failed',detail:'세션 생성 옵션이 올바르지 않습니다.'};
 const [program,...fullAccessFlags]=launch[options.agent];
 const argv=[program,...(options.fullAccess?fullAccessFlags:[])];
 // The shared Codex daemon can show the same thread in independent Herdr terminals.
 if(options.agent==='codex')argv.push('--no-daemon','--cd',workspace);
 if(options.model)argv.push('--model',options.model);
 let result;
 try{
  if(appCall)result=await launchInApp({appCall,hcCall,workspace,argv,displayName:options.displayName});
  if(result==null)result=JSON.parse(await hcCall(['run','--bg','--json','--no-parent','--cwd',workspace,
   '--label','display-name='+options.displayName,'--',...argv]));
 }catch(error){
  if(error?.code==='ENOENT')return {status:'failed',detail:'PC에서 hc 실행 파일을 찾을 수 없습니다.'};
  return {status:'uncertain',detail:'백그라운드 세션 생성 여부를 확인하지 못했습니다. Herdr Core에서 확인해 주세요.'};
 }
 if(result?.error)return {status:'failed',detail:'Herdr Core가 세션 실행 요청을 거부했습니다.'};
 const terminal=result?.address;
 if(typeof terminal!=='string'||!LOCAL_TERMINAL.test(terminal))return {status:'uncertain',detail:'Herdr Core가 새 터미널 주소를 반환하지 않았습니다.'};
 if(result.state==='finished')return {status:'failed',terminal,detail:'AI 프로그램이 시작 직후 종료했습니다.'};
 if(result.state==='live')return {status:'accepted',terminal};
 return {status:'submitted',terminal,detail:'실행을 요청했습니다. 세션 목록에서 시작 여부를 확인해 주세요.'};
}
