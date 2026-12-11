import {LOCAL_TERMINAL,sessionOptions} from '../shared/session-create.mjs';

const launch={
 antigravity:['agy','--dangerously-skip-permissions'],
 claude:['claude','--permission-mode','auto'],
 codex:['codex','--dangerously-bypass-approvals-and-sandbox'],
};

export async function launchSession({request,workspace,hcCall}){
 const options=sessionOptions(request);
 if(!options)return {status:'failed',detail:'세션 생성 옵션이 올바르지 않습니다.'};
 const [program,...fullAccessFlags]=launch[options.agent];
 const argv=[program,...(options.fullAccess?fullAccessFlags:[])];
 // The shared Codex daemon can show the same thread in independent Herdr terminals.
 if(options.agent==='codex')argv.push('--no-daemon','--cd',workspace);
 if(options.model)argv.push('--model',options.model);
 let result;
 try{
  result=JSON.parse(await hcCall(['run','--bg','--json','--no-parent','--cwd',workspace,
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
