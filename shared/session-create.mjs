export const SESSION_CREATE='session-create';
export const LOCAL_TERMINAL=/^t[0-9a-z]{1,32}$/;
export const UUID_V4=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const AGENTS=new Set(['antigravity','claude','codex']);

export function sessionOptions(value){
 if(!AGENTS.has(value?.agent)||typeof value.fullAccess!=='boolean'||typeof value.displayName!=='string')return null;
 if(/[\p{Cc}\p{Cf}]/u.test(value.displayName))return null;
 const displayName=value.displayName.trim();
 if(!displayName||displayName.length>80||displayName.startsWith('-'))return null;
 return {agent:value.agent,displayName,fullAccess:value.fullAccess};
}
