export const IMAGE_LIMIT=2*1024*1024;
export function imageMime(bytes){
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=16&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP'
  &&['VP8 ','VP8L','VP8X'].includes(String.fromCharCode(...bytes.subarray(12,16))))return 'image/webp';
 return '';
}
