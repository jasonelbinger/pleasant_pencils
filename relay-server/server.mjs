// PackTrack TURN credential broker. No student data or WebRTC traffic is sent here.
// The service has no dependencies. Run with node server.mjs.
import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
const origin = process.env.APP_ORIGIN || 'https://packtrack-kbb2.onrender.com';
const digest = s => createHash('sha256').update(s).digest();
const configured = () => !!(process.env.TURN_KEY_ID && process.env.TURN_KEY_API_TOKEN && (process.env.RELAY_ACCESS_CODE || '').length >= 20);
let windowStart = Date.now(), attempts = 0;
let cached, expires = 0, pending;
function json(res, status, value, cors = false) {
  res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff', ...(cors ? {'Access-Control-Allow-Origin':origin,'Vary':'Origin'} : {})});
  res.end(JSON.stringify(value));
}
async function credentials() {
  if (cached && Date.now() < expires) return cached;
  if (pending) return pending;
  pending = (async () => {
    const url = 'https://rtc.live.cloudflare.com/v1/turn/keys/' + encodeURIComponent(process.env.TURN_KEY_ID) + '/credentials/generate-ice-servers';
    const r = await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+process.env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({ttl:21600}),signal:AbortSignal.timeout(10000)});
    if(!r.ok) throw Error('Provider returned '+r.status);
    const payload=await r.json();
    const iceServers=[payload.iceServers].flat().filter(s=>s && s.urls).map(s=>({...s,urls:[s.urls].flat().filter(u=>typeof u==='string'&&!/:53(\?|$)/.test(u))})).filter(s=>s.urls.length);
    if(!iceServers.some(s=>s.urls.some(u=>u.startsWith('turns:')||u.startsWith('turn:')))) throw Error('No TURN routes');
    cached={iceServers};expires=Date.now()+30*60*1000;return cached;
  })();
  try{return await pending;}finally{pending=undefined;}
}
createServer(async(req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  if(path==='/healthz' && req.method==='GET') return json(res,200,{ok:true,configured:configured()});
  if(path!=='/api/turn') return json(res,404,{error:'Not found'});
  if(req.headers.origin!==origin) return json(res,403,{error:'Origin not allowed'});
  if(req.method==='OPTIONS'){
    res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'600','Vary':'Origin'});return res.end();
  }
  if(req.method!=='GET') return json(res,405,{error:'Method not allowed'},true);
  if(!configured()) return json(res,503,{error:'Relay not configured'},true);
  if(Date.now()-windowStart>=60000){windowStart=Date.now();attempts=0;}
  if(++attempts>120) return json(res,429,{error:'Try again shortly'},true);
  const supplied = typeof req.headers.authorization==='string'?req.headers.authorization:'';
  if(!timingSafeEqual(digest(supplied),digest('Bearer '+process.env.RELAY_ACCESS_CODE)))return json(res,401,{error:'Relay access code required'},true);
  try{return json(res,200,await credentials(),true);}catch{return json(res,502,{error:'Relay provider unavailable'},true);}
}).listen(Number(process.env.PORT||10000),'0.0.0.0');
