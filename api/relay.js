// ChhurroFile relay mailbox + anonymous aggregate stats + hidden ops dashboard.
// No file names and no IP addresses are stored. Password is checked server-side
// against a SHA-256 hash supplied via environment variable.
import crypto from 'crypto';
const boxes=globalThis.__cfBoxes||(globalThis.__cfBoxes=new Map());
const S=globalThis.__cfStats||(globalThis.__cfStats={since:Date.now(),files:0,bytes:0,success:0,failed:0,views:0,days:{},countries:{},devices:{},browsers:{},live:new Map(),recent:[]});
const sha=s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dayKey(d=new Date()){try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch{return d.toISOString().slice(0,10)}}
function day(k=dayKey()){return S.days[k]||(S.days[k]={files:0,bytes:0,success:0,failed:0,views:0,visitors:new Set()})}
function meta(req){const ua=String(req.headers['user-agent']||'');const country=String(req.headers['x-vercel-ip-country']||'Unknown').slice(0,8);
 const device=/iPad|Tablet/i.test(ua)?'Tablet':/Mobi|Android|iPhone/i.test(ua)?'Mobile':'Desktop';
 const browser=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'Other';
 return{country,device,browser}}
function touch(id,req){if(!id)return;const m=meta(req);S.live.set(sha(id).slice(0,24),{t:Date.now(),...m});day().visitors.add(sha(id).slice(0,24))}
function prune(){const n=Date.now();for(const[k,v]of S.live)if(n-v.t>90000)S.live.delete(k)}
function recent(type,req){const m=meta(req);S.recent.unshift({t:new Date().toISOString(),type,...m});S.recent=S.recent.slice(0,50)}
function record(payload,req){let p;try{p=JSON.parse(payload)}catch{return}const d=day();
 if(p.type==='file-start'){const size=Number(p.meta&&p.meta.size)||0;S.files++;S.bytes+=size;d.files++;d.bytes+=size;recent('file-start',req)}
 else if(p.type==='done'){S.success++;d.success++;recent('success',req)}
 else if(p.type==='error'){S.failed++;d.failed++;recent('failed',req)}}
function body(req){if(!req.body)return{};if(typeof req.body==='object')return req.body;try{return JSON.parse(req.body)}catch{return Object.fromEntries(new URLSearchParams(req.body))}}
function safeEq(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y)}
function cookieVal(req){const c=String(req.headers.cookie||'');const m=c.match(/(?:^|;\s*)cf_ops=([^;]+)/);return m?decodeURIComponent(m[1]):''}
function session(){const exp=Date.now()+8*3600*1000;const secret=process.env.CF_ADMIN_SECRET||process.env.CF_ADMIN_PASSWORD_SHA256||'';const sig=crypto.createHmac('sha256',secret).update(String(exp)).digest('hex');return exp+'.'+sig}
function authed(req){const v=cookieVal(req);const[exp,sig]=v.split('.');if(!exp||Number(exp)<Date.now())return false;const secret=process.env.CF_ADMIN_SECRET||process.env.CF_ADMIN_PASSWORD_SHA256||'';return safeEq(sig,crypto.createHmac('sha256',secret).update(String(exp)).digest('hex'))}
function html(res,code,bodyHtml,extra={}){res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow',...extra});res.end(bodyHtml)}
const css='body{font-family:system-ui,sans-serif;background:#071426;color:#eef4ff;margin:0;padding:28px}h1{font-size:26px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px}.card{background:#0d2138;border:1px solid #1d3a5c;border-radius:14px;padding:16px}.n{font-size:30px;font-weight:800;color:#ff8a3d}.l{color:#9fb6d0;font-size:13px}table{width:100%;border-collapse:collapse}td,th{padding:7px;border-bottom:1px solid #1d3a5c;text-align:left}.bar{display:flex;align-items:end;gap:6px;height:150px}.col{flex:1;background:#ff7a1a;border-radius:5px 5px 0 0;min-height:3px}.days{display:flex;gap:6px}.days span{flex:1;font-size:10px;color:#9fb6d0;text-align:center}input,button{padding:12px;border-radius:10px;border:1px solid #2a4a6e}button{background:#ff7a1a;color:white;font-weight:700;cursor:pointer}a{color:#ffb27a}';
function loginPage(res,msg=''){html(res,msg?401:200,'<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content="noindex,nofollow"><title>ChhurroFile Ops</title><style>'+css+'</style><main style="max-width:380px;margin:12vh auto" class=card><h1>ChhurroFile Ops</h1>'+(msg?'<p>'+esc(msg)+'</p>':'')+'<form method=post><label class=l>Password</label><br><input type=password name=password autocomplete=current-password required autofocus style="width:100%;box-sizing:border-box;margin:10px 0"><button style="width:100%">Open dashboard</button></form></main>')}
function list(obj){const rows=Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0,12);return rows.length?'<table>'+rows.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v+'</td></tr>').join('')+'</table>':'<p class=l>No data yet</p>'}
function dashboard(req,res){prune();const today=day();const gb=(S.bytes/1073741824).toFixed(3);
 const cards=[['Total files',S.files],['Total GB transferred',gb],['Today\'s users',today.visitors.size],['Live online',S.live.size],['Page views',S.views],['Successful transfers',S.success],['Failed transfers',S.failed],['Files today',today.files]];
 const keys=[];for(let i=13;i>=0;i--){const d=new Date(Date.now()-i*86400000);keys.push(dayKey(d))}
 const vals=keys.map(k=>{const d=S.days[k];return d?d.views+d.files+d.success+d.failed:0});const max=Math.max(1,...vals);
 const graph='<div class=bar>'+vals.map((v,i)=>'<div class=col title="'+keys[i]+': '+v+' events" style="height:'+Math.max(3,Math.round(v/max*145))+'px"></div>').join('')+'</div><div class=days>'+keys.map(k=>'<span>'+k.slice(5)+'</span>').join('')+'</div>';
 const daily='<table><tr><th>Date</th><th>Views</th><th>Users</th><th>Files</th><th>GB</th><th>Success</th><th>Failed</th></tr>'+keys.slice().reverse().map(k=>{const d=S.days[k]||{views:0,files:0,bytes:0,success:0,failed:0,visitors:new Set()};return'<tr><td>'+k+'</td><td>'+d.views+'</td><td>'+d.visitors.size+'</td><td>'+d.files+'</td><td>'+(d.bytes/1073741824).toFixed(3)+'</td><td>'+d.success+'</td><td>'+d.failed+'</td></tr>'}).join('')+'</table>';
 const recentRows=S.recent.length?'<table><tr><th>Time (UTC)</th><th>Event</th><th>Country</th><th>Device</th><th>Browser</th></tr>'+S.recent.map(r=>'<tr><td>'+esc(r.t)+'</td><td>'+esc(r.type)+'</td><td>'+esc(r.country)+'</td><td>'+esc(r.device)+'</td><td>'+esc(r.browser)+'</td></tr>').join('')+'</table>':'<p class=l>No relay events yet</p>';
 html(res,200,'<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content="noindex,nofollow"><meta http-equiv=refresh content=30><title>ChhurroFile Ops</title><style>'+css+'</style><h1>ChhurroFile Ops <span style="color:#35d07f">● live</span></h1><p class=l>Anonymous aggregate stats from relay + page-view events since '+new Date(S.since).toISOString()+' (server instance). No file names or IP addresses stored. Auto-refreshes every 30s.</p><form method=post style="float:right"><input type=hidden name=logout value=1><button>Log out</button></form><section class=grid>'+cards.map(([l,n])=>'<div class=card><div class=n>'+n+'</div><div class=l>'+l+'</div></div>').join('')+'</section><section class=card style="margin-top:14px"><h2>Daily activity (14 days)</h2>'+graph+daily+'</section><section class=grid style="margin-top:14px"><div class=card><h2>Countries</h2>'+list(S.countries)+'</div><div class=card><h2>Devices</h2>'+list(S.devices)+'</div><div class=card><h2>Browsers</h2>'+list(S.browsers)+'</div></section><section class=card style="margin-top:14px"><h2>Recent relay events</h2>'+recentRows+'</section>')}
