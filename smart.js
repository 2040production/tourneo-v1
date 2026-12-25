import * as db from './supabase-client.js?v=97562bdf1a98b233';
import {escapeHtml as e,euros} from './experience.js?v=97562bdf1a98b233';

const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:3});
export function forecast(area,tenant){
 const inventory=area.querySelector('.inventory');
 if(!inventory)return;
 const box=document.createElement('details');
 box.className='panel smart outlook';
 box.innerHTML=`<summary>Prévisions de stock · Premium</summary>
 <p>Couverture souhaitée, dépôt et livreurs réunis, après déduction des réservations.</p>
 <div class="owner-tools"><label>Prévoir pour<select data-horizon><option value="7">7 jours</option><option value="14" selected>14 jours</option><option value="30">30 jours</option></select></label>
 <label>Afficher<select data-range><option value="">Tous les produits</option><option value="low">À réapprovisionner</option><option value="slow">Sans vente depuis 30 jours</option></select></label></div>
 <button class="secondary" data-update>Actualiser</button>
 <div role="status"></div><div data-lines-forecast></div><button class="secondary" data-more hidden>Afficher la suite</button>
 <details><summary>Comment lire ces estimations ?</summary><p>Moyenne des ventes par jour sur 7, 30 et 90 jours, pondérées à 50 %, 30 % et 20 %. La quantité conseillée couvre la durée choisie, arrondie au supérieur. Budget au coût d’achat actuel. Une rupture ou un historique court peut sous-estimer la demande. Aucune commande fournisseur automatique.</p></details>`;
 inventory.before(box);
 const get=s=>box.querySelector(s),duration=get('[data-horizon]'),filter=get('[data-range]'),out=get('[role=status]'),list=get('[data-lines-forecast]'),more=get('[data-more]'),summary=get('summary');
 let rows=[],limit=12,seq=0;
 function draw(){
  const short=rows.filter(x=>x.need>0);
  const missing=short.filter(x=>x.budget==null).length;
  summary.textContent='Prévisions · '+short.length+' à réapprovisionner';
  out.textContent=rows.length?short.length+' produit(s) à réapprovisionner sur '+rows.length+' · Budget '+(missing?'partiel ':'')+euros(short.reduce((s,x)=>s+Number(x.budget),0))+(missing?' · '+missing+' coût(s) manquant(s)':''):'Ajoutez votre premier produit pour commencer.';
  const shown=filter.value==='low'?short:filter.value==='slow'?rows.filter(x=>!x.q30):rows;
  more.hidden=shown.length<=limit;
  list.innerHTML=shown.slice(0,limit).map(x=>{
   const urgent=x.days!==null&&x.days<=3;
   return `<article><strong>${e(x.name)}</strong>
   <span class="badge" data-risk="${urgent?'urgent':x.need?'soon':'normal'}">${x.days===null?'Aucune vente sur 90 jours':x.days<1?'Moins d’un jour':fmt(x.days)+' j d’autonomie'}</span>
   <p>Disponible · ${fmt(x.available)} ${e(x.unit)} · Réservé · ${fmt(x.reserved)}</p>
   <small>Ventes sur 7 / 30 / 90 j · ${fmt(x.q7)} / ${fmt(x.q30)} / ${fmt(x.q90)} ${e(x.unit)}</small>
   <b>${x.need?'Prévoir '+fmt(x.need)+' '+e(x.unit)+' · '+(x.budget==null?'Prix d’achat manquant':euros(x.budget)):x.days===null?'Prévision indisponible':'Stock suffisant sur la période'}</b>
   <button class="secondary" data-product="${e(x.id)}">Ouvrir la fiche</button></article>`;
  }).join('')||(rows.length?'<p>Aucun produit pour ce filtre.</p>':'');
  list.querySelectorAll('button').forEach(button=>button.onclick=()=>{
   const selected=rows.find(x=>x.id===button.dataset.product);
   const search=inventory.querySelector('input[type=search]');
   inventory.querySelector('#inventory-filter').value='';
   search.value=selected.name;search.dispatchEvent(new Event('input'));
   const card=[...inventory.querySelectorAll('[data-stock]')].find(x=>x.dataset.stock===selected.id);
   if(!card){out.textContent='Actualisez le catalogue pour retrouver cette fiche.';return}
   card.open=true;card.querySelector('summary').focus();card.scrollIntoView({block:'start'});
  });
 }
 async function load(){
  const id=++seq;out.textContent='Calcul en cours…';list.replaceChildren();more.hidden=true;
  try{
   const next=await db.rpc('platform_forecast',{p_tenant:tenant,p_days:Number(duration.value)});
   if(id!==seq||!box.isConnected)return;
   rows=next;limit=12;draw();
  }catch(err){if(seq===id){rows=[];summary.textContent='Prévisions indisponibles';out.textContent=err.message}}
 }
 more.onclick=()=>{limit+=12;draw()};filter.onchange=()=>{limit=12;if(rows.length)draw()};
 duration.onchange=get('[data-update]').onclick=load;
 load();
}

