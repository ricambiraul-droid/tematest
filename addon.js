const { addonBuilder } = require("stremio-addon-sdk");
const axios = require("axios");

const PUBLIC_SOURCES = [
  {name:"HMLendea RO", url:"https://raw.githubusercontent.com/hmlendea/iptv-playlist/master/ro.m3u", priority:20, provider:"Public", country:"ro"},
  {name:"IPTV-org RO", url:"https://iptv-org.github.io/iptv/countries/ro.m3u", priority:10, provider:"Public", country:"ro"}
];
const CACHE_MS = Number(process.env.CACHE_MS || 30*60*1000);
const EPG_CACHE_MS = Number(process.env.EPG_CACHE_MS || 15*60*1000);
const TIMEOUT = Number(process.env.FETCH_TIMEOUT || 12000);
const XTREAM_COUNTRIES = (process.env.TIVIONE_COUNTRIES || "ro,it").toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);

const manifest = {
  id:"ro.raultv.live", version:"15.4.0", name:"RaulTV România + Italia",
  description:"RaulTV v15.4 • TiviOne SAFE single-connection • Xtream catalog/EPG • stream doar la cerere • RO/IT",
  resources:["catalog","meta","stream"], types:["tv"], idPrefixes:["raultv:"],
  catalogs:[
    {type:"tv",id:"all",name:"RaulTV • Toate",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"ro",name:"RaulTV • România",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"it",name:"RaulTV • Italia",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"news",name:"RaulTV • Știri"},{type:"tv",id:"sport",name:"RaulTV • Sport"},
    {type:"tv",id:"documentary",name:"RaulTV • Documentare"},{type:"tv",id:"kids",name:"RaulTV • Copii"},
    {type:"tv",id:"music",name:"RaulTV • Muzică"},{type:"tv",id:"local",name:"RaulTV • Locale"},
    {type:"tv",id:"general",name:"RaulTV • General"}
  ]
};
const builder = new addonBuilder(manifest);
let cache={at:0,channels:[],xtreamStatus:null}, loading=null;
const epgCache=new Map();

