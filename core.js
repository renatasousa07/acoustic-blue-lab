/* Acoustic Core: versioned, allowlisted local data and portable backups. */
(function(root){'use strict';
const app='acoustic-blue',version=1,plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v)),str=v=>typeof v==='string'&&v.length>0&&v.length<=300,integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,enumOf=(...a)=>v=>a.includes(v),arr=f=>v=>Array.isArray(v)&&v.length<=50000&&v.every(f),map=f=>v=>plain(v)&&Object.entries(v).every(([k,x])=>f(k,x)),session=v=>plain(v)&&str(v.id)&&date(v.date),assessment=enumOf('good','medium','hard','repeat','bad','retry','again');
const fields={
 acousticBlueFav:arr(str),abLibraryFavorites:arr(str),abJourneyEarned:arr(v=>integer(v,1,18)),
 abJourneyProgress:map((k,v)=>/^(0|[1-9][0-9]?)$/.test(k)&&assessment(v)),
 abTreasureRecords:map((k,v)=>integer(Number(k),1,18)&&plain(v)&&v.id===Number(k)&&(v.date===null||date(v.date))),
 abTreasureEvents:arr(v=>session(v)&&['guitar','tune','song','rest','break'].includes(v.type)&&typeof v.name==='string'&&v.name.length<=300),
 abMemoryHistory:arr(v=>session(v)&&integer(v.score,0,7)&&v.total===7),
 abRhythmHistory:arr(v=>session(v)&&str(v.exercise)&&integer(v.bpm,40,180)&&[2,3,4].includes(v.meter)&&[30,60,120].includes(v.seconds)&&assessment(v.assessment)),
 acousticBlueLanguage:enumOf('pt','en','bi'),acousticBlueTheme:enumOf('night','light'),abNoteHelp:enumOf('0','1'),abPlayback:enumOf('arp','strum','individual','strings','single'),
 acousticBlueOrientation:enumOf('auto','portrait','landscape'),abAudioVolume:v=>typeof v==='string'&&v.trim()!==''&&Number.isFinite(+v)&&+v>=0&&+v<=100,
 abRhythmPrefs:v=>plain(v)&&integer(v.bpm,40,180)&&integer(v.volume,0,100)&&[2,3,4].includes(v.meter)
};
const raw=new Set(['acousticBlueLanguage','acousticBlueTheme','abNoteHelp','abPlayback','acousticBlueOrientation','abAudioVolume']),device=new Set(['acousticBlueOrientation','abAudioVolume','abRhythmPrefs']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);function validate(data){if(!plain(data))throw Error('Invalid data');for(const [k,v] of Object.entries(data)){if(!own(fields,k)||!fields[k](v))throw Error('Invalid field: '+k)}return data}
function snapshot(storage,includeDevice=true){const out={};for(const k of Object.keys(fields)){if(!includeDevice&&device.has(k))continue;const v=storage.getItem(k);if(v!==null){try{out[k]=raw.has(k)?v:JSON.parse(v)}catch{throw Error('Invalid local field: '+k)}}}return validate(out)}
function backup(storage){return {app,schemaVersion:version,exportedAt:new Date().toISOString(),data:snapshot(storage)}}
function parse(text){if(typeof text!=='string'||text.length>10000000)throw Error('Invalid file size');const x=JSON.parse(text);if(!plain(x)||x.app!==app||x.schemaVersion!==version||!date(x.exportedAt))throw Error('Invalid or unsupported backup');return validate(x.data)}
function merge(local,incoming,{includeDevice=false}={}){validate(local);validate(incoming);const out={...local};for(const [k,v] of Object.entries(incoming)){if(device.has(k)&&!includeDevice)continue;if(['abJourneyEarned','acousticBlueFav','abLibraryFavorites'].includes(k)){out[k]=[...new Set([...(local[k]||[]),...v])];continue}if(['abMemoryHistory','abRhythmHistory','abTreasureEvents'].includes(k)){const byId=new Map((local[k]||[]).map(x=>[x.id,x]));for(const x of v)if(!byId.has(x.id))byId.set(x.id,x);out[k]=[...byId.values()].sort((a,b)=>a.date.localeCompare(b.date));continue}if(k==='abJourneyProgress'){const rank=x=>x==='good'?2:x==='medium'?1:0;out[k]={...local[k]};for(const [i,x] of Object.entries(v))if(!own(out[k],i)||rank(x)>rank(out[k][i]))out[k][i]=x;continue}if(k==='abTreasureRecords'){out[k]={...local[k]};for(const [i,x] of Object.entries(v)){const old=out[k][i];if(!old||(!old.date&&x.date)||(old.date&&x.date&&Date.parse(x.date)<Date.parse(old.date)))out[k][i]=x}continue}if(!own(local,k)||includeDevice)out[k]=v}return validate(out)}
function restore(storage,incoming,options){const before=snapshot(storage),next=merge(before,incoming,options),old=new Map();try{for(const [k,v] of Object.entries(next)){old.set(k,storage.getItem(k));storage.setItem(k,raw.has(k)?v:JSON.stringify(v))}}catch(e){for(const [k,v] of old)try{v===null?storage.removeItem(k):storage.setItem(k,v)}catch{}throw e}return next}
root.ABCore={snapshot,backup,parse,merge,restore,version};
})(globalThis);
