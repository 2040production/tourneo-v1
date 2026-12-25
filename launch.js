import * as db from './supabase-client.js?v=327bc6ca8767f007';
import {escapeHtml as e,euros} from './experience.js?v=327bc6ca8767f007';

export function welcome(host,form,invite){
 const enter=form.querySelector('button'),signup=form.querySelector('[value=signup]'),password=form.elements.password;
 const title=host.querySelector('h1'),initial=title.textContent;
 function mode(create){
  title.textContent=create?'Créer mon compte':initial;
  password.autocomplete=create?'new-password':'current-password';
  password.minLength=create?10:1;
  enter.value=create?'signup':'login';
  enter.textContent=create?'Créer mon compte':'Se connecter';
  signup.textContent=create?'Déjà inscrit ? Se connecter':'Créer mon compte';
  form.querySelector('[role=status]').textContent=create?'Pseudo de 3 à 30 caractères ou e-mail. Mot de passe de 10 caractères minimum.':'';
  form.elements.email.focus();
 }
 signup.type='button';signup.onclick=()=>mode(enter.value!=='signup');
 if(invite)return;
 const hero=document.createElement('section');
 hero.className='launch';
 hero.innerHTML=`<small>TOURNEO · COMMERCE ET LIVRAISON</small>
 <h2>De la boutique à la dernière livraison.</h2>
 <p>Suivez vos commandes, votre stock et vos marges. Livrez vous-même ou organisez les tournées de votre équipe.</p>
 <div class="launch-links"><button data-join>Créer mon compte</button><button class="secondary" data-login>Connexion</button></div>
 <small>Après inscription, demandez l’ouverture de votre entreprise ou utilisez votre invitation.</small>
 <details data-demo><summary>Essayer une livraison</summary>
 <p>Démo fictive · Atelier floral</p><div role="status"></div><button></button></details>
 <details data-offers><summary>Comparer Gratuit et Premium</summary><div role="status"></div></details>`;
 host.prepend(hero);
 hero.querySelector('[data-join]').onclick=()=>mode(true);
 hero.querySelector('[data-login]').onclick=()=>mode(false);
 const demo=hero.querySelector('[data-demo]'),action=demo.querySelector('button');
 const states=[['Commande reçue','2 bouquets · 48 €','Valider la commande'],['À affecter','4 bouquets en stock','Je livre moi-même'],['En livraison','2 réservés · 2 disponibles','Confirmer la livraison'],['Livrée','48 € encaissés · 2 bouquets en stock','Recommencer']];
 let step=0;
 function draw(){
  const [name,info,label]=states[step];
  demo.querySelector('[role=status]').innerHTML='<small>Étape '+(step+1)+' / 4</small><strong>'+name+'</strong><p>'+info+'</p>';
  action.textContent=label;
 }
 action.onclick=()=>{step=(step+1)%states.length;draw()};draw();
 const offers=hero.querySelector('[data-offers]');
 offers.ontoggle=async()=>{
  if(!offers.open||offers.dataset.ready)return;
  const out=offers.querySelector('div');out.textContent='Chargement…';
  try{
   if(offers.dataset.ready)return;
   const plans=await db.rpc('platform_offers',{});
   out.innerHTML=plans.map(p=>'<article><strong>'+(p.code==='free'?'Gratuit':'Premium')+' · '+euros(p.price)+' / mois</strong><p>'+(p.code==='free'?Number(p.products)+' produits · '+Number(p.orders)+' commandes par jour · '+Number(p.drivers)+' livreur · '+Number(p.tours)+' tournée par jour · 3 photos':'Prévisions de stock · Affectation assistée ou automatique · Imports · 100 photos ou vidéos · 100 Mo')+'</p></article>').join('')+'<small>Sans prélèvement automatique. Activation par le gestionnaire de la plateforme.</small>';
   const premium=plans.find(p=>p.code==='premium');
   if(premium){
    out.insertAdjacentHTML('beforeend','<label>Commandes par mois<input type="number" min="1" max="10000000" step="1" inputmode="numeric" value="100"></label><output></output>');
    const count=out.querySelector('input');
    count.oninput=()=>out.querySelector('output').textContent=count.value&&count.validity.valid?'Coût estimé de l’abonnement Premium par commande · '+euros(premium.price/count.valueAsNumber):'Saisissez un nombre entier positif.';
    count.oninput();
   }
   offers.dataset.ready='1';
  }catch{out.textContent='Tarifs indisponibles. Rouvrez ce panneau pour réessayer.'}
 };
}

