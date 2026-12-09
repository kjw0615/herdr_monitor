import {createHash} from 'node:crypto';
export const SYNC_MS=10000,RECENT_COMMANDS=512;
export const identity=s=>s.id+':'+s.createdMs;
export const screenHash=s=>createHash('sha256').update(JSON.stringify([s.text,s.transcript,s.status,s.completionId])).digest('hex');
// Entries contain receipts only, never prompt text. Reserve before delivery; no replay on uncertainty.
export function commandMemory(limit=RECENT_COMMANDS){const entries=new Map();return {get:id=>entries.get(id),set(id,value){entries.delete(id);entries.set(id,value);while(entries.size>limit)entries.delete(entries.keys().next().value)},get size(){return entries.size}}}
