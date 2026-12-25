import {tour as guidedVisit,portfolio,welcome,watchNetwork,drafts,support,startGuide} from './launch.js?v=d2036718ffc02ad3';
import {routing,forecast} from './smart.js?v=d2036718ffc02ad3';
import {tripPanel} from './trip.js?v=d2036718ffc02ad3';
import {attachAccounts,selfPay} from './driver-accounts.js?v=d2036718ffc02ad3';
import {margin,stock,completed,explain} from './core/tourneo.js?v=d2036718ffc02ad3';
import * as db from './supabase-client.js?v=d2036718ffc02ad3';
import {ownerArea,planLabel,ownerEconomics,ownerHealth} from './owner-ui.js?v=d2036718ffc02ad3';
import {icon,tabs,escapeHtml as e,euros,settingsForm,readSettings,storefront,wireStorefront} from './experience.js?v=d2036718ffc02ad3';
const requests=new WeakMap();
async function submitOnce(control,p_tenant,p_action,p_data){
 const form=control.form||control;
 const key=form.dataset.once||requests.get(control)||crypto.randomUUID();
 if(!form.storeDraft)requests.set(control,key);
 if(form.storeDraft){form.dataset.once=key;form.storeDraft()}
 const result=await db.rpc('platform_submit',{p_key:key,p_tenant,p_action,p_data});
 form.clearDraft?.();requests.delete(control);
 return result;
}
export function openInvite(host,notice){
 host.innerHTML='<div class="eyebrow">INVITATION</div><h1>Activer votre accès</h1><section class="panel"><form><label>Nouveau mot de passe<input type="password" minlength="8" required></label><button>Activer</button></form></section>';
 host.querySelector('form').onsubmit=async ev=>{ev.preventDefault();try{await db.setPassword(host.querySelector('input').value);db.logout();notice('Accès activé. Connectez-vous.');await openConnected(host,notice);}catch(err){notice(err.message);}};
}
export async function openConnected(host,notice){
 clearInterval(openConnected.timer);
 openConnected.unwatch?.();openConnected.unwatch=watchNetwork(host);
 if(location.hash.startsWith('#suivi=')){
  const token=location.hash.slice(7);
  history.replaceState(null,'',location.pathname);
  if(token.length!==72){host.textContent='Lien invalide.';return;}
  conversation(host,token,null,notice);return;
 }
 host.innerHTML='<div class="eyebrow">ESPACE SÉCURISÉ</div><h1>Connexion</h1><section class="panel"><form><label>Pseudo ou e-mail<input name="email" autocomplete="username" type="text" autocapitalize="none" spellcheck="false" required></label><label>Mot de passe<input name="password" type="password" required></label><small>Un pseudo suffit. Sans coordonnées, le mot de passe oublié ne peut pas être récupéré.</small><button>Se connecter</button></form></section>';
 const shopSlug=new URLSearchParams(location.search).get('boutique');
 if(shopSlug)return publicStore(host,shopSlug,notice);
 const params=new URLSearchParams(location.hash.slice(1)),team=params.has('equipe'),invitation=params.get(team?'equipe':'entreprise');
 const loginForm=host.querySelector('form');
 if(invitation){
  history.replaceState(null,'',location.pathname);
  if(!/^[a-f0-9-]{72}$/.test(invitation)){host.textContent='Invitation invalide.';return;}
  host.querySelector('h1').textContent=team?'Invitation à rejoindre l’équipe':'Invitation commerçant';
  loginForm.insertAdjacentHTML('beforebegin','<p>Connectez-vous avec l’identifiant de votre invitation. Vérifiez le nom de l’entreprise avant de confirmer.</p>');
 }
 loginForm.insertAdjacentHTML('beforeend','<button value="signup" class="secondary">Créer mon compte</button><p role="status"></p>');
 welcome(host,loginForm,invitation);
 const sponsor=params.get('apport');
 if(!invitation&&/^[a-f0-9-]{36}$/.test(sponsor)){
  history.replaceState(null,'',location.pathname);
  loginForm.insertAdjacentHTML('afterbegin','<label class="check"><input type="checkbox" name="sponsor"> Accepter le parrainage de ma première entreprise. Le parrain verra son nom, la situation des échéances et la dernière période confirmée. Accord révocable avant ouverture.</label>');
 }
 loginForm.onsubmit=async ev=>{
  ev.preventDefault();
  if(loginForm.dataset.busy)return;
  loginForm.dataset.busy='1';
  loginForm.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   if(!await db.authenticate(loginForm,ev.submitter?.value==='signup',loginForm.querySelector('[role=status]')))return;
   if(loginForm.elements.sponsor?.checked){
    try{await db.rpc('platform_portfolio',{p_action:'join',p_code:sponsor,p_page:0})}
    catch(err){db.logout();loginForm.querySelector('[role=status]').textContent=err.message+' Décochez la case pour continuer sans parrainage.';return}
   }
   if(invitation){
    const accept=p_confirm=>db.rpc(team?'platform_join_team':'platform_accept_invite',{p_token:invitation,p_confirm});
    const info=await accept(false);
    if(!confirm(team?'Rejoindre '+info.name+' comme membre de l’équipe ?':'Administrer '+info.name+' · '+planLabel(info.plan)+' · '+euros(info.fee)+' par mois ?')){db.logout();return;}
    const created=await accept(true);
    await dashboard('overview',created.id);
   }else await dashboard();
  }catch(err){db.logout();notice(err.message);}
  finally{delete loginForm.dataset.busy;loginForm.querySelectorAll('button').forEach(b=>b.disabled=false);}
 };
 async function dashboard(tab='overview',chosen='',ownerState={}){
  const [tenants,operator]=await Promise.all([db.listTenants(tab==='design'),db.isOperator()]);
  const tenant=tenants.find(t=>t.id===chosen)||tenants[0];chosen=tenant?.id||'';
  if(!operator&&!chosen){
   host.innerHTML='<section class="panel"><h2>Compte connecté</h2><p>Votre compte est actif. Pour commander, ouvrez le lien de la boutique. Pour rejoindre une équipe, ouvrez votre invitation. Aucune demande supplémentaire à envoyer.</p><button>Se déconnecter</button></section>';
   const leave=host.querySelector('button');leave.onclick=()=>{db.logout();openConnected(host,notice);};
   portfolio(leave);
   const request=document.createElement('button');
   request.type='button';request.className='secondary';request.dataset.businessAccess='1';
   request.textContent='Futur admin · Créer mon entreprise ou suivre ma demande';
   leave.before(request);
   request.onclick=()=>{
    support(host,null,false,'overview',request);
    const panel=request.previousElementSibling;
    request.remove();
    panel.querySelector('summary').focus();
   };
   if(loginForm.dataset.business==='1')request.click();
   return;
  }
  const staff=!operator&&chosen&&(await db.ownRole(chosen))!=='admin';
  const items=staff?[['stock','Stock','box'],['sales','Ventes','wallet']]:operator?[['overview','Vue générale','chart'],['companies','Entreprises clientes','users'],['billing','Mensualités','wallet']]:[['overview','Vue générale','chart'],['orders','Commandes','box'],['inbox','Discussions','message'],['ledger','Historique et impayés','wallet'],['debtors','Collaborateurs','users'],['tours','Tournées','chart'],['drivers','Livreurs','users'],['stock','Stock','box'],['sales','Ventes','wallet'],['design','Ma boutique','palette'],['team','Équipe','users']];
  if(!items.some(x=>x[0]===tab))tab=items[0][0];
  clearInterval(openConnected.timer);
  if(!operator&&chosen){
   let checking=false;
   const monitor=openConnected.timer=setInterval(async()=>{
    if(checking)return;
    checking=true;
    try{const current=await db.tenantStatus(chosen);if(openConnected.timer!==monitor)return;
    if(!current.some(t=>t.id===chosen&&t.status==='active')){
     if(!host.querySelector('#leave'))host.innerHTML='<section class="panel"><h2>Accès suspendu</h2><p>Contacte le propriétaire de la plateforme.</p><button id="leave">Retour à la connexion</button></section>';
     host.querySelector('#leave').onclick=()=>{clearInterval(openConnected.timer);db.logout();void openConnected(host,notice);};
    }else if(host.querySelector('#leave')){await dashboard('overview',chosen);}
    }catch{/* Retry next tick. */}finally{checking=false}
   },15000);
  }
  const admin=!operator&&!staff;
  const primary=['overview','orders','tours'];
  const nav=admin?'<div class="v1-nav">'+tabs([['overview','Accueil','chart'],items[1],items[5]],tab)+
   '<button class="secondary" aria-expanded="false" aria-controls="more-pages" id="more-button">Plus <span aria-hidden="true">⌄</span></button><div id="more-pages" hidden>'+tabs(items.filter(x=>!primary.includes(x[0])),tab)+'</div></div>':tabs(items,tab);
  host.innerHTML=(admin?'<div class="v1-admin"><header class="v1-title"><h1 tabindex="-1">'+e(items.find(x=>x[0]===tab)[1])+'</h1></header>':
   '<div class="eyebrow">ESPACE CONNECTÉ</div><h1>'+(operator?'Portail éditeur':'Tableau de bord')+'</h1><p class="lead">Votre espace de gestion sécurisé.</p>')+
   (admin?'':nav)+
   (operator?'':admin&&tenants.length===1?'<p class="tenant-name">'+e(tenant.name)+'</p>': '<label class="tenant-select">Entreprise<select id="spaces">'+tenants.map(t=>'<option value="'+e(t.id)+'" '+(t.id===chosen?'selected':'')+'>'+e(t.name)+'</option>').join('')+'</select></label>')+
   (admin?nav:'')+'<div id="connected-area"></div><button id="logout" class="secondary">Déconnexion</button>'+(admin?'</div>':'');
  if(admin){
   const menu=host.querySelector('#more-pages'),more=host.querySelector('#more-button');
   menu.querySelector('nav').setAttribute('aria-label','Autres rubriques');
   if(!primary.includes(tab))more.classList.add('active');
   more.onclick=()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));};
   more.parentElement.onkeydown=ev=>{if(ev.key==='Escape'&&!menu.hidden){more.click();more.focus()}};
   host.querySelector('h1').focus({preventScroll:true});
   host.querySelector('h1').scrollIntoView({block:'nearest'});
  }
  host.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>void dashboard(b.dataset.tab,chosen).catch(err=>notice(err.message)));
  host.querySelector('#spaces')?.addEventListener('change',ev=>void dashboard(tab,ev.target.value).catch(err=>notice(err.message)));
  host.querySelector('#logout').onclick=()=>{clearInterval(openConnected.timer);db.logout();void openConnected(host,notice);};
  const area=host.querySelector('#connected-area');
  const assistance=document.createElement('div');
  assistance.className='assist-tools';
  area.before(assistance);
  support(assistance,operator?null:chosen,operator,tab);portfolio(host.querySelector('#logout'));
  if(!operator&&!staff&&chosen)debtAlerts(host,chosen,notice);
  if(operator){
   if(tab==='overview'){ownerEconomics(area,tenants,(page,filter)=>dashboard(page,chosen,{filter}).catch(err=>notice(explain(err))));ownerHealth(area,tenants);ownerPushTest(area);return;}
   if(tab==='companies'||tab==='billing'){ownerArea(area,tenants,tab,state=>dashboard(tab,chosen,state),notice,ownerState);return;}
   else area.innerHTML='<section class="panel"><h2>Entreprises</h2>'+tenants.map(t=>'<div class="record"><strong>'+e(t.name)+'</strong><span class="badge">'+e(t.status)+'</span><div class="actions"><button class="secondary" data-id="'+e(t.id)+'" data-action="status">'+(t.status==='active'?'Suspendre':'Réactiver')+'</button><button class="secondary" data-id="'+e(t.id)+'" data-action="shop">Boutique '+(t.shop_enabled?'ON':'OFF')+'</button></div></div>').join('')+'</section><section class="panel"><h2>Inviter un administrateur</h2><form id="createConnected"><label>Entreprise<input name="name" required></label><label>Adresse courte<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label>E-mail administrateur<input name="email" autocomplete="username" type="text" autocapitalize="none" spellcheck="false" required></label><label>Mensualité (€)<input name="monthly" type="number" min="0" step=".01" required></label><label class="check"><input name="shop" type="checkbox"> Boutique activée</label><button>Créer et inviter</button></form></section>';
   area.querySelector('#createConnected')?.addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.invite({name:f.get('name'),slug:f.get('slug'),email:f.get('email'),monthly:Math.round(Number(f.get('monthly'))*100),shop:f.has('shop')});await dashboard(tab);notice('Invitation envoyée.');}catch(err){notice(err.message);}});
   area.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{const t=tenants.find(t=>t.id===b.dataset.id);try{await db.rpc('platform_update_tenant',{p_id:t.id,p_status:b.dataset.action==='status'?(t.status==='active'?'suspended':'active'):t.status,p_shop:b.dataset.action==='shop'?!t.shop_enabled:t.shop_enabled,p_paid:b.dataset.action==='paid'?!t.paid:t.paid});await dashboard(tab);notice('Modifications enregistrées.');}catch(err){notice(err.message);}});
   return;
  }
  if(!tenant){area.textContent='Aucun espace actif.';return;}
  host.querySelector('h1').insertAdjacentHTML('afterend','<p class="badge">Formule '+e(planLabel(tenant.plan_code))+' · Échéance '+e(String(tenant.next_due||'').slice(0,10).split('-').reverse().join('/')||'À définir')+'</p>');
  if(admin)guidedVisit(host,assistance,tenant,'admin',tab==='overview');
  if(staff&&tab!=='stock')guidedVisit(host,assistance,tenant,'staff',false);
  if(tab==='debtors'&&!staff)return debtorPanel(area,chosen,notice);
  if(tab==='team')return teamPanel(area,chosen,notice);
  if(tab==='inbox')return inbox(area,chosen,notice);
  if(tab==='ledger')return ledger(area,chosen,notice,ownerState);
  if(['orders','tours','drivers'].includes(tab)){
   const paged=tab==='orders'&&!ownerState.drive;
   const orderPage=state=>db.rpc('platform_orders_page',{p_tenant:chosen,p_page:state.page||0,p_status:state.status||'',p_query:state.query||'',p_route:state.route||null});
   const context=()=>Promise.all([db.orderContext(chosen),orderPage(ownerState),db.rpc('platform_order_signal',{p_tenant:chosen})]).then(([context,page,signal])=>({context,page,signal}));
   const [initial,myDriver,catalog,balances,reserved]=await Promise.all([paged?context():db.listOperations(chosen,false,ownerState.drive?ownerState.route:null),db.rpc('platform_my_driver',{p_tenant:chosen}),tab==='orders'?db.listProducts(chosen):[],tab==='orders'?db.driverStock(chosen):[],tab==='orders'?db.rpc('platform_reservations',{p_tenant:chosen}):[]]);
   const stockByProduct=new Map();
   for(const b of balances)stockByProduct.set(b.product_id,(stockByProduct.get(b.product_id)||0)+Number(b.quantity));
   for(const p of catalog)p.quantity=Math.round(1000*(Number(p.quantity)+(stockByProduct.get(p.id)||0)))/1000;
   const held=new Map();
   for(const x of reserved){
    if(!held.has(x.product_id))held.set(x.product_id,[]);
    held.get(x.product_id).push(x.qty);
   }
   for(const p of catalog)p.quantity=Math.max(0,stock(p.quantity,held.get(p.id)||[]).available);
   if(!area.isConnected)return;
   let version=0;
   async function fetchBoard(next,focus){
    const current=++version;
    const panel=area.querySelector('.dispatch-board');
    let response;
    try{response=await orderPage(next)}catch(err){if(current!==version)return;throw err}
    if(!area.isConnected||current!==version||!panel.isConnected)return;
    const active=document.activeElement,restore=active===panel.querySelector('input[type=search]'),caret=restore?active.selectionStart:null;
    Object.assign(ownerState,next);
    await renderOperations([...initial.context,...response.rows],response,true);
    if(restore){
     const input=area.querySelector('input[type=search]');
     input.focus({preventScroll:true});input.setSelectionRange(caret,caret);
    }else if(focus){
     const target=area.querySelector(focus);
     target?.focus({preventScroll:true});
     if(focus==='[data-results]')target?.scrollIntoView({block:'center'});
    }
   }
   async function renderOperations(records,result,partial=false){
   if(result)ownerState.page=Math.min(ownerState.page||0,Math.max(0,Math.ceil(result.total/25)-1));

   const methods={cash:'Espèces',card:'Carte',prepaid:'Déjà payé',credit:'À crédit'};
   const payment=r=>!r.lines?'':`<form data-finish="${e(r.id)}">
    <label>Stock à déduire<select name="source"><option value="">Dépôt central</option><option value="${e(records.find(t=>t.id===r.tour_id)?.data.driver||'')}" ${reserved.some(x=>x.order_id===r.id&&x.driver_id)?"selected":""}>Livreur de la tournée</option></select></label>
    <label>Mode de règlement<select name="method" required><option value="">Choisir</option>${Object.entries(methods).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')}</select></label>
    <label>Montant réglé (€)<input type="number" inputmode="decimal" name="paid" required min="0" step="0.01" max="${r.total_cents/100}" value="${(r.total_cents/100).toFixed(2)}"></label>
    <small>Enregistre le règlement et retire les articles du stock. Aucun débit bancaire.</small>
    <button>Confirmer la livraison</button></form>`;
   const fields=partial?'':catalog.filter(p=>p.quantity>0).map(p=>`<label>${e(p.name)} · ${euros(p.price_cents)} / ${e(p.unit)}<input name="${e(p.id)}" type="number" min="0" max="${p.quantity}" step="0.001" inputmode="decimal" placeholder="Quantité"></label>`).join('');
   if(!area.isConnected)return;
   const kind={orders:'order',tours:'tour',drivers:'driver'}[tab],titles={order:'Commande',tour:'Tournée',driver:'Livreur'};
   const tours=records.filter(r=>r.kind==='tour'&&r.status==='active');
   const driver=t=>myDriver&&t.data.driver===myDriver?'Moi-même':records.find(d=>d.kind==='driver'&&d.id===t.data.driver)?.name||'Livreur indisponible';
   const entries=records.filter(r=>r.kind===kind);
   const personal=tours.filter(t=>myDriver&&t.data.driver===myDriver);
   const driving=kind==='order'&&ownerState.drive&&personal.find(t=>t.id===ownerState.route);
   const goDrive=(page,state)=>dashboard(page,chosen,state).catch(err=>notice(err.message));
   if(driving)drivingView(area,driving,records,ownerState,payment,goDrive,chosen);
   else{
   const rows=entries.map(r=>{
    const title='<strong>'+e(r.id===myDriver?'Moi-même · '+r.name:r.name)+'</strong>'+(kind==='driver'?'':access(r));
    if(kind==='tour'){
     const position=o=>Number(o.route_position)||Infinity;
     const list=records.filter(o=>o.kind==='order'&&o.tour_id===r.id&&o.status!=='cancelled').sort((a,b)=>position(a)-position(b));
     const done=list.filter(o=>o.status==='delivered');
     const paid=done.reduce((sum,o)=>sum+Number(o.paid_cents),0);
     const due=done.reduce((sum,o)=>sum+o.total_cents-o.paid_cents,0);
     const close=r.status==='closed'?'Clôturée':done.length===list.length?'<button data-close="'+e(r.id)+'">Clôturer la tournée</button>':'';
     return '<article>'+title+' · '+e(driver(r))+'<ul>'+list.map(o=>'<li>'+e(o.name)+' — '+e(o.data.address)+' · '+(o.status==='delivered'?'Livrée':o.status==='in_delivery'?'En livraison':'En attente')+'</li>').join('')+'</ul><p>'+done.length+' / '+list.length+' livrées · Réglé '+euros(paid)+' · Reste sur livraisons effectuées '+euros(due)+'</p>'+close+'</article>';
    }
    if(kind==='driver')return '<details class="core-account" data-driver-account="'+e(r.id)+'"><summary>'+title+' · Stock, caisse et paie</summary><section></section></details>';
    const info=(r.data.source==='web'?'<span class="badge">Boutique en ligne</span> ':'')+title+(r.handoff_at&&r.status==='in_delivery'?'<p class="badge">Remise signalée par le livreur</p>':'')+'<p>'+e(r.data.address)+'</p>'+(r.lines?'<ul>'+r.lines.map(l=>'<li>'+e(l.name)+' · '+e(l.qty)+' '+e(l.unit)+' · '+euros(l.amount)+'</li>').join('')+'</ul><b>Total '+euros(r.total_cents)+'</b>':'');
    if(r.held_at)return '<article>'+info+'<p>En pause · Réservations conservées</p></article>';
    if(r.status==='delivered')return '<article>'+info+'<p>Livrée · '+methods[r.payment_method]+' · Réglé '+euros(r.paid_cents)+' · Reste '+euros(r.total_cents-r.paid_cents)+'</p></article>';
    if(r.status==='cancelled')return '<article>'+info+'<p>Annulée · '+e(r.cancel_reason)+'</p></article>';
    const action=(key,label)=>'<button type="button" data-order="'+e(r.id)+'" data-step="'+key+'">'+label+'</button>';
    const cancel=action('cancel','Annuler la commande');
    if(r.status==='in_delivery')return '<article>'+info+'<p>En livraison</p>'+payment(r)+action('return','Remettre en attente')+cancel+'</article>';
    const next=!r.approved_at?action('approve','Enregistrer l’accord du client'):r.tour_id?action('start','Démarrer la livraison'):'';
    const options=tours.map(t=>'<option value="'+e(t.id)+'" '+(t.id===r.tour_id?'selected':'')+'>'+e(t.name)+' · '+e(driver(t))+'</option>').join('');
    return '<article>'+info+'<p>'+(r.approved_at?'Accord client enregistré':'Accord client à confirmer')+'</p><form data-dispatch="'+e(r.id)+'"><label>Tournée<select><option value="">Non affectée</option>'+options+'</select></label><button disabled>Enregistrer l’affectation</button></form>'+next+cancel+'</article>';
   }).join('');
   const heading='<section class="panel"><h2>'+titles[kind]+'s</h2>'+rows+(kind==='order'&&!tours.length?'<p>Créez une tournée pour affecter les commandes. Vous pouvez livrer vous-même.</p>':'')+'</section>';
   if(partial)area.querySelector('.dispatch-board').outerHTML=heading;
   else area.innerHTML=heading+
    '<section class="panel"><h2>Ajouter · '+titles[kind]+'</h2><form id="operation"><label>Nom ou référence<input name="name" required maxlength="200"></label>'+
    (kind==='order'?'<label>Adresse<input name="address" required maxlength="250"></label>'+(fields||'<p>Ajoutez des produits disponibles dans Stock.</p>')+'<output></output>':kind==='tour'?'<label>Qui livre ?<select name="driver" required><option value="self">Moi-même</option>'+records.filter(r=>r.kind==='driver'&&r.status==='active'&&r.id!==myDriver).map(r=>'<option value="'+e(r.id)+'">'+e(r.name)+'</option>').join('')+'</select></label>':'')+'<button>Enregistrer</button></form></section>';
   if(kind==='order'&&ownerState.route&&myDriver&&tours.some(t=>t.id===ownerState.route&&t.data.driver===myDriver)){
    const add=document.createElement('button');add.className='secondary';add.textContent='Ajouter des commandes à ma tournée';
    add.onclick=()=>dashboard('orders',chosen,{status:'active'}).catch(err=>notice(err.message));
    area.querySelector('h2').before(add);
   }
   if(kind==='driver')attachAccounts(area,chosen,notice,records);
   if(kind==='tour'&&tenant.plan_code==='premium')routeImport(area,records,chosen,notice,()=>dashboard(tab,chosen));
   if(kind!=='driver')dispatchTools(area,kind,entries,records,driver,chosen,ownerState,(page,state)=>dashboard(page,chosen,state).catch(err=>notice(err.message)),notice,tenant.plan_code==='premium',result,fetchBoard,()=>++version,initial.signal);
   if(kind==='tour'){
    const cards=area.querySelectorAll('.dispatch-board > article');
    entries.forEach((t,i)=>{
     if(personal.includes(t)){
      const button=document.createElement('button');button.textContent='Mode conduite';button.dataset.soloDrive=t.id;
      button.onclick=()=>goDrive('orders',{route:t.id,drive:true});cards[i].prepend(button);
     }
     if(ownerState.review===t.id){
      const trip=cards[i].querySelector('.trip-info');
      if(trip)trip.open=true;
      cards[i].scrollIntoView({block:'start'});
     }
    });
   }
   if(kind==='order'&&personal.length){
    const row=document.createElement('div');row.className='solo-actions';
    for(const t of personal){
     const button=document.createElement('button');button.textContent='Mode conduite · '+t.name;button.dataset.soloDrive=t.id;
     button.onclick=()=>goDrive('orders',{route:t.id,drive:true});row.append(button);
    }
    area.querySelector('h2').before(row);
   }
   }
   area.querySelectorAll('[data-step]').forEach(button=>button.onclick=async()=>{
    const order=entries.find(o=>o.id===button.dataset.order);
    const action=button.dataset.step;
    const reason=action==='cancel'?prompt('Motif de l’annulation de '+order.name+' (250 caractères maximum)')?.trim():null;
    if(action==='cancel'&&(!reason||reason.length>250))return notice('Annulation non enregistrée.');
    const automatic=action==='approve'&&!order.tour_id&&area.querySelector('.dispatch-board')?.dataset.strategy==='auto';
    if(action==='approve'&&!confirm('Le client a bien confirmé la commande '+order.name+' ?'+(automatic?' Une affectation automatique sera tentée.':'')))return;
    if(action==='cancel'&&!confirm('Annuler définitivement la commande '+order.name+' ?'))return;
    button.disabled=true;
    try{
     await db.rpc('platform_order_step',{p_tenant:chosen,p_order:order.id,p_tour:order.tour_id||null,p_before:order.status,p_action:action,p_reason:reason});
     if(area.isConnected){
      let message='Commande mise à jour.';
      if(automatic){
       try{const assignment=await db.assignment(chosen,order.id);
        message=assignment?.tour_id?'Commande validée et affectée.':'Commande validée. À affecter manuellement.'}
       catch{message='Commande validée. Vérifiez son affectation.'}
      }
      await dashboard(tab,chosen,ownerState);notice(message);
     }
    }catch(err){button.disabled=false;notice(err.message);}
   });
   area.querySelectorAll('[data-dispatch]').forEach(form=>{
    const order=entries.find(o=>o.id===form.dataset.dispatch);
    const select=form.querySelector('select'),button=form.querySelector('button');
    const mine=tours.filter(t=>myDriver&&t.data.driver===myDriver);
    if(!order.tour_id&&mine.length===1){
     const quick=document.createElement('button');quick.type='button';quick.className='secondary';quick.dataset.addMine=mine[0].id;
     quick.textContent='Ajouter à ma tournée · '+mine[0].name;
     form.prepend(quick);
     quick.onclick=()=>{if(select.disabled)return;select.value=mine[0].id;select.onchange();form.requestSubmit(button)};
    }
    select.onchange=()=>{button.disabled=select.value===(order.tour_id||'');};
    form.onsubmit=async ev=>{
     ev.preventDefault();
     if(button.disabled)return;
     if(order.tour_id&&!confirm('Modifier l’affectation de '+order.name+' vers '+select.selectedOptions[0].textContent+' ?'))return;
     button.disabled=select.disabled=true;
     try{
      await db.rpc('platform_dispatch',{p_tenant:chosen,p_order:order.id,p_previous:order.tour_id||null,p_tour:select.value||null});
      if(area.isConnected){await dashboard(tab,chosen,ownerState);notice('Affectation enregistrée.');}
     }catch(err){notice(err.message);select.disabled=false;select.onchange();}
    };
   });
   if(kind==='order'&&!driving&&tenant.plan_code==='premium')routing(area,chosen,entries);
   bindSharing(area,chosen,notice);
   async function save(button,fn,args){
    if(button.disabled)return;
    button.disabled=true;
    try{
     if(fn==='platform_order_create')await submitOnce(button,chosen,'order',args);
     else await db.rpc(fn,{p_tenant:chosen,...args});
     if(area.isConnected){notice('Enregistré.');await dashboard(tab,chosen,ownerState);}
    }catch(err){button.disabled=false;notice(err.message);}
   }

   area.querySelectorAll('[data-finish]').forEach(form=>{
    const order=entries.find(o=>o.id===form.dataset.finish);
    const {method,paid}=form.elements;
    const balance=document.createElement('output');paid.parentElement.after(balance);
    const preview=()=>{balance.textContent=paid.validity.valid?'Reste à percevoir · '+euros(order.total_cents-Math.round(paid.valueAsNumber*100)):'Vérifiez le montant reçu.';};
    paid.oninput=preview;preview();
    method.onchange=()=>{
     paid.readOnly=['credit','prepaid'].includes(method.value);
     paid.min=['cash','card'].includes(method.value)&&order.total_cents>0?'0.01':'0';
     paid.value=method.value==='credit'?'0.00':(order.total_cents/100).toFixed(2);preview();
    };
    form.onsubmit=ev=>{
     ev.preventDefault();
     const amount=Math.round(paid.valueAsNumber*100);
     if(!confirm('Livrer '+order.name+' ? '+methods[method.value]+' · '+euros(amount)+' réglés, '+euros(order.total_cents-amount)+' restants. Stock à déduire · '+form.elements.source.selectedOptions[0].textContent+'.'))return;
     void save(form.querySelector('button'),'platform_finish_from',{p_source:form.elements.source.value||null,p_order:order.id,p_tour:order.tour_id,p_method:method.value,p_paid:amount});
    };
   });
   if(driving||partial)return;
   const create=area.querySelector('#operation');
   if(kind==='order')drafts(create,chosen,'order');
   if(kind==='tour'){
    const driverField=create.elements.namedItem('driver'),drivers=records.filter(r=>r.kind==='driver'&&r.status==='active');
    if(!ownerState.self&&drivers.length&&!myDriver)driverField.value=drivers[0].id;
    const hint=document.createElement('div');hint.className='solo-info';
    hint.innerHTML=myDriver?'<small>Votre fiche, votre stock et votre caisse seront réutilisés.</small>':
     '<small>Vous gardez votre compte admin. Une fiche livreur utilise une place du forfait. Aucun salaire automatique.</small>'+
     (drivers.length?'<label>Ma fiche livreur<select name="existing"><option value="">Créer ma fiche</option>'+drivers.map(r=>'<option value="'+e(r.id)+'">'+e(r.name)+'</option>').join('')+'</select></label><small>Reprenez uniquement votre propre fiche. Son stock, sa caisse et son historique seront conservés.</small>':'');
    driverField.closest('label').after(hint);
    const toggle=()=>{hint.hidden=driverField.value!=='self';if(hint.querySelector('select'))hint.querySelector('select').disabled=hint.hidden};
    driverField.onchange=toggle;toggle();
    const shortcuts=document.createElement('div');shortcuts.className='solo-actions';
    shortcuts.innerHTML='<button class="secondary" data-solo>Je livre moi-même</button>';
    area.querySelector('[data-create]').after(shortcuts);
    const start=()=>{driverField.value='self';toggle();const name=create.elements.namedItem('name');if(!name.value)name.value='Ma tournée du '+new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});name.focus();name.select();create.scrollIntoView({block:'center'})};
    shortcuts.querySelector('button').onclick=start;
    if(ownerState.self){
     const active=tours.filter(t=>myDriver&&t.data.driver===myDriver);
     if(active.length===1){
      const route=active[0].id;
      await dashboard('orders',chosen,records.some(o=>o.kind==='order'&&o.tour_id===route&&!completed(o.status))?{route,drive:true}:{status:'active'});return;
     }
     if(!active.length)start();
     else{const search=area.querySelector('input[type=search]');search.value='Moi-même';search.dispatchEvent(new Event('input'))}
    }
   }
   const items=()=>catalog.map(p=>({id:p.id,qty:Number(create.elements.namedItem(p.id)?.value),price:p.price_cents})).filter(l=>l.qty>0);
   if(kind==='order'){
    create.oninput=()=>{
     const lines=items();
     create.querySelector('button').disabled=!lines.length;
     create.querySelector('output').textContent='Total '+euros(lines.reduce((sum,l)=>sum+Math.round(Math.round(l.qty*1000)*l.price/1000),0));
    };
    create.oninput();
   }
   create.onsubmit=ev=>{
    ev.preventDefault();
    const f=Object.fromEntries(new FormData(create)),button=create.querySelector('button');
    if(kind==='order')void save(button,'platform_order_create',{p_name:f.name,p_address:f.address,p_items:items()});
    else if(kind==='tour'&&f.driver==='self'){
     if(f.existing&&!confirm('Associer durablement la fiche '+create.elements.namedItem('existing').selectedOptions[0].textContent+' à votre compte admin ?'))return;
     const key=JSON.stringify(f);
     if(create.dataset.request!==key){create.dataset.request=key;create.dataset.key=crypto.randomUUID()}
     button.disabled=true;
     db.rpc('platform_self_tour',{p_tenant:chosen,p_name:f.name,p_existing:f.existing||null,p_key:create.dataset.key}).then(async()=>{
      if(area.isConnected){notice('Votre tournée est prête. Affectez vos commandes.');await dashboard('orders',chosen,{status:'active'})}
     }).catch(err=>{button.disabled=false;notice(err.message)});
    }
    else void save(button,'platform_add_operation',{p_kind:kind,p_data:f});
   };
   }
   return paged?renderOperations([...initial.context,...initial.page.rows],initial.page):renderOperations(initial);
  }
  if(tab==='overview'){
   area.innerHTML=`<section class="v1-work panel" aria-labelledby="work-title">
    <div class="work-head"><h2 id="work-title">À traiter</h2><button class="secondary" data-sync>Actualiser</button></div>
    <button data-start hidden></button>
    <div data-actions aria-live="polite">Chargement des commandes…</div>
    <div class="work-foot"><small data-stamp></small><button class="secondary" data-solo>Je livre moi-même</button><button data-new>＋ Commande</button></div>
   </section>
   <div data-links class="work-links"><button class="secondary" data-open="stock">${icon('box')} Stock</button><button class="secondary" data-open="design">${icon('palette')} Ma boutique</button></div>
   <details class="panel" data-plans><summary>Ma formule et tarifs</summary><div role="status"></div></details>
   <section class="panel"><label>Période · heure de Paris<select id="period"><option value="day">Aujourd’hui</option><option value="month">Ce mois</option><option value="all">Tout l’historique</option></select></label><div id="report"></div></section><section id="profitability" class="panel"></section>
   <section class="panel core-account"><h2>Charges de l’entreprise</h2>
   <div data-expenses></div>
   <details><summary>Ajouter une charge</summary>
   <p>Saisissez uniquement les frais qui ne sont pas déjà inclus dans les prix d’achat ou la paie.</p>
   <form id="expense"><label>Fréquence<select name="mode"><option value="once">Ponctuelle · trajet, péage…</option><option value="monthly">Fixe mensuelle · local, assurance…</option></select></label>
   <label>Libellé<input name="label" required maxlength="100" placeholder="Trajet fournisseur"></label>
   <label>Montant (€)<input name="amount" required type="number" step=".01" min=".01" inputmode="decimal"></label>
   <label><span data-date-label>Date de la dépense</span><input type="date" name="date" min="1900-01-01" required></label>
   <small data-explanation>Déduite une seule fois à cette date.</small><p role="alert"></p><button>Enregistrer la charge</button></form></details></section>`;
   area.classList.add("v1-home");
   startGuide(assistance,tenant,page=>dashboard(page,chosen,{add:page==='stock'}).catch(err=>notice(explain(err))));
   const actions=area.querySelector('[data-actions]'),sync=area.querySelector('[data-sync]'),stamp=area.querySelector('[data-stamp]');
   const go=async(page,status='',create=false)=>{
    try{
     await dashboard(page,chosen,{status});
     const target=host.querySelector(create?'#operation input':'[data-status]');
     if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'})}
    }catch(err){notice(explain(err))}
   };
   area.querySelector('[data-solo]').onclick=()=>dashboard('tours',chosen,{self:true}).catch(err=>notice(err.message));
   area.querySelector('[data-new]').onclick=()=>go('orders','',true);
   const guide=area.querySelector('[data-start]');
   const shortcuts=area.querySelector('[data-links]');
   shortcuts.onclick=ev=>{
    const button=ev.target.closest('[data-open]');
    if(button)dashboard(button.dataset.open,chosen).catch(err=>notice(explain(err)));
   };
   const plans=area.querySelector('[data-plans]');
   plans.ontoggle=async()=>{
    if(!plans.open||plans.dataset.busy)return;
    const target=plans.querySelector('[role=status]');
    plans.dataset.busy='1';target.textContent='Chargement des formules…';
    try{
     const offers=await db.listPlans();
     const premium=offers.find(p=>p.code==='premium'),free=offers.find(p=>p.code==='free');
     if(!premium||!free)throw Error();
     const line=(p,k,label)=>p[k]==null?'':e(p[k])+' '+label+' · ';
     target.innerHTML='<div class="plans-grid">'+[free,premium].map(p=>{
      const paid=p.code==='premium',current=tenant.plan_code===p.code;
      return '<section class="'+(current?'selected':'')+'"><strong>'+e(planLabel(p.code))+(current?' · Actuelle':'')+'</strong><b>'+euros(p.monthly_cents)+' / mois</b><span>'+line(p,'max_products','produits')+line(p,'max_daily_orders','commandes par jour')+(paid?'100 médias, vidéos incluses · 100 Mo':'3 photos · 10 Mo')+'</span><small>'+(p.imports_enabled?'Import, prévisions et affectation intelligente':'Ajout manuel des produits')+'</small></section>';
     }).join('')+'</div><p>Tarifs catalogue. Pour changer de formule, contactez le gestionnaire de TOURNEO. Aucun changement automatique.</p>'+
      '<label>Commandes prévues par mois<input type="number" inputmode="numeric" min="1" max="1000000" placeholder="Ex. 150"></label><output></output>';
     const input=target.querySelector('input');
     input.oninput=()=>{
      const n=input.valueAsNumber;
      target.querySelector('output').textContent=!input.value?'':input.validity.valid?'Coût Premium par commande ≈ '+euros(Math.round(premium.monthly_cents/n)):'Saisissez un nombre entier positif jusqu’à 1 000 000.';
     };
    }catch{target.textContent='Tarifs indisponibles. Fermez puis rouvrez pour réessayer.';delete plans.dataset.busy}
   };
   function nextStep(totals){
    const steps=[
     [totals.approval,'Valider les commandes','orders','approval'],
     [totals.handoff,'Confirmer les remises','orders','handoff'],
     [totals.ready,'Affecter les commandes','orders','ready'],
     [totals.held,'Revoir les commandes en pause','orders','held'],
     [!totals.products,'Ajouter mon premier produit','stock'],
     [totals.in_delivery,'Suivre les livraisons','orders','in_delivery'],
     [!totals.drivers,'Préparer ma première tournée','tours']
    ];
    const step=steps.find(([show])=>show);
    guide.hidden=!step;
    if(!step)return;
    const [,label,page,status]=step;
    guide.innerHTML='<span><small>'+(page==='orders'?'Prochaine action':'Pour démarrer')+'</small><strong>'+label+'</strong></span><span aria-hidden="true">→</span>';
    guide.onclick=()=>page==='stock'?dashboard('stock',chosen,{add:true}).catch(err=>notice(explain(err))):go(page,status);
   }
   async function refreshWork(){
    sync.disabled=true;actions.setAttribute('aria-busy','true');
    try{
     const totals=await db.rpc('platform_work_summary',{p_tenant:chosen});
     if(!area.isConnected)return;
     nextStep(totals);
     const counts=(kind,status)=>totals[status];
     const tiles=(items)=>items.map(([status,label,kind='order'])=>{
      const n=counts(kind,status);
      return '<button class="work-tile '+(n?'has-items':'')+'" data-view="'+kind+'" data-state="'+status+'"><span>'+label+'</span><strong>'+n+'</strong><span aria-hidden="true">›</span></button>';
     }).join('');
     actions.innerHTML='<div class="work-grid">'+tiles([['approval','À valider'],['handoff','Remises à confirmer'],['ready','À affecter'],['held','En pause']])+'</div><h3>En cours</h3><div class="work-grid live">'+tiles([['in_delivery','En livraison'],['active','Tournées actives','tour']])+'</div>';
     stamp.textContent='Toutes dates · '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
     actions.querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.view==='order'?'orders':'tours',b.dataset.state));
    }catch{guide.hidden=true;actions.innerHTML='<p role="alert">Commandes indisponibles. Utilisez Actualiser pour réessayer.</p>';stamp.textContent='';}
    finally{sync.disabled=false;actions.removeAttribute('aria-busy')}
   }
   sync.onclick=()=>{void refreshWork();void load()};
   void refreshWork();
   const period=area.querySelector('#period'),form=area.querySelector('#expense'),box=area.querySelector('#report');
   const expenses=area.querySelector('[data-expenses]'),date=form.elements.namedItem('date'),mode=form.elements.namedItem('mode');
   mode.onchange=()=>{
    const monthly=mode.value==='monthly';
    form.querySelector('[data-date-label]').textContent=monthly?'Premier jour facturé':'Date de la dépense';
    form.querySelector('[data-explanation]').textContent=monthly?'Montant mensuel réparti sur les jours du mois à partir de cette date, jusqu’à arrêt.':'Déduite une seule fois à cette date.';
   };
   let seq=0,key=crypto.randomUUID();
   async function load(){
    const n=++seq,detail=area.querySelector('#profitability');
    box.textContent=detail.textContent='Chargement…';
    db.rpc('platform_profitability',{p_tenant:chosen,p_period:period.value}).then(rows=>{
     if(n===seq&&area.isConnected)profitability(detail,rows);
    }).catch(err=>{if(n===seq)detail.textContent=err.message;});
    try{
     const r=await (period.value==='day'?db.rpc('platform_projection',{p_tenant:chosen}):db.rpc('platform_report',{p_tenant:chosen,p_period:period.value}));
     if(n!==seq)return;
     const money=v=>v==null?'À compléter':euros(v);
     const daily=period.value==='day';
     const dateLabel=x=>x.split('-').reverse().join('/');
     date.max=r.today;if(!date.value)date.value=r.today;
     const metrics=[['Bénéfice réalisé',r.after_payroll],...(daily?[['Prévision avec les tournées actives',r.forecast]]:[]),['Marge restant à réaliser pour couvrir les frais',r.after_payroll==null?null:Math.max(0,-r.after_payroll)],['Reste à encaisser sur livraisons',r.due]];
     const deduction=x=>x==null?null:-x;
     const rows=[['Ventes directes et livrées',r.sales],['Achat des produits vendus',deduction(r.costs)],['Marge brute',r.margin],['Frais ponctuels',deduction(r.once)],['Charges fixes au prorata',deduction(r.fixed)],['Salaires, primes et régularisations',deduction(r.wages)],['Bénéfice réalisé',r.after_payroll]];
     box.innerHTML='<div class="v1-outcome"><small>Bénéfice réalisé</small><strong class="'+(r.after_payroll<0?'negative':'')+'">'+money(r.after_payroll)+'</strong><div><span>Ventes <b>'+money(r.sales)+'</b></span><span>Marge brute <b>'+money(r.margin)+'</b></span></div></div><div class="metrics">'+metrics.slice(1).map(([label,value])=>'<article class="metric"><small>'+label+'</small><strong>'+(value==null?'À compléter':money(value))+'</strong></article>').join('')+'</div>'+
      '<details class="v1-math"><summary>Calcul du bénéfice</summary><dl class="cost-breakdown">'+rows.map(([label,x])=>'<div><dt>'+label+'</dt><dd>'+money(x)+'</dd></div>').join('')+'</dl></details>'+
      '<p>'+Number(r.deliveries)+' livraison(s) · '+money(r.paid)+' réglés. Les ventes à crédit sont incluses dans le bénéfice.</p>'+
      (daily?'<p data-projection>'+Number(r.pending)+' commande(s) affectée(s) ou en livraison, y compris sans accord confirmé. '+(r.incomplete?'Coût ou montant manquant pour '+Number(r.incomplete)+' commande(s).':'Marge supplémentaire estimée '+money(r.extra)+'. La paie et les charges sont déduites une seule fois.')+'</p>':'')+
      (r.missing?'<p role="status">'+Number(r.missing)+' ligne(s) vendue(s) sans coût connu. Les nouveaux prix ne modifient pas les ventes passées.</p>':'')+
      (r.unpriced?'<button class="secondary" data-unpriced>Compléter les prix d’achat · '+Number(r.unpriced)+'</button>':'');
     box.querySelector('[data-unpriced]')?.addEventListener('click',async()=>{
      await dashboard('stock',chosen);
      const f=host.querySelector('#inventory-filter');if(f){f.value='unknown';f.dispatchEvent(new Event('change'));f.focus()}
     });
     function entry(x){
      const fixed=x.share!=null;
      return '<div class="cost-entry"><strong>'+e(x.label)+' · '+money(x.amount)+(fixed?' / mois':'')+'</strong><small>'+
       (fixed?'Du '+dateLabel(x.starts)+(x.stops?' au '+dateLabel(x.stops):' · active')+' · '+money(x.share)+' sur la période':dateLabel(x.starts))+'</small>'+
       (fixed&&!x.stops?'<button class="secondary" data-cost-op="stop" data-id="'+e(x.id)+'">Arrêter après aujourd’hui</button>':'')+
       '<button class="secondary" data-cost-op="void" data-id="'+e(x.id)+'">Annuler cette saisie</button></div>';
     }
     expenses.innerHTML='<details><summary>Charges mensuelles · '+money(r.fixed)+'</summary>'+ (r.recurring.map(entry).join('')||'<p>Aucune charge fixe sur cette période.</p>')+'</details>'+
      '<details><summary>Frais ponctuels · '+money(r.once)+'</summary>'+((r.recent||[]).map(entry).join('')||'<p>Aucun frais ponctuel sur cette période.</p>')+'</details><p role="alert"></p>';
     expenses.querySelectorAll('[data-cost-op]').forEach(btn=>btn.onclick=async()=>{
      const op=btn.dataset.costOp;
      if(!confirm(btn.parentElement.querySelector('strong').textContent+' — '+(op==='stop'?'Arrêter à partir de demain ?':'Annuler cette saisie pour toutes les périodes ? Les bénéfices passés seront recalculés.')))return;
      btn.disabled=true;
      try{await db.rpc('platform_budget',{p_tenant:chosen,p_id:btn.dataset.id,p_action:op});await load();notice('Charges mises à jour.')}
      catch(err){expenses.querySelector('[role=alert]').textContent=explain(err);btn.disabled=false}
     });
    }catch(err){if(n===seq)box.textContent=err.message;}
   }
   period.onchange=load;
   form.onsubmit=async ev=>{
    ev.preventDefault();const f=new FormData(form),b=form.querySelector('button'),amount=Math.round(Number(f.get('amount'))*100);
    if(b.disabled||!confirm('Enregistrer '+f.get('label')+' pour '+euros(amount)+(mode.value==='monthly'?' par mois à partir du ':' le ')+date.value+' ?'))return;
    b.disabled=true;
    try{await db.rpc('platform_budget',{p_tenant:chosen,p_id:key,p_action:mode.value,p_date:date.value,p_label:f.get('label'),p_amount:amount});key=crypto.randomUUID();form.reset();mode.onchange();form.querySelector('[role=alert]').textContent='';await load();notice('Charge enregistrée.');}
    catch(err){form.querySelector('[role=alert]').textContent=explain(err);}finally{b.disabled=false;}
   };
   await load();return;
  }
  const products=(await db.listProducts(chosen)).map(db.withMedia);
  if(!area.isConnected)return;
  if(ownerState.product){
   const index=products.findIndex(p=>p.id===ownerState.product);
   if(index>0)products.unshift(...products.splice(index,1));
  }
  if(tab==='design'){
   if(!tenant.shop_enabled){area.textContent='La boutique est désactivée.';return;}
   area.innerHTML='<details class="panel global-settings"><summary>Identité et réglages du thème</summary>'+settingsForm(tenant.shop_draft?.settings||tenant.shop_settings,products)+'</details><div id="visual-editor"></div>';
   shopAdmin(area,tenant,notice);
   const form=area.querySelector('#shop-settings'),root=area.querySelector('#visual-editor');
   const {mountEditor}=await import('./visual-editor.js?v=d2036718ffc02ad3');
   mountEditor(root,{name:tenant.name,products,settings:readSettings(form),sections:tenant.shop_draft?.sections||tenant.shop_sections,onSave:async(payload,publish)=>{
    try{await db.rpc('platform_save_shop_experience',{p_tenant:chosen,p_payload:payload,p_publish:publish});notice(publish?'Boutique publiée.':'Brouillon enregistré.');}
    catch(err){notice(err.message);throw err;}
   }});
   form.onsubmit=ev=>ev.preventDefault();
   form.oninput=()=>root.dispatchEvent(new CustomEvent('theme-change',{detail:readSettings(form)}));
 root.addEventListener('theme-restore',ev=>{
  const data=ev.detail;
  for(const field of form.elements){
   if(!field.name)continue;
   const link=field.name.match(/^(navigation|footerLinks)-(label|url)-(\d+)$/);
   if(link)field.value=data[link[1]]?.[Number(link[3])]?.[link[2]]||'';
   else if(field.name.startsWith('offer:'))field.value=data.offers?.[field.name.slice(6)]/100||'';
   else if(field.name.startsWith('image:'))field.value=data.productImages?.[field.name.slice(6)]||'';
   else if(field.type==='checkbox')field.checked=Boolean(data[field.name]);
   else if(Object.hasOwn(data,field.name))field.value=data[field.name];
  }
 });
   form.querySelector('#reset-settings').onclick=()=>{form.reset();form.dispatchEvent(new Event('input'));};
   return;
  }
  area.innerHTML=tab==='stock'?'<section class="panel"><h2>Stock</h2>'+(staff?products:[]).map(p=>'<div class="record"><strong>'+e(p.name)+'</strong><span>'+e(p.quantity)+' '+e(p.unit)+'</span><b>'+euros(p.price_cents)+'</b></div>').join('')+'</section><section class="panel"><h2>Ajouter un produit</h2><form id="addP"><label>Produit<input name="name" required></label><label>Unité<input name="unit" value="pièce" required></label><label>Quantité<input name="qty" type="number" min="0" step=".001" required></label><label>Prix de vente par unité (€)<input name="price" type="number" min="0" step=".01" required></label><label>Prix d’achat par unité (€)<input name="cost" type="number" min="0" step=".01" inputmode="decimal" required></label><small>Indiquez zéro uniquement si le produit est gratuit.</small><button>Ajouter</button></form></section>'+
   '<section class="panel"><h2>Importer des produits</h2>'+(tenant.plan_code==='premium'?'<form id="importP"><label>Liste JSON des produits<textarea name="rows" required placeholder=\'[{"name":"Fleurs","unit":"pièce","quantity":10,"price_cents":500,"cost_cents":250}]\'></textarea></label><button>Importer</button></form>':'<p>Disponible avec la formule Premium.</p>')+'</section>':
   '<section class="panel"><h2>Enregistrer une vente</h2><form id="sellP"><label>Produit<select name="product">'+products.map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('')+'</select></label><label>Quantité<input name="qty" type="number" min=".001" step=".001" required></label><button>Valider</button></form></section>';
  if(tab==='stock'&&staff){
   area.querySelectorAll('section:not(:first-child)').forEach(el=>el.remove());
   await selfPay(area,chosen,notice);
   guidedVisit(host,assistance,tenant,area.querySelector('.core-account')?'driver':'staff',true);return;
  }
  if(tab==='stock')try{await stockPanel(area,chosen,products,()=>dashboard(tab,chosen),notice);}catch(err){notice(err.message);}
  if(tab==='stock'&&tenant.plan_code==='premium')forecast(area,chosen);
  if(tab==='stock'&&ownerState.add&&area.isConnected){
   const first=area.querySelector('#addP input');first.focus({preventScroll:true});first.scrollIntoView({block:'center'});
  }
  drafts(area.querySelector('#addP'),chosen,'product');
  drafts(area.querySelector('#sellP'),chosen,'sale');
  area.querySelector('#addP')?.addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);const b=ev.target.querySelector('button');if(b.disabled)return;b.disabled=true;
   try{if(Number(f.get('cost'))>Number(f.get('price'))&&!confirm('Le prix de vente est inférieur au prix d’achat. Continuer ?'))return;
   const product=await submitOnce(ev.target,chosen,'product',{p_cost:Math.round(Number(f.get('cost'))*100),p_name:f.get('name'),p_unit:f.get('unit'),p_qty:Number(f.get('qty')),p_price:Math.round(Number(f.get('price'))*100)});await dashboard(tab,chosen,{product});notice('Produit ajouté.');}catch(err){notice(err.message);}finally{b.disabled=false}});
  area.querySelector('#sellP')?.addEventListener('submit',async ev=>{
   ev.preventDefault();const form=ev.target,f=new FormData(form),btn=form.querySelector('button');
   if(btn.disabled)return;
   btn.disabled=true;
   try{
    await submitOnce(form,chosen,'sale',{p_product:f.get('product'),p_qty:Number(f.get('qty'))});
    if(area.isConnected){await dashboard(tab,chosen);notice('Vente enregistrée.')}
   }catch(err){notice(explain(err));btn.disabled=false}
  });
  area.querySelector('#importP')?.addEventListener('submit',async ev=>{ev.preventDefault();try{const rows=JSON.parse(new FormData(ev.target).get('rows'));await db.rpc('platform_import_products',{p_tenant:chosen,p_rows:rows});await dashboard(tab,chosen);notice('Import terminé.');}catch(err){notice(err.message);}});
 }
 // The login form invokes dashboard after authentication.
}