export function startGuide(area,tenant,go){
 const panel=document.createElement('details');
 panel.className='panel start-guide';
 panel.innerHTML='<summary>Configurer mon activité</summary><div role="status"></div>';
 area.prepend(panel);
 const out=panel.querySelector('div');
 const steps=[['stock','Ajouter un premier produit','Saisissez le stock initial et les prix de vente et d’achat.'],['design','Personnaliser ma boutique','Préparez le thème, publiez puis partagez le lien.'],['orders','Créer ou recevoir une commande','Vérifiez les coordonnées et les quantités avant de valider.'],['tours','Organiser une tournée','Sélectionnez un livreur ou choisissez « Je livre moi-même ».']];
 async function load(){
  try{
   const state=await db.rpc('platform_startup',{p_tenant:tenant.id});
   const list=steps.filter(([k])=>k!=='design'||tenant.shop_enabled);
   const done=list.filter(([k])=>state[k]).length;
   panel.querySelector('summary').textContent='Premiers pas · '+done+' / '+list.length;
   out.innerHTML='<progress value="'+done+'" max="'+list.length+'" aria-label="Configuration"></progress>'+
    list.map(([k,label,help])=>'<button class="secondary" data-go="'+k+'"><strong>'+(state[k]?'✓ ':'')+label+'</strong><small>'+help+'</small></button>').join('');
   if(!done&&!area.querySelector('.support[open]'))panel.open=true;
   out.querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.go));
  }catch{out.innerHTML='<button class="secondary">Réessayer la configuration</button>';out.querySelector('button').onclick=load}
 }
 load();
}

export function watchNetwork(host){
 const bar=document.createElement('div');bar.className='net-state';bar.setAttribute('role','status');
 host.before(bar);
 const update=()=>{
  bar.hidden=navigator.onLine;
  bar.textContent='Hors connexion. Vos saisies restent ici. Reconnectez-vous puis vérifiez avant de renvoyer.';
 };
 window.addEventListener('offline',update);window.addEventListener('online',update);update();
 return ()=>{bar.remove();window.removeEventListener('offline',update);window.removeEventListener('online',update)};
}
export function drafts(form,tenant,kind){
 if(!form||!db.actor())return;
 const slot='tourneo:draft:'+db.actor()+':'+tenant+':'+kind;
 const status=document.createElement('div');status.setAttribute('role','status');status.className='local-draft';
 form.prepend(status);
 const fields=()=>[...form.elements].filter(f=>f.name&&!['password','file','submit','button','hidden'].includes(f.type));
 const remove=()=>{try{sessionStorage.removeItem(slot)}catch{}};
 const expires=()=>{try{
  const data=JSON.parse(sessionStorage.getItem(slot));
  if(data&&Date.now()-data.time>=3600000)remove();
 }catch{}};
 let expiry;
 const save=()=>{
  try{
   clearTimeout(expiry);expiry=setTimeout(expires,3600100);
   sessionStorage.setItem(slot,JSON.stringify({time:Date.now(),values:Object.fromEntries(fields().filter(f=>f.value).map(f=>[f.name,f.value])),key:form.dataset.once}));
  }catch{status.textContent='Brouillon indisponible sur cet appareil. Gardez cette page ouverte.'}
 };
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(slot))}catch{}
 if(saved&&Date.now()-saved.time<3600000){
  expiry=setTimeout(expires,3600100-(Date.now()-saved.time));
  const missing=Object.keys(saved.values).some(name=>!fields().some(f=>f.name===name));
  for(const field of fields())if(Object.hasOwn(saved.values,field.name))field.value=saved.values[field.name];
  if(saved.key)form.dataset.once=saved.key;
  status.textContent=missing?'Brouillon incomplet. Vérifiez les produits et les disponibilités.':saved.key?'Dernier envoi non confirmé. Vérifiez la liste avant de réessayer sans modifier la saisie.':'Brouillon restauré. Vérifiez les montants avant de valider.';
  const reset=document.createElement('button');reset.type='button';reset.dataset.resetDraft='';reset.className='secondary';reset.textContent='Effacer le brouillon';
  reset.onclick=()=>{if(!confirm('Effacer la saisie locale ? Cette action ne supprime aucune opération enregistrée.'))return;form.reset();delete form.dataset.once;remove();reset.remove();status.remove();form.oninput?.()};
  form.append(reset);
 }else remove();
 form.addEventListener('input',save);
 form.addEventListener('input',()=>{if(!status.textContent)status.textContent='Brouillon dans cet onglet · reprise pendant 1 h. Effacé à la déconnexion.'},{once:true});
 form.storeDraft=save;
 form.clearDraft=()=>{clearTimeout(expiry);remove();delete form.dataset.once;status.textContent='';form.querySelector('[data-reset-draft]')?.remove()};
}

