const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {parse,normalize}=require('./parser');
const e=process.env,dir=e.DATA_DIR||'/data';fs.mkdirSync(dir,{recursive:true});
const cfg={xUsername:(e.X_USERNAME||'').trim().replace(/^@/,''),vehicles:(e.VEHICLES||'').split(',').map(normalize).filter(Boolean),groupName:e.WA_GROUP_NAME||'',groupId:e.WA_GROUP_ID||'',live:e.LIVE_SEND==='true'};
const inputMode=e.INPUT_MODE==='notification'?'notification':'api',hookToken=e.NOTIFICATION_TOKEN||'';
const token=e.X_BEARER_TOKEN||'',password=e.ADMIN_PASSWORD||'',interval=Math.max(30,Number(e.POLL_SECONDS)||60)*1000,maxAge=Math.max(1,Number(e.MAX_AGE_MINUTES)||15);
const stateFile=path.join(dir,'state.json');let state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):{since:null,startedAt:new Date().toISOString(),records:{}};
function save(){fs.writeFileSync(stateFile+'.tmp',JSON.stringify(state),{mode:0o600});fs.renameSync(stateFile+'.tmp',stateFile);}
let wa=null,ready=false,qr=null,waStatus='Desactivado',xStatus='En espera',lastCheck=null,userId=null;
function mark(id,status,detail,message){state.records[id]={id,status,detail,message,at:new Date().toISOString()};save();}
async function xget(endpoint,params={}){const u=new URL('https://api.x.com/2/'+endpoint);for(const [k,v] of Object.entries(params))if(v)u.searchParams.set(k,v);const r=await fetch(u,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('X HTTP '+r.status);return r.json();}
async function poll(){
 if(!token||!cfg.xUsername||!cfg.vehicles.length){xStatus='Faltan variables de X o vehículos';return;}
 if(cfg.live&&(!ready||!cfg.groupName||!cfg.groupId)){xStatus='En espera de WhatsApp y grupo confirmado';return;}
 if(!userId)userId=(await xget('users/by/username/'+encodeURIComponent(cfg.xUsername))).data.id;
 let posts=[],page,n=0;
 do{const r=await xget('users/'+userId+'/tweets',{'tweet.fields':'created_at','exclude':'retweets,replies','max_results':'100',since_id:state.since,start_time:state.since?undefined:state.startedAt,pagination_token:page});posts.push(...(r.data||[]));page=r.meta?.next_token;if(++n>=20&&page)throw Error('Demasiadas páginas; revisión manual');}while(page);
 posts.sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1);
 for(const p of posts){
 if(!state.records[p.id]){
 const v=parse(p,cfg),age=(Date.now()-Date.parse(p.created_at))/60000;
 if(!Number.isFinite(age)||age>maxAge||age< -2)mark(p.id,'omitido','Fuera de vigencia',v.message);
 else if(!v.eligible)mark(p.id,'omitido','No cumple filtro',v.message);
 else if(!cfg.live)mark(p.id,'prueba','No enviado',v.message);
 else{if(!ready)throw Error('WhatsApp desconectado');const target=await wa.getChatById(cfg.groupId);if(!target?.isGroup||target.name!==cfg.groupName||target.isReadOnly)throw Error('Grupo no coincide o no admite envíos');
 mark(p.id,'pendiente','Intento reservado; no se reenvía automáticamente',v.message);
 try{await target.sendMessage(v.message,{linkPreview:false});mark(p.id,'enviado','Aceptado por cliente WhatsApp',v.message);}catch{mark(p.id,'incierto','Revisar manualmente',v.message);}}
 }
 state.since=p.id;save();
 }
 xStatus='Conectado';lastCheck=new Date().toISOString();
}
function equal(a,b){const h=s=>crypto.createHash('sha256').update(s).digest();return crypto.timingSafeEqual(h(a),h(b));}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

let notificationQueue=Promise.resolve();
async function notification(text){
 const normalized=text.trim().replace(/\s+/g,' ');
 const now=Date.now(),id='notification-'+crypto.createHash('sha256').update(cfg.xUsername.toLowerCase()+'\n'+normalized).digest('hex');
 const old=state.records[id];
 if(old&&now-Date.parse(old.at)<24*3600000)return {status:'duplicado'};
 const p={text:normalized,created_at:new Date(now).toISOString()};
 const v=parse(p,cfg),message=v.message.replace('Hora de publicación:','Hora de recepción:').replace('Fecha (publicación):','Fecha (recepción):').replace('Información obtenida automáticamente desde X.','Información obtenida de una notificación de X; texto y origen no verificados por API.');
 lastCheck=new Date(now).toISOString();xStatus='Notificación recibida';
 if(!v.eligible){mark(id,'omitido','No cumple filtro',message);return {status:'omitido'};}
 if(!cfg.live){mark(id,'prueba','No enviado',message);return {status:'prueba'};}
 if(!ready||!cfg.groupId||!cfg.groupName)throw Error('WhatsApp no disponible');
 const target=await wa.getChatById(cfg.groupId);
 if(!target?.isGroup||target.name!==cfg.groupName||target.isReadOnly)throw Error('Grupo no confirmado');
 mark(id,'pendiente','Intento reservado',message);
 try{await target.sendMessage(message,{linkPreview:false});mark(id,'enviado','Aceptado por cliente WhatsApp',message);return {status:'enviado'};}
 catch{mark(id,'incierto','Revisar manualmente',message);return {status:'incierto'};}
}
async function receiveNotification(req,res,send){
 if(inputMode!=='notification'||!cfg.xUsername||!cfg.vehicles.length||hookToken.length<32)return send(503,'text/plain','Entrada no configurada');
 if(req.method!=='POST')return send(405,'text/plain','Solo POST');
 if(!equal(req.headers.authorization||'','Bearer '+hookToken))return send(401,'text/plain','No autorizado');
 if(String(req.headers['x-source-account']||'').replace(/^@/,'').toLowerCase()!==cfg.xUsername.toLowerCase())return send(400,'text/plain','Cuenta no configurada');
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('text/plain'))return send(415,'text/plain','Usar text/plain');
 let body='';req.setEncoding('utf8');
 for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>8192){return send(413,'text/plain','Texto demasiado largo');}}
 if(!body.trim())return send(400,'text/plain','Sin texto');
 const task=notificationQueue.then(()=>notification(body));notificationQueue=task.catch(()=>{});
 const result=await task;return send(200,'application/json',JSON.stringify(result));
}

