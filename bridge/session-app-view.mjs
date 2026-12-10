import {matchesSession} from './discovery.mjs';
import {terminalOptions} from '../shared/session-create.mjs';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const noWindow=error=>error?.code==='ENOENT'||/no Herdr window/i.test(error?.stderr||'');
const unavailable=()=>({status:'failed',detail:'PC에서 Herdr 데스크톱 앱을 열고 다시 시도해 주세요.'});
async function hasPane(appCall,terminal){
 const listing=JSON.parse(await appCall(['ls']));
 if(!Array.isArray(listing?.spaces))throw Error('Invalid Herdr space listing');
 return listing.spaces.some(space=>space.tabs?.some(tab=>tab.terminals?.some(pane=>pane.terminal===terminal)));
}

export async function openSessionInApp({request,target,workspace,appCall,hcCall,wait=sleep}){
 const options=terminalOptions(request);
 if(!options||target?.id!==options.terminal||target.createdMs!==options.createdMs)
  return {status:'failed',detail:'대상 세션이 변경되었습니다.'};
 const {terminal}=options;
 try{
  const current=JSON.parse(await hcCall(['get',terminal]));
  if(!matchesSession(current,target,workspace))return {status:'failed',detail:'대상 세션이 변경되었습니다.'};
 }catch{return {status:'failed',detail:'Herdr Core에서 대상 세션을 읽지 못했습니다.'};}

 let placed;
 try{placed=await hasPane(appCall,terminal)}
 catch(error){return noWindow(error)?unavailable():{status:'failed',detail:'Herdr 앱의 터미널 배치를 확인하지 못했습니다.'}}

 try{
  const args=placed?['do','agent.focus','--terminal',terminal]:['do','terminal.keep','--terminal',terminal,'--place','tab'];
  const result=JSON.parse(await appCall(args));
  if(result?.error)return {status:'failed',terminal,detail:'Herdr 앱이 세션 표시 요청을 거부했습니다.'};
  if(placed&&result?.pending!==true)return {status:'accepted',terminal};
 }catch(error){
  if(noWindow(error))return unavailable();
  try{
   if(JSON.parse(error?.stdout||'null')?.error)return {status:'failed',terminal,detail:'Herdr 앱이 세션 표시 요청을 거부했습니다.'};
  }catch{/* The machine may already be applying the command. */}
  return {status:'uncertain',terminal,detail:'Herdr 앱에서 세션 표시 여부를 확인하지 못했습니다.'};
 }

 for(let attempt=0;!placed&&attempt<5;attempt++){
  if(attempt)await wait(400);
  try{if(await hasPane(appCall,terminal))return {status:'accepted',terminal}}
  catch{/* Keep may still be pending on the app. */}
 }
 return {status:'submitted',terminal,detail:'Herdr 앱에 표시 요청을 보냈습니다. PC에서 열렸는지 확인해 주세요.'};
}
