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
 '<section class="panel" id="pending"></section><dialog><form><h2>Créer une entreprise</h2><label>Nom<input name="name" required maxlength="100"></label><label>Adresse courte<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label>Formule<select name="plan">'+options('free')+'</select></label><label>E-mail du premier admin<input name="email" type="email" required></label><label class="check"><input name="shop" type="checkbox"> Boutique activée</label><div class="actions"><button type="button" class="secondary" id="cancel">Annuler</button><button value="manual">Générer un lien privé</button><button value="email" hidden class="secondary">Inviter par e-mail</button></div></form></dialog>';
 const d=area.querySelector('dialog');area.querySelector('#owner-new').onclick=()=>{
  d.showModal();
  const button=d.querySelector('[value=email]');
  const hint=d.querySelector('small');
  button.hidden=true;
  hint.textContent='Le lien privé est réservé au compte vérifié du destinataire. Vérification du service e-mail…';
  db.invite({checkOnly:true}).then(info=>{
   button.hidden=info.ready!==true;
   hint.textContent=button.hidden?'Envoi automatique indisponible. Transmettez le lien privé au destinataire.':'Le destinataire doit utiliser son adresse vérifiée.';
  }).catch(()=>{hint.textContent='Envoi automatique indisponible. Transmettez le lien privé au destinataire.';});
 };area.querySelector('#cancel').onclick=()=>d.close();
 const pending=area.querySelector('#pending');
 async function list(){
  try{
   const rows=await db.rpc('platform_pending_invites',{});
   pending.innerHTML='<h2>Invitations par lien</h2>'+(rows.map(r=>'<article><b>'+e(r.name)+'</b><p>'+e(r.email)+' · expire le '+new Date(r.expires).toLocaleString('fr-FR')+'</p><button class="secondary" data-remove="'+e(r.id)+'">Révoquer</button></article>').join('')||'<p>Aucune invitation en attente.</p>');
   pending.querySelectorAll('[data-remove]').forEach(button=>button.onclick=async()=>{
    if(!confirm('Révoquer cette invitation ?'))return;
    try{await db.rpc('platform_cancel_invite',{p_id:button.dataset.remove});await list();}catch(err){notice(err.message);}
   });
  }catch(err){pending.textContent=err.message;}
 }
 void list();
 const form=d.querySelector('form');
 form.insertAdjacentHTML('beforeend','<small>Le lien privé est réservé au compte vérifié du destinataire. La distribution automatique des e-mails reste à confirmer.</small>');
 form.onsubmit=async ev=>{
  ev.preventDefault();const f=new FormData(form);
  if(form.dataset.busy)return;
  form.dataset.busy='1';d.querySelectorAll('button').forEach(b=>b.disabled=true);
  const input={name:f.get('name'),slug:f.get('slug'),email:f.get('email'),plan:f.get('plan'),shop:f.has('shop')};
  try{
   if(ev.submitter?.value==='email'){
    if(!confirm('Envoyer une invitation par e-mail à '+input.email+' ?'))return;
    await db.invite(input);notice('Invitation envoyée.');await refresh();return;
   }
   const token=await db.rpc('platform_prepare_invite',{p_name:input.name,p_slug:input.slug,p_email:input.email,p_plan:input.plan,p_shop:input.shop});
   d.innerHTML='<h2>Lien valable 48 h</h2><p>À transmettre uniquement à '+e(input.email)+'. Le lien ne sera plus affiché après fermeture.</p><input readonly aria-label="Lien privé"><div class="actions"><button id="copy">Copier</button><button id="done">Terminer</button></div>';
   const field=d.querySelector('input');field.value=location.origin+location.pathname+'#entreprise='+token;
   d.querySelector('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(field.value);d.querySelector('#copy').textContent='Copié';}catch{field.select();}};
   d.onclose=()=>render();d.querySelector('#done').onclick=()=>d.close();
   if(!d.open)d.showModal();
  }catch(err){notice(err.message);}
  finally{delete form.dataset.busy;d.querySelectorAll('button').forEach(b=>b.disabled=false);}
 };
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