function access(r){
 if(['closed','delivered','cancelled'].includes(r.status))return '';
 return '<details class="share"><summary>Accès '+(r.kind==='tour'?'livreur':'client')+'</summary><p>Lien confidentiel valable 24 h. Un nouveau lien remplace le précédent.</p><button data-link="'+e(r.id)+'">Créer le lien de consultation</button>'+(r.kind==='tour'?'<button data-drive="'+e(r.id)+'">Autoriser départ et remise</button>':'')+'<button class="secondary" data-revoke="'+e(r.id)+'">Révoquer</button><input readonly hidden aria-label="Lien confidentiel"></details>'+
 (r.kind==='order'?'<details data-chat="'+e(r.id)+'"><summary>Discussion et suivi GPS</summary><div></div></details>':'');
}
async function chatJPEG(file){
 if(file.size>12582912)throw Error('Choisissez une image de moins de 12 Mo.');
 const image=await createImageBitmap(file);
 try{
  const c=document.createElement('canvas'),ratio=Math.min(1,1024/Math.max(image.width,image.height));
  for(const scale of [1,.75,.5]){
   c.width=Math.max(1,Math.round(image.width*ratio*scale));c.height=Math.max(1,Math.round(image.height*ratio*scale));
   c.getContext('2d').drawImage(image,0,0,c.width,c.height);
   const jpg=c.toDataURL('image/jpeg',.76).split(',')[1];
   if(jpg&&jpg.length<=200000)return jpg;
  }
  throw Error('Image trop détaillée. Choisissez une photo plus petite.');
 }finally{image.close()}
}
function conversation(box,token,order,notice,tenant){
 let last='',busy=false,seq=0,alerts=false;
 const seen=new Map(),drafts=new Map();
 const read=(id,body)=>db.rpc('platform_visit',{p_token:token,p_order:id,p_body:body});
 async function refresh(){
  if(!box.isConnected||box.closest('details:not([open])'))return;
  const n=++seq;
  try{
   const data=await (token?db.rpc('platform_tracking',{p_token:token}):read(order,null));
   if(n!==seq||!box.isConnected)return;
   if(token&&['delivered','cancelled'].includes(data.final)){
    clearInterval(timer);activeGPS?.stop();
    box.innerHTML='<section class="panel"><h1>'+(data.final==='delivered'?'Commande livrée':'Commande annulée')+'</h1><p>Le suivi est terminé et la discussion est fermée.</p></section>';
    return;
   }
   const key=JSON.stringify(data.orders.map(o=>o.id));
   const driver=data.role==='Livreur';
   if(last!==key){
    if(!last)box.innerHTML=(token?'<h1>Espace '+e(data.role)+'</h1>':'')+'<button class="secondary" data-alert>Activer les alertes</button><div data-threads></div>';
    const stack=box.querySelector('[data-threads]'),ids=new Set(data.orders.map(o=>o.id));
    for(const card of stack.querySelectorAll('.thread')){
     if(ids.has(card.dataset.id))continue;
     if(activeGPS&&card.contains(activeGPS.button))activeGPS.stop();
     drafts.delete(card.dataset.id);seen.delete(card.dataset.id);card.remove();
    }
    stack.querySelector('[data-empty]')?.remove();
    data.orders.forEach((o,i)=>{
     if(stack.children[i]?.dataset.id===o.id)return;
     const card=document.createElement('section');card.className='panel thread';card.dataset.id=o.id;
     card.innerHTML='<h2></h2><p></p><div role="log"></div><div class="route-tools"></div><form><label>Message partagé avec l’équipe, le client et le livreur<textarea required maxlength="1000"></textarea></label><button>Envoyer</button></form>';
     stack.insertBefore(card,stack.children[i]||null);
    });
    if(!data.orders.length&&!driver)stack.innerHTML='<p data-empty>Aucune livraison en cours.</p>';
    last=key;
   }
   const alert=box.querySelector('[data-alert]');
   if(alert){
    alert.textContent=alerts?'Désactiver les alertes':'Activer les alertes';
    alert.onclick=async()=>{
     alerts=!alerts;
     if(alerts&&'Notification' in window&&Notification.permission==='default'){
      try{await Notification.requestPermission();}catch{}
     }
     if(alerts&&'serviceWorker' in navigator&&location.pathname.startsWith('/tourneo-v1/')){
      try{await navigator.serviceWorker.register('./alerts.js',{scope:'./'});}catch{}
     }
     alert.textContent=alerts?'Désactiver les alertes':'Activer les alertes';
     notice(alerts?'Alertes actives tant que cette discussion reste ouverte.':'Alertes désactivées.');
    };
   }
   data.orders.forEach((o,i)=>{
    const card=box.querySelectorAll('.thread')[i],log=card.querySelector('[role=log]'),form=card.querySelector('form');
    const input=form.querySelector('textarea');
    if(!input.dataset.order&&data.role!=='Client'){
     const quick=document.createElement('select');quick.setAttribute('aria-label','Réponse rapide');
     quick.add(new Option('Réponse rapide…',''));
     for(const msg of (data.role==='Livreur'?['Je suis en route.','Je suis sur place.']:['Pouvez-vous confirmer votre adresse ?','Votre commande est prête.']))quick.add(new Option(msg,msg));
     quick.onchange=()=>{input.value=[input.value,quick.value].filter(Boolean).join(' ');input.dispatchEvent(new Event('input',{bubbles:true}));quick.value='';input.focus()};
     form.prepend(quick);
    }
    if(!input.dataset.order){
     input.required=false;
     form.querySelector('button').insertAdjacentHTML('beforebegin','<label>Joindre une photo<input type="file" accept="image/jpeg,image/png,image/webp" data-photo></label><span role="alert"></span>');
     void attachPush(card,token,o.id,notice);input.dataset.order=o.id;input.value=drafts.get(o.id)||'';}
    if(data.role==='Livreur'){driverTools(card,o,token,data.dispatch,refresh,notice);void debtDriver(card,o,token,data.dispatch,refresh,notice);}
    if(tenant&&o.status==='in_delivery'&&!o.handoff)void showLocation(card.querySelector('.route-tools'),tenant,o.id);
    else if(tenant){
     const target=card.querySelector('.route-tools');delete target.dataset.query;clearTimeout(target.expiry);target.replaceChildren();
    }
    const latest=o.messages.at(-1),marker=latest?.id||0;
    if(seen.has(o.id)&&seen.get(o.id)!==marker&&latest&&latest.author!==data.role){
     notice('Nouveau message dans la discussion.');
     if(alerts&&'Notification' in window&&Notification.permission==='granted'){
      void mobileAlert();
     }
    }
    seen.set(o.id,marker);
    if(data.role==='Client')customerProgress(card,o,refresh);
    else{
    card.querySelector('h2').textContent=o.name;
    card.querySelector('p').textContent=[o.address,({active:'En attente',assigned:'Affectée',in_delivery:'En livraison',delivered:'Livrée',cancelled:'Annulée'})[o.status],...(o.lines||[]).map(l=>l.name+' × '+l.qty+' '+l.unit),o.total!=null?euros(o.total):''].filter(Boolean).join(' · ');
    }
    if(!token)form.hidden=completed(o.status);
    const html=o.messages.map(m=>'<p class="chat-bubble '+(m.author===data.role?'mine':'')+'"><b>'+e(m.author)+'</b> · '+new Date(m.sent_at).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'<br>'+e(m.body)+(m.photo?'<button type="button" class="secondary" data-image="'+Number(m.id)+'">Voir la photo</button>':'')+'</p>').join('');
    if(log.dataset.last!==String(marker)){
     const follow=!log.dataset.last||log.scrollHeight-log.scrollTop-log.clientHeight<60||latest?.author===data.role;
     const top=log.scrollTop;
     log.innerHTML=html||'<small>Aucun message pour le moment.</small>';log.dataset.last=String(marker);
     log.querySelectorAll('[data-image]').forEach(btn=>btn.onclick=async()=>{
      btn.disabled=true;
      try{
       const data=await db.rpc('platform_photo',{p_token:token,p_order:o.id,p_id:Number(btn.dataset.image),p_body:null,p_data:null});
       const img=new Image();img.alt='Photo jointe';img.style.maxWidth='100%';img.src='data:image/jpeg;base64,'+data;
       await img.decode();btn.replaceWith(img);
      }catch{btn.disabled=false;btn.textContent='Réessayer la photo'}
     });
     log.scrollTop=follow?log.scrollHeight:top;
    }
    const lastBubble=log.lastElementChild,rect=lastBubble?.getBoundingClientRect();
    if(marker&&rect&&rect.bottom<=innerHeight&&rect.bottom>0&&rect.bottom<=log.getBoundingClientRect().bottom+1&&!document.hidden){
     void db.rpc('platform_seen',{p_token:token,p_order:o.id,p_id:marker}).then(readers=>{
      if(!lastBubble.isConnected)return;
      const bubbles=log.querySelectorAll('.chat-bubble');
      o.messages.forEach((m,j)=>{
       if(m.author!==data.role||!bubbles[j])return;
       const names=Object.keys(readers).filter(k=>readers[k]>=m.id);
       if(names.length){
        const tag=bubbles[j].querySelector('small')||document.createElement('small');
        tag.textContent=' · Lu par '+names.join(', ');bubbles[j].append(tag);
       }
      });
     }).catch(()=>{});
    }
    form.onsubmit=async ev=>{
     ev.preventDefault();const input=form.querySelector('textarea'),body=input.value.trim();
     const picker=form.querySelector('[data-photo]'),file=picker.files[0],error=form.querySelector('[role=alert]');
     if(busy)return;
     if(!body&&!file){error.textContent='Écrivez un message ou ajoutez une photo.';return}
     error.textContent='';picker.disabled=true;
     busy=true;input.disabled=true;
     const send=form.querySelector('button');send.disabled=true;send.textContent='Envoi…';
     try{if(file)await db.rpc('platform_photo',{p_token:token,p_order:o.id,p_id:null,p_body:body,p_data:await chatJPEG(file)});
      else await read(o.id,body);
      picker.value='';input.value='';drafts.delete(o.id);await refresh();}
     catch(err){error.textContent=err.message;}
     finally{picker.disabled=false;busy=false;input.disabled=false;send.disabled=false;send.textContent="Envoyer";}
    };
   });
   if(driver){
    driverBoard(box,data.orders,data.dispatch,refresh);
    if(data.dispatch&&!box.querySelector('.trip-info'))tripPanel(box.querySelector('.driver-board'),null,null,token,null,refresh,false);
   }
  }catch(err){
   if(n!==seq)return;
   const sync=box.querySelector('[data-sync]');
   if(sync)sync.textContent='Connexion interrompue · données à vérifier';
   if([400,401,403,404].includes(err.status)){if(token)activeGPS?.stop();box.textContent=err.message;clearInterval(timer);}
   else{
    if(token&&!last)box.textContent='Suivi indisponible. Nouvelle tentative automatique…';
    notice('Connexion interrompue. Nouvelle tentative automatique.');
   }
  }
 }
 if(token)box.textContent='Chargement du suivi…';
 const timer=setInterval(()=>{if(!box.isConnected||box.closest('details:not([open])'))clearInterval(timer);else if((alerts||!document.hidden)&&!busy)void refresh();},6000);
 void refresh();
 return ()=>{++seq;clearInterval(timer);};
}
function bindSharing(area,tenant,notice){
 area.querySelectorAll('.share button').forEach(button=>button.onclick=async()=>{
  const drive=button.dataset.drive,create=!!(drive||button.dataset.link),scope=drive||button.dataset.link||button.dataset.revoke;
  if(drive&&!confirm('Le porteur du lien pourra démarrer les livraisons et signaler les remises de cette tournée. Continuer ?'))return;
  if(!confirm(create?'Créer un accès de 24 h et invalider le précédent ?':'Révoquer cet accès ?'))return;
  const input=button.parentElement.querySelector('input');
  try{
   const token=drive?await db.rpc('platform_driver_link',{p_tenant:tenant,p_scope:scope}):await db.rpc('platform_link',{p_tenant:tenant,p_scope:scope,p_create:create});
   input.hidden=!create;input.value=create?location.origin+location.pathname+'#suivi='+token:'';
   if(create){input.onclick=()=>input.select();input.select();}
   notice(create?'Lien prêt à copier.':'Accès révoqué.');
  }catch(err){notice(err.message);}
 });
 area.querySelectorAll('[data-chat]').forEach(d=>{
  let stop;
  d.ontoggle=()=>{stop?.();if(d.open)stop=conversation(d.querySelector('div'),null,d.dataset.chat,notice,tenant);};
 });
}
export function stockFigures(p,balances){
 const central=Math.round(Number(p.quantity)*1000);
 const drivers=balances.reduce((n,b)=>n+Math.round(Number(b.quantity)*1000),0);
 const total=(central+drivers)/1000;
 const revenue=Math.round(total*p.price_cents);
 const cost=p.cost_cents==null&&total>0?null:Math.round(total*Number(p.cost_cents));
 return {total,drivers:drivers/1000,revenue,cost,margin:margin(revenue,cost)};
}
async function stockPanel(area,tenant,products,reload,notice){
 const [drivers,stocks,reservations]=await Promise.all([db.inventoryDrivers(tenant),db.driverStock(tenant),db.rpc('platform_reservations',{p_tenant:tenant})]);
 if(!area.isConnected)return;
 const people=drivers.filter(d=>d.kind==='driver'&&d.status==='active');
 const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:3});
 const money=n=>n==null?'À renseigner':euros(n);
 const groups=new Map();
 for(const row of stocks){
  if(!groups.has(row.product_id))groups.set(row.product_id,[]);
  groups.get(row.product_id).push(row);
 }
 const entries=products.map(p=>({p,...stockFigures(p,groups.get(p.id)||[])}));
 const panel=area.querySelector('section');
 panel.classList.add('inventory');
 panel.innerHTML=`<h2>Catalogue et stock</h2>
 <div class="owner-tools"><label>Rechercher un produit<input type="search" placeholder="Nom du produit"></label>
 <label>Afficher<select id="inventory-filter"><option value="">Tous les produits</option><option value="empty">Rupture totale</option><option value="central">Dépôt vide</option><option value="unknown">Coût manquant</option><option value="loss">Vente à perte</option></select></label></div>
 <section class="stock-media" data-media-quota role="status"></section><div role="status" id="inventory-summary"></div><div id="inventory-list"></div>`;
 const search=panel.querySelector('input'),filter=panel.querySelector('select');
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const summary=panel.querySelector('#inventory-summary'),list=panel.querySelector('#inventory-list');
 const byProduct=new Map();
 for(const x of reservations){
  if(!byProduct.has(x.product_id))byProduct.set(x.product_id,[]);
  byProduct.get(x.product_id).push(x.qty);
 }
 const card=({p,total,drivers:held,margin})=>{
  const heldStock=stock(total,byProduct.get(p.id)||[]);
  const unit=p.cost_cents==null?null:p.price_cents-p.cost_cents;
  const rate=unit!=null&&p.price_cents>0?' · '+fmt(Math.round(unit/p.price_cents*1000)/10)+' % du prix':'';

  return `<details data-stock="${e(p.id)}"><summary><strong>${e(p.name)}</strong> · ${total?fmt(total)+' '+e(p.unit):'Rupture'}
  <small>Réservé ${fmt(heldStock.reserved)} · Disponible ${fmt(heldStock.available)}</small><small>Dépôt ${fmt(p.quantity)} · Livreurs ${fmt(held)} · Vente ${euros(p.price_cents)}</small>
  <small>${unit==null?'Coût manquant':(unit<0?'Vente à perte':'Marge unitaire')+' · '+euros(unit)+rate}</small></summary></details>`;
 };
 const body=({p,margin})=>{
  const balances=new Map((groups.get(p.id)||[]).map(b=>[b.driver_id,b.quantity]));
  const options=people.map(d=>'<option value="'+e(d.id)+'">'+e(d.name)+' · '+fmt(balances.get(d.id)||0)+' '+e(p.unit)+'</option>').join('');
  return `<p>Marge brute potentielle sur ce stock · ${p.cost_cents==null?'Inconnue':money(margin)}</p>
<section class="stock-media"><strong data-media-heading>Photo du produit</strong>
  <div class="media-preview"></div>
  <label>Choisir un fichier<input type="file" accept="image/jpeg,image/png,image/webp"></label>
  <small>JPG, PNG, WebP<span data-video-formats> · Vidéo avec Premium</span> · <span data-file-limit>10 Mo maximum</span>. Fichier public par lien, même si la boutique est fermée. Prioritaire sur l’image du thème.</small>
  <p role="status"></p><button type="button" disabled>Enregistrer le visuel</button><button type="button" class="secondary" hidden>Retirer le fichier</button></section>
  <button type="button" class="secondary" data-availability>${p.sold_out?'Boutique · Remettre en vente':'Boutique · Marquer épuisé'}</button><p role="status" data-availability-state></p>
  <form data-action="pricing"><label>Prix de vente (€)<input type="number" step=".01" min="0" name="price" required value="${p.price_cents/100}"></label>
  <label>Prix d’achat par unité (€)<input required type="number" step=".01" min="0" name="cost" placeholder="Inconnu" value="${p.cost_cents==null?'':p.cost_cents/100}"></label>
  <small>Les ventes passées conservent leur coût d’origine.</small><button>Enregistrer les tarifs</button></form>
  <form data-action="adjust"><label>Stock du dépôt<select name="mode"><option value="receipt">Ajouter une entrée</option><option value="count">Corriger après comptage</option></select></label>
  <label><span>Quantité à ajouter</span><input name="qty" type="number" required min=".001" step=".001"></label>
  <label>Motif<input name="reason" maxlength="160" placeholder="Facultatif pour une entrée"></label><button>Valider le mouvement</button></form>
  ${options?`<form data-action="move"><label>Livreur et stock actuel<select name="driver">${options}</select></label><label>Sens<select name="direction"><option value="1">Dépôt vers livreur</option><option value="-1">Retour au dépôt</option></select></label><label>Quantité<input name="qty" type="number" required min=".001" step=".001"></label><button>Transférer</button></form>`:'<p>Ajoutez un livreur pour transférer du stock.</p>'}
  <button class="secondary" data-log>Historique des entrées, corrections et tarifs</button><div data-history></div>`;
 };
 const more=document.createElement('button');
 more.type='button';more.className='secondary inventory-more';list.after(more);
 const rows=new Map();
 let limit=24;
 const showRows=matches=>{
  const fragment=document.createDocumentFragment();
  for(const entry of matches.slice(0,limit)){
   let row=rows.get(entry.p.id);
   if(!row){
    const temp=document.createElement('template');temp.innerHTML=card(entry);
    row=temp.content.firstElementChild;
    rows.set(entry.p.id,row);
    row.ontoggle=()=>{
     if(!row.open||row.dataset.loaded)return;
     row.insertAdjacentHTML('beforeend',body(entry));row.dataset.loaded='1';
     bindRow(row,entry.p);
     if(quota)applyQuota(row,quota);
    };
   }
   fragment.append(row);
  }
  list.replaceChildren(fragment);
  more.hidden=matches.length<=limit;
  more.textContent='Afficher la suite · '+Math.max(0,matches.length-limit)+' restants';
 };
 more.onclick=()=>{const old=limit;limit+=24;filterRows();list.children[old]?.querySelector('summary')?.focus()};

 function filterRows(){
  const q=norm(search.value),mode=filter.value;
  const matches=[];let revenue=0,cost=0,missing=0,count=0;
  entries.forEach((v,i)=>{
   const p=v.p;
   const show=norm(p.name).includes(q)&&(!mode||({empty:v.total===0,central:Number(p.quantity)===0,unknown:p.cost_cents==null,loss:p.cost_cents!=null&&p.price_cents<p.cost_cents})[mode]);
   if(show)matches.push(v);
   if(!show)return;
   count++;revenue+=v.revenue;if(v.cost==null)missing++;else cost+=v.cost;
  });
  showRows(matches);
  summary.innerHTML=count?`<p>${count} produit(s) · Dépôt et livreurs au tarif actuel</p><div class="metrics">${[['Valeur au coût',missing?null:cost],['Vente potentielle',revenue],['Marge potentielle',missing?null:revenue-cost]].map(([k,v])=>'<article class="metric"><small>'+k+'</small><strong>'+(v==null?'Inconnue':euros(v))+'</strong></article>').join('')}</div>`+(missing?'<p>Coût manquant pour '+missing+' produit(s) en stock.</p>':''):'<p>Aucun produit à afficher.</p>';
 }
 const meter=panel.querySelector('[data-media-quota]');
 let revision=0,quota;
 async function refreshMedia(){
  const rev=++revision;
  try{
   const u=await db.rpc('platform_media_usage',{p_tenant:tenant});
   if(rev!==revision)return;
   quota=u;
   const mb=n=>fmt(Math.ceil(n/10485.76)/100);
   const ratio=Math.max(u.bytes/u.maxBytes,u.files/u.maxFiles);
   meter.innerHTML=`<strong>Médias · ${u.premium?'Premium':'Gratuit'}</strong>
    <small>${u.premium?'Photos et vidéos · Un visuel par produit.':'3 photos pour toute la boutique, liens compris. Les fichiers envoyés sont prioritaires. Passez à Premium pour plus de photos et les vidéos.'}</small>
    <div>${u.files} / ${u.maxFiles} fichiers · ${mb(u.bytes)} / ${mb(u.maxBytes)} Mo</div>
    <progress aria-label="Quota le plus utilisé" max="1" value="${Math.min(ratio,1)}"></progress>
    <small>${mb(u.maxFile)} Mo par fichier · Sur 24 h, ${u.uploads}/${u.maxUploads} envois et ${mb(u.traffic)}/${mb(u.maxBytes*2)} Mo, remplacements compris.</small>
    ${ratio>=.8?'<strong>'+(ratio>=1?'Quota atteint.':'Quota bientôt atteint.')+' '+(u.premium?'Retirez un visuel pour libérer de la place.':'Premium inclut 100 fichiers et 100 Mo.')+'</strong>':''}`;
   applyQuota(panel,u);
  }catch{if(rev===revision)meter.textContent='Quota indisponible. Le contrôle reste actif à l’envoi.'}
 }
 function applyQuota(scope,u){
   const mb=n=>fmt(n/1048576);
   scope.querySelectorAll('.stock-media input[type=file]').forEach(x=>x.accept='image/jpeg,image/png,image/webp'+(u.premium?',video/mp4,video/webm':''));
   scope.querySelectorAll('[data-media-heading]').forEach(x=>x.textContent=u.premium?'Photo ou vidéo':'Photo du produit');
   scope.querySelectorAll('[data-video-formats]').forEach(x=>x.textContent=u.premium?', MP4 ou WebM':' · Vidéo avec Premium');
   scope.querySelectorAll('[data-file-limit]').forEach(x=>x.textContent=mb(u.maxFile)+' Mo maximum');
 }
 refreshMedia();
 search.oninput=filter.onchange=()=>{limit=24;filterRows()};filterRows();
 function bindRow(el,p){
  const base={p_tenant:tenant,p_product:p.id};
  const action=(p_action,args={})=>db.rpc('platform_inventory',{...base,p_action,...args});
  productMedia(el,p,base,()=>quota,refreshMedia);
  const toggle=el.querySelector('[data-availability]');
  toggle.onclick=async()=>{
   if(!confirm(toggle.textContent+' — '+p.name+' ? Le stock physique reste inchangé.'))return;
   toggle.disabled=true;
   try{
    await db.rpc('platform_availability',{...base,p_sold_out:!p.sold_out});
    p.sold_out=!p.sold_out;
    toggle.textContent=p.sold_out?'Boutique · Remettre en vente':'Boutique · Marquer épuisé';
    el.querySelector('[data-availability-state]').textContent=p.sold_out?'Épuisé en boutique':'En vente si le dépôt a du stock disponible';
   }catch(err){el.querySelector('[data-availability-state]').textContent=explain(err)}
   finally{toggle.disabled=false}
  };
  const adj=el.querySelector('[data-action=adjust]');
  adj.elements.mode.onchange=()=>{
   const count=adj.elements.mode.value==='count';
   adj.querySelector('span').textContent=count?'Nouveau total compté au dépôt':'Quantité à ajouter';
   adj.elements.qty.min=count?'0':'.001';adj.elements.qty.value='';adj.elements.reason.required=count;
  };
  el.querySelector('[data-log]').onclick=async()=>{
   try{
    const rows=await action('history');
    el.querySelector('[data-history]').innerHTML=rows.map(r=>'<p>'+new Date(r.created_at).toLocaleString('fr-FR')+' · '+(r.kind==='pricing'?'Vente '+money(r.before_price)+' → '+money(r.after_price)+' · Coût '+money(r.before_cost)+' → '+money(r.after_cost):(r.kind==='receipt'?'Entrée':'Correction')+' · '+fmt(r.before_qty)+' → '+fmt(r.after_qty)+' '+e(p.unit))+(r.reason?' · '+e(r.reason):'')+'</p>').join('')||'<p>Aucune modification enregistrée.</p>';
   }catch(err){notice(err.message);}
  };
  el.querySelectorAll('form').forEach(form=>form.onsubmit=async ev=>{
   ev.preventDefault();const f=new FormData(form),b=form.querySelector('button'),qty=Number(f.get('qty'));
   if(b.disabled)return;b.disabled=true;
   try{
    if(form.dataset.action==='pricing'){
     const price=Math.round(Number(f.get('price'))*100),cost=f.get('cost')===''?null:Math.round(Number(f.get('cost'))*100);
     if(cost!=null&&cost>price&&!confirm('Le prix de vente est inférieur au coût. Enregistrer quand même ?'))return;
     await action('pricing',{p_price:price,p_cost:cost,p_old_price:p.price_cents,p_old_cost:p.cost_cents});
    }else if(form.dataset.action==='adjust'){
     if(f.get('mode')==='count'&&!confirm('Remplacer le stock du dépôt de '+p.name+' de '+fmt(p.quantity)+' par '+fmt(qty)+' '+p.unit+' ?'))return;
     await action(f.get('mode'),{p_qty:qty,p_expected:p.quantity,p_reason:f.get('reason')});
    }else await submitOnce(form,tenant,'move',{p_product:p.id,p_qty:qty*Number(f.get('direction')),p_driver:f.get('driver'),p_expected:p.quantity});
    if(area.isConnected){notice('Enregistré.');await reload();}
   }catch(err){notice(err.message);}finally{b.disabled=false;}
  });
 }
}
function settlementSummary(s){
 const totals=[['Total livré',s.total],['Réglé au total',s.paid],['Reste à percevoir',s.due]];
 return '<div class="metrics">'+totals.map(([title,value])=>'<article class="metric"><small>'+title+'</small><strong>'+euros(value)+'</strong></article>').join('')+'</div>'+
 '<p>'+Number(s.delivered)+' livraison(s) · '+Number(s.outstanding)+' solde(s) à récupérer</p>'+
 '<h3>À la livraison</h3><p>Espèces '+euros(s.cash)+' · Carte '+euros(s.card)+' · Déjà payé '+euros(s.prepaid)+'</p>'+
 '<h3>Règlements complémentaires</h3><p>Espèces '+euros(s.later_cash)+' · Carte '+euros(s.later_card)+'</p>';
}
function settlements(tenant,tour,due=false,page=0){
 return db.rpc('platform_settlements',{p_tenant:tenant,p_tour:tour||null,p_due:due,p_page:page});
}
async function ledger(area,tenant,notice,state={}){
 const labels={fix_initial:'Correction du règlement initial',hold:'Mise en pause',resume:'Reprise',reverse_extra:'Annulation de complément',active:'En attente',assigned:'Affectée',delivered:'Livrée',in_delivery:'En livraison',cancelled:'Annulée',approve:'Accord client',start:'Départ',return:'Retour en attente',cancel:'Annulation',driver_start:'Départ du livreur',driver_handoff:'Remise signalée',collection:'Règlement complémentaire',cash:'Espèces',card:'Carte',credit:'Crédit',prepaid:'Prépayé'};
 const date=s=>new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
 area.innerHTML='<section class="panel settlements"><h2>Historique des commandes</h2><div id="scope"></div><div id="settlement-summary"></div><label>Afficher<select id="filter"><option value="all">Toutes les commandes</option><option value="due">Impayés et paiements partiels</option></select></label><div id="entries"></div></section>';
 const filter=area.querySelector('#filter'),list=area.querySelector('#entries'),scope=area.querySelector('#scope'),summary=area.querySelector('#settlement-summary');
 let tour=state.tour||null;
 filter.value=state.due?'due':'all';
 function showScope(){
  scope.innerHTML=tour?'<h3>Tournée · '+e(state.name)+'</h3><button class="secondary">Toutes les tournées</button>':'<h3>Toutes les tournées · Toutes les dates</h3>';
  if(tour)scope.querySelector('button').onclick=()=>{tour=null;page=0;showScope();void render();};
 }
 showScope();
 let page=0,seq=0;
 async function render(){
  const n=++seq;
  list.textContent='Chargement…';
  try{
   summary.replaceChildren();
   const {rows,summary:totals,closing,closed}=await settlements(tenant,tour,filter.value==='due',page);
   if(n!==seq||!area.isConnected)return;
   summary.innerHTML=settlementSummary(totals)+(closing?`<details data-closing><summary>Bilan à la clôture</summary>
     ${settlementSummary(closing)}<h3>Évolution depuis la clôture</h3>
     <p>Encaissements ${euros(totals.paid-closing.paid)} · Reste à percevoir ${euros(totals.due-closing.due)}</p>
     <p>Espèces à la livraison ${euros(totals.cash-closing.cash)} · Carte ${euros(totals.card-closing.card)} · Prépayé ${euros(totals.prepaid-closing.prepaid)}</p></details>`:closed?'<p>Clôture antérieure au suivi des écarts. Seuls les soldes actuels sont disponibles.</p>':'');
   if(!rows.length&&page){page--;return render();}
   list.innerHTML=(rows.slice(0,20).map(o=>{
    const delivered=o.status==='delivered',due=o.total_cents-o.paid_cents;
    const receipts=o.receipts||[],initial=o.paid_cents-receipts.reduce((v,r)=>v+r[0],0);
    return `<article><strong>${e(o.name)}</strong> · ${e(labels[o.status])}
     <p>${e(o.tour||'Sans tournée')} · ${euros(o.total_cents)} ${o.cancel_reason?e(o.cancel_reason):''}</p>
     ${delivered?'<p>Réglé '+euros(o.paid_cents)+' · Reste sur livraisons effectuées '+euros(due)+'</p>':''}
     <details><summary>Étapes et règlements</summary>
     ${(o.events||[]).map(([a,d])=>'<p>'+date(d)+' · '+e(labels[a]||a)+'</p>').join('')||'Aucune étape enregistrée'}
     ${delivered?'<p>À la livraison · '+e(labels[o.payment_method])+' · '+euros(initial)+'</p>':''}
     ${receipts.map(([amount,m,d,id])=>'<p>'+date(d)+' · '+e(labels[m])+' · '+euros(amount)+'</p>'+(amount>0&&id&&!receipts.some(v=>v[4]===id)?`<details><summary>Corriger ce complément</summary><form data-reverse="${e(id)}" data-order="${e(o.id)}"><label>Motif interne<input required minlength="2" maxlength="250" name="reason"></label><button>Annuler le complément de ${euros(amount)}</button><small>Aucun remboursement bancaire.</small><span role="alert"></span></form></details>`:'')).join('')}</details>
     ${delivered&&o.payment_method?`<details data-adjust><summary>Corriger le règlement initial</summary>
     <form data-initial="${e(o.id)}"><p>À la livraison · ${e(labels[o.payment_method])} · ${euros(initial)}<br>Compléments conservés · ${euros(o.paid_cents-initial)}</p>
     <label>Montant initial corrigé (€)<input name="amount" inputmode="decimal" type="number" step=".01" required min="0" max="${(initial+due)/100}" value="${(initial/100).toFixed(2)}"></label>
     <label>Mode de règlement<select name="method">${['cash','card','prepaid','credit'].map(m=>'<option value="'+m+'" '+(m===o.payment_method?'selected':'')+'>'+labels[m]+'</option>').join('')}</select></label>
     <label>Motif interne<input name="reason" minlength="2" maxlength="180" required></label>
     <output aria-live="polite"></output><small>Le compte débiteur associé sera ajusté. Aucun transfert bancaire ni mouvement de stock.</small>
     <button>Confirmer la correction</button><span role="alert"></span></form></details>`:''}
     ${o.adjustments?.length?`<details data-audit><summary>Régularisations (${o.adjustments.length})</summary>${o.adjustments.map(({at,action,info:i})=>'<p>'+date(at)+' · '+(action==='fix_initial'?e(labels[i.old_method])+' '+euros(i.before)+' → '+e(labels[i.method])+' '+euros(i.after)+' · Caisse '+euros(i.cash_delta):'Complément annulé · '+euros(i.amount))+'<br>'+e(i.reason)+'</p>').join('')}</details>`:''}
     ${delivered&&due>0?`<form data-collect="${e(o.id)}"><label>Règlement reçu (€)<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required max="${due/100}" value="${(due/100).toFixed(2)}"></label><label>Mode<select name="method" required><option value="">Choisir</option><option value="cash">Espèces</option><option value="card">Carte</option></select></label><button>Enregistrer le règlement</button></form>`:''}</article>`;
   }).join('')||'<p>Aucune commande pour ce filtre.</p>')+
   '<div class="actions">'+(page?'<button data-page="-1">Précédent</button>':'')+(rows.length>20?'<button data-page="1">Suivant</button>':'')+'</div>';
   list.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page+=Number(b.dataset.page);void render();});
   list.querySelectorAll('[data-initial]').forEach(f=>{
    const o=rows.find(x=>x.id===f.dataset.initial),b=f.querySelector('button'),out=f.querySelector('output');
    const later=(o.receipts||[]).reduce((n,r)=>n+r[0],0),before=o.paid_cents-later;
    function preview(){
     const amount=Math.round(f.elements.amount.valueAsNumber*100),method=f.elements.method.value;
     const cash=(method==='cash'?amount:0)-(o.payment_method==='cash'?before:0),due=o.total_cents-later-amount;
     const valid=Number.isSafeInteger(amount)&&amount>=0&&due>=0&&(method==='credit'?amount===0:method==='prepaid'?amount===o.total_cents:amount>0||!o.total_cents);
     out.textContent=valid?'Variation de caisse · '+euros(cash)+' · Nouveau reste à percevoir · '+euros(due):'Vérifiez le montant et le mode de règlement.';
     b.disabled=!valid||(amount===before&&method===o.payment_method)||f.dataset.busy==='1';
     return {amount,method};
    }
    f.oninput=preview;preview();
    f.onsubmit=async ev=>{
     ev.preventDefault();const {amount,method}=preview();
     if(b.disabled||!confirm(o.name+' · '+labels[method]+' '+euros(amount)+'\n'+out.textContent+'\nConfirmer cette correction ?'))return;
     f.dataset.busy='1';b.disabled=true;
     try{await db.rpc('platform_fix_initial',{p_tenant:tenant,p_order:o.id,p_revision:o.payment_revision,p_amount:amount,p_method:method,p_reason:f.elements.reason.value});await render();notice('Règlement corrigé.')}
     catch(err){f.dataset.busy='';preview();f.querySelector('[role=alert]').textContent=explain(err)}
    };
   });
   list.querySelectorAll('[data-reverse]').forEach(f=>f.onsubmit=async ev=>{
    ev.preventDefault();const o=rows.find(x=>x.id===f.dataset.order),b=f.querySelector('button');
    if(b.disabled||!confirm(b.textContent+' pour '+o.name+' ?'))return;
    b.disabled=true;
    try{await db.rpc('platform_reverse_extra',{p_tenant:tenant,p_order:o.id,p_before:o.paid_cents,p_receipt:f.dataset.reverse,p_reason:f.elements.reason.value});await render()}
    catch(err){b.disabled=false;f.querySelector('[role=alert]').textContent=explain(err)}
   });
   list.querySelectorAll('[data-collect]').forEach(form=>{
    const o=rows.find(v=>v.id===form.dataset.collect),key=crypto.randomUUID();
    form.onsubmit=async ev=>{
     ev.preventDefault();const button=form.querySelector('button'),f=new FormData(form),amount=Math.round(Number(f.get('amount'))*100);
     if(button.disabled||!confirm('Confirmer la réception de '+euros(amount)+' par '+labels[f.get('method')]+' pour '+o.name+' ? Reste après règlement '+euros(o.total_cents-o.paid_cents-amount)+'. Aucun débit bancaire.'))return;
     button.disabled=true;
     try{
      await db.rpc('platform_collect',{p_tenant:tenant,p_order:o.id,p_key:key,p_amount:amount,p_method:f.get('method'),p_before:o.paid_cents});
      notice('Règlement enregistré.');await render();
     }catch(err){button.disabled=false;notice(err.message);}
    };
   });
  }catch(err){if(n===seq)list.textContent=err.message;}
 }
 filter.onchange=()=>{page=0;void render();};await render();
}
function driverTools(card,o,token,allowed,refresh,notice){
 const tools=card.querySelector('.route-tools');
 const signature=JSON.stringify([o.address,o.status,o.held,o.approved,o.handoff,allowed]);
 if(tools.dataset.state===signature)return;
 if(activeGPS&&tools.contains(activeGPS.button))activeGPS.stop();
 tools.dataset.state=signature;tools.replaceChildren();
 if(o.held){tools.textContent='En pause · Attendez la reprise.';return}
 if(o.address){
  const link=document.createElement('a');
  link.href='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(o.address);
  link.target='_blank';link.rel='noopener noreferrer';link.textContent='Itinéraire dans Google Maps ↗';tools.append(link);
 }
 if(!allowed)return;
 if(o.handoff||!o.approved){
  const label=document.createElement('p');label.textContent=o.handoff?'Remise signalée · validation du commerce en attente':'Accord client en attente';tools.append(label);return;
 }
 if(!['assigned','in_delivery'].includes(o.status))return;
 const start=o.status==='assigned',button=document.createElement('button');
 button.textContent=start?'Démarrer la livraison':'Signaler la remise au client';
 button.onclick=async()=>{
  if(button.disabled||!confirm(button.textContent+' · '+o.name+' ?'))return;
  button.disabled=true;
  try{
   await db.rpc('platform_driver_step',{p_token:token,p_order:o.id,p_action:start?'start':'handoff'});
   await refresh();
  }catch(err){notice(err.message);button.disabled=false;}
 };
 tools.append(button);
 if(!start)gpsControls(tools,token,o.id,notice);
}

