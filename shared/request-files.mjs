export const FILE_AREAS=['check','plan','result'];
export const MAX_FILE_BYTES=262144;
export const MAX_FILE_LIST=200;
export const MAX_DOCUMENT_CHANGES=4;
export const fileRefKey=ref=>JSON.stringify([ref.area,ref.category,ref.name]);
const RESERVED=/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;
const PRIVATE_NAMES=/^(?:AGENTS|CLAUDE|GEMINI|기본셋팅)\.md$/i;
export const wellFormed=s=>!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

export function safePart(value){
 return typeof value==='string'&&value.length>0&&value.length<=120&&wellFormed(value)
  &&!/^[.\s]|[.\s]$|[\\/:*?"<>|\u0000-\u001f\u007f]/.test(value)&&!value.includes('..')
  &&!RESERVED.test(value.split('.')[0].trim());
}
export const validName=name=>safePart(name)&&name.length>=4&&/\.md$/i.test(name)&&!PRIVATE_NAMES.test(name);
export const validCategory=category=>safePart(category)&&category!=='인수인계';

export function fileScope(value){
 const area=value?.area===undefined?'check':value.area,category=value?.category??null;
 if(!FILE_AREAS.includes(area)||category!==null&&(area!=='check'||!validCategory(category)))return null;
 return {area,category};
}
export function fileReference(value){
 const scope=fileScope(value);
 return scope&&validName(value?.name)?{...scope,name:value.name}:null;
}
export function sameFile(a,b){
 const left=fileReference(a),right=fileReference(b);
 return !!left&&!!right&&left.area===right.area&&left.category===right.category&&left.name===right.name;
}
export function filePayload(r){
 const data=[r.operation,r.name??null,r.content??null,r.baseVersion??null];
 return JSON.stringify(r.area===undefined&&r.category==null?data:[...data,r.area??'check',r.category??null]);
}
export function fileMetadata(ref){
 const title=ref.name.slice(0,-3);
 const m=/^(\d{4}-\d{2}-\d{2})-(대기|완료)-(.+)$/.exec(title);
 if(m){
  const date=new Date(m[1]+'T00:00:00Z');
  if(Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===m[1])
   return {...ref,date:m[1],status:m[2],title:m[3]};
 }
 return {...ref,date:null,status:null,title};
}
export function compareFileMetadata(a,b){
 return (b.date||'').localeCompare(a.date||'')||a.area.localeCompare(b.area)
  ||(a.category||'').localeCompare(b.category||'','ko')||a.name.localeCompare(b.name,'ko');
}
export function cleanFileMetadata(rows){
 if(!Array.isArray(rows))return null;
 const files=new Map();
 for(const row of rows.slice(0,MAX_FILE_LIST)){
  const ref=fileReference(row);
  if(ref&&row.area!==undefined)files.set(JSON.stringify(ref),fileMetadata(ref));
 }
 return [...files.values()].sort(compareFileMetadata);
}
