import {handle} from '../api/index.js';

// Cache only the asset text. Each request owns any in-flight asset fetch.
const webAssets=new Map();

export default {
 fetch(request,env){
  return handle(request,env,async name=>{
   if(webAssets.has(name))return webAssets.get(name);
   const response=await env.ASSETS.fetch(new Request(new URL('/'+name,request.url)));
   if(!response.ok)throw Error('Could not load Worker asset: '+name);
   const text=await response.text();
   webAssets.set(name,text);
   return text;
  });
 },
};