let activeGPS=null;
function gpsControls(tools,token,id,notice){
 const toggle=document.createElement('button'),state=document.createElement('small');
 toggle.className='secondary';toggle.dataset.gps='';
 toggle.textContent='Partager ma position avec le commerce';
 state.textContent='Facultatif · uniquement pendant cette livraison, écran ouvert.';
 tools.append(toggle,state);
 toggle.onclick=()=>{
  if(activeGPS?.button===toggle){activeGPS.stop();return;}
  if(!navigator.geolocation)return notice('GPS indisponible sur cet appareil.');
  if(!confirm('Autoriser le commerce à consulter votre position pour cette livraison ? Le partage s’arrête si vous quittez la page.'))return;
  activeGPS?.stop();
  let stopped=false,interval,writing=Promise.resolve(),pending=false;
  const send=c=>db.rpc('platform_locate',{p_token:token,p_order:id,p_lat:c?Number(c.latitude.toFixed(4)):null,p_lng:c?Number(c.longitude.toFixed(4)):null,p_accuracy:c?Math.ceil(c.accuracy):null});
  function stop(){
   if(stopped)return;
   stopped=true;clearInterval(interval);activeGPS=null;
   document.removeEventListener('visibilitychange',hidden);
   window.removeEventListener('pagehide',stop);
   toggle.textContent='Partager ma position avec le commerce';
   state.textContent='Partage arrêté.';
   void writing.catch(()=>{}).then(()=>send(null)).catch(()=>{state.textContent='Partage arrêté. Dernière position visible jusqu’à une minute.';});
  }
  function hidden(){if(document.hidden)stop();}
  function tick(){
   if(stopped)return;
   if(document.hidden||!toggle.isConnected)return stop();
   if(pending)return;
   pending=true;
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(stopped)return;
    if(document.hidden||!toggle.isConnected)return stop();
    writing=send(coords);
    writing.then(()=>{if(!stopped)state.textContent='Position envoyée à '+new Date().toLocaleTimeString('fr-FR');})
     .catch(()=>{stop();notice('Partage GPS interrompu.');}).finally(()=>{pending=false;});
   },()=>{if(!stopped){stop();notice('Position indisponible. Vérifiez les autorisations GPS.');}},
   {maximumAge:5000,timeout:12000,enableHighAccuracy:true});
  }
  activeGPS={stop,button:toggle};
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('pagehide',stop);
  toggle.textContent='Arrêter le partage GPS';state.textContent='Localisation en cours…';
  interval=setInterval(tick,20000);tick();
 };
}
async function showLocation(target,tenant,id){
 const n=target.dataset.query=crypto.randomUUID();
 try{
  const point=await db.rpc('platform_location',{p_tenant:tenant,p_order:id});
  if(!target.isConnected||target.dataset.query!==n)return;
  clearTimeout(target.expiry);
  target.textContent='Aucune position récente.';
  if(!Number.isFinite(point.lat)||!Number.isFinite(point.lng))return;
  const remaining=60000-(Date.now()-Date.parse(point.seen));
  if(!(remaining>0))return;
  const a=document.createElement('a');
  a.target='_blank';a.rel='noopener noreferrer';
  a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point.lat+','+point.lng);
  a.textContent='Voir dans Google Maps · '+new Date(point.seen).toLocaleTimeString('fr-FR')+' · précision GPS '+point.accuracy+' m';
  target.replaceChildren(a);
  target.expiry=setTimeout(()=>{target.textContent='Position expirée.';},Math.min(60000,remaining));
 }catch{if(target.dataset.query===n)target.textContent='Position indisponible.';}
}
async function mobileAlert(){
 const opts={body:'Nouveau message de livraison',tag:'tourneo-message'};
 try{
  if('serviceWorker' in navigator&&location.pathname.startsWith('/tourneo-v1/')){
   const reg=await navigator.serviceWorker.getRegistration('/tourneo-v1/');
   if(reg?.active&&new URL(reg.active.scriptURL).pathname==='/tourneo-v1/alerts.js'){
    await reg.showNotification('TOURNEO',opts);return;
   }
  }
  new Notification('TOURNEO',opts);
 }catch{}
}

