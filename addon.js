const { addonBuilder } = require("stremio-addon-sdk");
const axios = require("axios");

const PUBLIC_SOURCES = [
  {name:"HMLendea RO", url:"https://raw.githubusercontent.com/hmlendea/iptv-playlist/master/ro.m3u", priority:20, provider:"Public"},
  {name:"IPTV-org RO", url:"https://iptv-org.github.io/iptv/countries/ro.m3u", priority:10, provider:"Public"}
];
const CACHE_MS = Number(process.env.CACHE_MS || 10*60*1000);
const TIMEOUT = Number(process.env.FETCH_TIMEOUT || 10000);

const manifest = {
  id:"ro.raultv.live", version:"15.1.0", name:"RaulTV România + Italia",
  description:"RaulTV v15.1 • Render/Smart TV • surse publice + TiviOne Xtream/M3U • România/Italia • multi-server",
  resources:["catalog","meta","stream"], types:["tv"], idPrefixes:["raultv:"],
  catalogs:[
    {type:"tv",id:"all",name:"RaulTV • Toate",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"ro",name:"RaulTV • România",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"it",name:"RaulTV • Italia",extra:[{name:"search",isRequired:false}]},
    {type:"tv",id:"news",name:"RaulTV • Știri"},
    {type:"tv",id:"sport",name:"RaulTV • Sport"},
    {type:"tv",id:"documentary",name:"RaulTV • Documentare"},
    {type:"tv",id:"kids",name:"RaulTV • Copii"},
    {type:"tv",id:"music",name:"RaulTV • Muzică"},
    {type:"tv",id:"local",name:"RaulTV • Locale"},
    {type:"tv",id:"general",name:"RaulTV • General"}
  ]
};
const builder = new addonBuilder(manifest);
let cache={at:0,channels:[]}, loading=null;