const faq={
 orders:['Une commande semble bloquée ?', 'Filtrez par état. Vérifiez l’accord du client, la tournée et le stock disponible. Après une coupure, recherchez la commande avant tout nouvel envoi.'],
 tours:['Comment livrer seul ?', 'Choisissez « Je livre moi-même », créez une tournée et affectez les commandes validées. Ouvrez ensuite le mode conduite.'],
 stock:['Pourquoi le stock disponible est-il inférieur au stock physique ?', 'Les quantités réservées attendent une livraison. Vérifiez les commandes affectées avant de corriger un écart.'],
 design:['Comment ouvrir ma boutique ?', 'Enregistrez votre thème, publiez-le et vérifiez le lien public. Les vidéos nécessitent Premium.'],
 overview:['Où retrouver ma formule ?', 'Ouvrez « Ma formule et tarifs » sur la vue générale. Vous pouvez demander un changement au support.']
};
export function support(host,tenant,owner,tab,anchor){
 const panel=document.createElement('details');
 panel.className='panel support';
 if(anchor)anchor.before(panel);else host.append(panel);
 const topics=Object.keys(faq);
 const labels={orders:'Commandes',stock:'Stock',tours:'Tournées',design:'Boutique',overview:'Compte et formule'};
 const states={new:'Reçue',working:'En cours',done:'Résolue'};
 const personal=!tenant&&!owner;
 panel.innerHTML=`<summary>${owner?'Demandes clients':personal?'Demander l’ouverture de mon entreprise':'Aide et support'}</summary>
 ${owner?'':(personal?'':topics.sort((a,b)=>Number(b===tab)-Number(a===tab)).map(k=>'<details><summary>'+faq[k][0]+'</summary><p>'+faq[k][1]+'</p></details>').join(''))+
 '<form data-ticket><label>Rubrique<select name="topic">'+(personal?'<option>Ouverture entreprise</option>':'')+topics.map(k=>'<option>'+labels[k]+'</option>').join('')+'<option>Autre problème</option></select></label><label>'+(personal?'Nom de votre entreprise, pseudo de connexion et activité':'Votre demande')+'<textarea name="body" rows="3" required minlength="5" maxlength="1500"></textarea></label><small>Ne transmettez ni mot de passe ni données client. La réponse sera visible ici.</small><button>Envoyer au support</button><span role="status"></span></form>'}
 <h3>${owner?'Suivi des demandes':'Mes demandes'}</h3>
 <label>État<select data-filter-help><option value="">Tous</option>${Object.entries(states).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')}</select></label>
 <button class="secondary" data-reload-help>Actualiser les demandes</button><div data-tickets></div>`;
 const get=q=>panel.querySelector(q),filter=get('[data-filter-help]'),list=get('[data-tickets]'),form=get('[data-ticket]');
 const rpc=(p_action,p_payload)=>db.rpc('platform_support',{p_tenant:tenant,p_action,p_payload});
 let page=0,revision=0;
 async function load(){
  const rev=++revision;
  list.textContent='Chargement…';
  try{
   const data=await rpc('list',{page,filter:filter.value});
   if(rev!==revision)return;
   list.innerHTML=data.slice(0,20).map(x=>`<article><strong>${e(x.topic)} · ${states[x.state]}</strong>
    <small>${e(x.company||'Compte individuel')} · ${new Date(x.created_at).toLocaleString('fr-FR')}</small>
    <p>${e(x.body)}</p>${x.answer?'<p><strong>Réponse</strong><br>'+e(x.answer)+'</p>':''}
    ${owner?'<form><label>Réponse visible par le demandeur<textarea name="answer" required minlength="2" maxlength="1500">'+e(x.answer)+'</textarea></label><label>État<select name="state"><option value="working">En cours</option><option value="done">Résolue</option></select></label><button>Enregistrer la réponse</button><span role="alert"></span></form>':''}</article>`).join('')||'<p>Aucune demande pour le moment.</p>';
   list.querySelectorAll('form').forEach((f,i)=>{
    const x=data[i];
    f.elements.state.value=x.state==='done'?'done':'working';
    f.onsubmit=async ev=>{
     ev.preventDefault();const button=f.querySelector('button');if(button.disabled)return;button.disabled=true;
     try{await rpc('reply',{id:x.id,version:x.updated_at,state:f.elements.state.value,body:f.elements.answer.value});await load()}
     catch(err){f.querySelector('span').textContent=err.message;button.disabled=false}
    };
   });
   for(const [delta,label] of [[-1,'Précédent'],[1,'Suivant']]){
    if(delta<0?!page:data.length<=20)continue;
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>{page+=delta;load()};list.append(b);
   }
  }catch{list.textContent='Demandes indisponibles. Utilisez Actualiser pour réessayer.'}
 }
 if(form){
  drafts(form,tenant,'support');
  form.onsubmit=async ev=>{
   ev.preventDefault();const button=form.querySelector('button'),status=form.querySelector('span');
   if(button.disabled)return;
   button.disabled=true;form.dataset.once||=crypto.randomUUID();form.storeDraft?.();
   try{
    await rpc('create',{key:form.dataset.once,topic:form.elements.topic.value,body:form.elements.body.value});
    form.clearDraft?.();form.reset();status.textContent='Demande envoyée. Revenez ici pour lire la réponse.';
    page=0;filter.value='';await load();
   }catch(err){status.textContent=err.message}finally{button.disabled=false}
  };
 }
 panel.ontoggle=()=>{if(panel.open)load()};
 filter.onchange=()=>{page=0;load()};get('[data-reload-help]').onclick=load;
 if(personal)panel.open=true;
}

