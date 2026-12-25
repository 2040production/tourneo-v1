import * as db from './supabase-client.js?v=9127473487de1d7b';
import {escapeHtml as e,euros} from './experience.js?v=9127473487de1d7b';

export function optimize(points,loop=false){
 const rad=Math.PI/180;
 function dist(a,b){
  const h=Math.sin((a[0]-b[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
 }
 const length=path=>path.reduce((sum,i,j)=>sum+(j?dist(points[path[j-1]],points[i]):0),loop?dist(points[path.at(-1)],points[0]):0);
 const original=points.map((_,i)=>i),todo=original.slice(1);
 let path=[0];
 while(todo.length){
  const last=points[path.at(-1)];
  todo.sort((i,j)=>dist(last,points[i])-dist(last,points[j]));
  path.push(todo.shift());
 }
 const before=length(original);
 if(length(path)>before)path=original.slice();
 for(let pass=0;pass<15;pass++){
  let changed=false;
  for(let i=1;i<path.length-1;i++)for(let j=i+1;j<path.length;j++){
   const a=points[path[i-1]],b=points[path[i]],c=points[path[j]],d=points[path[j+1]]||(loop?points[0]:null);
   if(dist(a,b)-dist(a,c)+(d?dist(c,d)-dist(b,d):0)>0.00001){
    path.splice(i,j-i+1,...path.slice(i,j+1).reverse());changed=true;
   }
  }
  if(!changed)break;
 }
 return {before,after:length(path),order:path.slice(1).map(i=>i-1)};
}
function routing(el,stops,call,reload){
 el.innerHTML='<details><summary>Optimiser les étapes</summary><form><p>Vérifiez les adresses avant toute recherche. Chaque recherche envoie uniquement le champ choisi à l’IGN. Le calcul routier envoie les coordonnées à OSRM.</p>'+
 ['Départ',...stops.map(o=>o.name)].map((label,i)=>'<fieldset><legend>'+e(label)+'</legend><input aria-label="Adresse à chercher" placeholder="Adresse" value="'+e(i?stops[i-1].data.address:'')+'"><button class="secondary" type="button" data-search>Rechercher avec l’IGN</button><div></div><label>Latitude, longitude<input required name="point" placeholder="48.390, -4.486"></label></fieldset>').join('')+
 '<label class="check"><input type="checkbox" name="loop"> Retour au départ</label><label>Calcul<select name="mode">'+(stops.length<=24?'<option value="road">Routier · OSRM</option>':'')+'<option value="local">Vol d’oiseau · local</option></select></label><small>Trajet routier jusqu’à 24 arrêts, hors trafic. © OpenStreetMap contributors · IGN</small><button data-compute>Calculer</button><output></output><button type="button" data-apply-route hidden>Appliquer cet ordre</button><span role="alert"></span></form></details>';
 const f=el.querySelector('form'),out=f.querySelector('output'),save=f.querySelector('[data-apply-route]'),error=f.querySelector('[role=alert]');
 let ids,seq=0;
 f.oninput=()=>{seq++;save.hidden=true;out.textContent='';error.textContent=''};
 const request=async url=>{
  const r=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Service indisponible. Réessayez ou utilisez le mode local.');
  return r.json();
 };
 for(const btn of f.querySelectorAll('[data-search]')){
  const row=btn.closest('fieldset'),address=row.querySelector('input'),point=row.querySelector('[name=point]'),results=row.querySelector('div');
  address.oninput=()=>{point.value='';results.replaceChildren()};
  btn.onclick=async()=>{
   const q=address.value.trim();if(q.length<3){address.focus();return}
   btn.disabled=true;results.textContent='Recherche…';
   try{
    const x=await request('https://data.geopf.fr/geocodage/search?limit=4&q='+encodeURIComponent(q));
    if(address.value.trim()!==q)return;
    results.textContent=x.features.length?'Choisir le résultat':'Aucun résultat';
    for(const a of x.features){
     const choice=document.createElement('button');choice.type='button';choice.className='secondary';choice.textContent=a.properties.label;
     choice.onclick=()=>{address.value=choice.textContent;point.value=a.geometry.coordinates.slice(0,2).reverse().join(', ');results.replaceChildren();f.oninput()};
     results.append(choice);
    }
   }catch{results.textContent='Recherche indisponible. Coordonnées manuelles possibles.'}finally{btn.disabled=false}
  };
 }
 f.onsubmit=async ev=>{
  ev.preventDefault();f.oninput();const requestId=seq;
  const pts=new FormData(f).getAll('point').map(v=>v.trim().split(/[,;\s]+/).map(x=>x===''?NaN:Number(x)));
  if(pts.some(v=>v.length!==2||!v.every(Number.isFinite)||Math.abs(v[0])>90||Math.abs(v[1])>180)){error.textContent='Vérifiez les coordonnées, latitude puis longitude.';return}
  const loop=f.elements.loop.checked,compute=f.querySelector('[data-compute]');compute.disabled=true;
  try{
   let {before,after,order}=optimize(pts,loop),caption=' km à vol d’oiseau';
   if(f.elements.mode.value==='road'){
    const matrix=await request('https://router.project-osrm.org/table/v1/driving/'+pts.map(([lat,lon])=>lon.toFixed(6)+','+lat.toFixed(6)).join(';')+'?annotations=distance,duration');
    if(seq!==requestId)return;
    for(const table of [matrix.distances,matrix.durations])if(table?.length!==pts.length||table.some(row=>row.length!==pts.length||!row.every(Number.isFinite)))throw Error('Route introuvable. Vérifiez les coordonnées.');
    const total=(a,m)=>a.reduce((n,v,i)=>n+m[i?a[i-1]:0][v],0)+(loop?m[a.at(-1)][0]:0);
    const time=a=>total(a,matrix.durations);
    const original=stops.map((_,i)=>i+1),path=original.slice();
    for(let k=0;k<path.length;k++){
     const from=k?path[k-1]:0;
     let j=k;
     for(let i=k+1;i<path.length;i++)if(matrix.durations[from][path[i]]<matrix.durations[from][path[j]])j=i;
     [path[k],path[j]]=[path[j],path[k]];
    }
    let best=time(path)<time(original)?path:original;
    for(let pass=0;pass<8;pass++){
     const prior=best;
     for(let i=0;i<best.length;i++)for(let j=i+1;j<best.length;j++){
      const alt=[...best.slice(0,i),...best.slice(i,j+1).reverse(),...best.slice(j+1)];
      if(time(alt)<time(best))best=alt;
     }
     if(prior===best)break;
    }
    order=best.map(i=>i-1);before=total(original,matrix.distances)/1000;after=total(best,matrix.distances)/1000;
    caption=' km · '+Math.ceil(time(original)/60)+' → '+Math.ceil(time(best)/60)+' min estimées';
   }
   ids=order.map(i=>stops[i].id);
   out.innerHTML=before.toFixed(2)+' → '+after.toFixed(2)+caption+'<ol>'+order.map(i=>'<li>'+e(stops[i].name)+' · '+e(stops[i].data.address)+'</li>').join('')+'</ol>';
   save.hidden=false;
  }catch{if(seq===requestId)error.textContent='Trajet routier indisponible. Vérifiez les points ou choisissez le mode local.'}finally{compute.disabled=false}
 };
 save.onclick=async()=>{save.disabled=true;try{await call('route',{ids});await reload()}catch(err){error.textContent=err.message}finally{save.disabled=false}};
}
export function tripPanel(host,tenant,tour,token,stops,reload,canClose){
 const admin=!token;
 const call=(p_action,p_data={})=>db.rpc('platform_trip',{p_tenant:tenant,p_tour:tour?.id||null,p_token:token,p_action,p_data});
 const panel=document.createElement('details');panel.className='trip-info';
 panel.innerHTML='<summary>'+(admin?'Marge, équipe et clôture':'Équipe et clôture')+'</summary><div data-profit></div><div data-route></div><div data-review></div><h3>Discussion interne</h3><small>Équipe et livreur uniquement</small><div data-notes></div><form data-send><label>Message interne<textarea maxlength="1000" required></textarea></label><button>Envoyer</button></form><p role="alert"></p>';
 host.append(panel);
 const get=s=>panel.querySelector(s),err=get('[role=alert]'),send=get('[data-send]'),review=get('[data-review]'),notes=get('[data-notes]');
 if(stops?.length>=2)routing(get('[data-route]'),stops,call,reload);
 let timer,signature='',busy=false;
 async function update(){
  if(!panel.isConnected||!panel.open){clearInterval(timer);return}
  if(busy||document.hidden)return;
  busy=true;
  try{
   const x=await call('read'),r=x.review,pending=r?.state==='pending',s=x.totals;
   if(admin){
    get('[data-profit]').innerHTML='<h3>Marge avant paie et charges</h3><p>Ventes livrées · '+euros(x.sales)+'<br>Coût · '+(x.cost==null?'À compléter':euros(x.cost))+'<br>Encaissé · '+euros(s.paid)+'<br>À percevoir · '+euros(s.due)+'</p><p>Réalisée · <strong>'+(x.cost==null?'À compléter':euros(x.sales-x.cost))+'</strong><br>Avec les commandes en cours hors pause · <strong>'+(x.forecast_cost==null?'À compléter':euros(x.sales+x.extra-x.forecast_cost))+'</strong></p><p>Part de paie · '+euros(x.pay)+'<br>Part de charges · '+euros(x.fees)+'</p><p>Bénéfice net estimé · <strong>'+(x.forecast_cost==null?'À compléter':euros(x.sales+x.extra-x.forecast_cost-x.pay-x.fees))+'</strong></p><small>Inclut les commandes en cours hors pause. Chaque jour, la paie est répartie entre les tournées du livreur et les charges entre toutes les tournées avec commandes. Aucun débit supplémentaire.</small>';
   }
   const key=JSON.stringify([r,x.state,s?.cash]);
   if(key!==signature){
    signature=key;
    review.innerHTML='<h3>Clôture</h3>'+(admin?'<p>Espèces à la livraison · '+euros(s.cash)+'</p>':'')+
    (r?'<p>'+({pending:'À contrôler',approved:'Validée',rejected:'Refusée'})[r.state]+' · '+e(r.note||'')+' '+e(r.decision||'')+'</p>'+(r.declared!=null?'<p>Déclaré · '+euros(r.declared)+'</p>':'')+(r.received!=null?'<p>Remis · '+euros(r.received)+' · Écart sur espèces · '+euros(r.received-r.expected)+'</p>':''):'')+
    (x.state==='active'&&(admin?(canClose||pending):!pending)?'<form><label>'+(admin?'Nouvelle remise reçue (€)':'Espèces à remettre (€)')+'<input name="amount" required type="number" step=".01" min="0" inputmode="decimal"></label>'+(admin?'<small>Seule cette nouvelle remise sera retirée de la caisse. Saisissez 0 si déjà enregistrée.</small>':'')+'<label>Note obligatoire<input required minlength="2" maxlength="180" name="body"></label><button>'+(admin?'Valider et clôturer':'Soumettre au contrôle')+'</button>'+(admin&&pending?'<button class="secondary" type="button">Refuser</button>':'')+'</form>':'');
    const f=review.querySelector('form');
    if(f){
     const act=async action=>{
      if(f.dataset.wait||!f.elements.body.reportValidity())return;
      const amount=Math.round(f.elements.amount.valueAsNumber*100);
      if(action!=='reject'&&!confirm((admin?'Confirmer la nouvelle remise et clôturer · ':'Déclarer · ')+euros(amount)+' ?'))return;
      f.dataset.wait='1';
      try{await call(action,{id:r?.id,amount:action==='reject'?null:amount,body:f.elements.body.value,expected:s?.cash});err.textContent='';await reload();await update()}
      catch(ex){err.textContent=ex.message}finally{delete f.dataset.wait}
     };
     f.onsubmit=ev=>{ev.preventDefault();void act(admin?(pending?'approve':'direct'):'submit')};
     if(admin&&pending)f.querySelector('[type=button]').onclick=()=>act('reject');
    }
   }
   send.hidden=x.state!=='active';
   const html=x.notes.map(m=>'<p class="chat-bubble"><strong>'+e(m.author)+'</strong> · '+new Date(m.at).toLocaleString('fr-FR')+'<br>'+e(m.body)+(m.author===x.role&&m.seen?' · Lu':'')+'</p>').join('');
   if(notes.innerHTML!==html)notes.innerHTML=html;
   const last=x.notes.filter(m=>m.author!==x.role&&!m.seen).at(-1);
   if(last&&panel.open&&!document.hidden&&notes.lastElementChild?.getBoundingClientRect().bottom<=innerHeight&&notes.getBoundingClientRect().bottom>0)await call('seen',{last:last.id});
  }catch(ex){err.textContent=ex.message}finally{busy=false}
 }
 send.onsubmit=async ev=>{
  ev.preventDefault();const btn=send.querySelector('button');btn.disabled=true;
  try{await call('send',{body:send.querySelector('textarea').value});send.reset();err.textContent='';await update()}catch(ex){err.textContent=ex.message}finally{btn.disabled=false}
 };
 panel.ontoggle=()=>{clearInterval(timer);if(panel.open){void update();timer=setInterval(update,6500)}};
 return panel;
}
