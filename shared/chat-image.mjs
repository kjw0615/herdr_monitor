import {safePart} from './request-files.mjs';
export const IMAGE_LIMIT=2*1024*1024;
export function imageMime(bytes){
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=16&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP'
  &&['VP8 ','VP8L','VP8X'].includes(String.fromCharCode(...bytes.subarray(12,16))))return 'image/webp';
 return '';
}

export function imageFileMime(name){
 if(!safePart(name))return '';
 if(/\.png$/i.test(name))return 'image/png';
 if(/\.jpe?g$/i.test(name))return 'image/jpeg';
 if(/\.webp$/i.test(name))return 'image/webp';
 return '';
}
export function cleanImageMetadata(rows){
 if(!Array.isArray(rows))return null;
 const images=new Map();
 for(const row of rows.slice(0,200)){
  const {name,date,size}=row||{};
  if(imageFileMime(name)&&Number.isSafeInteger(date)&&date>0&&Number.isSafeInteger(size)&&size>0&&size<=IMAGE_LIMIT)
   images.set(name,{name,date,size});
 }
 return [...images.values()].sort((a,b)=>b.date-a.date||a.name.localeCompare(b.name,'ko'));
}
