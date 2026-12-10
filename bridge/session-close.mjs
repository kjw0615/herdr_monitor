import {matchesSession} from './discovery.mjs';
import {terminalOptions} from '../shared/session-create.mjs';

export async function closeSession({request,target,workspace,hcCall}){
 const options=terminalOptions(request);
 if(!options||target?.id!==options.terminal||target.createdMs!==options.createdMs)
  return {status:'failed',detail:'대상 세션이 변경되었습니다.'};
 const {terminal,createdMs}=options;
 try{
  const current=JSON.parse(await hcCall(['get',terminal]));
  if(!matchesSession(current,target,workspace))return {status:'failed',detail:'대상 세션이 변경되었습니다.'};
 }catch{return {status:'failed',detail:'Herdr Core에서 대상 세션을 확인하지 못했습니다.'};}

 try{
  const result=JSON.parse(await hcCall(['kill','--json',terminal]));
  if(result?.error)return {status:'failed',terminal,detail:'Herdr Core가 세션 종료를 거부했습니다.'};
  if(result?.state==='finished'&&result.address===terminal&&Number(result.created_ms)===createdMs)
   return {status:'accepted',terminal};
  return {status:'uncertain',terminal,detail:'세션 종료 결과를 확인하지 못했습니다. 세션 목록에서 상태를 확인해 주세요.'};
 }catch{return {status:'uncertain',terminal,detail:'세션 종료 여부를 확인하지 못했습니다. 같은 요청을 자동 재실행하지 않습니다.'};}
}
