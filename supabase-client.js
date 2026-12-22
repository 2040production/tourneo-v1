// Public Supabase key only. Access tokens stay in memory for this prototype.
let config,session;
export async function connect(){
 config={"url":"https://iqyqqagwuxgveloawmhz.supabase.co","key":"sb_publishable_bjhVHGhw58A4oEdOWZM-ZQ_usvdq-9L","configured":true};return config.configured;
}
async function request(path,body,authenticated=true){
 if(!config?.configured)throw Error('Configure le projet Supabase de test.');
 const headers={apikey:config.key,'Content-Type':'application/json'};
 if(authenticated&&session)headers.Authorization='Bearer '+session.access_token;
 const r=await fetch(config.url.replace(/\/$/,'')+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
 if(r.status===204)return null;
 const data=await r.json();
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
export async function login(email,password){session=await request('/auth/v1/token?grant_type=password',{email,password},false);return session.user.id;}
export function logout(){session=null;}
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
export const listTenants=()=>request('/rest/v1/platform_tenants?select=id,name,slug,status,shop_enabled,web_orders,buyer_points,sponsor_points,monthly_cents,paid,plan_code,next_due,shop_settings,shop_sections,shop_draft&order=name');
export const listPayments=id=>request('/rest/v1/platform_payments?select=*&tenant_id=eq.'+encodeURIComponent(id)+'&order=confirmed_at.desc');
export const listPlans=()=>request('/rest/v1/platform_plans?select=*');
export const listOperations=id=>request('/rest/v1/platform_operations?select=*&tenant_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc');
export const listProducts=id=>request('/rest/v1/platform_products?select=*&tenant_id=eq.'+encodeURIComponent(id));
export const listSales=id=>request('/rest/v1/platform_sales?select=*&tenant_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc');

export const publicShop=slug=>request('/rest/v1/rpc/platform_public_shop',{p_slug:slug},false);

export const driverStock=id=>request('/rest/v1/platform_driver_stock?select=*&tenant_id=eq.'+encodeURIComponent(id));
export const register=(email,password)=>request('/auth/v1/signup?redirect_to='+encodeURIComponent('https://2040production.github.io/tourneo-v1/'),{email,password},false);

export async function ownRole(id){
 const rows=await request('/rest/v1/platform_members?select=role&tenant_id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(session.user.id));
 if(!rows.length)throw Error('Accès à cette entreprise indisponible.');
 return rows[0].role;
}

export const liveOrders=id=>request('/rest/v1/platform_operations?select=id,name,status,tour_id,approved_at,handoff_at&tenant_id=eq.'+encodeURIComponent(id)+'&kind=eq.order&status=in.(active,assigned,in_delivery)&order=created_at.desc');