let pushConfiguration;
async function attachPush(card,token,id,notice){
 if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)||location.origin!=='https://2040production.github.io'||!location.pathname.startsWith('/tourneo-v1/'))return;
 pushConfiguration??=fetch('https://iqyqqagwuxgveloawmhz.supabase.co/functions/v1/push-v1',{credentials:'omit',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 const config=await pushConfiguration;
 if(!config?.key||!card.isConnected)return;
 const panel=document.createElement('details');
 panel.innerHTML='<summary>Notifications hors application</summary><p>Alertes sans contenu sur cet appareil, pour cette discussion uniquement, pendant 24 h maximum.</p><button type="button">Activer</button> <button type="button" class="secondary">Désactiver</button>';
 card.append(panel);
 const buttons=panel.querySelectorAll('button');
 buttons.forEach((b,i)=>b.onclick=async()=>{
  buttons.forEach(el=>el.disabled=true);
  try{
   if(i===0&&await Notification.requestPermission()!=='granted')return notice('Autorisez les notifications dans votre navigateur.');
   const registration=await navigator.serviceWorker.register('./alerts.js',{scope:'./'});
   await navigator.serviceWorker.ready;
   let sub=await registration.pushManager.getSubscription();
   if(!sub&&i===0){
    const raw=config.key.replace(/-/g,'+').replace(/_/g,'/');
    const applicationServerKey=Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,'=')),ch=>ch.charCodeAt(0));
    sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
   }
   if(sub)await db.rpc('platform_push_sub',{p_order:id,p_token:token,p_endpoint:sub.endpoint,p_enable:i===0});
   notice(i===0?'Notifications activées pour cette discussion.':'Notifications désactivées pour cette discussion.');
  }catch{notice('Modification impossible. Vérifiez la connexion et les autorisations.');}
  finally{buttons.forEach(el=>el.disabled=false);}
 });
}