const store=globalThis.__chhurroRelay||(globalThis.__chhurroRelay=new Map());
const TTL=10*60*1000;
export default async function handler(req,res){
 const url=new URL(req.url,'https://x');
 if(url.searchParams.has('ops')||req.headers['x-cf-ops-route']==='1'){
   if(!safeEq(url.searchParams.get('ops'),process.env.CF_ADMIN_ROUTE_TOKEN)&&req.headers['x-cf-ops-route']!=='1'){res.writeHead(404);return res.end('Not found')}
   if(!process.env.CF_ADMIN_PASSWORD_SHA256){res.writeHead(503,{'Content-Type':'text/plain'});return res.end('Ops dashboard is not configured')}
   if(req.method==='POST'){const b=body(req);if(b.logout){return html(res,200,'<!doctype html><meta http-equiv=refresh content="0"><p>Logged out.</p>',{'Set-Cookie':'cf_ops=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'})}
     if(safeEq(sha(b.password||''),process.env.CF_ADMIN_PASSWORD_SHA256)){res.writeHead(303,{Location:process.env.CF_ADMIN_ROUTE||req.url,'Set-Cookie':'cf_ops='+encodeURIComponent(session())+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800','Cache-Control':'no-store'});return res.end()}
     return loginPage(res,'Incorrect password')}
   return authed(req)?dashboard(req,res):loginPage(res);
 }
 res.setHeader('Cache-Control','no-store');
 const now=Date.now();
 for(const[topic,box]of store){box.messages=box.messages.filter(m=>now-m.at<TTL);if(!box.messages.length&&now-box.updated>TTL)store.delete(topic)}
 if(url.searchParams.get('track')==='1'&&req.method==='POST'){const b=body(req);touch(b.v,req);
   if(b.view){const m=meta(req);S.views++;day().views++;S.countries[m.country]=(S.countries[m.country]||0)+1;S.devices[m.device]=(S.devices[m.device]||0)+1;S.browsers[m.browser]=(S.browsers[m.browser]||0)+1}
   return res.status(204).end()}
 if(req.method==='POST'){const{topic,payload}=body(req);
   if(!topic||typeof payload!=='string'||payload.length>200000)return res.status(400).json({error:'bad request'});
   touch(topic+String(req.headers['user-agent']||''),req);record(payload,req);
   let box=store.get(topic);if(!box){box={seq:0,messages:[],updated:Date.now()};store.set(topic,box)}
   box.seq+=1;box.updated=Date.now();box.messages.push({seq:box.seq,payload,at:Date.now()});
   if(box.messages.length>500)box.messages.splice(0,box.messages.length-500);
   return res.status(200).json({ok:true,seq:box.seq})}
 if(req.method==='GET'){const topic=url.searchParams.get('topic');const since=Number(url.searchParams.get('since')||0);
   if(!topic)return res.status(400).json({error:'topic required'});
   const box=store.get(topic);if(!box)return res.status(200).json({messages:[],seq:0});
   return res.status(200).json({messages:box.messages.filter(m=>m.seq>since),seq:box.seq})}
 return res.status(405).json({error:'method not allowed'});
}
