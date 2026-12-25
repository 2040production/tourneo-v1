import * as db from './supabase-client.js?v=ed2fe1597a6dfa9e';
import {escapeHtml as e,euros} from './experience.js?v=ed2fe1597a6dfa9e';
import {cents,stock,explain} from './core/tourneo.js?v=ed2fe1597a6dfa9e';
const labels={salary:'Salaire mensuel',bonus:'Prime',payment:'Paiement hors caisse',cash_pay:'Paiement depuis la caisse du livreur',deduction:'Régularisation à déduire',opening:'Solde initial de caisse',handover:'Remise au commerce',correction:'Correction de caisse (+ ou −)',receipt:'Livraison en espèces'};
export function accountSummary(data){
 return '<div class="metrics">'+(data.cash==null?'':'<article class="metric"><small>Caisse</small><strong>'+euros(data.cash)+'</strong></article>')+
 '<article class="metric"><small>Reste à payer, reports inclus</small><strong>'+euros(data.due)+'</strong></article></div>'+
 '<details><summary>Historique mensuel</summary><p>Variation du reste à payer sur le mois</p>'+data.months.map(m=>'<p>'+e(m.month.slice(0,7))+' · '+euros(m.net)+'</p>').join('')+'</details>'+
 '<details><summary>Derniers mouvements (50 maximum)</summary>'+data.entries.map(m=>'<p><strong>'+e(labels[m.kind])+' · '+euros(m.cents)+'</strong><br>'+e(m.period)+(m.through?' au '+e(m.through):'')+' · '+e(m.reason)+'</p>').join('')+'</details>';
}
export async function selfPay(area,tenant,notice){
 try{
  const result=await db.rpc('platform_driver_account',{p_tenant:tenant,p_action:'mine'});
  if(result&&area.isConnected)area.insertAdjacentHTML('beforeend','<section class="panel core-account"><h2>Ma rémunération</h2>'+accountSummary(result)+'</section>');
 }catch(err){if(area.isConnected)notice(explain(err))}
}
export function attachAccounts(area,tenant,notice,records=[]){
 for(const box of area.querySelectorAll('[data-driver-account]')){
  const id=box.dataset.driverAccount;
  const host=box.querySelector('section');
  const account=(p_action,p_data={})=>db.rpc('platform_driver_account',{p_tenant:tenant,p_driver:id,p_action,p_data});
  let page=0;
  const moves=(p_action='moves',p_data={page})=>db.rpc('platform_tools',{p_tenant:tenant,p_id:id,p_action,p_data});
  async function load(keep=false){
   host.textContent='Chargement…';
   try{
    const [data,team,products,balances,reserved,history]=await Promise.all([account('read'),db.rpc('platform_team',{p_tenant:tenant,p_action:'list'}),db.listProducts(tenant),db.driverStock(tenant),db.rpc('platform_reservations',{p_tenant:tenant}),moves()]);
    if(!box.isConnected)return;
    const rows=balances.filter(b=>b.driver_id===id);
    const orders=new Map(records.filter(o=>o.kind==='order').map(o=>[o.id,o]));
    const cards=rows.map(b=>{
     const p=products.find(x=>x.id===b.product_id);
     const s=stock(b.quantity,reserved.filter(x=>x.product_id===b.product_id&&x.driver_id===id).map(x=>x.qty));
     return `<details><summary>${e(p?.name||'Article')} · ${s.available} ${e(p?.unit||'')} disponibles</summary>
      <p>En main ${s.physical} · Réservé ${s.reserved}</p>
      ${reserved.filter(x=>x.product_id===b.product_id&&x.driver_id===id).map(x=>{
       const o=orders.get(x.order_id);
       return '<details><summary>'+e(o?.name||'Commande')+' · '+e(x.qty)+' '+e(p?.unit||'')+' réservés</summary><p>'+e(x.order_id.slice(0,8))+' · '+e(o?.data.address||'')+'</p></details>';
      }).join('')}
      <form data-count="${e(b.product_id)}"><label>Quantité comptée<input type="number" step=".001" min="0" name="qty" required></label>
      <label>Motif<input name="reason" maxlength="160" required></label><button>Corriger le stock</button></form></details>`;
    }).join('');
    const tours=records.filter(t=>t.kind==='tour'&&t.data.driver===id);
    const assigned=records.filter(o=>o.kind==='order'&&tours.some(t=>t.id===o.tour_id));
    host.innerHTML=`<p>${tours.filter(t=>t.status==='active').length} tournée(s) active(s) · ${assigned.filter(o=>o.status==='in_delivery').length} en livraison · ${assigned.filter(o=>o.status==='delivered').length} livrée(s)</p><h3>Stock du livreur</h3>${cards||'<p>Aucun stock confié.</p>'}
     <details data-history ${keep?'open':''}><summary>Mouvements de stock · page ${page+1}</summary><label>Filtrer cette page<input type="search" data-stock-query placeholder="Produit ou type de mouvement"></label>
     ${history.slice(0,20).map(x=>`<p>${e(new Date(x.created_at).toLocaleString('fr-FR'))} · ${e(x.name)} · ${x.qty>0?'+':''}${e(x.qty)} ${e(x.unit)} · ${e(x.undone?'Annulé · '+x.reason:x.reason||(x.order_id?'Livraison':x.qty>0?'Réassort':'Retour'))}
     ${!x.order_id&&!x.reason&&!x.undone&&x.qty>0?'<button class="secondary" data-undo="'+e(x.movement)+'">Annuler le réassort</button>':''}</p>`).join('')}
     <div class="actions">${page?'<button data-step="-1">Précédent</button>':''}${history.length>20?'<button data-step="1">Suivant</button>':''}</div><span role="alert"></span></details>
     <h3>Caisse et rémunération</h3>${accountSummary(data)}
     <details><summary>Paie automatique · ${data.schedule?'active':'désactivée'}</summary>
     <p>Le salaire est inscrit automatiquement au début de chaque période. Les impayés restent dus. Aucun virement automatique.</p>
     <form data-schedule><label>Salaire mensuel (€)<input required inputmode="decimal" name="salary" value="${data.schedule?(data.schedule.cents/100).toFixed(2):''}"></label>
     ${data.schedule?'<p>Prochain renouvellement le '+e(data.schedule.next)+'. Toute modification prendra effet à cette date.</p>':'<label>Premier jour de la première période<input name="date" type="date" required></label><small>Une date passée crée aussi les salaires des périodes écoulées, sur un an maximum.</small>'}
     <button>${data.schedule?'Modifier le prochain salaire':'Activer la paie automatique'}</button></form>
     ${data.schedule?'<form data-stop><button class="secondary">Arrêter les prochains renouvellements</button></form>':''}</details>
     <details><summary>Enregistrer un mouvement</summary><p> Les paiements de salaire sont effectués hors caisse livreur.</p>
     <form data-money><label>Mouvement<select name="kind">${Object.entries(labels).filter(([k])=>k!=='receipt'&&(!data.schedule||k!=='salary')).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></label>
     <label>Montant (€)<input name="amount" inputmode="decimal" required></label>
     <label>Date d’imputation (aujourd’hui par défaut)<input type="date" name="date"></label>
     <label>Motif<input name="reason" maxlength="200" required></label><button>Enregistrer</button></form></details>
     <details><summary>Accès à la rémunération</summary><p>Seul le membre sélectionné pourra consulter sa rémunération depuis Stock. Les liens de tournée ne donnent aucun accès à la paie.</p>
     <form data-access><label>Membre de l’équipe<select name="user"><option value="">Accès désactivé</option>${team.members.filter(m=>m.role==='staff').map(m=>'<option value="'+e(m.id)+'" '+(m.id===data.user?'selected':'')+'>'+e(m.email||m.id)+'</option>').join('')}</select></label><button>Enregistrer l’accès</button></form></details>`;
    host.querySelectorAll('[data-history] button').forEach(b=>b.onclick=async()=>{
     if(b.dataset.step){page+=Number(b.dataset.step);await load(true);return}
     const reason=prompt('Motif du retour au dépôt · '+b.parentElement.firstChild.textContent.trim())?.trim();
     if(!reason)return;
     b.disabled=true;
     try{await moves('undo',{move:b.dataset.undo,reason});page=0;await load(true);notice('Réassort annulé.')}
     catch(ex){host.querySelector('[data-history] [role=alert]').textContent=ex.message;b.disabled=false}
    });
    const search=host.querySelector('[data-stock-query]');
    search.oninput=()=>{for(const row of search.closest('details').querySelectorAll('p'))row.hidden=!row.textContent.toLowerCase().includes(search.value.trim().toLowerCase())};
    for(const form of host.querySelectorAll('form')){
     const key=crypto.randomUUID();
     form.onsubmit=async ev=>{
      ev.preventDefault();const button=form.querySelector('button');if(button.disabled)return;
      const f=Object.fromEntries(new FormData(form));button.disabled=true;
      try{
       if(form.hasAttribute('data-schedule')){
        const value=cents(f.salary);
        if(value<=0)throw Error('Indiquez un salaire positif.');
        if(!confirm('Salaire mensuel de '+euros(value)+' à partir du '+(data.schedule?.next||f.date)+' ? Les périodes échues depuis cette date seront dues.'))return;
        await account('schedule',{cents:value,date:f.date,revision:data.schedule?.revision});
       }else if(form.hasAttribute('data-stop')){
        if(!confirm('Arrêter les prochains renouvellements sans modifier les sommes déjà dues ?'))return;
        await account('stop',{revision:data.schedule.revision});
       }else if(form.hasAttribute('data-money')){
        const value=cents(f.amount);
        if(!confirm(labels[f.kind]+' · '+euros(value)+' ?'))return;
        const input={key,cents:value,date:f.date||null,reason:f.reason};
        if(f.kind==='cash_pay')await moves('cash_pay',input);
        else await account(f.kind,input);
       }else if(form.hasAttribute('data-access')){
        if(!confirm('Modifier la consultation des rémunérations de ce livreur ?'))return;
        await account('access',{user:f.user||null});
       }else{
        const b=rows.find(x=>x.product_id===form.dataset.count);
        await db.rpc('platform_manage_record',{p_tenant:tenant,p_id:id,p_action:'count',p_data:{before:b.quantity,product:b.product_id,...f}});
       }
       if(box.isConnected){notice('Mise à jour enregistrée.');await load()}
      }catch(err){
       let msg=form.querySelector('[role=alert]');
       if(!msg){msg=document.createElement('p');msg.role='alert';form.append(msg)}
       msg.textContent=explain(err);msg.scrollIntoView({block:'nearest'});
      }finally{button.disabled=false}
     };
    }
   }catch(err){host.textContent=explain(err)}
  }
  box.ontoggle=()=>{if(box.open)void load()};
 }
}