export function portfolio(anchor){
 const panel=document.createElement('details');
 panel.className='portfolio53';
 panel.innerHTML=`<summary>Parrainage · Mes entreprises apportées</summary>
 <p>Les mensualités sont confirmées manuellement. Aucune rémunération pour le moment.</p>
 <div data-account></div>
 <div class="network-stats"></div>
 <form class="network-search" hidden>
 <label>Entreprise<input type="search" maxlength="100" placeholder="Rechercher par nom"></label>
 <label>Échéance<select><option value="">Toutes</option><option value="late">Dépassée</option><option value="today">Aujourd’hui</option><option value="future">À venir</option><option value="free">Sans mensualité</option></select></label>
 <button>Rechercher</button><button type="reset" class="secondary">Réinitialiser</button>
 </form><p role="status"></p><div data-results></div>`;
 anchor.before(panel);
 const get=s=>panel.querySelector(s),box=get('[data-account]'),msg=get('[role=status]'),form=get('form'),results=get('[data-results]');
 const states={late:'Échéance dépassée',today:'Échéance aujourd’hui',future:'Échéance à venir',free:'Sans mensualité'};
 let busy=false,page=0,code=null,query='',filter='';
 async function render(action='list',n=0,q='',f=''){
  if(busy)return;
  busy=true;msg.textContent='Chargement…';
  panel.setAttribute('aria-busy','true');
  try{
   if(action!=='list')await db.rpc('platform_portfolio',{p_action:action,p_code:code,p_page:0});
   const data=await db.rpc('platform_network',{p_query:q,p_filter:f,p_page:n});
   if(!panel.isConnected)return;
   const {items,pending,opened,waiting,more}=data;
   page=n;query=q;filter=f;code=data.code;
   const link=location.origin+location.pathname+'#apport='+code;
   box.innerHTML=(pending?'<p>Invitation acceptée pour votre première entreprise.</p><button data-a="cancel">Retirer mon accord</button>':'')+
    (code?'<label>Mon lien<input readonly value="'+e(link)+'"></label><button data-a="copy">Copier le lien</button>'+(navigator.share?'<button data-a="share">Partager</button>':'')+'<button class="secondary" data-a="revoke">Révoquer le lien</button>':'<button data-a="create">Créer mon lien</button>');
   get('.network-stats').innerHTML='<div><strong>'+Number(opened)+'</strong> Entreprises ouvertes</div><div><strong>'+Number(waiting)+'</strong> Invitations acceptées en attente d’ouverture</div>';
   form.hidden=!opened;
   results.innerHTML=items.map(i=>'<article><strong>'+e(i.name)+'</strong><p data-state="'+e(i.state)+'">'+e(states[i.state])+'</p><small>'+(i.last_paid?'Dernière période confirmée · '+e(i.last_paid.split('-').reverse().join('/')):'Aucun paiement confirmé')+'</small></article>').join('')+
    (page?'<button data-a="prev">Précédent</button>':'')+(more?'<button data-a="next">Suivant</button>':'');
   msg.textContent=items.length?'Page '+(page+1)+' · '+items.length+' résultat(s)':opened?'Aucun résultat sur cette page.':'Partagez votre lien avec un futur commerçant.';
   box.onclick=async ev=>{
    const a=ev.target.dataset.a;if(!a||busy)return;
    if(a==='copy'||a==='share'){
     try{
      if(a==='share')await navigator.share({title:'TOURNEO',url:link});
      else{await navigator.clipboard.writeText(link);msg.textContent='Lien copié.'}
     }catch(err){if(err.name!=='AbortError'){box.querySelector('input').select();msg.textContent='Sélectionnez Copier.'}}
    }else if(a!=='revoke'||confirm('Désactiver ce lien ? Les parrainages déjà acceptés seront conservés.'))render(a,page,query,filter);
   };
  }catch{msg.textContent='Actualisation impossible. Rouvrez le portefeuille pour vérifier son état.'}
  finally{busy=false;panel.removeAttribute('aria-busy')}
 }
 form.onsubmit=ev=>{ev.preventDefault();render('list',0,form.querySelector('input').value.trim(),form.querySelector('select').value)};
 form.onreset=()=>render();
 results.onclick=async ev=>{
  if(!['prev','next'].includes(ev.target.dataset.a)||busy)return;
  await render('list',page+(ev.target.dataset.a==='next'?1:-1),query,filter);
  msg.tabIndex=-1;msg.focus();
 };
 panel.ontoggle=()=>{if(panel.open)render('list',page,query,filter)};
}

