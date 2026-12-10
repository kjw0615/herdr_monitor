export const SESSION_CREATE='session-create';
export const SESSION_OPEN_APP='session-open-app';
export const SESSION_CLOSE='session-close';
export const SESSION_ACTIONS=new Map([
 ['/api/sessions/create',SESSION_CREATE],
 ['/api/sessions/open-app',SESSION_OPEN_APP],
 ['/api/sessions/close',SESSION_CLOSE],
]);
export const SESSION_KINDS=new Set(SESSION_ACTIONS.values());
export const LOCAL_TERMINAL=/^t[0-9a-z]{1,32}$/;
export const UUID_V4=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const DEFAULT_MODEL={id:'default',label:'기본값'};
export const SESSION_MODELS={
 antigravity:[
  DEFAULT_MODEL,
  {id:'gemini-4-hydrogen-medium',label:'Gemini 4 Hydrogen (Medium)'},
  {id:'gemini-4-carbon-medium',label:'Gemini 4 Carbon (Medium)'},
  {id:'gemini-4-neon-medium',label:'Gemini 4 Neon (Medium)'},
  {id:'claude-opus-5-5-medium',label:'Claude Opus 5.5 (Medium)'},
  {id:'claude-sonnet-5-5-medium',label:'Claude Sonnet 5.5 (Medium)'},
 ],
 claude:[
  DEFAULT_MODEL,
  {id:'fable',label:'Fable (최신 · 5.2, 사용 크레딧 필요)'},
  {id:'opus',label:'Opus (최신 · 5.5)'},
  {id:'sonnet',label:'Sonnet (최신 · 5.5)'},
  {id:'haiku',label:'Haiku (최신 · 5.5)'},
  {id:'claude-fable-5-1',label:'Fable 5.1 (사용 크레딧 필요)'},
  {id:'claude-opus-5',label:'Opus 5'},
  {id:'claude-opus-4-8',label:'Opus 4.8'},
  {id:'claude-opus-4-7',label:'Opus 4.7'},
  {id:'claude-opus-4-6',label:'Opus 4.6'},
  {id:'claude-sonnet-5',label:'Sonnet 5'},
  {id:'claude-sonnet-4-6',label:'Sonnet 4.6'},
  {id:'claude-haiku-4-5',label:'Haiku 4.5'},
 ],
 codex:[
  DEFAULT_MODEL,
  {id:'gpt-6.2-sol',label:'GPT-6.2 Sol'},
  {id:'gpt-6.2-astra',label:'GPT-6.2 Astra'},
  {id:'gpt-6.1-terra',label:'GPT-6.1 Terra'},
  {id:'gpt-6-luna',label:'GPT-6 Luna'},
 ],
};

export function sessionOptions(value){
 if(typeof value?.agent!=='string'||!Object.hasOwn(SESSION_MODELS,value.agent)||typeof value.fullAccess!=='boolean'||typeof value.displayName!=='string')return null;
 if(/[\p{Cc}\p{Cf}]/u.test(value.displayName))return null;
 const displayName=value.displayName.trim();
 if(!displayName||displayName.length>80||displayName.startsWith('-'))return null;
 const choice=value.model;
 const model=choice===undefined||choice===''||choice===DEFAULT_MODEL.id?undefined:choice;
 if(model!==undefined&&!SESSION_MODELS[value.agent].some(option=>option.id===model))return null;
 return {agent:value.agent,displayName,fullAccess:value.fullAccess,...(model===undefined?{}:{model})};
}

export function terminalOptions(value){
 if(typeof value?.terminal!=='string'||!LOCAL_TERMINAL.test(value.terminal)||!Number.isSafeInteger(value.createdMs)||value.createdMs<=0)return null;
 return {terminal:value.terminal,createdMs:value.createdMs};
}