const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'");
 const send=(code,type,body)=>{res.writeHead(code,{'Content-Type':type});res.end(body);};
 if(req.url==='/health')return send(200,'text/plain','OK');
 if(req.url==='/notifications/x'){try{return await receiveNotification(req,res,send);}catch{return send(503,'text/plain','No se pudo procesar; revisar panel');}}
 if(!password||password.length<20)return send(503,'text/plain','Configura ADMIN_PASSWORD privado de al menos 20 caracteres.');
 const auth=req.headers.authorization||'';
 if(!auth.startsWith('Basic ')||!equal(Buffer.from(auth.slice(6),'base64').toString(),'admin:'+password)){res.setHeader('WWW-Authenticate','Basic realm="BOT Despacho", charset="UTF-8"');return send(401,'text/plain','Acceso privado');}
 if(req.method!=='GET')return send(405,'text/plain','No permitido');
 if(req.url!=='/')return send(404,'text/plain','No encontrado');
 try{
 const groups=ready?(await wa.getChats()).filter(c=>c.isGroup&&c.name===cfg.groupName).map(c=>({name:c.name,id:c.id._serialized})):[];
 const status={modo:cfg.live?'AUTOMÁTICO':'PRUEBA — no envía',entrada:inputMode,x:xStatus,whatsapp:waStatus,cuenta:cfg.xUsername,carros:cfg.vehicles,grupo:cfg.groupName,ultimaConsulta:lastCheck,gruposCoincidentes:groups};
 const history=Object.values(state.records).slice(-30).reverse().map(r=>'<article><strong>'+esc(r.status)+' · '+esc(r.at)+'</strong><p>'+esc(r.detail)+'</p><pre>'+esc(r.message)+'</pre></article>').join('');
 return send(200,'text/html; charset=utf-8','<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BOT Despacho</title><style>body{font:16px system-ui;background:#eef1f5;color:#182437;max-width:920px;margin:24px auto;padding:0 16px}header{background:#8e2025;color:white;padding:20px;border-radius:12px}section,article{background:white;border:1px solid #ddd;border-radius:12px;margin:14px 0;padding:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px system-ui}img{max-width:280px}a{color:#174e8b}</style><header><h1>BOT Despacho V1.0</h1><p>Panel privado · <a style="color:white" href="/">Actualizar</a></p></header><section><h2>Estado</h2><pre>'+esc(JSON.stringify(status,null,2))+'</pre></section>'+(qr?'<section><h2>Vincular WhatsApp</h2><p>Escanea desde Dispositivos vinculados. Actualiza esta página si expira.</p><img alt="Código QR privado" src="'+esc(qr)+'"></section>':'')+'<section><h2>Historial</h2>'+history+'</section></html>');
 }catch{return send(500,'text/plain','Error consultando estado');}
});
server.requestTimeout=15000;server.listen(Number(e.PORT)||8080,'0.0.0.0');
if(e.WA_CONNECT==='true'&&password.length>=20){const {Client,LocalAuth}=require('whatsapp-web.js'),qrcode=require('qrcode');wa=new Client({authStrategy:new LocalAuth({dataPath:path.join(dir,'wa')}),puppeteer:{executablePath:e.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage']}});wa.on('qr',async value=>{ready=false;waStatus='Esperando vinculación';qr=await qrcode.toDataURL(value);});wa.on('ready',()=>{ready=true;qr=null;waStatus='Conectado';});wa.on('authenticated',()=>{qr=null;waStatus='Autenticado';});wa.on('auth_failure',()=>{ready=false;qr=null;waStatus='Error de autenticación';});wa.on('disconnected',()=>{ready=false;qr=null;waStatus='Desconectado; reiniciar servicio';});wa.initialize().catch(()=>{waStatus='Error de inicio';});}
if(inputMode==='notification'){xStatus='En espera de notificaciones';}else (async function loop(){try{await poll();}catch(err){xStatus=err.message.startsWith('X HTTP')?err.message:'Error de consulta o envío; revisar configuración';}setTimeout(loop,interval);})();