const dismissed=new Set();
export function tour(host,tools,tenant,role,auto){
 const key=['visit1',db.visitUser(),tenant.id,role].join('.');
 const replay=document.createElement('button');
 replay.className='secondary visit-launch';replay.type='button';replay.textContent='Visite guidée';
 tools.append(replay);
 replay.onclick=()=>{
  if(!replay.isConnected||host.querySelector('.visit55'))return;
  const more=host.querySelector('#more-button'),initial=more?.getAttribute('aria-expanded')==='true';
  const steps=(role==='admin'?[
   ['overview','Votre tableau de bord','Repérez les commandes à traiter et consultez vos indicateurs. Le guide Premiers pas suit votre configuration.'],
   ['stock','Préparez vos produits','Dans Plus → Stock, ajoutez un produit, son prix de vente, son coût et la quantité disponible.'],
   ...(tenant.shop_enabled?[['design','Votre boutique','Dans Plus → Ma boutique, personnalisez la page puis publiez-la avant de partager son lien.']]:[]),
   ['orders','Gérez les commandes','Vérifiez les produits et les coordonnées avant de valider. Les filtres séparent les commandes à traiter des livraisons terminées.'],
   ['tours','Organisez les livraisons','Préparez une tournée et affectez les commandes. Vous pouvez aussi choisir de livrer vous-même.'],
   ['debtors','Suivez les collaborateurs','Dans Plus → Collaborateurs, créez une fiche ou ouvrez un nom pour consulter le solde et les règlements. Les accès de l’équipe se gèrent séparément.']
  ]:[
   ['stock','Consultez le stock','Retrouvez les produits, leurs unités et les quantités affichées pour votre entreprise.'],
   ...(role==='driver'?[['.core-account h2','Votre rémunération','Sous le stock, retrouvez votre rémunération personnelle et le solde restant.']]:[]),
   ['sales','Enregistrez une vente','Choisissez le produit et vérifiez la quantité avant de valider. Cette visite ne crée aucune vente.']
  ]).concat([['.support > summary','Besoin d’aide ?','Ouvrez cette rubrique pour consulter les réponses ou contacter le support. Le bouton Visite guidée permet de recommencer.']])
   .map(([id,title,body])=>[host.querySelector(id.startsWith('.')?id:'[data-tab="'+id+'"]'),title,body]).filter(x=>x[0]);
  if(!steps.length)return;
  const dlg=document.createElement('dialog');
  dlg.className='visit55';dlg.setAttribute('aria-labelledby','visit-title');
  dlg.innerHTML=`<div class="visit-ring"></div><div class="visit-card"><small></small><progress aria-label="Progression"></progress><h2 tabindex="-1" id="visit-title" aria-describedby="visit-copy"></h2><p id="visit-copy"></p><div><button class="secondary" data-back>Retour</button><button data-next>Suivant</button><button class="secondary" data-skip>Passer l’étape</button><button class="secondary" data-end>Quitter la visite</button></div></div>`;
  host.append(dlg);
  const el=s=>dlg.querySelector(s),card=el('.visit-card'),ring=el('.visit-ring'),start=window.scrollY;
  let i=0;
  function menu(open){if(more&&(more.getAttribute('aria-expanded')==='true')!==open)more.click()}
  function finish(){
   dismissed.add(key);try{localStorage.setItem(key,'1')}catch{}
   dlg.close();dlg.remove();menu(initial);
   window.scrollTo({top:start,behavior:'instant'});replay.focus({preventScroll:true});
  }
  function position(){
   if(!dlg.isConnected)return;
   const node=steps[i][0];
   const w=dlg.clientWidth,h=dlg.clientHeight;
   const a=node.getBoundingClientRect();
   const top=a.top+a.height/2<h/2;
   card.style.top=top?'auto':'10px';card.style.bottom=top?'10px':'auto';
   card.style.maxHeight=Math.max(100,h-a.height-38)+'px';
   const rect=card.getBoundingClientRect();
   if(a.top<8||a.bottom>h-8||(top?a.bottom>rect.top-10:a.top<rect.bottom+10)){
    window.scrollBy({top:top?a.bottom-rect.top+16:a.top-rect.bottom-16,behavior:'instant'});
   }
   const b=node.getBoundingClientRect();
   Object.assign(ring.style,{top:b.top-4+'px',left:Math.max(3,b.left-4)+'px',width:Math.min(w-6,b.width+8)+'px',height:b.height+8+'px'});
  }
  function show(n){
   if(n>=steps.length)return finish();
   i=n;const [node,title,body]=steps[i],last=i===steps.length-1;
   menu(!!node.closest('#more-pages'));
   el('small').textContent=(role==='admin'?'Administration':role==='driver'?'Livreur':'Équipe')+' · '+(i+1)+' / '+steps.length;
   el('progress').max=steps.length;el('progress').value=i+1;
   el('h2').textContent=title;el('p').textContent=body;
   el('[data-back]').disabled=!i;el('[data-skip]').hidden=last;
   el('[data-next]').textContent=last?'Terminer':'Suivant';
   card.scrollTop=0;el('h2').focus({preventScroll:true});position();
  }
  el('[data-back]').onclick=()=>show(i-1);el('[data-next]').onclick=el('[data-skip]').onclick=()=>show(i+1);
  el('[data-end]').onclick=finish;dlg.oncancel=ev=>{ev.preventDefault();finish()};
  dlg.showModal();show(0);
  const observer=new ResizeObserver(()=>{if(!dlg.isConnected)observer.disconnect();else position()});
  observer.observe(dlg);observer.observe(card);
 };
 let seen=dismissed.has(key);try{seen||=!!localStorage.getItem(key)}catch{}
 if(auto&&!seen)replay.click();
}
