import {LOCAL_TERMINAL,sessionOptions} from '../shared/session-create.mjs';
import {detectAgent,samePath} from './discovery.mjs';

const launch={
 antigravity:['agy','agy --dangerously-skip-permissions'],
 claude:['claude','claude --dangerously-skip-permissions'],
 codex:['codex','codex --dangerously-bypass-approvals-and-sandbox'],
};

export async function launchSession({request,workspace,appCall,hcCall,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 const options=sessionOptions(request);
 if(!options)return {status:'failed',detail:'세션 생성 옵션이 올바르지 않습니다.'};
 let listing;
 try{
  listing=JSON.parse(await appCall(['ls']));
 }catch(error){
  if(error?.code==='ENOENT')return {status:'failed',detail:'PC에서 herdr-app.exe 실행 경로를 찾을 수 없습니다.'};
  if(/no Herdr window/i.test(error?.stderr||''))return {status:'failed',detail:'PC에서 Herdr 데스크톱 창을 열고 프로젝트 스페이스를 확인해 주세요.'};
  return {status:'failed',detail:'Herdr 스페이스 목록을 읽지 못했습니다.'};
 }
 if(!Array.isArray(listing?.spaces))return {status:'failed',detail:'Herdr 스페이스 목록 형식을 확인하지 못했습니다.'};
 const spaces=listing.spaces.filter(s=>s&&typeof s.id==='string'&&s.id&&!s.id.startsWith('-')
  &&!s.machine&&typeof s.folder==='string'&&samePath(s.folder,workspace));
 const space=spaces.find(s=>s.active===true)??(spaces.length===1?spaces[0]:null);
 if(!space)return {status:'failed',detail:spaces.length
  ?'일치하는 Herdr 스페이스가 여러 개입니다. PC에서 대상 스페이스를 선택해 주세요.'
  :'이 프로젝트 폴더와 일치하는 로컬 Herdr 스페이스가 없습니다.'};

 let created;
 try{
  created=JSON.parse(await appCall(['do','tab.new','--space',space.id,'--folder',workspace,'--name',options.displayName]));
 }catch(error){
  if(error?.code==='ENOENT'||/no Herdr window/i.test(error?.stderr||''))return {status:'failed',detail:'Herdr 창 연결이 끊겼습니다. PC에서 Herdr 창을 확인해 주세요.'};
  try{
   if(JSON.parse(error?.stdout||'null')?.error)return {status:'failed',detail:'Herdr가 프로젝트 스페이스에 탭을 만들지 못했습니다.'};
  }catch{/* A missing response does not prove that the tab was not created. */}
  return {status:'uncertain',detail:'Herdr 탭 생성 결과를 확인하지 못했습니다. PC에서 생성 여부를 확인해 주세요.'};
 }
 if(created?.error)return {status:'failed',detail:'Herdr가 프로젝트 스페이스에 탭을 만들지 못했습니다.'};
 if(typeof created?.space==='string'&&created.space!==space.id)return {status:'uncertain',detail:'생성된 탭의 Herdr 스페이스가 요청과 다릅니다.'};
 const terminal=created?.terminal;
 if(typeof terminal!=='string'||!LOCAL_TERMINAL.test(terminal))return {status:'uncertain',detail:'새 로컬 터미널 주소를 확인하지 못했습니다.'};

 try{
  const current=JSON.parse(await hcCall(['get',terminal]));
  if(current.state!=='live'||!samePath(current.cwd,workspace))return {status:'failed',terminal,detail:'새 터미널의 작업 폴더를 확인하지 못했습니다.'};
  await hcCall(['label',terminal,'display-name='+options.displayName]);
 }catch{return {status:'failed',terminal,detail:'탭은 생성됐으나 터미널 확인 또는 이름 설정에 실패했습니다.'}}
 try{
  const response=JSON.parse(await hcCall(['send','--',terminal,launch[options.agent][Number(options.fullAccess)]]));
  if(response?.started===false)return {status:'failed',terminal,detail:'탭은 생성됐으나 AI 실행 명령이 제출되지 않았습니다.'};
 }catch{return {status:'uncertain',terminal,detail:'탭은 생성됐으나 AI 실행 명령의 제출 여부를 확인하지 못했습니다.'}}

 for(let attempt=0;attempt<5;attempt++){
  if(attempt)await wait(400);
  try{
   const state=JSON.parse(await hcCall(['get',terminal]));
   if(state.state==='live'&&detectAgent(state.status?.app||state.foreground?.name)===options.agent)return {status:'accepted',terminal};
  }catch{/* The next bridge sync can discover the terminal. */}
 }
 return {status:'submitted',terminal,detail:'실행 명령을 제출했습니다. Herdr에서 시작 여부를 확인해 주세요.'};
}