const clean=s=>(s||"").replace(/^(RO|IT)[\s:|_-]+/i,"").replace(/\s+/g," ").trim();
const canonical=s=>clean(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .replace(/\b(uhd|fhd|hd|sd|4k|8k|2160p?|1080p?|720p?|576p?|480p?)\b/g," ")
 .replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();
const slug=s=>canonical(s).replace(/\s+/g,"-")||"channel";
function attrs(s){const o={};for(const m of s.matchAll(/([\w-]+)="([^"]*)"/g))o[m[1]]=m[2];return o}
function cat(name,declared=""){
 const t=(name+" "+declared).toLowerCase();
 if(/documentar|history|discovery|nature|natura|travel|animal/.test(t))return"documentary";
 if(/copii|kids|junior|cartoon|desene|nick|minimax|rai gulp|rai yoyo/.test(t))return"kids";
 if(/sport|fotbal|football|calcio|digi sport|sky sport|eurosport/.test(t))return"sport";
 if(/digi24|realitatea|romania tv|românia tv|euronews|news|stiri|știri|aleph|tgcom|rainews/.test(t))return"news";
 if(/music|muzic|kiss|magic|rock|atomic|mooz|dance|trace|manele/.test(t))return"music";
 if(/local|regional|arad|cluj|iasi|iași|buzau|buzău|craiova|timisoara|timișoara|mures|mureș|suceava|constanta|constanța|arges|argeș/.test(t))return"local";
 return"general";
}
function country(name,group="",fallback=""){
 const t=(name+" "+group).toLowerCase();
 if(/(^|[\s|:_-])(it|italia|italy)([\s|:_-]|$)|\brai\b|mediaset|canale 5|italia 1|rete 4|\bla7\b|sky italia/.test(t))return"it";
 if(/(^|[\s|:_-])(ro|romania|românia)([\s|:_-]|$)|digi|pro tv|antena|prima tv|tvr|kanal d|realitatea/.test(t))return"ro";
 return fallback || "";
}
function wantedCountry(name,group){const c=country(name,group,"");return XTREAM_COUNTRIES.includes(c)?c:""}
function parseM3U(text,src){
 const out=[];let info=null,extgrp="";
 for(const raw of String(text).split(/\r?\n/)){
  const line=raw.trim();
  if(line.startsWith("#EXTGRP:")){extgrp=line.slice(8).trim();continue}
  if(line.startsWith("#EXTINF")){const a=attrs(line),comma=line.indexOf(",");info={name:clean(comma>=0?line.slice(comma+1):a["tvg-name"]||"Canal"),logo:a["tvg-logo"]||"",group:a["group-title"]||extgrp||"",epgId:a["tvg-id"]||""};extgrp="";continue}
  if(info&&/^https?:\/\//i.test(line)){const c=country(info.name,info.group,src.country||"ro");out.push({id:slug(info.name),key:canonical(info.name),name:info.name,logo:info.logo,group:cat(info.name,info.group),declaredGroup:info.group,country:c,url:line,source:src.name,provider:src.provider||"Public",priority:src.priority||10,epgId:info.epgId});info=null}
 }
 return out;
}
async function fetchM3U(src){try{const r=await axios.get(src.url,{timeout:TIMEOUT,responseType:"text",maxRedirects:5,headers:{"User-Agent":"RaulTV/15.4"}});return parseM3U(r.data,src)}catch(e){console.error(`[RaulTV] ${src.name}: ${e.message}`);return[]}}
function privateM3USources(){return [process.env.TIVIONE_M3U_URL,process.env.PRIVATE_M3U_URL].filter(Boolean).map((url,i)=>({name:i===0?"TiviOne M3U":"Private M3U",url,priority:100-i,provider:i===0?"TiviOne":"Private"}))}
function xtreamConfig(){return{base:(process.env.TIVIONE_XTREAM_SERVER||process.env.XTREAM_SERVER||"").replace(/\/+$/,"") ,username:process.env.TIVIONE_XTREAM_USERNAME||process.env.XTREAM_USERNAME||"",password:process.env.TIVIONE_XTREAM_PASSWORD||process.env.XTREAM_PASSWORD||""}}
async function apiGet(api,params){return (await axios.get(api,{params,timeout:TIMEOUT,headers:{"User-Agent":"RaulTV/15.4"}})).data}
async function fetchXtream(){
 const {base,username,password}=xtreamConfig(); if(!base||!username||!password)return{rows:[],status:null};
 const api=`${base}/player_api.php`,auth={username,password};
 try{
  const account=await apiGet(api,auth); const u=account&&account.user_info||{};
  const active=String(u.auth)==="1" && /active/i.test(String(u.status||"Active"));
  const status={configured:true,active,status:String(u.status||"Unknown"),exp_date:u.exp_date||null,active_cons:u.active_cons||"0",max_connections:u.max_connections||"?"};
  if(!active){console.error(`[RaulTV] Xtream account status: ${status.status}`);return{rows:[],status}}
  const categories=await apiGet(api,{...auth,action:"get_live_categories"});
  const selected=(Array.isArray(categories)?categories:[]).map(x=>({id:String(x.category_id),name:x.category_name||"",country:wantedCountry("",x.category_name||"")})).filter(x=>x.country);
  console.log(`[RaulTV] Xtream: ${selected.length} categorii RO/IT selectate din ${(Array.isArray(categories)?categories:[]).length}`);
  // SAFE single-connection mode: interogam categoriile SECVENȚIAL.
  // Nu facem HEAD/GET/probe pe URL-urile video și nu pornim niciun stream în fundal.
  const chunks=[];
  for(const c of selected){
   try{
    const data=await apiGet(api,{...auth,action:"get_live_streams",category_id:c.id});
    chunks.push({c,data});
   }catch(e){
    console.error(`[RaulTV] Xtream categoria ${c.id}: ${e.message}`);
    chunks.push({c,data:[]});
   }
  }
  const rows=[];
  for(const {c,data} of chunks)for(const x of (Array.isArray(data)?data:[])){
   const name=clean(x.name||"Canal"),declaredGroup=c.name,detected=country(name,declaredGroup,c.country); if(!XTREAM_COUNTRIES.includes(detected))continue;
   const ext=(x.container_extension||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
   rows.push({id:slug(name),key:canonical(name),name,logo:x.stream_icon||"",group:cat(name,declaredGroup),declaredGroup,country:detected,url:`${base}/live/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${x.stream_id}.${ext}`,source:"TiviOne Xtream",provider:"TiviOne",priority:120,streamId:String(x.stream_id),epgId:x.epg_channel_id||""});
  }
  return{rows:rows.filter(x=>x.key),status};
 }catch(e){console.error(`[RaulTV] TiviOne Xtream: ${e.message}`);return{rows:[],status:{configured:true,active:false,status:"Connection error"}}}
}
async function refresh(){
 const m3uSources=[...PUBLIC_SOURCES,...privateM3USources()]; const [m3uRows,xt]=await Promise.all([Promise.all(m3uSources.map(fetchM3U)),fetchXtream()]);
 const rows=[...m3uRows.flat(),...xt.rows],map=new Map();
 for(const x of rows){if(!x.key)continue;if(!map.has(x.key))map.set(x.key,{id:x.id,name:x.name,logo:x.logo,group:x.group,country:x.country||"ro",declaredGroup:x.declaredGroup,servers:[]});const c=map.get(x.key);if(!c.logo&&x.logo)c.logo=x.logo;if(x.provider==="TiviOne"&&x.country)c.country=x.country;if(!c.servers.some(s=>s.url===x.url))c.servers.push(x)}
 const channels=[...map.values()].filter(c=>c.servers.length).sort((a,b)=>a.name.localeCompare(b.name,"ro"));
 if(channels.length)cache={at:Date.now(),channels,xtreamStatus:xt.status};
 console.log(`[RaulTV] catalog: ${channels.length} canale; TiviOne: ${channels.filter(c=>c.servers.some(s=>s.provider==="TiviOne")).length}`); return channels.length?channels:cache.channels;
}
async function load(){if(cache.channels.length&&Date.now()-cache.at<CACHE_MS)return cache.channels;if(!loading)loading=refresh().finally(()=>loading=null);return await loading}
async function shortEpg(server){
 if(!server||server.provider!=="TiviOne"||!server.streamId)return""; const hit=epgCache.get(server.streamId);if(hit&&Date.now()-hit.at<EPG_CACHE_MS)return hit.text;
 const {base,username,password}=xtreamConfig();if(!base||!username||!password)return"";
 try{const data=await apiGet(`${base}/player_api.php`,{username,password,action:"get_short_epg",stream_id:server.streamId,limit:2});const rows=Array.isArray(data?.epg_listings)?data.epg_listings:[];const text=rows.map(x=>{let title=x.title||"";try{title=Buffer.from(title,"base64").toString("utf8")||title}catch{}return title}).filter(Boolean).join(" → ");epgCache.set(server.streamId,{at:Date.now(),text});return text}catch{return""}
}
function baseMeta(c,epg=""){const providers=[...new Set(c.servers.map(s=>s.provider))];return{id:"raultv:"+c.id,type:"tv",name:c.name,poster:c.logo||undefined,posterShape:"square",description:`${c.servers.length} server(e) • ${c.country.toUpperCase()} • ${providers.join(" + ")} • ${c.declaredGroup||c.group}${epg?` • Acum/următor: ${epg}`:""}`}}
builder.defineCatalogHandler(async args=>{let c=await load();if(args.id==="ro"||args.id==="it")c=c.filter(x=>x.country===args.id);else if(args.id!=="all")c=c.filter(x=>x.group===args.id);const q=(args.extra?.search||"").toLowerCase().trim();if(q)c=c.filter(x=>x.name.toLowerCase().includes(q));return{metas:c.map(x=>baseMeta(x))}});
builder.defineMetaHandler(async({id})=>{const c=(await load()).find(x=>"raultv:"+x.id===id);if(!c)return{meta:null};const epg=await shortEpg(c.servers.find(s=>s.provider==="TiviOne"));return{meta:baseMeta(c,epg)}});
builder.defineStreamHandler(async({id})=>{const c=(await load()).find(x=>"raultv:"+x.id===id);if(!c)return{streams:[]};const servers=[...c.servers].sort((a,b)=>b.priority-a.priority);return{streams:servers.map((s,i)=>({name:`RaulTV • Server ${i+1}${s.provider==="TiviOne"?" • TiviOne":""}`,title:`${c.name} • ${s.source}`,url:s.url,behaviorHints:{notWebReady:false}}))}});
module.exports=builder.getInterface();