const clean=s=>(s||"").replace(/^(RO|IT):\s*/i,"").replace(/\s+/g," ").trim();
const canonical=s=>clean(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .replace(/\b(uhd|fhd|hd|sd|4k|2160p?|1080p?|720p?|576p?|480p?)\b/g," ")
 .replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();
const slug=s=>canonical(s).replace(/\s+/g,"-")||"channel";
function attrs(s){const o={};for(const m of s.matchAll(/([\w-]+)="([^"]*)"/g))o[m[1]]=m[2];return o}
function cat(name,declared=""){
 const t=(name+" "+declared).toLowerCase();
 if(/documentar|history|discovery|nature|natura|travel|animal/.test(t))return"documentary";
 if(/copii|kids|junior|cartoon|desene|nick|minimax|rai gulp|rai yoyo/.test(t))return"kids";
 if(/sport|fotbal|football|calcio/.test(t))return"sport";
 if(/digi24|realitatea|romania tv|românia tv|euronews|news|stiri|știri|aleph|tgcom|rainews/.test(t))return"news";
 if(/music|muzic|kiss|magic|rock|atomic|mooz|dance|trace|manele/.test(t))return"music";
 if(/local|regional|arad|cluj|iasi|iași|buzau|buzău|craiova|timisoara|timișoara|mures|mureș|suceava|constanta|constanța|arges|argeș/.test(t))return"local";
 return"general";
}
function country(name,group="",fallback=""){
 const t=(name+" "+group).toLowerCase();
 if(/\bitalia\b|\bitaly\b|\bit:\b|\brai\b|mediaset|canale 5|italia 1|rete 4|la7|sky italia/.test(t))return"it";
 if(/\bromania\b|\bromânia\b|\bro:\b|digi|pro tv|antena|prima tv|tvr|kanal d|realitatea/.test(t))return"ro";
 return fallback || "ro";
}
function parseM3U(text,src){
 const out=[];let info=null,extgrp="";
 for(const raw of String(text).split(/\r?\n/)){
  const line=raw.trim();
  if(line.startsWith("#EXTGRP:")){extgrp=line.slice(8).trim();continue}
  if(line.startsWith("#EXTINF")){
   const a=attrs(line), comma=line.indexOf(",");
   info={name:clean(comma>=0?line.slice(comma+1):a["tvg-name"]||"Canal"),logo:a["tvg-logo"]||"",group:a["group-title"]||extgrp||""};
   extgrp="";continue;
  }
  if(info && /^https?:\/\//i.test(line)){
   out.push({id:slug(info.name),key:canonical(info.name),name:info.name,logo:info.logo,group:cat(info.name,info.group),declaredGroup:info.group,
    country:country(info.name,info.group,src.country||""),url:line,source:src.name,provider:src.provider||"Public",priority:src.priority||10});
   info=null;
  }
 }
 return out;
}
async function fetchM3U(src){
 try{const r=await axios.get(src.url,{timeout:TIMEOUT,responseType:"text",maxRedirects:5,headers:{"User-Agent":"Mozilla/5.0 RaulTV/15.1"}});return parseM3U(r.data,src)}
 catch(e){console.error(`[RaulTV] ${src.name}: ${e.message}`);return[]}
}
function privateM3USources(){
 const urls=[process.env.TIVIONE_M3U_URL,process.env.PRIVATE_M3U_URL].filter(Boolean);
 return urls.map((url,i)=>({name:i===0?"TiviOne M3U":"Private M3U",url,priority:100-i,provider:i===0?"TiviOne":"Private"}));
}
async function fetchXtream(){
 const base=(process.env.TIVIONE_XTREAM_SERVER||process.env.XTREAM_SERVER||"").replace(/\/+$/,"");
 const username=process.env.TIVIONE_XTREAM_USERNAME||process.env.XTREAM_USERNAME||"";
 const password=process.env.TIVIONE_XTREAM_PASSWORD||process.env.XTREAM_PASSWORD||"";
 if(!base||!username||!password)return[];
 try{
  const api=`${base}/player_api.php`;
  const auth={username,password};
  const [catsR,streamsR]=await Promise.all([
   axios.get(api,{params:{...auth,action:"get_live_categories"},timeout:TIMEOUT}),
   axios.get(api,{params:{...auth,action:"get_live_streams"},timeout:TIMEOUT})
  ]);
  const cats=new Map((Array.isArray(catsR.data)?catsR.data:[]).map(x=>[String(x.category_id),x.category_name||""]));
  return (Array.isArray(streamsR.data)?streamsR.data:[]).map(x=>{
   const name=clean(x.name||"Canal"), declaredGroup=cats.get(String(x.category_id))||"";
   const ext=(x.container_extension||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
   return {id:slug(name),key:canonical(name),name,logo:x.stream_icon||"",group:cat(name,declaredGroup),declaredGroup,
    country:country(name,declaredGroup,""),url:`${base}/live/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${x.stream_id}.${ext}`,
    source:"TiviOne Xtream",provider:"TiviOne",priority:120};
  }).filter(x=>x.key);
 }catch(e){console.error(`[RaulTV] TiviOne Xtream: ${e.message}`);return[]}
}
async function refresh(){
 const m3uSources=[...PUBLIC_SOURCES,...privateM3USources()];
 const [m3uRows,xtreamRows]=await Promise.all([Promise.all(m3uSources.map(fetchM3U)),fetchXtream()]);
 const rows=[...m3uRows.flat(),...xtreamRows];
 const map=new Map();
 for(const x of rows){
  if(!x.key)continue;
  if(!map.has(x.key))map.set(x.key,{id:x.id,name:x.name,logo:x.logo,group:x.group,country:x.country||"ro",declaredGroup:x.declaredGroup,servers:[]});
  const c=map.get(x.key); if(!c.logo&&x.logo)c.logo=x.logo;
  if(x.provider==="TiviOne")c.country=x.country||c.country;
  if(!c.servers.some(s=>s.url===x.url))c.servers.push(x);
 }
 const channels=[...map.values()].filter(c=>c.servers.length).sort((a,b)=>a.name.localeCompare(b.name,"ro"));
 if(channels.length)cache={at:Date.now(),channels};
 console.log(`[RaulTV] catalog: ${channels.length} canale (${channels.filter(c=>c.servers.some(s=>s.provider==="TiviOne")).length} cu TiviOne)`);
 return channels.length?channels:cache.channels;
}
async function load(){if(cache.channels.length&&Date.now()-cache.at<CACHE_MS)return cache.channels;if(!loading)loading=refresh().finally(()=>loading=null);return await loading}
function meta(c){const providers=[...new Set(c.servers.map(s=>s.provider))];return{id:"raultv:"+c.id,type:"tv",name:c.name,poster:c.logo||undefined,posterShape:"square",description:`${c.servers.length} server(e) • ${c.country.toUpperCase()} • ${providers.join(" + ")} • ${c.declaredGroup||c.group}`}}
builder.defineCatalogHandler(async args=>{let c=await load();if(args.id==="ro"||args.id==="it")c=c.filter(x=>x.country===args.id);else if(args.id!=="all")c=c.filter(x=>x.group===args.id);const q=(args.extra?.search||"").toLowerCase().trim();if(q)c=c.filter(x=>x.name.toLowerCase().includes(q));return{metas:c.map(meta)}});
builder.defineMetaHandler(async({id})=>{const c=(await load()).find(x=>"raultv:"+x.id===id);return{meta:c?meta(c):null}});
builder.defineStreamHandler(async({id})=>{const c=(await load()).find(x=>"raultv:"+x.id===id);if(!c)return{streams:[]};const servers=[...c.servers].sort((a,b)=>b.priority-a.priority);return{streams:servers.map((s,i)=>({name:`RaulTV • Server ${i+1}${s.provider==="TiviOne"?" • TiviOne":""}`,title:`${c.name} • ${s.source}`,url:s.url,behaviorHints:{notWebReady:false}}))}});
module.exports=builder.getInterface();
