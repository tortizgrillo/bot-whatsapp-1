const KEY=/\b10-\d{1,2}(?:-\d{1,2})?\b/g;
const CAR=/(?<![\p{L}\p{N}-])(?:#([A-Z]{1,4})\s*-?\s*(\d{1,2})|([A-Z]{1,4})\s*-\s*(\d{1,2}))(?![\p{L}\p{N}-])/gu;
const normalize=s=>String(s).trim().toUpperCase().replace(/^#/,'').replace(/\s+/g,'').replace(/^([A-Z]{1,4})-?(\d{1,2})$/,'$1-$2');
const known=new Set('B BQ BX BR Q R RB RX RH H Z K X U M S F J C A G L V BT RT HZ MX QR UX RM BM SR FR AT'.split(' '));
function parse(post,cfg){
 const text=String(post.text||'').replace(/https?:\/\/\S+/g,' ').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim(),upper=text.toUpperCase(),selected=new Set(cfg.vehicles.map(normalize));
 const cars=[...upper.matchAll(CAR)].map(m=>({car:(m[1]||m[3])+'-'+(m[2]||m[4]),start:m.index})).filter(v=>known.has(v.car.split('-')[0])||selected.has(v.car));
 const vehicles=[...new Set(cars.map(v=>v.car))],keys=[...upper.matchAll(KEY)],alarm=upper.match(/\b(?:PRIMERA |SEGUNDA |TERCERA |CUARTA )?ALARMA DE INCENDIO\b|\bINCENDIO\b/),ref=upper.match(/\b(?:REFUERZOS?|EN APOYO|EN REFUERZO)\b/);
 const key=keys.length?keys.map(m=>m[0]).join(' / '):(alarm?.[0]||''),relevant=vehicles.some(v=>selected.has(v));let address='';
 if(key){const last=keys.at(-1),start=last?last.index+last[0].length:alarm.index+alarm[0].length,trailing=cars.find(v=>v.start>=start);
 address=text.slice(start,trailing?.start??text.length).replace(/^\s*[:,;-]?\s*(?:EN\s+)?/i,'').replace(/\s+(?:CONCURREN|CONCURRE|ASISTEN|SALE|MATERIAL MAYOR)\s*[:,-]?\s*$/i,'').replace(/(?:[,;\s]+)?HORA\s*(?:DE DESPACHO)?\s*:?\s*\d{1,2}:\d{2}(?:\s*HRS?\.?)?.*$/i,'').replace(/[,;\s]+$/,'').trim();}
 const commune=text.match(/\bCOMUNA\s*:?\s*(TALCAHUANO|HUALP[ÉE]N|CONCEPCI[ÓO]N|PENCO|TOM[ÉE])\b/i)||text.match(/[,;]\s*(TALCAHUANO|HUALP[ÉE]N|CONCEPCI[ÓO]N|PENCO|TOM[ÉE])\b/i),explicit=text.match(/\bHORA\s*(?:DE DESPACHO)?\s*:?\s*([01]?\d|2[0-3]):([0-5]\d)\b/i);
 const dt=new Date(post.created_at||'invalid'),timeZone='America/Santiago';let date='No informada',hour='No informada';
 if(!Number.isNaN(dt.getTime())){date=new Intl.DateTimeFormat('es-CL',{timeZone,day:'2-digit',month:'2-digit',year:'numeric'}).format(dt).replace(/[.\-]/g,'/');hour=new Intl.DateTimeFormat('es-CL',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(dt);}
 if(explicit)hour=explicit[1].padStart(2,'0')+':'+explicit[2];
 const comuna=commune?.[1]||'No informada';
 if(commune)address=address.replace(/[,;]?\s*\bCOMUNA\s*:?\s*.*$/i,'').replace(new RegExp('[,;]\\s*'+commune[1]+'$','i'),'').trim();
 const map=address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address+(commune?', '+comuna:'')+', Región del Biobío, Chile'):'';
 const source=post.id&&/^\d+$/.test(post.id)?'https://x.com/'+cfg.xUsername+'/status/'+post.id:'';
 const message=['🚨 CENTRAL CBT 🚨',...(ref?['Tipo de aviso: Refuerzo']:[]),'Clave: '+(key||'No informada'),'Dirección: '+(address||'No informada'),'Comuna: '+comuna,'Material mayor: '+(vehicles.join(', ')||'No informado'),(explicit?'Hora de despacho: ':'Hora de publicación: ')+hour+(hour==='No informada'?'':' hrs.'),'Fecha (publicación): '+date,map?'📍 Ver ubicación en Google Maps\n'+map+'\n(Búsqueda referencial, no verificada)':'📍 Ubicación no informada','Información obtenida automáticamente desde X.'+(source?'\n'+source:'')].join('\n\n');
 return {key,address,comuna,vehicles,relevant,reinforcement:!!ref,eligible:!!(relevant&&((key&&address)||ref)),message};
}
module.exports={parse,normalize};