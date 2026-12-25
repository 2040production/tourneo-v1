import * as db from './supabase-client.js?v=016d5a49ae5fc66d';
import {escapeHtml as e,euros} from './experience.js?v=016d5a49ae5fc66d';
const plans=[['free','Gratuit'],['premium','Premium']];
const label=p=>plans.find(x=>x[0]===p)?.[1]||p;
const options=p=>plans.map(([v,l])=>'<option value="'+v+'" '+(v===p?'selected':'')+'>'+l+'</option>').join('');
const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const dateLabel=date=>date.split('-').reverse().join('/');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
export function companyRows(tenants,billing,query,filter,day=today()){
 const rows=tenants.filter(t=>{
  if(billing && !(Number(t.monthly_cents)>0))return false;
  if(!fold(t.name+' '+t.slug).includes(fold(query)))return false;
  if(filter==='late')return t.next_due<day;
  if(filter==='today')return t.next_due===day;
  if(filter==='future')return t.next_due>day;
  return !filter||t.status===filter||t.plan_code===filter;
 });
 return billing?rows.sort((a,b)=>a.next_due.localeCompare(b.next_due)):rows;
}
export function ownerArea(area,tenants,tab,refresh,notice,state={}){
 const billing=tab==='billing';
 let selected=state.selected||'',query=state.query||'',filter=state.filter||'';
 const reload=()=>refresh({selected,query,filter});
 const render=()=>{
 const t=tenants.find(x=>x.id===selected);
 if(tab==='billing'||tab==='companies'){
 area.innerHTML='<section class="panel owner-directory"><div class="section-heading"><h2>'+(billing?'Mensualités':'Entreprises clientes')+'</h2><button id="owner-new" '+(billing?'hidden':'')+'>Créer une entreprise</button></div>'+
 '<div class="owner-tools"><label>Rechercher<input id="company-search" type="search" placeholder="Nom ou adresse courte"></label><label>Filtrer<select id="company-filter"><option value="">Toutes les entreprises'+(billing?' payantes':'')+'</option>'+
 (billing?'<option value="late">Échéance dépassée</option><option value="today">Aujourd’hui</option><option value="future">À venir</option>':'<option value="active">Actives</option><option value="suspended">Suspendues</option><option value="free">Gratuit</option><option value="premium">Premium</option>')+
 '</select></label></div><p role="status" id="company-count"></p><div id="company-detail"></div><div id="company-list"></div></section>'+
 '<section class="panel" id="pending"></section><dialog><form><h2>Créer une entreprise</h2><label>Nom<input name="name" required maxlength="100"></label><label>Adresse courte<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label>Formule<select name="plan">'+options('free')+'</select></label><label>Pseudo ou e-mail du premier admin<input name="email" type="text" autocapitalize="none" required></label><label class="check"><input name="shop" type="checkbox"> Boutique activée</label><div class="actions"><button type="button" class="secondary" id="cancel">Annuler</button><button value="manual">Générer un lien privé</button><button value="email" hidden class="secondary">Inviter par e-mail</button></div></form></dialog>';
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
 pending.hidden=billing;
 if(!billing)void list();
 const form=d.querySelector('form');
 form.insertAdjacentHTML('beforeend','<small>Le lien privé est réservé au compte vérifié du destinataire. La distribution automatique des e-mails reste à confirmer.</small>');
 form.onsubmit=async ev=>{
  ev.preventDefault();const f=new FormData(form);
  if(form.dataset.busy)return;
  form.dataset.busy='1';d.querySelectorAll('button').forEach(b=>b.disabled=true);
  const input={name:f.get('name'),slug:f.get('slug'),email:f.get('email'),plan:f.get('plan'),shop:f.has('shop')};
  try{
   input.email=db.identifier(input.email);
   if(ev.submitter?.value==='email'){
    if(!input.email.includes('@'))throw Error('Pour un pseudo, choisissez le lien privé.');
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
 const search=area.querySelector('#company-search'),select=area.querySelector('#company-filter');
 search.value=query;select.value=filter;
 function draw(){
  const day=today(),rows=companyRows(tenants,billing,query,filter,day);
  area.querySelector('#company-count').textContent=rows.length?rows.length+' entreprise'+(rows.length>1?'s':'')+(billing?' · Mensualités affichées '+euros(rows.reduce((sum,x)=>sum+Number(x.monthly_cents),0)):''):'Aucune entreprise pour cette sélection.';
  const list=area.querySelector('#company-list');
  list.innerHTML=rows.map(x=>{
   const due=x.next_due<day?'Échéance dépassée':x.next_due===day?'Échéance aujourd’hui':'Prochaine échéance';
   return '<div class="owner-row"><div><strong>'+e(x.name)+'</strong><small>'+e(x.slug)+' · '+e(label(x.plan_code))+' · '+(x.status==='active'?'Active':'Suspendue')+'</small></div><div>'+
    (billing?'<b>'+euros(x.monthly_cents)+'</b><small>'+due+' · '+dateLabel(x.next_due)+'</small>':(x.shop_enabled?'Boutique activée':'Boutique désactivée'))+
    '</div><button class="secondary" data-company="'+e(x.id)+'">Ouvrir la fiche</button></div>';
  }).join('');
  list.querySelectorAll('[data-company]').forEach(b=>b.onclick=()=>{selected=b.dataset.company;void detail();area.querySelector('#company-detail').scrollIntoView({block:'nearest'});});
 }
 function reset(){selected='';area.querySelector('#company-detail').replaceChildren();draw();}
 search.oninput=()=>{query=search.value;reset();};
 select.onchange=()=>{filter=select.value;reset();};
 draw();
 if(t)void detail();
 }
 };
 async function detail(){
 const t=tenants.find(x=>x.id===selected),box=area.querySelector('#company-detail');if(!t||!box)return;
 box.innerHTML='<section class="panel"><h2>'+e(t.name)+'</h2><button type="button" class="secondary" id="dismiss-company">Fermer la fiche</button><form id="manage"><label>Formule<select name="plan">'+options(t.plan_code)+'</select></label><label>Accès<select name="status"><option value="active" '+(t.status==='active'?'selected':'')+'>Actif</option><option value="suspended" '+(t.status==='suspended'?'selected':'')+'>Suspendu</option></select></label><label class="check"><input name="shop" type="checkbox" '+(t.shop_enabled?'checked':'')+'> Boutique activée</label><button>Enregistrer</button></form><p>Prochaine échéance · '+dateLabel(t.next_due)+'</p><button id="confirm-pay">Confirmer la mensualité · '+euros(t.monthly_cents)+'</button><h3>Historique des paiements</h3><div id="history">Chargement…</div></section>';
 box.querySelector('#dismiss-company').onclick=()=>{reset();search.focus();};
 const pay=box.querySelector('#confirm-pay'),history=box.querySelector('#history');
 if(!(Number(t.monthly_cents)>0)){pay.previousElementSibling.remove();pay.remove();}
 const controls=box.querySelectorAll('button');
 const busy=value=>controls.forEach(b=>b.disabled=value);
 box.querySelector('#manage').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);
 if(t.status==='active'&&f.get('status')==='suspended'&&!confirm('Suspendre l’accès de '+t.name+' ?'))return;
 busy(true);try{await db.rpc('platform_owner_manage',{p_id:t.id,p_plan:f.get('plan'),p_status:f.get('status'),p_shop:f.has('shop')});notice('Entreprise mise à jour.');await reload();}catch(err){notice(err.message);}finally{busy(false);}};
 pay.onclick=async()=>{
 if(!confirm('Confirmer la réception de '+euros(t.monthly_cents)+' pour '+t.name+' (échéance du '+dateLabel(t.next_due)+') ? Aucun prélèvement ne sera effectué.'))return;
 busy(true);try{await db.rpc('platform_owner_payment',{p_id:t.id,p_period:t.next_due});notice('Mensualité confirmée.');await reload();}catch(err){notice(err.message);}finally{busy(false);}};
 try{const rows=await db.listPayments(t.id);history.innerHTML=rows.map(p=>'<div class="record"><span>'+dateLabel(p.period)+'</span><b>'+euros(p.amount_cents)+'</b></div>').join('')||'<p>Aucun paiement confirmé.</p>';}catch(err){history.textContent='Historique indisponible.';notice(err.message);}
 }
 render();
}
export const planLabel=label;

export function ownerEconomics(area,tenants,navigate){
 const active=tenants.filter(t=>t.status==='active');
 const billed=active.filter(t=>Number(t.monthly_cents)>0);
 const total=billed.reduce((n,t)=>n+Number(t.monthly_cents),0);
 const late=companyRows(tenants,true,'','late');
 const average=billed.length?total/billed.length:0;
 const share=active.length?Math.round(billed.length/active.length*100)+' %':'—';
 area.innerHTML=`<section class="panel owner-economics">
  <h2>Abonnements</h2>
  <div class="metrics">
   <article class="metric"><small>Entreprises actives</small><strong>${active.length} / ${tenants.length}</strong></article>
   <article class="metric"><small>Avec mensualité</small><strong>${billed.length} · ${share}</strong></article>
   <article class="metric"><small>Mensualités prévues</small><strong>${euros(total)}</strong></article>
   <article class="metric"><small>Moyenne par compte payant</small><strong>${average?euros(Math.round(average)):'—'}</strong></article>
  </div>
  <p>Montants contractuels des entreprises actives. Les encaissements sont suivis dans Mensualités.</p>
  <div class="owner-tools"><button data-late>Échéances dépassées · ${late.length}</button><button class="secondary" data-free>Entreprises en formule gratuite</button></div>
  <details><summary>Simuler mes coûts mensuels</summary>
   <p>Saisissez vos estimations sur la même base fiscale que les tarifs. Elles restent sur cet écran.</p>
   <div class="owner-tools">
   <label>Frais fixes (€)<input type="number" step=".01" min="0" max="10000000" inputmode="decimal" placeholder="Hébergement, outils…" required></label>
   <label>Coût par entreprise active (€)<input type="number" step=".01" min="0" max="10000000" inputmode="decimal" placeholder="Stockage, envois…" required></label>
   </div>
   <output aria-live="polite"></output>
   <small>Projection sur un mois, toutes les mensualités prévues étant réglées. Chaque nouveau compte ajoute son coût variable et la mensualité moyenne actuelle.</small>
  </details></section>`;
 area.querySelector('[data-late]').onclick=()=>navigate('billing','late');
 area.querySelector('[data-free]').onclick=()=>navigate('companies','free');
 const [fixed,unit]=area.querySelectorAll('input');
 const output=area.querySelector('output');
 fixed.oninput=unit.oninput=()=>{
  if(!fixed.validity.valid||!unit.validity.valid){output.textContent='Renseignez deux montants positifs ou nuls.';return}
  const variable=Math.round(unit.valueAsNumber*100);
  const cost=Math.round(fixed.valueAsNumber*100)+active.length*variable;
  const delta=total-cost;
  const contribution=total-variable*billed.length;
  const result=delta>=0?'Les mensualités prévues couvrent les coûts saisis.':
   !billed.length?'Ajoutez une première mensualité pour estimer le seuil.':
   contribution<=0?'Le coût par entreprise atteint ou dépasse la mensualité moyenne.':
   'Comptes payants supplémentaires nécessaires pour couvrir ces coûts · '+Math.ceil(-delta*billed.length/contribution);
  output.innerHTML='<span>Coûts estimés · '+euros(cost)+'</span><strong>Solde prévisionnel · '+euros(delta)+'</strong><span>'+result+'</span>';
 };
}
