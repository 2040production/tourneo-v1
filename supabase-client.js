// Public Supabase key only. Access tokens stay in memory for this prototype.
let config,session;
const samples=[];
export function apiStats(){
 const times=samples.map(x=>x.ms).sort((a,b)=>a-b);
 return {n:samples.length,ms:Math.ceil(times[Math.ceil(times.length*.95)-1]||0),errors:samples.filter(x=>!x.ok).length,bytes:samples.reduce((n,x)=>n+x.bytes,0)};
}
let plans;
function resetMetrics(){samples.length=0;plans=null}

export async function connect(){
 config={"url":"https://iqyqqagwuxgveloawmhz.supabase.co","key":"sb_publishable_bjhVHGhw58A4oEdOWZM-ZQ_usvdq-9L","configured":true};return config.configured;
}
async function request(path,body,authenticated=true){
 if(!config?.configured)throw Error('Configure le projet Supabase de test.');
 const headers={apikey:config.key,'Content-Type':'application/json'};
 if(authenticated&&session)headers.Authorization='Bearer '+session.access_token;
 const begin=performance.now(),account=session;
 let r,data,bytes=0,ok=false;
 try{
 r=await fetch(config.url.replace(/\/$/,'')+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
  if(r.status===204){ok=true;return null}
  const buffer=await r.arrayBuffer();
  bytes=buffer.byteLength;
  data=JSON.parse(new TextDecoder().decode(buffer));
  ok=r.ok;
 }catch{
  throw Error(body===undefined?'Connexion interrompue. Réessayez après reconnexion.':'Réponse non reçue. Vérifiez la liste avant de renvoyer.');
 }finally{
  if(account&&account===session&&authenticated&&path.startsWith('/rest/v1/')){
   samples.push({ms:performance.now()-begin,ok,bytes});
   if(samples.length>200)samples.shift();
  }
 }
 if(!r.ok){
  const messages={
   invalid_input:'Vérifiez les informations de l’entreprise et son adresse e-mail.',
   authentication_required:'Reconnectez-vous pour continuer.',
   operator_required:'Cette action est réservée au propriétaire.',
   slug_unavailable:'Cet identifiant est indisponible.',
   invite_redirect_not_configured:'La redirection des invitations reste à configurer.'
  };
  const error=new Error(messages[data.error]||data.message||data.msg||data.error_description||'Accès refusé.');
  error.status=r.status;
  error.code=data.error;
  throw error;
 }
 return data;
}
const smsEnabled=false;
export function identifier(value){
 const id=value.trim().toLowerCase();
 if(/^[a-z][a-z0-9_]{2,29}$/.test(id))return id;
 if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)&&!id.endsWith('@id.tourneo.invalid'))return id;
 const phone=id.replace(/[\s().-]/g,'').replace(/^00/,'+').replace(/^0([67]\d{8})$/,'+33$1');
 if(/^\+[1-9]\d{7,14}$/.test(phone)){
  if(!smsEnabled)throw Error('SMS indisponibles pour le moment. Utilisez un pseudo ou un e-mail.');
  return phone;
 }
 throw Error('Pseudo de 3 à 30 caractères, commençant par une lettre. Lettres sans accent, chiffres et _ autorisés.');
}
export async function authenticate(form,signup,status){
 const id=identifier(form.elements.email.value),password=form.elements.password.value;
 const phone=id.startsWith('+'),mail=id.includes('@');
 const credentials=phone?{phone:id,password}:{email:mail?id:id+'@id.tourneo.invalid',password};
 const otp=form.elements.otp;
 if(otp&&form.dataset.phone===id){
  session=await request('/auth/v1/verify',{phone:id,token:otp.value.trim(),type:'sms'},false);
  return !!session.access_token;
 }
 if(signup){
  if(password.length<10)throw Error('Choisissez au moins 10 caractères.');
  if(mail){
   if(confirm('Demander un e-mail de confirmation à '+id+' ?')){
    await register(id,password);
    status.textContent='Confirmez votre adresse puis rouvrez le lien initial pour vous connecter.';
   }else status.textContent='';
   return false;
  }
  if(phone){
   await request('/auth/v1/signup',{...credentials,channel:'sms'},false);
   form.dataset.phone=id;
   form.querySelector('button').insertAdjacentHTML('beforebegin','<label>Code SMS<input name="otp" inputmode="numeric" autocomplete="one-time-code" required></label>');
   form.elements.email.oninput=()=>{form.elements.otp?.parentElement.remove();delete form.dataset.phone;form.querySelector('[value=signup]').hidden=false;form.querySelector('button').textContent='Se connecter';status.textContent='';};
   form.querySelector('[value=signup]').hidden=true;
   form.querySelector('button').textContent='Valider le code';
   form.elements.otp.focus();
   status.textContent='Saisissez le code reçu par SMS.';
   return false;
  }
  await request('/functions/v1/signup-v1',{handle:id,password},false);
 }
 session=await request('/auth/v1/token?grant_type=password',credentials,false);
 return true;
}
export const actor=()=>session?.user?.id;
export function logout(){
 try{for(const key of Object.keys(sessionStorage))if(key.startsWith('tourneo:draft:'+actor()+':'))sessionStorage.removeItem(key)}catch{}
 resetMetrics();session=null;
}
export const rpc=(name,args)=>request('/rest/v1/rpc/'+name,args);
export const invite=body=>request('/functions/v1/invite-tenant-admin',body);
export const isOperator=()=>rpc('platform_is_operator',{});
export function captureInvite(){
 const params=new URLSearchParams(location.hash.slice(1));
 const type=params.get('type');
 if(!params.has('access_token')&&!params.has('error'))return false;
 history.replaceState(null,'',location.pathname+location.search);
 if(params.has('error'))throw Error('Lien expiré ou non valide.');
 if(!['invite','recovery'].includes(type)||!params.get('access_token'))return false;
 session={access_token:params.get('access_token')};
 return true;
}
export async function setPassword(password){
 const r=await fetch(config.url.replace(/\/$/,'')+'/auth/v1/user',{method:'PUT',headers:{apikey:config.key,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({password})});
 const data=await r.json();if(!r.ok)throw Error(data.message||data.msg||'Mot de passe refusé.');
}
export const listTenants=(design=false)=>pagesById('/rest/v1/platform_tenants?select=id,name,slug,status,shop_enabled,web_orders,buyer_points,sponsor_points,monthly_cents,paid,plan_code,next_due'+(design?',shop_settings,shop_sections,shop_draft':''),'name,id',r=>r.id);
export const listPayments=id=>request('/rest/v1/platform_payments?select=*&tenant_id=eq.'+encodeURIComponent(id)+'&order=confirmed_at.desc');
export async function listPlans(){
 if(plans?.session===session&&plans?.until>Date.now())return plans.data;
 const account=session,data=await request('/rest/v1/platform_plans?select=*');
 if(account===session)plans={session,data,until:Date.now()+60000};
 return data;
}
export async function listOperations(id,summary=false,driveRoute=null){
 const fields=summary?'id,kind,status,archived_at,held_at,handoff_at,approved_at,tour_id,created_at':'*';
 const path='/rest/v1/platform_operations?select='+fields+'&tenant_id=eq.'+encodeURIComponent(id)+
  (driveRoute?'&or=(kind.in.(driver,tour),tour_id.eq.'+encodeURIComponent(driveRoute)+')':'')+
  (summary?'&kind=in.(order,tour)&status=in.(active,assigned,in_delivery)&archived_at=is.null':'')+'&order=created_at.desc,id.desc&limit=500';
 const rows=new Map();
 for(let offset=0;;offset+=500){
  const page=await request(path+'&offset='+offset);
  const size=rows.size;
  for(const row of page)rows.set(row.id,row);
  if(page.length<500)return [...rows.values()];
  if(rows.size===size)throw Error('Actualisez la liste des opérations.');
 }
}
async function pagesById(path,order,key){
 const rows=new Map();
 for(let offset=0;;offset+=500){
  const page=await request(path+'&order='+order+'&limit=500&offset='+offset);
  const size=rows.size;
  for(const row of page)rows.set(key(row),row);
  if(page.length<500)return [...rows.values()];
  if(rows.size===size)throw Error('La liste a changé. Actualisez pour réessayer.');
 }
}
export const inventoryDrivers=id=>pagesById('/rest/v1/platform_operations?select=id,name,kind,status&kind=eq.driver&status=eq.active&tenant_id=eq.'+encodeURIComponent(id),'id',r=>r.id);
export const listProducts=id=>pagesById('/rest/v1/platform_products?select=*&tenant_id=eq.'+encodeURIComponent(id),'id',r=>r.id);
export const listSales=id=>request('/rest/v1/platform_sales?select=*&tenant_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc');

export const publicShop=slug=>request('/rest/v1/rpc/platform_public_shop',{p_slug:slug},false);

export const driverStock=id=>pagesById('/rest/v1/platform_driver_stock?select=*&tenant_id=eq.'+encodeURIComponent(id),'driver_id,product_id',r=>r.driver_id+'-'+r.product_id);
export const register=(email,password)=>request('/auth/v1/signup?redirect_to='+encodeURIComponent('https://2040production.github.io/tourneo-v1/'),{email,password},false);

export async function ownRole(id){
 const rows=await request('/rest/v1/platform_members?select=role&tenant_id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(session.user.id));
 if(!rows.length)throw Error('Accès à cette entreprise indisponible.');
 return rows[0].role;
}

export const liveOrders=id=>request('/rest/v1/platform_operations?select=id,name,status,tour_id,approved_at,handoff_at,held_at&tenant_id=eq.'+encodeURIComponent(id)+'&kind=eq.order&status=in.(active,assigned,in_delivery)&order=created_at.desc');


export function withMedia(p){
 p.mediaUrl=p.media_path?config.url+'/storage/v1/object/public/tourneo-products/'+p.media_path:null;
 return p;
}
export async function saveMedia(base,previous,file){
 let path=null;
 if(file){
  const r=await fetch(config.url+'/functions/v1/product-media?tenant='+base.p_tenant+'&product='+base.p_product,{method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+session.access_token,'Content-Type':file.type},body:await file.arrayBuffer(),signal:AbortSignal.timeout(90000)});
  const data=await r.json();
  if(!r.ok||!data.path)throw Object.assign(Error(data.message||'Transfert refusé. Vérifiez votre session.'),{status:r.status});
  path=data.path;
 }
 await rpc('platform_product_media',{...base,p_path:path,p_previous:previous});
 return {path,warning:''};
}

export const orderContext=id=>pagesById('/rest/v1/platform_operations?select=id,kind,name,status,data&kind=in.(tour,driver)&tenant_id=eq.'+encodeURIComponent(id),'created_at.desc,id.desc',r=>r.id).then(rows=>rows.filter(r=>r.kind!=='order'));

export const assignment=async(id,order)=>(await request('/rest/v1/platform_operations?select=tour_id&tenant_id=eq.'+encodeURIComponent(id)+'&id=eq.'+encodeURIComponent(order)+'&kind=eq.order'))[0];

export const tenantStatus=id=>request('/rest/v1/platform_tenants?select=id,status&id=eq.'+encodeURIComponent(id)+'&limit=1');

export const visitUser=()=>session?.user?.id;