async function teamPanel(area,tenant,notice){
 const call=(p_action,args={})=>db.rpc('platform_team',{p_tenant:tenant,p_action,...args});
 area.innerHTML=`<section class="panel owner-directory"><h2>Équipe</h2>
 <p>Un membre peut consulter les données de l’entreprise, dont les commandes, les stocks et les ventes, et enregistrer des ventes. La gestion des accès reste réservée aux administrateurs.</p>
 <form><label>Pseudo ou e-mail du membre<input type="text" autocapitalize="none" spellcheck="false" name="email" required maxlength="254"></label><button>Créer un lien privé</button></form>
 <div id="team-link" hidden><p>Valable 48 h pour cet identifiant. Copiez ce lien avant de quitter la page et transmettez-le uniquement au destinataire.</p><input aria-label="Lien privé" readonly><button>Copier le lien</button></div>
 <div id="roster" aria-live="polite">Chargement…</div></section>`;
 const form=area.querySelector('form'),link=area.querySelector('#team-link'),box=area.querySelector('#roster');
 const input=link.querySelector('input'),copy=link.querySelector('button');
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);copy.textContent='Copié';}catch{input.select();}};
 async function load(){
  const {members,links}=await call('list');
  box.innerHTML='<h3>Membres ('+members.length+')</h3>'+members.map(m=>'<div class="owner-row"><strong>'+e(m.email)+'</strong><span>'+(m.role==='admin'?'Administrateur':'Membre')+'</span>'+(m.role==='staff'?'<button class="secondary" data-remove="'+e(m.id)+'">Retirer l’accès</button>':'')+'</div>').join('')+
  '<h3>Invitations en attente</h3>'+(links.map(l=>'<div class="owner-row"><strong>'+e(l.email)+'</strong><span>Expire le '+new Date(l.expires).toLocaleString('fr-FR')+'</span><button class="secondary" data-cancel="'+e(l.id)+'">Révoquer</button></div>').join('')||'<p>Aucun lien actif.</p>');
  box.querySelectorAll('button').forEach(button=>button.onclick=async()=>{
   const address=button.parentElement.querySelector('strong').textContent;
   if(!confirm((button.dataset.remove?'Retirer l’accès de ':'Révoquer le lien de ')+address+' ?'))return;
   button.disabled=true;
   try{await call(button.dataset.remove?'remove':'cancel',{p_id:button.dataset.remove||button.dataset.cancel});
    if(link.dataset.email===address){link.hidden=true;input.value='';}
    await load();
   }catch(err){notice(err.message);}finally{button.disabled=false;}
  });
 }
 form.onsubmit=async ev=>{
  ev.preventDefault();const button=form.querySelector('button');if(button.disabled)return;
  let p_email;try{p_email=db.identifier(form.elements.email.value);}catch(err){notice(err.message);return;}
  button.disabled=true;
  try{
   const token=await call('invite',{p_email});
   input.value=location.origin+location.pathname+'#equipe='+token;
   link.hidden=false;link.dataset.email=p_email;copy.textContent='Copier le lien';
   link.querySelector('p').textContent='Lien unique pour '+p_email+', valable 48 h. Copiez-le avant de quitter cette page et transmettez-le uniquement à cette personne.';
   form.reset();await load();
  }catch(err){notice(err.message);}finally{button.disabled=false;}
 };
 await load();
}

function dispatchTools(area,kind,entries,records,driver,tenant,state,go,notice,premium,result,fetchBoard,cancelPending,signal){
 const orders=kind==='order',panel=area.querySelector('section');
 panel.classList.add('dispatch-board');
 trackDispatch(panel,records,tenant,()=>go(orders?'orders':'tours',state),signal);
 const allTours=records.filter(r=>r.kind==='tour'),byId=new Map(allTours.map(t=>[t.id,t]));
 const live=allTours.filter(t=>t.status==='active');
 const load=new Map();
 for(const o of records)if(o.kind==='order'&&o.tour_id&&!completed(o.status))load.set(o.tour_id,(load.get(o.tour_id)||0)+1);
 const choices=ts=>ts.map(t=>'<option value="'+e(t.id)+'">'+e(t.name)+' · '+e(driver(t))+' · '+(result?.loads[t.id]??load.get(t.id)??0)+' en cours</option>').join('');
 const statuses=orders?{held:'En pause',approval:'À valider',ready:'À affecter',open:'En cours',active:'Non affectées',assigned:'Affectées',in_delivery:'En livraison',handoff:'Remise signalée',delivered:'Livrées',cancelled:'Annulées',history:'Terminées · créées il y a plus de 90 jours',archived:'Archives'}:{active:'Actives',closed:'Clôturées'};
 const cards=[...panel.querySelectorAll(':scope > article')];
 panel.querySelector('h2').insertAdjacentHTML('afterend',`
 <button class="secondary" data-create>Ajouter une ${orders?'commande':'tournée'}</button>
 <div class="owner-tools"><label>Rechercher<input type="search" placeholder="${orders?'Client, adresse, livreur…':'Tournée ou livreur'}"></label>
 <label>État<select data-status><option value="">Tous les états</option>${Object.entries(statuses).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')}</select></label></div>
 ${orders?'<label>Tournée<select data-route><option value="">Toutes les tournées</option>'+choices(allTours)+'</select></label>':''}
 <p role="status" data-results></p>
 ${orders&&live.length?`<details class="bulk"><summary>Affectation groupée</summary>
 <p>Sélectionnez les commandes visibles sur cette page. Changer les filtres efface la sélection.</p>
 <label class="check"><input type="checkbox" data-all> Tout sélectionner</label>
 <label>Tournée de destination<select data-target><option value="">Choisir une tournée</option>${choices(live)}</select></label>
 <button data-apply disabled>Affecter</button></details>`:''}`);
 const get=s=>panel.querySelector(s),search=get('input[type=search]'),status=get('[data-status]'),route=get('[data-route]'),bulk=get('.bulk');
 area.querySelector('[data-create]').onclick=()=>{const f=area.querySelector('#operation');f.scrollIntoView({block:'center'});f.elements.namedItem('name').focus({preventScroll:true});};
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const quick=document.createElement('div');
 if(orders){
  quick.className='order-shortcuts';
  for(const key of ['','approval','held','assigned','in_delivery','delivered','cancelled']){
   const button=document.createElement('button');
   button.type='button';button.className='secondary';button.dataset.filter=key;
   button.onclick=()=>{status.value=key;update()};
   quick.append(button);
  }
  get('[data-results]').before(quick);
 }
 const picks=[];
 const texts=entries.map((r,i)=>{
  const t=orders?byId.get(r.tour_id):r,card=cards[i];
  if(orders&&!r.archived_at&&!r.handoff_at&&['active','assigned','in_delivery'].includes(r.status)){
   card.insertAdjacentHTML('beforeend',`<details data-pause><summary>${r.held_at?'Reprendre la commande':'Mettre en pause'}</summary><form><label>Motif interne<input required minlength="2" maxlength="250" name="reason"></label><button>Confirmer</button><span role="alert"></span></form></details>`);
   const f=card.querySelector('[data-pause] form');
   f.onsubmit=async ev=>{
    ev.preventDefault();const btn=f.querySelector('button');if(btn.disabled)return;btn.disabled=true;
    try{await db.rpc('platform_hold',{p_tenant:tenant,p_order:r.id,p_status:r.status,p_tour:r.tour_id,p_held:r.held_at||null,p_reason:f.elements.reason.value});
     await go('orders',r.held_at&&state.status==='held'?{...state,status:''}:state)}
    catch(err){btn.disabled=false;f.querySelector('[role=alert]').textContent=explain(err)}
   };
   if(r.held_at)return norm([r.name,r.data.address,t?.name,t&&driver(t)].join(' '));
  }
  if((orders&&r.status==='cancelled'&&r.paid_cents==null)||(r.status==='active'&&!r.approved_at&&!r.tour_id&&(!orders||!r.data.source||r.data.source==='web'))){
   const act=r.status==='cancelled'?(r.archived_at?'restore':'archive'):'edit';
   const btn=document.createElement('button');btn.className='secondary';btn.type='button';
   btn.textContent={edit:'Modifier',archive:'Archiver',restore:'Restaurer'}[act];
   card.append(btn);
   if(act==='edit'&&orders){
    btn.dataset.correct=r.id;btn.textContent='Modifier la commande';
    btn.onclick=()=>correctOrder(btn,r,tenant,()=>go('orders',state));
   }else btn.onclick=async()=>{
    const data={previous:r.name,oldAddress:r.data.address};
    if(act==='edit'){
     data.name=prompt('Nom ou référence',r.name)?.trim();if(!data.name)return;

    }else if(!confirm(btn.textContent+' '+r.name+' ?'))return;
    btn.disabled=true;
    try{await db.rpc('platform_manage_record',{p_tenant:tenant,p_id:r.id,p_action:act,p_data:data});if(area.isConnected)await go(orders?'orders':'tours',state)}
    catch(err){notice(explain(err));btn.disabled=false}
   };
  }
  if(orders&&t)card.insertAdjacentHTML('afterbegin','<p class="badge">'+e(t.name)+' · '+e(driver(t))+'</p>');
  if(!orders){
   card.insertAdjacentHTML('beforeend','<button class="secondary" data-view>Voir les commandes</button>');
   card.insertAdjacentHTML('beforeend','<button class="secondary" data-balance>Bilan et règlements</button><button class="secondary" data-due>Voir les impayés</button>');
   for(const selector of ['[data-balance]','[data-due]'])card.querySelector(selector).onclick=()=>go('ledger',{tour:r.id,name:r.name,due:selector==='[data-due]'});
   card.querySelector('[data-view]').onclick=()=>go('orders',{route:r.id});
   const stops=records.filter(o=>o.kind==='order'&&o.tour_id===r.id&&o.status==='assigned'&&!o.held_at).sort((a,b)=>(a.route_position||Infinity)-(b.route_position||Infinity));
   const close=card.querySelector('[data-close]');
   const trip=tripPanel(card,tenant,r,null,premium?stops:null,()=>go('tours',state),!!close);
   if(close)close.onclick=()=>{trip.open=true;trip.scrollIntoView({block:'center'})};
  }else if(bulk&&['active','assigned'].includes(r.status)){
   card.insertAdjacentHTML('afterbegin','<label class="check" hidden><input type="checkbox" data-pick> Sélectionner '+e(r.name)+'</label>');
   const input=card.querySelector('[data-pick]');picks.push({r,input,card});input.onchange=sync;
  }
  return norm([r.name,r.data.address,t?.name,t&&driver(t)].join(' '));
 });
 const visible=()=>picks.filter(x=>!x.card.hidden);
 const selected=()=>visible().filter(x=>x.input.checked);
 function sync(){
  if(!bulk)return;
  const count=selected().length,total=visible().length,all=get('[data-all]'),apply=get('[data-apply]');
  all.checked=count>0&&count===total;all.indeterminate=count>0&&count<total;all.disabled=!total||total>100;
  apply.disabled=!count||count>100||!get('[data-target]').value;
  apply.textContent='Affecter la sélection ('+count+')';
 }
 if(bulk){
  bulk.ontoggle=()=>{for(const {input} of picks)input.parentElement.hidden=!bulk.open;};
  get('[data-all]').onchange=ev=>{visible().forEach(x=>x.input.checked=ev.target.checked);sync();};
  get('[data-target]').onchange=sync;
  get('[data-apply]').onclick=async ev=>{
   const target=byId.get(get('[data-target]').value),batch=selected().map(x=>x.r).filter(r=>r.tour_id!==target?.id);
   if(!target||!batch.length)return notice('Ces commandes sont déjà affectées à cette tournée.');
   const moved=batch.filter(r=>r.tour_id).length;
   if(!confirm('Affecter '+batch.length+' commande(s) à '+target.name+' avec '+driver(target)+' ? '+moved+' changeront de tournée.'))return;
   const button=ev.currentTarget;button.disabled=true;
   try{
    await db.rpc('platform_dispatch_batch',{p_tenant:tenant,p_tour:target.id,p_orders:batch.map(r=>({id:r.id,previous:r.tour_id||null}))});
    if(area.isConnected){notice('Affectation enregistrée.');await go('orders',state);}
   }catch(err){notice(err.message);sync();}
  };
 }
 search.value=state.query||'';status.value=state.status||'';if(route)route.value=state.route||'';
 if(orders&&result){
  const current=state.page||0,total=result.total;
  const output=get('[data-results]');output.tabIndex=-1;
  output.textContent=total?((current*25+1)+' – '+(current*25+entries.length)+' sur '+total+' commandes'):'Aucune commande pour ces filtres.';
  for(const button of quick.children){
   const key=button.dataset.filter;
   button.setAttribute('aria-pressed',String(key===status.value));
   button.textContent=(statuses[key]||'Toutes')+' · '+result.counts[key||'total'];
   button.onclick=()=>{status.value=key;requestPage(0,'[data-filter="'+key+'"]')};
  }
  let timer;
  const requestPage=(page,focus,delay=0)=>{
   clearTimeout(timer);
   cancelPending();
   const next={...state,page,query:search.value,status:status.value,route:route.value};
   output.textContent='Recherche en cours…';
   for(const c of cards)c.inert=true;
   if(bulk)bulk.inert=true;
   const nav=get('.order-pages');if(nav)nav.inert=true;
   panel.setAttribute('aria-busy','true');
   timer=setTimeout(async()=>{
    if(!panel.isConnected)return;
    try{await fetchBoard(next,focus)}
    catch{
     if(!panel.isConnected)return;
     panel.removeAttribute('aria-busy');
     output.textContent='Chargement interrompu. ';
     const retry=document.createElement('button');retry.textContent='Réessayer';retry.onclick=()=>requestPage(page,focus);output.append(retry);
    }
   },delay);
  };
  search.maxLength=250;
  search.oninput=()=>requestPage(0,null,320);
  status.onchange=()=>requestPage(0,'[data-status]');
  route.onchange=()=>requestPage(0,'[data-route]');
  if(total>25){
   const nav=document.createElement('div');nav.className='order-pages';
   nav.innerHTML='<button class="secondary" type="button">Précédent</button><span>'+(current+1)+' / '+Math.ceil(total/25)+'</span><button class="secondary" type="button">Suivant</button>';
   const [prev,next]=nav.querySelectorAll('button');
   prev.disabled=!current;next.disabled=(current+1)*25>=total;
   prev.onclick=()=>requestPage(current-1,'[data-results]');next.onclick=()=>requestPage(current+1,'[data-results]');
   panel.append(nav);
  }
  sync();return;
 }
 function update(){
  const q=norm(search.value),s=status.value;
  Object.assign(state,{query:search.value,status:s,route:route?.value||''});
  const matches=matchesOperation;
  const relevant=(r,i)=>texts[i].includes(q)&&(!route?.value||r.tour_id===route.value);
  for(const button of quick.children){
   const key=button.dataset.filter;
   button.setAttribute('aria-pressed',String(key===s));
   button.textContent=(statuses[key]||'Toutes')+' · '+entries.filter((r,i)=>relevant(r,i)&&matches(r,key)).length;
  }
  let count=0;
  entries.forEach((r,i)=>{
   cards[i].hidden=!(matches(r,s)&&relevant(r,i));
   if(!cards[i].hidden)count++;
  });
  get('[data-results]').textContent=count+' / '+entries.length+(orders?' commandes':' tournées');
  picks.forEach(x=>x.input.checked=false);sync();
 }
 search.oninput=status.onchange=update;if(route)route.onchange=update;update();
}