export function routing(area,tenant,entries){
 const panel=area.querySelector('.dispatch-board');
 if(!panel)return;
 const box=document.createElement('details');box.className='smart routing';
 const labels={manual:'Manuel',assist:'Assisté',auto:'Automatique'};
 box.innerHTML=`<summary>Affectation · Premium</summary><label>Mode<select data-strategy disabled>
 <option value="manual">Manuel</option><option value="assist">Assisté</option><option value="auto">Automatique</option></select></label>
 <label>Commandes en cours maximum par tournée<input type="number" min="1" max="100" step="1" inputmode="numeric" required disabled></label>
 <small>Le mode assisté propose une tournée après validation. Le mode automatique traite les prochaines validations uniquement. En priorité, stock du livreur, proximité des arrêts si connue, puis charge de la tournée. Sans solution, la commande reste à affecter. Le plafond concerne les suggestions et le mode automatique.</small>
 <button type="button" disabled>Enregistrer le mode</button><div role="status"></div>`;
 panel.querySelector('h2').after(box);
 const mode=box.querySelector('select'),capacity=box.querySelector('input'),save=box.querySelector('button'),out=box.querySelector('[role=status]');
 const orders=entries.filter(x=>x.status==='active'&&x.approved_at&&!x.tour_id&&!x.held_at&&!x.archived_at).map(x=>x.id);
 let state;
 async function refresh(updating=false){
  if(updating&&!capacity.reportValidity())return;
  if(updating&&mode.value==='auto'&&!confirm('Affecter automatiquement les prochaines commandes validées, avec réservation du stock ? Les commandes déjà validées resteront inchangées.'))return;
  save.disabled=mode.disabled=capacity.disabled=true;
  out.textContent=updating?'Enregistrement…':'Chargement…';
  try{
   state=await db.rpc('platform_routing',{p_tenant:tenant,p_request:updating?{mode:mode.value,capacity:capacity.valueAsNumber,before:state.mode,previous:state.capacity,orders}:{orders}});
   if(!panel.isConnected)return;
   mode.value=state.mode;capacity.value=state.capacity;
   panel.dataset.strategy=state.mode;
   box.querySelector('summary').textContent='Affectation · '+labels[state.mode];
   panel.querySelectorAll('.route-proposal').forEach(el=>el.remove());
   for(const form of panel.querySelectorAll('[data-dispatch]')){
    const id=form.dataset.dispatch;
    if(!Object.hasOwn(state.suggestions,id))continue;
    const pick=state.suggestions[id],info=document.createElement('div');info.className='route-proposal';
    form.before(info);
    if(!pick){info.textContent='Pas de tournée compatible. Vérifiez le stock, la capacité et les livreurs actifs.';continue}
    info.innerHTML='<strong>'+e(pick.driver)+' · '+e(pick.name)+'</strong><small>'+(pick.onboard?'Stock du livreur':'Retrait au dépôt')+' · '+pick.load+' en cours'+(pick.km!=null?' · '+fmt(pick.km)+' km à vol d’oiseau de l’arrêt le plus proche':pick.zone?' · Même code postal':'')+'</small><button type="button" class="secondary">Sélectionner cette tournée</button>';
    info.querySelector('button').onclick=()=>{
     const select=form.querySelector('select');select.value=pick.tour;
     if(!select.value){info.textContent='Tournée modifiée. Actualisez les fiches.';return}
     select.dispatchEvent(new Event('change'));select.focus();
    };
   }
   out.textContent=updating?'Mode enregistré.':'';
   save.disabled=mode.disabled=capacity.disabled=false;
  }catch(err){out.textContent=err.message;box.querySelector('summary').textContent='Affectation · Actualiser les réglages';save.disabled=false;save.textContent='Actualiser';save.onclick=()=>{save.textContent='Enregistrer le mode';save.onclick=()=>refresh(true);refresh()}}
 }
 save.onclick=()=>refresh(true);refresh();
}
