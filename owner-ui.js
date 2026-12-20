import * as db from './supabase-client.js';
import {escapeHtml as e,euros} from './experience.js';
const plans=[['free','Gratuit'],['premium','Premium']];
const label=p=>plans.find(x=>x[0]===p)?.[1]||p;
const options=p=>plans.map(([v,l])=>'<option value="'+v+'" '+(v===p?'selected':'')+'>'+l+'</option>').join('');
export function ownerArea(area,tenants,tab,refresh,notice){
 let selected='';
 const render=()=>{
 const t=tenants.find(x=>x.id===selected);
 if(tab==='billing'||tab==='companies'){
 area.innerHTML='<section class="panel"><div class="section-heading"><h2>Entreprises clientes</h2><button id="owner-new">Créer une entreprise</button></div>'+
 tenants.map(x=>'<div class="record"><strong>'+e(x.name)+'</strong><span>'+label(x.plan_code)+' · '+(x.status==='active'?'Active':'Suspendue')+'</span><button class="secondary" data-company="'+e(x.id)+'">Ouvrir la fiche</button></div>').join('')+'</section><div id="company-detail"></div>'+
 '<dialog><form><h2>Créer une entreprise</h2><label>Nom<input name="name" required maxlength="100"></label><label>Adresse courte<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label>Formule<select name="plan">'+options('free')+'</select></label><label>E-mail du premier admin<input name="email" type="email" required></label><label class="check"><input name="shop" type="checkbox"> Boutique activée</label><div class="actions"><button type="button" class="secondary" id="cancel">Annuler</button><button>Créer et inviter</button></div></form></dialog>';
 const d=area.querySelector('dialog');area.querySelector('#owner-new').onclick=()=>d.showModal();area.querySelector('#cancel').onclick=()=>d.close();
 d.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const b=ev.submitter;b.disabled=true;
 try{await db.invite({name:f.get('name'),slug:f.get('slug'),email:f.get('email'),plan:f.get('plan'),shop:f.has('shop')});notice('Invitation envoyée.');await refresh();}catch(err){notice(err.message);}finally{b.disabled=false;}};
 area.querySelectorAll('[data-company]').forEach(b=>b.onclick=async()=>{selected=b.dataset.company;await detail();});
 if(t)void detail();
 }
 };
 async function detail(){
 const t=tenants.find(x=>x.id===selected),box=area.querySelector('#company-detail');if(!t||!box)return;
 box.innerHTML='<section class="panel"><h2>'+e(t.name)+'</h2><form id="manage"><label>Formule<select name="plan">'+options(t.plan_code)+'</select></label><label>Accès<select name="status"><option value="active" '+(t.status==='active'?'selected':'')+'>Actif</option><option value="suspended" '+(t.status==='suspended'?'selected':'')+'>Suspendu</option></select></label><label class="check"><input name="shop" type="checkbox" '+(t.shop_enabled?'checked':'')+'> Boutique activée</label><button>Enregistrer</button></form><p>Prochaine échéance · '+e(t.next_due)+'</p><button id="confirm-pay">Confirmer la mensualité · '+euros(t.monthly_cents)+'</button><h3>Historique des paiements</h3><div id="history">Chargement…</div></section>';
 box.querySelector('#manage').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.rpc('platform_owner_manage',{p_id:t.id,p_plan:f.get('plan'),p_status:f.get('status'),p_shop:f.has('shop')});notice('Entreprise mise à jour.');await refresh();}catch(err){notice(err.message);}};
 box.querySelector('#confirm-pay').onclick=async()=>{try{await db.rpc('platform_owner_payment',{p_id:t.id,p_period:t.next_due});notice('Mensualité confirmée.');await refresh();}catch(err){notice(err.message);}};
 try{const rows=await db.listPayments(t.id);box.querySelector('#history').innerHTML=rows.map(p=>'<div class="record"><span>'+e(p.period)+'</span><b>'+euros(p.amount_cents)+'</b></div>').join('')||'<p>Aucun paiement confirmé.</p>';}catch(err){notice(err.message);}
 }
 render();
}
export const planLabel=label;
