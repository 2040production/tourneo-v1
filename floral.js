import {stock,margin} from './core/tourneo.js?v=d2036718ffc02ad3';
import {euros} from './experience.js?v=d2036718ffc02ad3';

export function floralDemo(open,signup){
 const dlg=document.createElement('dialog');
 dlg.className='floral';dlg.setAttribute('aria-labelledby','floral-title');
 open.after(dlg);
 const price=2400,cost=1000;
 let physical,sold,order,qty,step,driver,history,view,guide;
 const balance=()=>stock(physical,step===1||step===2?[qty]:[]);
 const quantities=b=>[b.physical,b.reserved,b.available];
 const status=['À valider','Réservée','En livraison','Livrée','Annulée'];
 const actions=['Valider et réserver','Confier la livraison','Livrer et encaisser'];
 const pages=['Commande','Stock','Caisse'];
 function reset(){
  physical=4;sold=0;order=1;qty=2;step=0;driver='Lina';history=[];view=0;guide=true;
  draw();
 }
 function record(label,change){
  const before=quantities(balance());
  change();
  history.unshift({label,before,after:quantities(balance()),time:new Date().toLocaleTimeString('fr-FR')});
 }
 function draw(focus=false){
  const b=balance(),revenue=price*sold,profit=margin(revenue,cost*sold),latest=history[0];
  const hints=['Une commande vient d’arriver. Valide-la pour bloquer les bouquets sans les sortir du stock.',
   'Les bouquets sont réservés. Choisis qui les livre ou annule pour libérer le stock.',
   'La réservation reste active. Confirme la livraison pour sortir les bouquets et encaisser la vente.',
   'La vente est enregistrée. Consulte la caisse pour comprendre la marge ou essaie une autre commande.',
   'La réservation éventuelle est libérée. La caisse et les quantités physiques restent inchangées.'];
  const stats=(names,values)=>'<div class="fl-stats">'+names.map((name,i)=>'<div>'+name+'<b>'+values[i]+'</b></div>').join('')+'</div>';
  const move=m=>`<li><strong>${m.label}</strong><small>${m.time}</small><div>${['Physique','Réservé','Disponible'].map((name,i)=>`<span>${name}<b>${m.before[i]} → ${m.after[i]}</b></span>`).join('')}</div></li>`;
  const button=(key,text,primary=false,disabled=false)=>`<button type="button" class="${primary?'':'secondary'}" data-do="${key}" ${disabled?'disabled':''}>${text}</button>`;
  const pick=(key,choices,current)=>`<select data-pick="${key}">${choices.map(v=>`<option ${v===current?'selected':''}>${v}</option>`).join('')}</select>`;
  const journal=`<h3>${view===1?'Mouvements de stock':'Dernier mouvement'}</h3><ol>${history.slice(0,view===1?history.length:1).map(move).join('')}</ol>`;
  dlg.innerHTML=`<div class="fl-head"><span aria-hidden="true">✿</span><div><small>DÉMO · DONNÉES FICTIVES</small><h2 id="floral-title" tabindex="-1">Atelier Floral</h2></div>${button('exit','Fermer')}</div>
  <div class="fl-body">
  ${stats(['Encaissé','Marge brute'],[euros(revenue),euros(profit)])}
  <nav aria-label="Démo Atelier Floral">${pages.map((p,i)=>`<button aria-pressed="${view===i}" data-do="${i}">${p}</button>`).join('')}</nav>
  <section class="fl-sheet">
  <h3 tabindex="-1">${view===0?'Commande nº '+order:view===1?'Bouquets de saison':'Journal de caisse'}${!view?'<span>'+status[step]+'</span>':''}</h3>
  ${!view?`<p>${qty} bouquet${qty>1?'s':''} × 24 € <strong> · ${euros(qty*price)}</strong></p>
  ${step===0?'<label>Quantité '+pick('qty',[1,2,3,4],qty)+'</label>':step===1?'<label>Livraison par '+pick('driver',['Lina','Hugo','Moi-même'],driver)+'</label>':step===2||step===3?'<p>Livraison · '+driver+'</p>':''}`:''}
  ${view!==2?stats(['Physique','Réservé','Disponible'],quantities(b)):''}
  ${guide?`<aside>${view===0?hints[step]:view===1?'Disponible = physique − réservé. Ajoute des bouquets puis compare les quantités avant et après.':'La marge brute correspond aux ventes livrées moins le coût des bouquets vendus. Les autres charges sont exclues.'}</aside>`:''}
  ${!view?`<div class="fl-actions">${step<3?button('advance',actions[step]+(step===2?' '+euros(qty*price):''),true,step===0&&qty>b.available)+button('cancel','Annuler la commande'):button('new','Nouvelle commande',true)}
  ${step===0&&qty>b.available?button('1','Stock insuffisant · Réapprovisionner'):''}</div>`:
  view===1?button('add','Ajouter 4 bouquets',true,physical>=100):
  `<p>Ventes livrées · ${sold} bouquet(s) · ${euros(revenue)}</p><p>Coût d’achat · ${sold} × 10 € · ${euros(sold*cost)}</p><strong>Marge brute · ${euros(profit)}</strong><ol>${history.filter(m=>m.amount).map(m=>'<li>'+m.label+' · +'+euros(m.amount)+'</li>').join('')||'<li>Aucun encaissement</li>'}</ol>`}
  </section>
  <div role="status">${view!==2?(latest?journal:'<p>Stock initial · 4 bouquets, aucune réservation.</p>'):''}</div>
  ${view===1?'<p>Stock initial · 4 bouquets</p>':''}
  <div class="fl-actions">${button('guide',guide?'Masquer les conseils':'Afficher les conseils')}${button('reset','Recommencer')}</div>
  ${button('signup','Créer mon entreprise',true)}<small>La démo se réinitialise à la fermeture. Inscription puis demande d’ouverture.</small></div>`;
  dlg.scrollTop=0;
  if(focus)dlg.querySelector('h3').focus({preventScroll:true});
 }
 dlg.onchange=ev=>{
  if(ev.target.dataset.pick==='qty'){qty=Number(ev.target.value);draw();dlg.querySelector('select').focus({preventScroll:true})}
  if(ev.target.dataset.pick==='driver')driver=ev.target.value;
 };
 dlg.onclick=ev=>{
  const key=ev.target.dataset.do;
  if(!key)return;
  if(key==='exit'||key==='signup'){dlg.close();if(key==='signup')signup();return}
  if(key==='reset'){reset();dlg.querySelector('h3').focus();return}
  if(['0','1','2'].includes(key))view=Number(key);
  else if(key==='guide')guide=!guide;
  else if(key==='add'&&view===1&&physical<100)record('Réassort · +4 bouquets',()=>physical+=4);
  else if(!view&&key==='new'&&step>=3){order++;qty=2;step=0;driver='Lina'}
  else if(!view&&key==='cancel'&&step<3)record('Annulation nº '+order,()=>step=4);
  else if(!view&&key==='advance'){
   if(step===0&&qty<=balance().available)record('Réservation nº '+order,()=>step=1);
   else if(step===1)record('Affectation nº '+order+' · '+driver,()=>step=2);
   else if(step===2){
    record('Livraison nº '+order+' · '+driver,()=>{physical-=qty;sold+=qty;step=3});
    history[0].amount=qty*price;
   }
  }
  draw(true);
 };
 dlg.onclose=()=>{history=[];dlg.replaceChildren()};
 open.onclick=()=>{reset();dlg.showModal();dlg.querySelector('h2').focus({preventScroll:true})};
}