function profitability(panel,rows){
 if(!rows.length){panel.innerHTML='<h2>Rentabilité</h2><p>Aucune vente sur cette période.</p>';return;}
 panel.innerHTML=`<h2>Rentabilité</h2><p>Marge brute avant les charges de l’entreprise. Les coûts sont ceux enregistrés lors des ventes.</p>
 <div class="owner-tools"><label>Regrouper par<select data-group><option value="product">Produit</option><option value="driver">Livreur</option><option value="tour">Tournée</option></select></label>
 <label>Trier par<select data-sort><option value="margin">Marge la plus élevée</option><option value="loss">Marge la plus faible</option><option value="revenue">Chiffre d’affaires</option><option value="missing">Coûts manquants</option></select></label></div>
 <label>Rechercher<input type="search" placeholder="Nom ou référence"></label>
 <div data-breakdown aria-live="polite"></div>`;
 const group=panel.querySelector('[data-group]'),sort=panel.querySelector('[data-sort]'),query=panel.querySelector('input'),out=panel.querySelector('[data-breakdown]');
 const fold=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const money=v=>v==null?'Inconnu':euros(v);
 const number=v=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:3});
 function render(){
  const key=sort.value,term=fold(query.value);
  const items=rows.filter(x=>x.category===group.value&&fold(x.name+' '+(x.id||'').slice(0,8)).includes(term));
  items.sort((a,b)=>{
   if(key==='revenue'||key==='missing')return b[key]-a[key];
   if(a.margin==null||b.margin==null)return Number(a.margin==null)-Number(b.margin==null);
   return key==='loss'?a.margin-b.margin:b.margin-a.margin;
  });
  out.innerHTML=items.map(x=>{
   const rate=x.revenue>0&&x.margin!=null?' · '+number(Math.round(1000*x.margin/x.revenue)/10)+' % du CA':'';
   const detail=x.category==='product'?number(x.qty)+' '+e(x.unit):x.direct?number(x.direct)+' vente(s) directe(s)':number(x.deliveries)+' livraison(s)';
   const date=x.started?' · '+new Date(x.started).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}):'';
   return `<article class="profit-row"><div><strong>${e(x.name)}</strong><small>${detail}${date}${x.id?' · #'+e(x.id.slice(0,8)):''}</small></div>
   <div>CA ${euros(x.revenue)}<small>Coût · ${money(x.cost)}</small></div>
   <div><strong>${x.margin==null?'Marge inconnue':(x.margin<0?'Perte brute '+euros(-x.margin):'Marge brute '+euros(x.margin))}</strong><small>${x.missing?number(x.missing)+' ligne(s) sans coût':rate.slice(3)}</small></div></article>`;
  }).join('')||'<p>Aucun résultat.</p>';
 }
 group.onchange=()=>{query.value='';render();};sort.onchange=query.oninput=render;render();
}

function driverBoard(box,orders,allowed,refresh){
 let board=box.querySelector('.driver-board');
 if(!board){
  board=document.createElement('section');board.className='panel driver-board';
  board.innerHTML=`<h2>Ma tournée</h2><p data-mode></p><div data-count></div>
   <div class="owner-tools"><label>Rechercher<input type="search" placeholder="Nom ou adresse"></label>
   <label>Afficher<select><option value="">Tous les arrêts</option><option value="road">En livraison</option><option value="ready">Prêts au départ</option><option value="wait">Accord attendu</option><option value="sent">Remises signalées</option></select></label></div>
   <p data-sync></p><button class="secondary" data-retry>Actualiser</button>
   <div data-stops></div>`;
  box.querySelector('h1').after(board);
  board.querySelector('[data-retry]').onclick=()=>void refresh();
 }
 const filter=board.querySelector('select'),search=board.querySelector('input'),stops=board.querySelector('[data-stops]');
 const names={road:'En livraison',ready:'Prêt au départ',wait:'Accord attendu',sent:'Remise signalée'};
 const cards=[...box.querySelectorAll('.thread')];
 const counts={road:0,ready:0,wait:0,sent:0};
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const steps=orders.map((o,i)=>{
  const stage=o.handoff?'sent':o.status==='in_delivery'?'road':o.approved?'ready':'wait';
  counts[stage]++;
  const card=cards[i];
  const heading=card.querySelector('h2');
  let back=card.querySelector('[data-back]');
  if(!back){
   back=document.createElement('button');back.className='secondary';back.dataset.back='';back.textContent='↑ Retour aux arrêts';
   back.onclick=()=>board.scrollIntoView({block:'start'});card.append(back);
  }
  heading.tabIndex=-1;
  return {stage,card,o};
 });
 board.querySelector('[data-mode]').textContent=allowed?'Départ et signalement de remise autorisés':'Consultation et discussion uniquement';
 board.querySelector('[data-count]').textContent=Object.entries(counts).map(([k,v])=>names[k]+' · '+v).join('   /   ');
 board.querySelector('[data-sync]').textContent='Mis à jour à '+new Date().toLocaleTimeString('fr-FR')+' · toutes les 6 s à l’écran';
 function draw(){
  const term=norm(search.value);
  const items=steps.filter(({stage,o})=>(!filter.value||stage===filter.value)&&norm(o.name+' '+(o.address||'')).includes(term));
  const html=items.map(({o,stage})=>'<button class="secondary" data-stop="'+e(o.id)+'"><strong>'+e(o.name)+' · '+names[stage]+'</strong><span>'+e(o.address||'Adresse indisponible')+'</span></button>').join('')||'<p>Aucun arrêt pour cette sélection.</p>';
  if(stops.dataset.current!==html){
   stops.innerHTML=html;stops.dataset.current=html;
   stops.querySelectorAll('[data-stop]').forEach(button=>button.onclick=()=>{
    const target=steps.find(x=>x.o.id===button.dataset.stop).card;
    target.scrollIntoView({block:'start'});target.querySelector('h2').focus({preventScroll:true});
   });
  }
  for(const step of steps)step.card.hidden=!items.includes(step)&&!step.card.contains(activeGPS?.button||null);
 }
 search.oninput=filter.onchange=draw;draw();
}
function trackDispatch(panel,records,tenant,refresh,signal){
 const region=document.createElement('div');region.className='dispatch-live';
 region.innerHTML='<small data-live></small><div data-changes role="status"></div><button hidden class="secondary">Actualiser les fiches</button>';
 panel.querySelector('h2').after(region);
 const stamp=region.querySelector('[data-live]'),changes=region.querySelector('[data-changes]'),button=region.querySelector('button');
 const tracked=r=>r.kind==='order'&&['assigned','in_delivery','active'].includes(r.status);
 const old=new Map(records.filter(tracked).map(r=>[r.id,r]));
 const status=r=>r.held_at?'En pause':r.handoff_at?'Remise signalée':r.status==='in_delivery'?'En livraison':r.status==='assigned'?'Affectée':'Non affectée';
 const signature=r=>[r.status,r.held_at,r.handoff_at,r.tour_id,r.approved_at].join('|');
 let pending=false;
 button.onclick=()=>{if(panel.querySelector('textarea:not([disabled])')&&[...panel.querySelectorAll('textarea')].some(t=>t.value.trim())&&!confirm('Actualiser et abandonner les messages non envoyés ?'))return;void refresh();};
 stamp.textContent='Suivi des commandes · toutes les 6 s à l’écran';
 async function tick(){
  if(!panel.isConnected){clearInterval(timer);return;}
  if(pending||document.hidden)return;
  pending=true;
  try{
   if(signal){
    const changed=await db.rpc('platform_order_signal',{p_tenant:tenant})!==signal;
    if(!panel.isConnected)return;
    stamp.textContent='Dernière vérification à '+new Date().toLocaleTimeString('fr-FR');
    const text=changed?'Les commandes ont changé. Actualisez pour voir la dernière version.':'';
    if(changes.textContent!==text)changes.textContent=text;
    button.hidden=!changed;
    return;
   }
   const rows=await db.liveOrders(tenant);
   if(!panel.isConnected)return;
   const now=new Map(rows.map(r=>[r.id,r]));
   const delta=rows.filter(r=>!old.has(r.id)||signature(old.get(r.id))!==signature(r)).map(r=>r.name+' · '+status(r));
   for(const [id,r] of old)if(!now.has(id))delta.push(r.name+' · Sortie des commandes en cours');
   stamp.textContent='Dernière vérification à '+new Date().toLocaleTimeString('fr-FR');
   const summary=delta.join(' • ');
   if(changes.textContent!==summary)changes.textContent=summary;
   button.hidden=!delta.length;
  }catch{stamp.textContent='Suivi interrompu · nouvelle tentative automatique';button.hidden=false;}
  finally{pending=false;}
 }
 const timer=setInterval(tick,6000);
}

function customerProgress(card,o,refresh){
 let header=card.querySelector('.customer-progress');
 if(!header){
  card.classList.add('customer-thread');
  card.querySelector('h2').textContent='Ma commande';
  card.querySelector('p').remove();
  header=document.createElement('div');header.className='customer-progress';
  header.innerHTML=`<div data-stage aria-live="polite"></div><ol aria-label="Suivi de la commande"></ol>
   <div data-basket></div><div class="sync-line"><small data-sync></small><button type="button" class="secondary">Actualiser</button></div>
   <h3>Discussion</h3><small>Les messages sont partagés avec le commerce et le livreur.</small>`;
  card.querySelector('h2').after(header);
  header.querySelector('button').onclick=()=>void refresh();
  const field=card.querySelector('textarea');field.parentElement.firstChild.textContent='Votre message';field.placeholder='Écrire à l’équipe…';field.rows=2;
 }
 const current=o.handoff?3:o.status==='in_delivery'?2:o.status==='assigned'&&o.approved?1:0;
 const stage=o.held?'Commande en pause.':o.handoff?'Remise signalée par le livreur. Le commerce doit encore la valider.':o.status==='in_delivery'?'Votre commande est en route.':!o.approved?'Commande reçue. Le commerce doit encore enregistrer votre accord.':o.status==='assigned'?'Livreur affecté. Départ en attente.':'Accord enregistré. Recherche d’un livreur.';
 const status=header.querySelector('[data-stage]');
 if(status.textContent!==stage){
  status.textContent=stage;
  header.querySelector('ol').innerHTML=['Reçue','Affectée','En route','Remise signalée'].map((name,i)=>'<li '+(i===current?'aria-current="step"':i<current?'class="passed"':'')+'>'+name+'</li>').join('');
 }
 const basket=header.querySelector('[data-basket]'),key=JSON.stringify([o.lines,o.total]);
 if(basket.dataset.key!==key){
  basket.dataset.key=key;
  basket.innerHTML=(o.lines?.length?'<details><summary>Articles ('+o.lines.length+')</summary>'+o.lines.map(l=>'<div class="item-line"><span>'+e(l.name)+' · '+e(l.qty)+' '+e(l.unit)+'</span><strong>'+euros(l.amount)+'</strong></div>').join('')+'</details>':'')+(o.total==null?'':'<div class="item-line"><strong>Total de la commande</strong><strong>'+euros(o.total)+'</strong></div>');
 }
 header.querySelector('[data-sync]').textContent='Mis à jour à '+new Date().toLocaleTimeString('fr-FR');
}

function shopAdmin(area,tenant,notice){
 const url=location.origin+location.pathname+'?boutique='+encodeURIComponent(tenant.slug);
 area.insertAdjacentHTML('afterbegin',`<section class="panel shop-access"><h2>Boutique publique</h2>
 <label>Lien à partager<input readonly value="${e(url)}"></label>
 <div class="actions"><button type="button" data-share-shop hidden>Partager</button><button type="button" class="secondary" data-copy>Copier le lien</button><a href="${e(url)}" target="_blank" rel="noopener noreferrer">Voir la boutique ↗</a></div>
 <label class="check"><input type="checkbox" data-enable> Accepter les commandes depuis la boutique</label>
 <small>Les demandes apparaissent dans Commandes, en attente d’accord. Aucun paiement en ligne ni réservation de stock. Le panier indique les prix même si le catalogue les masque.</small></section>`);
 const box=area.querySelector('.shop-access'),enabled=box.querySelector('[data-enable]');
 loyaltySettings(box,tenant,notice);
 enabled.checked=tenant.web_orders===true;
 const share=box.querySelector('[data-share-shop]'),copy=box.querySelector('[data-copy]'),link=box.querySelector('input[readonly]');
 const message=document.createElement('small');message.setAttribute('role','status');copy.parentNode.after(message);
 link.onclick=()=>link.select();
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);message.textContent='Lien de la boutique copié.';}catch{link.focus();link.select();message.textContent='Lien sélectionné. Utilisez Copier dans le menu de votre appareil.';}};
 if(typeof navigator.share==='function'){
  share.hidden=false;
  share.onclick=async()=>{try{await navigator.share({title:tenant.name,url});}catch(err){if(err.name!=='AbortError')message.textContent='Partage indisponible. Utilisez Copier le lien.';}};
 }
 enabled.onchange=async()=>{
  const value=enabled.checked;enabled.disabled=true;
  try{await db.rpc('platform_shop_switch',{p_tenant:tenant.id,p_enabled:value});tenant.web_orders=value;notice(value?'Commandes en ligne activées.':'Commandes en ligne désactivées.');}
  catch(err){enabled.checked=!value;notice(err.message);}finally{enabled.disabled=false;}
 };
}
async function publicStore(host,slug,notice){
 document.body.classList.add('public-store');
 host.textContent='Chargement de la boutique…';
 const shop=await db.rpc('platform_store',{p_slug:slug});
 if(!shop){host.textContent='Cette boutique est indisponible.';return;}
 document.title=shop.settings?.brandName||shop.name;
 shop.products.forEach(db.withMedia);
 host.innerHTML=storefront(shop.name,shop.products,shop.settings,shop.sections);
 wireStorefront(host);
 const customer=customerArea(host,slug,notice);
 if(!shop.ordering)return;
 const products=new Map(shop.products.map(p=>[p.id,p])),cart=new Map();
 host.insertAdjacentHTML('beforeend',`<button class="basket-bar" hidden>Voir le panier</button>
 <dialog class="web-cart" aria-labelledby="cart-title"><form><div class="section-heading"><h2 id="cart-title">Mon panier</h2><button class="secondary" type="button" data-close-cart>Fermer</button></div>
 <div data-items></div><strong data-total></strong><div data-account-info></div>
 <label>Nom ou pseudo<input name="customer" required maxlength="100" autocomplete="name"></label>
 <label>Téléphone pour la livraison (facultatif)<input name="phone" type="tel" autocomplete="tel" maxlength="32" inputmode="tel"></label>
 <small>Pour vous joindre pendant la livraison. Le numéro est supprimé à la livraison ou à l’annulation.</small>
 <label>Adresse de livraison<textarea name="address" required minlength="4" maxlength="250" autocomplete="street-address" placeholder="Rue, code postal et ville"></textarea></label>
 <small>Le commerce confirmera la disponibilité et la livraison par message. Aucun paiement en ligne. Conservez votre lien de suivi après l’envoi.</small>
 <p role="alert"></p><button type="submit">Envoyer la commande</button></form></dialog>`);
 const bar=host.querySelector('.basket-bar'),dialog=host.querySelector('.web-cart'),form=dialog.querySelector('form');
 const alert=form.querySelector('[role=alert]'),submit=form.querySelector('[type=submit]');
 const token=crypto.randomUUID()+crypto.randomUUID();
 const max=p=>Math.round(Number(p.quantity)*1000);
 const total=()=>[...cart].reduce((n,[id,q])=>n+Math.round(products.get(id).price*q/1000),0);
 function update(){
  const price=euros(total());
  bar.hidden=!cart.size;bar.textContent='Mon panier · '+cart.size+' réf. · '+price;
  form.querySelector('[data-total]').textContent='Total · '+price;
  host.querySelectorAll('[data-buy]').forEach(btn=>{
   const p=products.get(btn.dataset.buy),qty=cart.get(p.id)||0;
   btn.setAttribute('aria-label',(qty?'Ajouter encore · ':'Ajouter · ')+p.name+(qty?' · '+qty/1000+' dans le panier':''));
   btn.disabled=qty>=max(p)||(!qty&&cart.size>=50);
   btn.textContent=qty?'Ajouté · '+(qty/1000).toLocaleString('fr-FR')+' '+p.unit:'Ajouter';
  });
 }
 host.querySelectorAll('.shop-product').forEach(card=>{
  const p=products.get(card.dataset.productId);if(!p)return;
  if(p.sold_out||max(p)<=0){
   const label=document.createElement('span');label.className='shop-empty';label.textContent='Épuisé';card.append(label);return;
  }
  const btn=document.createElement('button');btn.dataset.buy=p.id;
  btn.onclick=()=>{cart.set(p.id,Math.min(max(p),(cart.get(p.id)||0)+1000));update();};
  card.append(btn);
 });
 bar.setAttribute('aria-live','polite');update();
 function draw(){
  form.querySelector('[data-items]').innerHTML=[...cart].map(([id,q])=>{
   const p=products.get(id);
   return `<div class="basket-line"><label>${e(p.name)} · ${euros(p.price)} / ${e(p.unit)}
   <input type="number" inputmode="decimal" min="${p.price>0?Math.ceil(500/p.price)/1000:0.001}" step="0.001" max="${Number(p.quantity)}" required data-qty="${e(id)}" value="${q/1000}"></label>
   <div class="qty-tools"><button type="button" class="secondary" aria-label="Diminuer ${e(p.name)}" data-delta="-1">−</button><button type="button" class="secondary" aria-label="Augmenter ${e(p.name)}" data-delta="1">+</button></div>
   <button type="button" class="secondary" data-remove="${e(id)}" aria-label="Retirer ${e(p.name)}">Retirer</button><strong data-subtotal>${euros(Math.round(p.price*q/1000))}</strong></div>`;
  }).join('');
  form.querySelectorAll('[data-qty]').forEach(input=>input.oninput=()=>{
   const line=input.closest('.basket-line'),p=products.get(input.dataset.qty);
   if(input.validity.valid){const q=Math.round(input.valueAsNumber*1000);cart.set(p.id,q);update();line.querySelector('[data-subtotal]').textContent=euros(Math.round(p.price*q/1000));}
   else line.querySelector('[data-subtotal]').textContent='—';
  });
  form.querySelectorAll('[data-delta]').forEach(b=>b.onclick=()=>{
   const input=b.closest('.basket-line').querySelector('input');
   if(b.dataset.delta==='-1'&&input.valueAsNumber<=1){input.closest('.basket-line').querySelector('[data-remove]').click();return;}
   input.value=Math.min(Number(input.max),Math.max(Number(b.dataset.delta)<0?1:Number(input.min),Math.round(((input.valueAsNumber||0)+Number(b.dataset.delta))*1000)/1000));
   input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  form.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{
   cart.delete(btn.dataset.remove);draw();if(!cart.size)dialog.close();
  });
  update();
 }
 bar.onclick=()=>{draw();customer.checkoutInfo();dialog.showModal();};
 form.querySelector('[data-close-cart]').onclick=()=>dialog.close();
 dialog.oncancel=ev=>{if(submit.disabled)ev.preventDefault();};
 form.onsubmit=async ev=>{
  ev.preventDefault();if(submit.disabled||!cart.size)return;
  const data=new FormData(form);
  const items=[...cart].map(([id,q])=>({id,qty:q/1000,price:products.get(id).price})).sort((a,b)=>a.id.localeCompare(b.id));
  const controls=form.querySelectorAll('button,input,textarea');
  controls.forEach(c=>c.disabled=true);alert.textContent='Envoi en cours…';
  try{
   await customer.submit({p_slug:slug,p_name:data.get('customer').trim(),p_address:data.get('address').trim(),p_items:items,p_token:token},data);
   const url=location.origin+location.pathname+'#suivi='+token;
   dialog.close();
   host.innerHTML=`<section class="panel shop-access"><h1>Commande reçue</h1><p>${euros(total())} · En attente de confirmation par le commerce.</p>
   <p>Conservez ce lien privé pour échanger avec le commerce et suivre la livraison pendant 24 h. Toute personne disposant du lien peut consulter le suivi.</p>
   <label>Lien privé<input readonly value="${e(url)}"></label><button class="secondary">Copier le lien</button>
   <p><a href="${e(url)}">Suivre ma commande et écrire au commerce →</a></p></section>`;
   host.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(url);notice('Lien copié.');}catch{host.querySelector('input').select();}};
  }catch(err){alert.textContent=err.status?err.message:'Envoi non confirmé. Réessayez sans modifier votre panier.';controls.forEach(c=>c.disabled=false);}
 };
 update();
}

