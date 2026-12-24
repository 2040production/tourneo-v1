import * as db from './supabase-client.js?v=eb4be782cd84e1b4';
import {escapeHtml as e,euros} from './experience.js?v=eb4be782cd84e1b4';
import {cents,stock,explain} from './core/tourneo.js?v=eb4be782cd84e1b4';
const labels={salary:'Salaire mensuel',bonus:'Prime',payment:'Paiement au livreur',deduction:'Régularisation à déduire',opening:'Solde initial de caisse',handover:'Remise au commerce',correction:'Correction de caisse (+ ou −)',receipt:'Livraison en espèces'};
export function accountSummary(data){
 return '<div class="metrics">'+(data.cash==null?'':'<article class="metric"><small>Caisse</small><strong>'+euros(data.cash)+'</strong></article>')+
 '<article class="metric"><small>Reste à payer, reports inclus</small><strong>'+euros(data.due)+'</strong></article></div>'+
 '<details><summary>Historique mensuel</summary><p>Variation du reste à payer sur le mois</p>'+data.months.map(m=>'<p>'+e(m.month.slice(0,7))+' · '+euros(m.net)+'</p>').join('')+'</details>'+
 '<details><summary>Derniers mouvements (50 maximum)</summary>'+data.entries.map(m=>'<p><strong>'+e(labels[m.kind])+' · '+euros(m.cents)+'</strong><br>'+e(m.period)+' · '+e(m.reason)+'</p>').join('')+'</details>';
}
export async function selfPay(area,tenant,notice){
 try{
  const result=await db.rpc('platform_driver_account',{p_tenant:tenant,p_action:'mine'});
  if(result&&area.isConnected)area.insertAdjacentHTML('beforeend','<section class="panel core-account"><h2>Ma rémunération</h2>'+accountSummary(result)+'</section>');
 }catch(err){if(area.isConnected)notice(explain(err))}
}
export function attachAccounts(area,tenant,notice){
 for(const box of area.querySelectorAll('[data-driver-account]')){
  const id=box.dataset.driverAccount;
  const host=box.querySelector('section');
  const account=(p_action,p_data={})=>db.rpc('platform_driver_account',{p_tenant:tenant,p_driver:id,p_action,p_data});
  async function load(){
   host.textContent='Chargement…';
   try{
    const [data,team,products,balances,reserved,history]=await Promise.all([account('read'),db.rpc('platform_team',{p_tenant:tenant,p_action:'list'}),db.listProducts(tenant),db.driverStock(tenant),db.rpc('platform_reservations',{p_tenant:tenant}),db.rpc('platform_driver_history',{p_tenant:tenant,p_driver:id})]);
    if(!box.isConnected)return;
    const rows=balances.filter(b=>b.driver_id===id);
    const cards=rows.map(b=>{
     const p=products.find(x=>x.id===b.product_id);
     const s=stock(b.quantity,reserved.filter(x=>x.product_id===b.product_id&&x.driver_id===id).map(x=>x.qty));
     return `<details><summary>${e(p?.name||'Article')} · ${s.available} ${e(p?.unit||'')} disponibles</summary>
      <p>En main ${s.physical} · Réservé ${s.reserved}</p>
      <form data-count="${e(b.product_id)}"><label>Quantité comptée<input type="number" step=".001" min="0" name="qty" required></label>
      <label>Motif<input name="reason" maxlength="160" required></label><button>Corriger le stock</button></form></details>`;
    }).join('');
    host.innerHTML=`<h3>Stock du livreur</h3>${cards||'<p>Aucun stock confié.</p>'}
     <details><summary>Mouvements de stock (100 derniers)</summary>${history.map(x=>'<p>'+e(new Date(x.created_at).toLocaleString('fr-FR'))+' · '+e(x.name)+' · '+(x.qty>0?'+':'')+e(x.qty)+' '+e(x.unit)+' · '+e(x.reason|| (x.order_id?'Livraison':x.qty>0?'Réassort':'Retour'))+'</p>').join('')}</details>
     <h3>Caisse et rémunération</h3>${accountSummary(data)}
     <details><summary>Enregistrer un mouvement</summary><p>Inscrivez le salaire une fois par mois. Les paiements de salaire sont effectués hors caisse livreur.</p>
     <form data-money><label>Mouvement<select name="kind">${Object.entries(labels).filter(([k])=>k!=='receipt').map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></label>
     <label>Montant (€)<input name="amount" inputmode="decimal" required></label>
     <label>Date d’imputation (aujourd’hui par défaut)<input type="date" name="date"></label>
     <label>Motif<input name="reason" maxlength="200" required></label><button>Enregistrer</button></form></details>
     <details><summary>Accès à la rémunération</summary><p>Seul le membre sélectionné pourra consulter sa rémunération depuis Stock. Les liens de tournée ne donnent aucun accès à la paie.</p>
     <form data-access><label>Membre de l’équipe<select name="user"><option value="">Accès désactivé</option>${team.members.filter(m=>m.role==='staff').map(m=>'<option value="'+e(m.id)+'" '+(m.id===data.user?'selected':'')+'>'+e(m.email||m.id)+'</option>').join('')}</select></label><button>Enregistrer l’accès</button></form></details>`;
    for(const form of host.querySelectorAll('form')){
     const key=crypto.randomUUID();
     form.onsubmit=async ev=>{
      ev.preventDefault();const button=form.querySelector('button');if(button.disabled)return;
      const f=Object.fromEntries(new FormData(form));button.disabled=true;
      try{
       if(form.hasAttribute('data-money')){
        const value=cents(f.amount);
        if(!confirm(labels[f.kind]+' · '+euros(value)+' ?'))return;
        await account(f.kind,{key,cents:value,date:f.date||null,reason:f.reason});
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