function loyaltySettings(box,tenant,notice){
 box.insertAdjacentHTML('beforeend',`<details class="rewards"><summary>Fidélité et parrainage</summary>
 <p>Points par commande livrée d’un montant positif. Zéro désactive le gain concerné. Les points déjà acquis restent disponibles.</p>
 <form><label>Points client<input name="buyer" type="number" min="0" max="1000" required value="${Number(tenant.buyer_points||0)}"></label>
 <label>Points parrain<input name="sponsor" type="number" min="0" max="1000" required value="${Number(tenant.sponsor_points||0)}"></label>
 <button>Enregistrer les points</button></form></details>`);
 const form=box.querySelector('.rewards form');
 form.onsubmit=async ev=>{
  ev.preventDefault();const button=form.querySelector('button');if(button.disabled)return;
  button.disabled=true;
  try{
   await db.rpc('platform_rewards',{p_tenant:tenant.id,p_buyer:form.elements.buyer.valueAsNumber,p_sponsor:form.elements.sponsor.valueAsNumber});
   notice('Règles enregistrées pour les prochaines livraisons.');
  }catch(err){notice(err.message);}finally{button.disabled=false;}
 };
}
function customerArea(host,slug,notice){
 const url=location.origin+location.pathname+'?boutique='+encodeURIComponent(slug);
 const ref=new URLSearchParams(location.search).get('parrain');
 host.insertAdjacentHTML('afterbegin','<details class="panel customer-account"><summary>Mon compte · Commandes et fidélité</summary><div data-account></div></details>');
 const panel=host.querySelector('.customer-account'),box=panel.querySelector('[data-account]');
 panel.open=!!ref;
 let account=null,page=0,working=false;
 const checkoutInfo=()=>{
  const target=host.querySelector('[data-account-info]');if(!target)return;
  target.textContent=account?'Commande liée à votre compte.':'Mode invité · Connectez-vous avant l’envoi pour retrouver la commande dans votre historique.';
  if(ref&&account?.eligible&&account.sponsor>0&&!account.linked){
   target.insertAdjacentHTML('beforeend','<label class="check"><input type="checkbox" name="useRef"> Accepter ce parrainage. Mon parrain gagnera des points à chaque livraison éligible.</label>');
  }
 };
 function signIn(){
  box.innerHTML=`<p>${ref?'Lien de parrainage reçu. Connectez-vous avant votre première commande. ':''}Compte Tourneo · Historique et points propres à cette boutique. La connexion reste active sur cette page.</p>
   <form><label>Pseudo ou e-mail<input name="email" autocomplete="username" type="text" autocapitalize="none" spellcheck="false" required></label>
   <label>Mot de passe<input name="password" type="password" autocomplete="current-password" required></label>
   <small>Un pseudo suffit. Sans coordonnées, le mot de passe oublié ne peut pas être récupéré.</small><button>Se connecter</button><button class="secondary" value="signup">Créer mon compte</button></form><p role="status"></p>`;
  const form=box.querySelector('form'),status=box.querySelector('[role=status]');
  form.onsubmit=async ev=>{
   ev.preventDefault();if(working)return;
   working=true;status.textContent='Connexion…';
   try{
    if(await db.authenticate(form,ev.submitter?.value==='signup',status))await load('read',0);
   }catch(err){db.logout();status.textContent=err.message;}finally{working=false;}
  };
  checkoutInfo();
 }
 async function load(action,next){
  account=await db.rpc('platform_customer',{p_slug:slug,p_action:action,p_page:next});page=next;
  const labels={active:'En attente',assigned:'Affectée',in_delivery:'En livraison',delivered:'Livrée',cancelled:'Annulée'};
  const link=account.code?url+'&parrain='+encodeURIComponent(account.code):'';
  box.innerHTML=`<div class="actions"><button data-act="read" class="secondary">Actualiser</button><button data-act="logout" class="secondary">Déconnexion</button></div>
   ${account.debt?'<div class="client-balance"><strong>Mon encours · '+euros(account.debt.balance)+'</strong><br>'+(account.debt.ceiling==null?'Sans plafond':'Plafond '+euros(account.debt.ceiling))+'</div>':''}
   <h2>${account.points} point(s)</h2><p>${account.buyer?account.buyer+' point(s) par commande livrée d’un montant positif.':'Gain de points client désactivé.'}</p>
   ${account.linked?'<p>Votre parrainage est enregistré.</p>':''}
   ${account.sponsor||link?`<h3>Parrainage · ${account.referrals} filleul(s)</h3><p>${account.sponsor?account.sponsor+' point(s) à chaque livraison éligible de vos filleuls.':'Programme en pause.'}</p>
   ${link?`<label>Lien personnel<input readonly value="${e(link)}"></label><div class="actions"><button data-act="copy">Copier</button><button data-act="revoke" class="secondary">Révoquer le lien</button></div>`:'<button data-act="generate">Générer mon lien</button>'}`:''}
   <h3>Mes commandes</h3>${account.orders.slice(0,10).map(o=>`<details><summary>${new Date(o.created_at).toLocaleDateString('fr-FR')} · ${e(labels[o.status]||o.status)} · ${euros(o.total_cents)}</summary>
    <small>Référence ${e(o.id.slice(0,8))}${o.earned!=null?' · +'+o.earned+' point(s)':''}</small>
    ${(o.lines||[]).map(l=>'<p>'+e(l.name)+' · '+e(l.qty)+' '+e(l.unit)+' · '+euros(l.amount)+'</p>').join('')}</details>`).join('')||'<p>Aucune commande liée à votre compte ici.</p>'}
   <div class="actions">${page?'<button data-act="prev">Précédent</button>':''}${account.orders.length>10?'<button data-act="next">Suivant</button>':''}</div>`;
  if(account.debt)debtClient(box.querySelector('.client-balance'),slug,notice);
  checkoutInfo();
  box.querySelectorAll('[data-act]').forEach(btn=>btn.onclick=async()=>{
   if(working)return;
   const act=btn.dataset.act;
   if(act==='logout'){db.logout();account=null;signIn();return;}
   if(act==='copy'){try{await navigator.clipboard.writeText(link);notice('Lien copié.');}catch{box.querySelector('input').select();}return;}
   if(act==='revoke'&&!confirm('Désactiver ce lien pour les nouveaux filleuls ? Les parrainages existants sont conservés.'))return;
   working=true;
   try{await load(['prev','next'].includes(act)?'read':act,page+(act==='prev'?-1:act==='next'?1:0));}
   catch(err){notice(err.message);}finally{working=false;}
  });
 }
 signIn();
 return {checkoutInfo,submit(args,f){
  if(working)throw Error('Patientez pendant la connexion.');
  const phone=String(f.get('phone')||'').trim();
  if(phone)return db.rpc('platform_phone_checkout',{...args,p_phone:phone,p_account:!!account,p_ref:account&&f.has('useRef')?ref:null});
  return account?db.rpc('platform_customer_checkout',{...args,p_ref:f.has('useRef')?ref:null}):db.rpc('platform_checkout',args);
 }};
}

// Encours commerciaux. Accès réservé aux administrateurs de l’entreprise.
async function debtorPanel(area,tenant,notice){
 const call=(p_action,p_data={})=>db.rpc('platform_debtors',{p_tenant:tenant,p_action,p_data});
 const cents=value=>Math.round(Number(value)*100);
 const date=value=>new Date(value).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
 const money=(name,label,value='',optional=false)=>`<label>${label}<input type="number" inputmode="decimal" step="0.01" min="${name==='amount'&&value===''?'0.01':'0'}" max="999999999.99" name="${name}" value="${value}" ${optional?'placeholder="Sans plafond"':'required'}></label>`;
 const cap=value=>money('ceiling','Plafond (€)',value==null?'':value/100,true);
 const add=money('amount','Montant (€)');
 const titles={opening:'Solde initial',supply:'Marchandise fournie',payment:'Règlement',correction:'Correction',order:'Commande à crédit',receipt:'Règlement commande'};
 let selected=null,term='',sequence=0,saving=false;
 area.innerHTML='<section class="panel debt-panel" aria-label="Collaborateurs"></section>';
 const box=area.firstElementChild;
 function error(err){notice(err.message||'Chargement impossible.');}
 function bind(){
  box.querySelectorAll('form').forEach(form=>form.onsubmit=async ev=>{
   ev.preventDefault();if(saving)return;
   const data=Object.fromEntries(new FormData(form)), action=form.dataset.action;
   if(action!=='create'){data.id=selected;data.revision=Number(form.dataset.rev);}
   if('ceiling' in data)data.ceiling=data.ceiling===''?null:cents(data.ceiling);
   if('amount' in data)data.amount=cents(data.amount);
   if(action==='correction')data.amount*=Number(data.direction);
   if(action==='payment'&&!data.order)delete data.order;
   if(action==='supply'){
    const option=form.elements.product.selectedOptions[0];
    data.price=Number(option.dataset.price);
    if(!confirm('Retirer '+data.qty+' unité(s) du stock central et ajouter '+euros(Math.round(data.qty*data.price))+' à cet encours ?'))return;
   }
   if(action==='link')data.email=db.identifier(data.email);
   if(action==='link'&&!confirm('Donner à '+data.email+' la consultation de ce solde et du plafond ? Les nouvelles livraisons à crédit seront rattachées à cette fiche.'))return;
   if(action==='unlink'&&!confirm('Retirer l’accès au solde et arrêter le rattachement des futures livraisons ? Les dettes existantes seront conservées.'))return;
   if(['payment','correction'].includes(action)&&!confirm((action==='payment'?'Enregistrer le règlement de ':'Appliquer la correction de ')+euros(data.amount)+' ?'))return;
   saving=true;
   const submit=form.querySelector('button');submit.disabled=true;
   const before=sequence;
   try{
    const id=await call(action,data);
    if(before===sequence&&box.isConnected){notice('Enregistré.');await render(id);}
   }catch(err){error(err)}finally{saving=false;submit.disabled=false;}
  });
 }
 async function render(id=null,page=0){
  const current=++sequence;
  selected=id;
  box.innerHTML='<p role="status">Chargement…</p>';
  try{
   if(!id){
    const people=await call('list');
    if(current!==sequence)return;
    box.innerHTML=`<h2>Collaborateurs</h2><div data-reviews aria-live="polite"></div>
    <div class="debt-total">Total à recevoir<strong>${euros(people.reduce((s,d)=>s+d.balance,0))}</strong>${people.filter(d=>d.balance>0).length} fiche(s) avec un solde</div>
    <details><summary>Créer une fiche</summary><form data-action="create">
    <label>Nom ou pseudo<input name="name" required maxlength="90"></label>${money('amount','Dette initiale (€)',0)}${cap()}
    <small>Plafond vide pour un encours libre, zéro pour bloquer tout nouveau crédit.</small><button>Créer la fiche</button></form></details>
    <label>Rechercher<input type="search" placeholder="Nom ou pseudo" value="${e(term)}"></label><div class="debt-list"></div>`;
    const filter=box.querySelector('[type=search]'),list=box.querySelector('.debt-list');
    filter.oninput=()=>{
     term=filter.value;
     list.innerHTML=people.filter(d=>d.name.toLowerCase().includes(term.trim().toLowerCase())).map(d=>
      `<button class="secondary debt-row" data-id="${e(d.id)}"><span>${e(d.name)}<small>${d.linked?'Compte lié':'Fiche indépendante'} · ${d.ceiling==null?'Sans plafond':'Plafond '+euros(d.ceiling)}</small></span><b>${euros(d.balance)} ›</b></button>`).join('')||'<p>Aucune fiche trouvée.</p>';
     list.querySelectorAll('button').forEach(b=>b.onclick=()=>render(b.dataset.id));
    };
    filter.oninput();bind();reviewQueue(box,tenant,id,render,notice);return;
   }
   const ratesCall=(p_action,p_data={})=>db.rpc('platform_tools',{p_tenant:tenant,p_id:id,p_action,p_data});
   const [d,products,rates]=await Promise.all([call('read',{id,page}),db.listProducts(tenant),ratesCall('rates')]);
   for(const p of products){p.base=p.price_cents;p.price_cents=rates[p.id]??p.base}
   if(current!==sequence)return;
   const form=(key,title,fields,submit)=>`<details><summary>${title}</summary><form data-action="${key}" data-rev="${d.revision}">${fields}<button>${submit}</button></form></details>`;
   const choices=products.filter(p=>p.quantity>0&&p.price_cents>0).map(p=>`<option value="${e(p.id)}" data-price="${p.price_cents}">${e(p.name)} · ${euros(p.price_cents)} / ${e(p.unit)} · stock ${p.quantity}</option>`).join('');
   box.innerHTML=`<div class="actions"><button class="secondary" data-back>‹ Collaborateurs</button><button class="secondary" data-refresh>Actualiser</button></div>
    <h2>${e(d.name)}</h2><div data-reviews aria-live="polite"></div><div class="debt-total">Reste à recevoir<strong>${euros(d.balance)}</strong>
    ${d.ceiling==null?'Sans plafond':'Disponible '+euros(d.ceiling-d.balance)+' sur '+euros(d.ceiling)}</div>
    <p>Hors commandes · ${euros(d.direct)}<br>Commandes impayées · ${euros(d.balance-d.direct)}</p>
    ${d.balance?form('payment','Enregistrer un règlement',`<label>À déduire de<select name="order">${d.direct?'<option value="">Hors commandes · '+euros(d.direct)+'</option>':''}${d.open.map(o=>'<option value="'+e(o.id)+'">'+date(o.at)+' · '+e(o.name)+' · '+euros(o.due)+' · '+e(o.id.slice(0,6))+'</option>').join('')}</select></label>${add}<label>Mode<select name="method"><option value="cash">Espèces</option><option value="card">Carte</option></select></label>`,'Enregistrer le règlement'):''}
    ${choices?form('supply','Confier de la marchandise',`<label>Stock central<select name="product">${choices}</select></label><label>Quantité<input type="number" name="qty" min="0.001" step="0.001" inputmode="decimal" required></label><output></output><small>Pour les fournitures directes uniquement. Ne ressaisissez pas une commande livrée.</small>`,'Confirmer la fourniture'):'<p>Aucun produit en stock avec un tarif positif.</p>'}
    ${form('ceiling','Plafond d’encours',cap(d.ceiling)+'<small>Laissez vide pour retirer la limite.</small>','Enregistrer le plafond')}
    ${d.email?form('unlink','Compte client lié',`<p>${e(d.email)}</p>`,'Dissocier le compte'):form('link','Lier un compte client','<label>Pseudo ou e-mail du client<input type="text" autocapitalize="none" spellcheck="false" name="email" required></label><small>Le client doit avoir ouvert son compte dans cette boutique. Seuls les impayés des prochaines livraisons du compte lié seront ajoutés. Aucun accès à l’équipe.</small>','Lier le compte')}
    ${form('correction','Corriger le solde hors commandes',`<label>Opération<select name="direction"><option value="-1">Diminuer</option><option value="1">Augmenter</option></select></label>${add}<label>Motif<input name="note" required minlength="3" maxlength="160"></label><small>Cette écriture conserve l’historique et ne modifie pas le stock.</small>`,'Appliquer la correction')}
    <h3>Historique</h3>${d.entries.slice(0,20).map(x=>`<div class="debt-row"><span>${titles[x.kind]||"Mouvement"}<small>${e(x.label)}${x.order_id?' · '+e(x.order_id.slice(0,6)):''}<br>${date(x.created_at)}</small></span><b class="${x.amount<0?'debt-paid':''}">${x.amount>0?'+':''}${euros(x.amount)}</b></div>`).join('')||'<p>Aucun mouvement.</p>'}
    <div class="actions"><button data-prev class="secondary" ${page?'':'hidden'}>Précédent</button><button data-next class="secondary" ${d.entries.length>20?'':'hidden'}>Suivant</button></div>`;
   reviewQueue(box,tenant,id,render,notice);
   box.querySelector('[data-back]').onclick=()=>render();
   box.querySelector('[data-refresh]').onclick=()=>render(id);
   box.querySelector('[data-prev]').onclick=()=>render(id,page-1);
   box.querySelector('[data-next]').onclick=()=>render(id,page+1);
   const supply=box.querySelector('[data-action=supply]');
   if(supply)supply.oninput=()=>supply.querySelector('output').textContent='À ajouter · '+euros(Math.round(Number(supply.elements.qty.value)*Number(supply.elements.product.selectedOptions[0].dataset.price)));
   bind();
   if(products.length){
    box.querySelector('.debt-total').insertAdjacentHTML('afterend',`<details data-rates><summary>Tarifs de fourniture</summary><form><label>Produit<select name="product">${products.map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+(rates[p.id]?' · personnalisé':'')+'</option>').join('')}</select></label><small></small><label>Tarif par unité (€)<input type="number" min=".01" max="9999999.99" step=".01" inputmode="decimal" name="price" placeholder="Tarif catalogue"></label><button>Enregistrer le tarif</button><span role="alert"></span></form></details>`);
    const f=box.querySelector('[data-rates] form'),sel=f.elements.product;
    sel.onchange=()=>{f.querySelector('small').textContent='Catalogue · '+euros(products.find(p=>p.id===sel.value).base)+' · Videz le champ pour rétablir ce prix.';f.elements.price.value=rates[sel.value]?rates[sel.value]/100:''};
    sel.onchange();
    f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button');b.disabled=true;
     try{await ratesCall('rate',{product:sel.value,revision:d.revision,cents:f.elements.price.value?cents(f.elements.price.value):null});await render(id);notice('Tarif enregistré.')}
     catch(ex){f.querySelector('[role=alert]').textContent=ex.message;b.disabled=false}
    };
   }
  }catch(err){if(current===sequence){box.innerHTML='<button>Retour aux collaborateurs</button>';box.firstChild.onclick=()=>render();error(err)}}
 }
 await render();
}

const debtDate=v=>new Date(v).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
const debtStates={pending:'En attente',accepted:'Validé',refused:'Refusé'};
const debtMoney=v=>Math.round(Number(v)*100);
const debtNear=d=>d.ceiling>0&&d.balance*5>=d.ceiling*4;
function debtPoll(root,fn,notice){
 let loading=false;
 const update=async()=>{
  if(!root.isConnected){clearInterval(timer);return}
  if(loading||document.hidden)return;
  loading=true;
  try{await fn()}catch(err){if(root.isConnected)notice(err.message)}finally{loading=false}
 };
 const timer=setInterval(update,20000);
 void update();
}
function debtAlerts(host,tenant,notice){
 const tab=host.querySelector('[data-tab=debtors]');
 if(!tab)return;
 const count=document.createElement('span');count.className='debt-count';count.hidden=true;tab.append(count);
 let previous,version=0;
 const update=async()=>{
  const n=++version;
  const data=await db.rpc('platform_debt_review',{p_tenant:tenant});
  if(!tab.isConnected||n!==version||!data?.pending)return;
  const total=data.pending.length+data.near.length;
  count.hidden=!total;count.textContent=String(total);
  const marker=data.pending.map(x=>x.id).concat(data.near.map(x=>x.id)).join(',');
  if(total&&previous!==undefined&&previous!==marker&&!host.querySelector('[data-reviews]'))notice('Collaborateurs · '+data.pending.length+' à traiter · '+data.near.length+' plafond(s) à surveiller');
  previous=marker;
  tab.debtData=data;
  host.querySelector('[data-reviews]')?.draw?.(data);
 };
 tab.refreshDebt=()=>update().catch(err=>notice(err.message));
 debtPoll(tab,update,notice);
}
function reviewQueue(box,tenant,id,render,notice){
 const tab=document.querySelector('[data-tab=debtors]');
 const queue=box.querySelector('[data-reviews]');
 if(!tab||!queue)return;
 let last='',busy=false;
 queue.draw=data=>{
  const hash=JSON.stringify(data);
  if(last===hash||busy)return;
  last=hash;
  const pending=data.pending.filter(x=>!id||x.person===id);
  const alerts=data.near.filter(x=>!id||x.id===id);
  const history=data.recent.filter(x=>x.person===id);
  queue.innerHTML=alerts.map(x=>`<p class="debt-warning">${e(x.name)} · ${x.balance>=x.ceiling?'Plafond atteint':'Plafond proche'} · ${euros(x.balance)} sur ${euros(x.ceiling)}</p>`).join('')+
   (pending.length?'<h3>À valider · '+pending.length+'</h3>':'')+
   pending.map(x=>`<article class="debt-ticket"><strong>${e(x.name)} · ${x.kind==='supply'?'Fourniture':'Encaissement'}</strong>
    <p>${e(x.label)} · ${euros(x.amount)}</p>
    ${x.kind==='collection'?'<p>Livreur · '+e(x.driver)+' · '+(x.method==='cash'?'Espèces':'Carte')+'<br>Dette antérieure · '+euros(x.prior)+'<br>Total reçu · '+euros(x.amount+x.prior)+'</p>':''}
    <small>${debtDate(x.created)}</small>
    <div class="actions"><button data-yes="1" data-req="${e(x.id)}">Valider</button><button class="secondary" data-yes="0" data-req="${e(x.id)}">Refuser</button></div></article>`).join('')+
    (history.length?'<details><summary>Décisions récentes</summary>'+history.map(x=>'<p>'+debtDate(x.decided_at)+' · '+debtStates[x.state]+' · '+e(x.label)+' · '+euros(x.amount+x.prior)+'</p>').join('')+'</details>':'');
  queue.querySelectorAll('[data-req]').forEach(btn=>btn.onclick=async()=>{
   if(busy)return;
   const x=pending.find(v=>v.id===btn.dataset.req),accept=btn.dataset.yes==='1';
   const message=!accept?'Refuser cette demande sans modifier le solde ?':x.kind==='supply'?'Déduire la marchandise du stock central et ajouter '+euros(x.amount)+' au solde ?':'Confirmer '+euros(x.amount+x.prior)+' reçus et clôturer la livraison ? Les remboursements couvrent les anciennes commandes en premier.';
   if(!confirm(x.name+' · '+message))return;
   busy=true;btn.disabled=true;
   try{
    await db.rpc('platform_debt_review',{p_tenant:tenant,p_id:x.id,p_accept:accept});
    notice(accept?'Validation enregistrée.':'Refus enregistré.');
    if(queue.isConnected)await render(id);
   }catch(err){notice(err.message)}
   finally{busy=false;btn.disabled=false;tab.refreshDebt?.()}
  });
 };
 if(tab.debtData)queue.draw(tab.debtData);
 tab.refreshDebt?.();
}
function debtClient(root,slug,notice){
 let current=0,version=0,previous='',last='',sending=false;
 const load=async(page=current,args={})=>{
  const n=++version;
  const data=await db.rpc('platform_debt_client',{p_slug:slug,p_page:page,...args});
  if(!root.isConnected||n!==version)return;
  if(!data){root.remove();return}
  if(!data.requests)return;
  current=page;
  const signature=JSON.stringify([page,data]);
  if(signature===last)return;
  last=signature;
  const latest=data.requests.filter(x=>x.decided_at).sort((a,b)=>Date.parse(b.decided_at)-Date.parse(a.decided_at))[0];
  const key=JSON.stringify([latest?.decided_at,data.balance,data.ceiling]);
  if(previous&&previous!==key)notice((latest&&JSON.parse(previous)[0]!==latest.decided_at?debtStates[latest.state]+' · ':'')+'Encours '+euros(data.balance)+(debtNear(data)?' · Plafond proche':''));
  previous=key;
  const draft=root.querySelector('form');
  const product=draft?.elements.product.value,qty=draft?.elements.qty.value;
  const opened=root.querySelector('details')?.open;
  root.innerHTML=`<strong>Mon encours · ${euros(data.balance)}</strong>
   <p>${data.ceiling==null?'Sans plafond':'Plafond '+euros(data.ceiling)}</p>
   ${debtNear(data)?'<p class="debt-warning">'+(data.balance>=data.ceiling?'Plafond atteint':'Plafond proche')+' · disponible '+euros(data.ceiling-data.balance)+'</p>':''}
   ${data.products.length?`<details><summary>Demander de la marchandise</summary>
   <form><label>Produit<select name="product">${data.products.map(x=>'<option value="'+e(x.id)+'" data-price="'+x.price+'">'+e(x.name)+' · '+euros(x.price)+' / '+e(x.unit)+'</option>').join('')}</select></label>
   <label>Quantité<input type="number" inputmode="decimal" min="0.001" step="0.001" required name="qty"></label>
   <output></output><small>La demande augmente ton encours uniquement après validation du commerce.</small><button>Envoyer la demande</button></form></details>`:''}
   ${data.requests.length?'<details><summary>Mes demandes et encaissements · '+data.requests.filter(x=>x.state==='pending').length+' en attente</summary>'+data.requests.map(x=>'<p>'+e(x.label)+' · '+euros(x.amount+x.prior)+'<br>'+debtStates[x.state]+' · '+debtDate(x.decided_at||x.created_at)+'</p>').join('')+'</details>':''}
   <details data-history ${page?'open':''}><summary>Historique depuis le rattachement</summary>
   ${data.entries.slice(0,20).map(x=>'<p>'+debtDate(x.created_at)+' · '+({opening:'Solde initial',correction:'Correction',supply:'Fourniture',order:'Commande à crédit',payment:'Règlement',receipt:'Règlement commande'})[x.kind]+' · '+e(x.label)+' <b>'+euros(x.amount)+'</b></p>').join('')||'<p>Aucun mouvement.</p>'}
   <div class="actions"><button data-shift="-1" ${page?'':'hidden'}>Précédent</button><button data-shift="1" ${data.entries.length>20?'':'hidden'}>Suivant</button></div></details>`;
  root.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>load(page+Number(b.dataset.shift)).catch(err=>notice(err.message)));
  const form=root.querySelector('form');if(!form)return;
  if(opened)form.parentElement.open=true;
  if(product&&[...form.elements.product.options].some(o=>o.value===product)){
   form.elements.product.value=product;form.elements.qty.value=qty;
  }
  const price=()=>Number(form.elements.product.selectedOptions[0].dataset.price);
  const total=()=>euros(Math.round(price()*Number(form.elements.qty.value)));
  form.oninput=()=>form.querySelector('output').textContent='Montant · '+total();
  form.oninput();
  form.onsubmit=async ev=>{
   ev.preventDefault();if(sending||!confirm('Demander cette fourniture de '+total()+' ?'))return;
   sending=true;form.querySelector('button').disabled=true;
   try{
    await load(0,{p_product:form.elements.product.value,p_qty:form.elements.qty.value,p_price:price()});
    const newForm=root.querySelector('form');
    if(newForm){newForm.reset();newForm.parentElement.open=false;newForm.oninput()}
    notice('Demande envoyée au commerce.');
   }catch(err){notice(err.message)}finally{sending=false;form.querySelector('button').disabled=false}
  };
 };
 debtPoll(root,()=>sending?null:load(),notice);
}
async function debtDriver(card,o,token,allowed,refresh,notice){
 let part=card.querySelector('.driver-debt');
 if(o.held||!allowed||o.status!=='in_delivery'||!o.approved){part?.remove();return}
 if(!part){part=document.createElement('div');part.className='driver-debt';card.append(part)}
 if(part.busy||part.dataset.skip)return;
 const args={p_token:token,p_order:o.id};
 part.busy=true;
 try{
  const result=await db.rpc('platform_debt_driver',args);
  if(!part.isConnected)return;
  if(!result||result.total==null){part.replaceChildren();part.dataset.skip='1';return}
  const marker=result.state||'open';
  if(part.dataset.state===marker)return;
  part.dataset.state=marker;
  if(marker==='pending'){part.innerHTML='<p class="debt-warning">Encaissement transmis · validation en attente</p>';return}
  part.innerHTML=`<details class="debt-ticket"><summary>Déclarer un encaissement</summary>
    <form><label>Reçu pour cette livraison (€)<input name="amount" type="number" min="0" max="${result.total/100}" step="0.01" value="${result.total/100}" inputmode="decimal" required></label>
    <label>Reçu pour une dette antérieure (€)<input name="prior" type="number" min="0" step="0.01" value="0" inputmode="decimal" required></label>
    <label>Mode<select name="method"><option value="cash">Espèces</option><option value="card">Carte</option></select></label><button>Transmettre au commerce</button></form></details>`;
  if(marker==='refused'){part.insertAdjacentHTML('afterbegin','<p class="debt-warning">Déclaration refusée. Vérifiez les montants avant de renvoyer.</p>');notice('Encaissement refusé. Nouvelle déclaration possible.')}
  const form=part.querySelector('form');
  form.onsubmit=async ev=>{
   ev.preventDefault();if(part.busy)return;
   const f=new FormData(form),p_amount=debtMoney(f.get('amount')),p_prior=debtMoney(f.get('prior'));
   if(p_amount+p_prior<=0)return notice('Indiquez le montant reçu.');
   if(!confirm('Confirmer la remise au client et déclarer '+euros(p_amount+p_prior)+' reçus ?'))return;
   part.busy=true;
   try{
    await db.rpc('platform_debt_driver',{...args,p_amount,p_prior,p_method:f.get('method')});
    part.innerHTML='<p class="debt-warning">Encaissement transmis · validation en attente</p>';part.dataset.state='pending';
    await refresh();
   }catch(err){notice(err.message)}finally{part.busy=false}
  }
 }catch(err){if(!part.dataset.error)notice(err.message);part.dataset.error='1'}finally{part.busy=false}
}

function routeImport(area,records,tenant,notice,reload){
 const tours=records.filter(t=>t.kind==='tour'&&t.status==='active');
 const free=records.filter(o=>o.kind==='order'&&o.status==='active'&&!o.tour_id&&o.lines);
 if(!tours.length||!free.length)return;
 const box=document.createElement('details');box.className='panel core-account';
 box.innerHTML='<summary>Importer une tournée · Premium</summary><p>Une référence de commande disponible par ligne, dans l’ordre des arrêts. Utilisez un nom unique ou l’identifiant.</p>'+
 '<form><label>Tournée<select name="tour">'+tours.map(t=>'<option value="'+e(t.id)+'">'+e(t.name)+'</option>').join('')+'</select></label>'+
 '<label>Commandes<textarea required rows="4" name="refs"></textarea></label><button>Importer les arrêts</button><p role="alert"></p></form>'+
 '<details><summary>Références disponibles</summary>'+free.map(o=>'<p>'+e(o.name)+' · '+e(o.data.address)+'<br>'+e(o.id)+'</p>').join('')+'</details>';
 area.querySelector('section').after(box);
 const form=box.querySelector('form'),btn=form.querySelector('button'),key=crypto.randomUUID();
 form.onsubmit=async ev=>{
  ev.preventDefault();if(btn.disabled)return;
  try{
   const f=new FormData(form);
   const p_stops=f.get('refs').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map((ref,i)=>{
    const matches=free.filter(o=>o.id===ref||o.name===ref);
    if(matches.length!==1)throw Error('Référence absente ou ambiguë à la ligne '+(i+1));
    return {id:matches[0].id};
   });
   if(!p_stops.length||p_stops.length>100||new Set(p_stops.map(s=>s.id)).size!==p_stops.length)throw Error('Indiquez de 1 à 100 commandes distinctes.');
   if(!confirm('Affecter '+p_stops.length+' commande(s) à '+form.elements.tour.selectedOptions[0].textContent+' ?'))return;
   btn.disabled=true;
   await db.rpc('platform_import_route',{p_tenant:tenant,p_tour:f.get('tour'),p_key:key,p_stops});
   if(area.isConnected){notice('Tournée importée.');await reload()}
  }catch(err){form.querySelector('[role=alert]').textContent=explain(err);btn.disabled=false}
 };
}

function inbox(area,tenant,notice){
 area.innerHTML='<section class="panel core-account"><h2>Discussions</h2><label>Rechercher une commande<input type="search" placeholder="Nom, adresse ou référence"></label><button class="secondary" data-reload>Actualiser</button><p role="status"></p><div data-inbox></div></section>';
 const list=area.querySelector('[data-inbox]'),search=area.querySelector('input'),status=area.querySelector('[role=status]');
 let rows=[],seq=0;
 function render(){
  const q=search.value.toLocaleLowerCase().trim();
  const matches=rows.filter(x=>[x.name,x.address,x.id].join(' ').toLocaleLowerCase().includes(q));
  status.textContent=matches.length+' discussion(s)';
  const old=new Map([...list.children].map(d=>[d.dataset.chat,d]));
  for(const x of matches){
   const d=old.get(x.id)||document.createElement('details');
   old.delete(x.id);
   if(!d.dataset.chat){
    d.dataset.chat=x.id;
    d.innerHTML='<summary></summary><div></div>';
    let stop;
    d.ontoggle=()=>{
     stop?.();
     if(d.open)stop=conversation(d.querySelector('div'),null,x.id,notice,tenant);
    };
   }
   d.querySelector('summary').innerHTML='<strong>'+e(x.name)+'</strong> · '+e(x.id.slice(0,8))+(completed(x.status)?' · Terminée':'')+'<br><small>'+e(x.address||'')+'</small><br><span>'+(x.sent_at?e(x.author)+' · '+new Date(x.sent_at).toLocaleString('fr-FR')+' — '+e(x.preview):'Démarrer la discussion')+'</span>';
   list.append(d);
  }
  for(const d of old.values())d.remove();
 }
 async function load(){
  const n=++seq;
  try{
   const data=await db.rpc('platform_inbox',{p_tenant:tenant});
   if(area.isConnected&&n===seq){rows=data;render()}
  }catch(err){if(n===seq)status.textContent=explain(err)}
 }
 search.oninput=render;area.querySelector('[data-reload]').onclick=load;
 const timer=setInterval(()=>{if(!area.isConnected)clearInterval(timer);else if(!document.hidden&&!list.querySelector('[open]'))void load()},15000);
 return load();
}
async function correctOrder(btn,r,tenant,reload){
 btn.disabled=true;
 const form=document.createElement('form');
 form.className='core-account';form.dataset.correction=r.id;
 btn.after(form);
 form.innerHTML='<h3>Corriger la commande</h3><label>Nom ou référence<input name="name" maxlength="200" required></label><label>Adresse<input name="address" maxlength="250" required></label><div data-lines></div><label>Motif<input name="reason" maxlength="200" required></label><p role="alert"></p><button disabled>Enregistrer la correction</button><button type="button" class="secondary">Fermer</button>';
 form.elements.namedItem('name').value=r.name;
 form.elements.namedItem('address').value=r.data.address||'';
 form.elements.namedItem('name').focus();
 form.querySelector('[type=button]').onclick=()=>{form.remove();btn.disabled=false;btn.focus()};
 const save=form.querySelector('button'),error=form.querySelector('[role=alert]');
 let products=[],changed=false;
 try{
  products=await db.listProducts(tenant);
  if(r.data.source==='web'){form.elements.namedItem('name').maxLength=100;form.elements.namedItem('address').minLength=4;}
  const items=form.querySelector('[data-lines]');
  if(products.length&&(!r.lines||r.lines.every(l=>products.some(p=>p.id===l.id)))){
   items.innerHTML='<details><summary>Modifier les articles</summary><p>Une modification des quantités applique les tarifs actuels à toute la commande. Mettez zéro pour retirer un article.</p>'+products.map(p=>'<label>'+e(p.name)+' · '+euros(p.price_cents)+' / '+e(p.unit)+'<input type="number" step=".001" min="0" required value="'+Number(r.lines?.find(l=>l.id===p.id)?.qty||0)+'"></label>').join('')+'<output></output></details>';
   items.oninput=()=>{
    changed=true;
    items.querySelector('output').textContent='Nouveau total '+euros([...items.querySelectorAll('input')].reduce((a,x,i)=>a+Math.round(Number(x.value)*products[i].price_cents),0));
   };
  }
  save.disabled=false;
 }catch(err){error.textContent=explain(err);return}
 form.onsubmit=async ev=>{
  ev.preventDefault();if(save.disabled)return;
  const data={...Object.fromEntries(new FormData(form)),previous:r.name,oldAddress:r.data.address,before:r.lines};
  if(changed)data.items=[...form.querySelectorAll('[data-lines] input')].map((x,i)=>({id:products[i].id,qty:Number(x.value),price:products[i].price_cents})).filter(l=>l.qty>0);
  save.disabled=true;
  try{
   await db.rpc('platform_correct_order',{p_tenant:tenant,p_id:r.id,p_data:data});
   if(form.isConnected)await reload();
  }catch(err){error.textContent=explain(err);error.scrollIntoView({block:'nearest'});save.disabled=false}
 };
}

function ownerPushTest(area){
 const panel=document.createElement('section');
 panel.className='card';
 panel.innerHTML='<h3>Notifications</h3><p>Sur iPhone, ouvrez TOURNEO depuis l’écran d’accueil. Le test utilise l’alerte « Nouveau message de livraison » sans créer de commande.</p><button type="button">Tester les notifications</button><p role="status"></p>';
 area.append(panel);
 const button=panel.querySelector('button'),status=panel.querySelector('[role=status]');
 button.onclick=async()=>{
  if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)){
   status.textContent='Notifications indisponibles. Utilisez l’application installée sur votre téléphone.';return;
  }
  button.disabled=true;
  try{
   if(await Notification.requestPermission()!=='granted'){status.textContent='Autorisez les notifications dans les réglages.';return;}
   status.textContent='Préparation du test…';
   const reg=await navigator.serviceWorker.register('./alerts.js',{scope:'./'});
   await navigator.serviceWorker.ready;
   let sub=await reg.pushManager.getSubscription();
   if(!sub){
    const res=await fetch('https://iqyqqagwuxgveloawmhz.supabase.co/functions/v1/push-v1',{credentials:'omit',cache:'no-store'});
    const raw=(await res.json()).key.replace(/-/g,'+').replace(/_/g,'/');
    const applicationServerKey=Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,'=')),ch=>ch.charCodeAt(0));
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
   }
   await db.rpc('platform_push_check',{p_endpoint:sub.endpoint});
   status.textContent='Test en attente. Revenez à l’écran d’accueil et vérifiez les notifications dans une minute.';
  }catch{status.textContent='Test indisponible. Vérifiez les autorisations et réessayez dans une minute.';}
  finally{button.disabled=false;}
 };
}

const matchesOperation=(r,s)=>r.archived_at?s==='archived':r.held_at?(!s||s==='held'):!s||(s==='approval'&&!r.approved_at&&['active','assigned'].includes(r.status))||(s==='ready'&&r.status==='active'&&!!r.approved_at&&!r.tour_id)||s===r.status||(s==='open'&&!['cancelled','delivered'].includes(r.status))||(s==='handoff'&&r.status==='in_delivery'&&r.handoff_at);

function drivingView(area,tour,records,state,payment,go,tenant){
 const stops=records.filter(o=>o.kind==='order'&&o.tour_id===tour.id&&o.status!=='cancelled')
  .sort((a,b)=>(Number(a.route_position)||Infinity)-(Number(b.route_position)||Infinity)||a.created_at.localeCompare(b.created_at));
 const done=stops.filter(o=>o.status==='delivered'),left=stops.filter(o=>o.status!=='delivered');
 const ready=left.filter(o=>!o.held_at);
 const order=ready.find(o=>o.id===state.stop)||ready.find(o=>o.status==='in_delivery')||ready.find(o=>o.approved_at)||ready[0];
 state.stop=order?.id;
 const paid=done.reduce((sum,o)=>sum+Number(o.paid_cents||0),0);
 const label=o=>o.held_at?'En pause':o.status==='in_delivery'?'En livraison':o.approved_at?'Prête':'Accord attendu';
 const action=(key,title)=>'<button data-order="'+e(order.id)+'" data-step="'+key+'">'+title+'</button>';
 const content=order?`<article class="drive-stop">
 <span class="drive-tag">Arrêt ${stops.indexOf(order)+1} · ${label(order)}</span>
 <h2>${e(order.name)}</h2><p class="drive-address">${e(order.data.address)}</p>
 <div class="drive-tools"><a href="https://www.google.com/maps/dir/?api=1&amp;travelmode=driving&amp;destination=${encodeURIComponent(order.data.address)}" target="_blank" rel="noopener noreferrer">Itinéraire GPS ↗</a><a hidden data-call>Appeler</a></div>
 <details data-chat="${e(order.id)}"><summary>Discussion et suivi GPS</summary><div></div></details>
 <div class="drive-total">Commande <strong>${euros(order.total_cents)}</strong></div>
 <ul>${(order.lines||[]).map(l=>'<li>'+e(l.qty)+' '+e(l.unit)+' · '+e(l.name)+'</li>').join('')}</ul>
 ${order.status==='in_delivery'?payment(order):order.approved_at?action('start','Démarrer la livraison'):action('approve','Enregistrer l’accord du client')}
 </article>`:'<h2>'+(left.length?'Les commandes restantes sont en pause.':done.length?'Toutes les livraisons sont terminées.':'Aucune commande affectée.')+'</h2>';
 area.innerHTML=`<section class="panel drive-panel">
 <div class="drive-top"><button class="secondary" data-exit>← Administration</button><button class="secondary" data-refresh>Actualiser</button></div>
 <h2>${e(tour.name)}</h2>
 <div class="drive-total"><strong>${done.length} / ${stops.length} livrées</strong><span>Réglé · ${euros(paid)}</span></div>
 <progress aria-label="Livraisons terminées" max="${stops.length||1}" value="${done.length}"></progress>
 <small>Utilisez les commandes à l’arrêt.</small>
 ${content}
 ${left.length?'<details class="drive-list"><summary>Arrêts restants · '+left.length+'</summary>'+left.map(o=>'<button class="secondary" data-stop="'+e(o.id)+'" '+(o.held_at?'disabled':'')+'><b>'+e(o.name)+' · '+label(o)+'</b><br>'+e(o.data.address)+'</button>').join('')+'</details>':''}
 <button class="secondary" data-others>Ajouter des commandes</button>
 <button class="secondary" data-review>${!left.length&&done.length?'Bilan et clôture':'Gérer la tournée'}</button></section>`;
 const find=key=>area.querySelector('[data-'+key+']');
 find('exit').onclick=()=>go('overview',{});
 find('others').onclick=()=>go('orders',{status:'active'});
 find('review').onclick=()=>go('tours',{review:tour.id});
 find('refresh').onclick=()=>go('orders',state);
 area.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>go('orders',{...state,stop:b.dataset.stop}));
 if(order)db.rpc('platform_stop_phone',{p_tenant:tenant,p_order:order.id}).then(number=>{
  const link=find('call');
  if(link&&/^\+?\d{6,15}$/.test(number)){link.href='tel:'+number;link.hidden=false}
 }).catch(()=>{});
 area.closest('.v1-admin').classList.add('driving');
 const title=area.closest('.v1-admin').querySelector('h1');title.textContent='Mode conduite';title.focus();title.scrollIntoView({block:'start'});
}

async function smallerPhoto(file){
 if(file.type!=='image/jpeg'||file.size<262144||file.size>12582912||!window.createImageBitmap)return file;
 let bitmap;
 try{
  bitmap=await createImageBitmap(file);
  const ratio=Math.min(1,1920/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
  canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
  return jpeg?.size&&jpeg.type==='image/jpeg'&&jpeg.size<file.size?jpeg:file;
 }catch{return file}
 finally{bitmap?.close()}
}
function productMedia(el,p,base,quota,refreshMedia){
 const box=el.querySelector('.stock-media'),input=box.querySelector('input'),preview=box.querySelector('.media-preview'),status=box.querySelector('[role=status]');
 const [save,remove]=box.querySelectorAll('button');
 const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'};
 let sequence=0,prepared=null,compressed=false;
 function show(src,video,temporary=false){
  preview.replaceChildren();
  if(!src)return;
  const node=document.createElement(video?'video':'img');
  if(video){node.controls=true;node.playsInline=true;node.preload=temporary?'metadata':'none';node.setAttribute('aria-label',p.name)}
  else node.alt=p.name;
  if(temporary){
   const version=sequence;
   const finish=ok=>{
    if(version!==sequence)return;
    save.disabled=!ok;
    status.textContent=ok?(compressed?'Photo optimisée · '+Math.ceil(prepared.size/1024)+' Ko. Enregistrez pour publier.':'Aperçu prêt. Enregistrez pour publier.'):'Fichier illisible. Essayez un autre format.';
    if(!ok){input.value='';current()}
   };
   node[video?'onloadedmetadata':'onload']=()=>finish(true);
   node.onerror=()=>finish(false);
  }
  node.src=src;preview.append(node);
 }
 function current(){
  save.disabled=true;remove.hidden=!p.media_path;
  show(p.mediaUrl,/\.(mp4|webm)$/.test(p.media_path));
 }
 current();
 input.onchange=async()=>{
  const original=input.files[0],version=++sequence;
  prepared=null;compressed=false;
  current();status.textContent=original?'Préparation…':'';
  if(!original)return;
  const file=await smallerPhoto(original);
  if(version!==sequence)return;
  prepared=file;compressed=file!==original;
  current();status.textContent='';
  if(!file)return;
  if(file.type.startsWith('video/')&&!quota()?.premium){
   input.value='';status.textContent=quota()?'Les vidéos sont réservées à Premium.':'Vérification de la formule en attente. Réessayez.';return;
  }
  if(!types[file.type]||!file.size||file.size>(quota()?.maxFile??10485760)){
   input.value='';status.textContent='Choisissez un fichier valide de '+((quota()?.maxFile??10485760)/1048576)+' Mo maximum.';return;
  }
  status.textContent='Vérification en cours…';
  const reader=new FileReader();
  reader.onload=()=>{if(version===sequence)show(reader.result,file.type.startsWith('video/'),true)};
  reader.onerror=()=>{if(version===sequence)status.textContent='Lecture impossible.'};
  reader.readAsDataURL(file);
 };
 async function change(file){
  if(!file&&!confirm('Retirer le fichier de '+p.name+' ? Le lien image du thème, si renseigné, redeviendra visible.'))return;
  sequence++;input.disabled=save.disabled=remove.disabled=true;
  status.textContent='Enregistrement en cours…';
  try{
   const result=await db.saveMedia(base,p.media_path??null,file,types[file?.type]);
   p.media_path=result.path;db.withMedia(p);
   status.textContent=(file?'Visuel enregistré.':'Fichier retiré.')+result.warning;
  }catch(err){status.textContent=err.status?err.message:'Enregistrement non confirmé. Actualisez avant de réessayer.'}
  finally{prepared=null;input.value='';input.disabled=remove.disabled=false;current();refreshMedia()}
 }
 save.onclick=()=>{if(prepared&&input.files[0])change(prepared)};
 remove.onclick=()=>change(null);
}
