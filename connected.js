import * as db from './supabase-client.js';
import {ownerArea,planLabel} from './owner-ui.js';
import {icon,tabs,escapeHtml as e,euros,settingsForm,readSettings,storefront} from './experience.js';
export function openInvite(host,notice){
 host.innerHTML='<div class="eyebrow">INVITATION</div><h1>Activer votre accès</h1><section class="panel"><form><label>Nouveau mot de passe<input type="password" minlength="8" required></label><button>Activer</button></form></section>';
 host.querySelector('form').onsubmit=async ev=>{ev.preventDefault();try{await db.setPassword(host.querySelector('input').value);db.logout();notice('Accès activé. Connectez-vous.');await openConnected(host,notice);}catch(err){notice(err.message);}};
}
export async function openConnected(host,notice){
 clearInterval(openConnected.timer);
 host.innerHTML='<div class="eyebrow">ESPACE SÉCURISÉ</div><h1>Connexion</h1><section class="panel"><form><label>E-mail<input name="email" type="email" required></label><label>Mot de passe<input name="password" type="password" required></label><button>Se connecter</button></form></section>';
 host.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.login(f.get('email'),f.get('password'));await dashboard();}catch(err){notice(err.message);}};
 async function dashboard(tab='overview',chosen=''){
  const [tenants,operator]=await Promise.all([db.listTenants(),db.isOperator()]);
  const items=operator?[['overview','Vue générale','chart'],['companies','Entreprises clientes','users'],['billing','Mensualités','wallet']]:[['overview','Vue générale','chart'],['orders','Commandes','box'],['tours','Tournées','chart'],['drivers','Livreurs','users'],['stock','Stock','box'],['sales','Ventes','wallet'],['design','Ma boutique','palette']];
  if(!items.some(x=>x[0]===tab))tab='overview';
  const tenant=tenants.find(t=>t.id===chosen)||tenants[0];chosen=tenant?.id||'';
  clearInterval(openConnected.timer);
  if(!operator&&chosen){
   openConnected.timer=setInterval(async()=>{
    try{const current=await db.listTenants();if(!current.some(t=>t.id===chosen&&t.status==='active')){
     if(!host.querySelector('#leave'))host.innerHTML='<section class="panel"><h2>Accès suspendu</h2><p>Contacte le propriétaire de la plateforme.</p><button id="leave">Retour à la connexion</button></section>';
     host.querySelector('#leave').onclick=()=>{clearInterval(openConnected.timer);db.logout();void openConnected(host,notice);};
    }else if(host.querySelector('#leave')){await dashboard('overview',chosen);}
    }catch{/* Keep the current view during a temporary network outage. */}
   },15000);
  }
  host.innerHTML='<div class="eyebrow">ESPACE CONNECTÉ</div><h1>'+(operator?'Portail éditeur':'Tableau de bord')+'</h1><p class="lead">Votre espace de gestion sécurisé.</p>'+tabs(items,tab)+
   (operator?'': '<label class="tenant-select">Entreprise<select id="spaces">'+tenants.map(t=>'<option value="'+e(t.id)+'" '+(t.id===chosen?'selected':'')+'>'+e(t.name)+'</option>').join('')+'</select></label>')+
   '<div id="connected-area"></div><button id="logout" class="secondary">Déconnexion</button>';
  host.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>void dashboard(b.dataset.tab,chosen).catch(err=>notice(err.message)));
  host.querySelector('#spaces')?.addEventListener('change',ev=>void dashboard(tab,ev.target.value).catch(err=>notice(err.message)));
  host.querySelector('#logout').onclick=()=>{clearInterval(openConnected.timer);db.logout();void openConnected(host,notice);};
  const area=host.querySelector('#connected-area');
  if(operator){
   if(tab==='overview'){area.innerHTML='<div class="metrics"><article class="metric"><small>Entreprises</small><strong>'+tenants.length+'</strong></article><article class="metric"><small>Actives</small><strong>'+tenants.filter(t=>t.status==='active').length+'</strong></article><article class="metric"><small>Payé</small><strong>'+euros(tenants.filter(t=>t.paid).reduce((n,t)=>n+Number(t.monthly_cents),0))+'</strong></article></div>';return;}
   if(tab==='companies'||tab==='billing'){ownerArea(area,tenants,tab,()=>dashboard(tab,chosen),notice);return;}
   else area.innerHTML='<section class="panel"><h2>Entreprises</h2>'+tenants.map(t=>'<div class="record"><strong>'+e(t.name)+'</strong><span class="badge">'+e(t.status)+'</span><div class="actions"><button class="secondary" data-id="'+e(t.id)+'" data-action="status">'+(t.status==='active'?'Suspendre':'Réactiver')+'</button><button class="secondary" data-id="'+e(t.id)+'" data-action="shop">Boutique '+(t.shop_enabled?'ON':'OFF')+'</button></div></div>').join('')+'</section><section class="panel"><h2>Inviter un administrateur</h2><form id="createConnected"><label>Entreprise<input name="name" required></label><label>Adresse courte<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label>E-mail administrateur<input name="email" type="email" required></label><label>Mensualité (€)<input name="monthly" type="number" min="0" step=".01" required></label><label class="check"><input name="shop" type="checkbox"> Boutique activée</label><button>Créer et inviter</button></form></section>';
   area.querySelector('#createConnected')?.addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.invite({name:f.get('name'),slug:f.get('slug'),email:f.get('email'),monthly:Math.round(Number(f.get('monthly'))*100),shop:f.has('shop')});await dashboard(tab);notice('Invitation envoyée.');}catch(err){notice(err.message);}});
   area.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{const t=tenants.find(t=>t.id===b.dataset.id);try{await db.rpc('platform_update_tenant',{p_id:t.id,p_status:b.dataset.action==='status'?(t.status==='active'?'suspended':'active'):t.status,p_shop:b.dataset.action==='shop'?!t.shop_enabled:t.shop_enabled,p_paid:b.dataset.action==='paid'?!t.paid:t.paid});await dashboard(tab);notice('Modifications enregistrées.');}catch(err){notice(err.message);}});
   return;
  }
  if(!tenant){area.textContent='Aucun espace actif.';return;}
  host.querySelector('h1').insertAdjacentHTML('afterend','<p class="badge">Formule '+e(planLabel(tenant.plan_code))+' · Échéance '+e(tenant.next_due)+'</p>');
  if(['orders','tours','drivers'].includes(tab)){
   const [records,catalog]=await Promise.all([db.listOperations(chosen),tab==='orders'?db.listProducts(chosen):[]]);
   const methods={cash:'Espèces',card:'Carte',prepaid:'Déjà payé',credit:'À crédit'};
   const payment=r=>!r.lines?'':`<form data-finish="${e(r.id)}">
    <label>Mode de règlement<select name="method" required><option value="">Choisir</option>${Object.entries(methods).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')}</select></label>
    <label>Montant réglé (€)<input type="number" inputmode="decimal" name="paid" required min="0" step="0.01" max="${r.total_cents/100}" value="${(r.total_cents/100).toFixed(2)}"></label>
    <small>Enregistre le règlement et retire les articles du stock. Aucun débit bancaire.</small>
    <button>Confirmer la livraison</button></form>`;
   const fields=catalog.filter(p=>p.quantity>0).map(p=>`<label>${e(p.name)} · ${euros(p.price_cents)} / ${e(p.unit)}<input name="${e(p.id)}" type="number" min="0" max="${p.quantity}" step="0.001" inputmode="decimal" placeholder="Quantité"></label>`).join('');
   if(!area.isConnected)return;
   const kind={orders:'order',tours:'tour',drivers:'driver'}[tab],titles={order:'Commande',tour:'Tournée',driver:'Livreur'};
   const tours=records.filter(r=>r.kind==='tour'&&r.status==='active');
   const driver=t=>records.find(d=>d.kind==='driver'&&d.id===t.data.driver)?.name||'Livreur indisponible';
   const entries=records.filter(r=>r.kind===kind);
   const rows=entries.map(r=>{
    const title='<strong>'+e(r.name)+'</strong>';
    if(kind==='tour'){
     const list=records.filter(o=>o.kind==='order'&&o.tour_id===r.id&&o.status!=='cancelled');
     const done=list.filter(o=>o.status==='delivered');
     const paid=done.reduce((sum,o)=>sum+o.paid_cents,0);
     const due=done.reduce((sum,o)=>sum+o.total_cents-o.paid_cents,0);
     const close=r.status==='closed'?'Clôturée':done.length===list.length?'<button data-close="'+e(r.id)+'">Clôturer la tournée</button>':'';
     return '<article>'+title+' · '+e(driver(r))+'<ul>'+list.map(o=>'<li>'+e(o.name)+' — '+e(o.data.address)+' · '+(o.status==='delivered'?'Livrée':o.status==='in_delivery'?'En livraison':'En attente')+'</li>').join('')+'</ul><p>'+done.length+' / '+list.length+' livrées · Réglé '+euros(paid)+' · Reste '+euros(due)+'</p>'+close+'</article>';
    }
    if(kind==='driver')return '<div class="record">'+title+'</div>';
    const info=title+'<p>'+e(r.data.address)+'</p>'+(r.lines?'<ul>'+r.lines.map(l=>'<li>'+e(l.name)+' · '+e(l.qty)+' '+e(l.unit)+' · '+euros(l.amount)+'</li>').join('')+'</ul><b>Total '+euros(r.total_cents)+'</b>':'');
    if(r.status==='delivered')return '<article>'+info+'<p>Livrée · '+methods[r.payment_method]+' · Réglé '+euros(r.paid_cents)+' · Reste '+euros(r.total_cents-r.paid_cents)+'</p></article>';
    if(r.status==='cancelled')return '<article>'+info+'<p>Annulée · '+e(r.cancel_reason)+'</p></article>';
    const action=(key,label)=>'<button type="button" data-order="'+e(r.id)+'" data-step="'+key+'">'+label+'</button>';
    const cancel=action('cancel','Annuler la commande');
    if(r.status==='in_delivery')return '<article>'+info+'<p>En livraison</p>'+payment(r)+action('return','Remettre en attente')+cancel+'</article>';
    const next=!r.approved_at?action('approve','Enregistrer l’accord du client'):r.tour_id?action('start','Démarrer la livraison'):'';
    const options=tours.map(t=>'<option value="'+e(t.id)+'" '+(t.id===r.tour_id?'selected':'')+'>'+e(t.name)+' · '+e(driver(t))+'</option>').join('');
    return '<article>'+info+'<p>'+(r.approved_at?'Accord client enregistré':'Accord client à confirmer')+'</p><form data-dispatch="'+e(r.id)+'"><label>Tournée<select><option value="">Non affectée</option>'+options+'</select></label><button disabled>Enregistrer l’affectation</button></form>'+next+cancel+'</article>';
   }).join('');
   area.innerHTML='<section class="panel"><h2>'+titles[kind]+'s</h2>'+rows+(kind==='order'&&!tours.length?'<p>Créez un livreur puis une tournée pour affecter les commandes.</p>':'')+'</section>'+
    '<section class="panel"><h2>Ajouter · '+titles[kind]+'</h2><form id="operation"><label>Nom ou référence<input name="name" required maxlength="200"></label>'+
    (kind==='order'?'<label>Adresse<input name="address" required maxlength="250"></label>'+(fields||'<p>Ajoutez des produits disponibles dans Stock.</p>')+'<output></output>':kind==='tour'?'<label>Livreur<select name="driver" required>'+records.filter(r=>r.kind==='driver').map(r=>'<option value="'+e(r.id)+'">'+e(r.name)+'</option>').join('')+'</select></label>':'')+'<button>Enregistrer</button></form></section>';
   area.querySelectorAll('[data-step]').forEach(button=>button.onclick=async()=>{
    const order=entries.find(o=>o.id===button.dataset.order);
    const action=button.dataset.step;
    const reason=action==='cancel'?prompt('Motif de l’annulation de '+order.name+' (250 caractères maximum)')?.trim():null;
    if(action==='cancel'&&(!reason||reason.length>250))return notice('Annulation non enregistrée.');
    if(action==='approve'&&!confirm('Le client a bien confirmé la commande '+order.name+' ?'))return;
    if(action==='cancel'&&!confirm('Annuler définitivement la commande '+order.name+' ?'))return;
    button.disabled=true;
    try{
     await db.rpc('platform_order_step',{p_tenant:chosen,p_order:order.id,p_tour:order.tour_id||null,p_before:order.status,p_action:action,p_reason:reason});
     if(area.isConnected){await dashboard(tab,chosen);notice('Commande mise à jour.');}
    }catch(err){button.disabled=false;notice(err.message);}
   });
   area.querySelectorAll('[data-dispatch]').forEach(form=>{
    const order=entries.find(o=>o.id===form.dataset.dispatch);
    const select=form.querySelector('select'),button=form.querySelector('button');
    select.onchange=()=>{button.disabled=select.value===(order.tour_id||'');};
    form.onsubmit=async ev=>{
     ev.preventDefault();
     if(button.disabled)return;
     button.disabled=select.disabled=true;
     try{
      await db.rpc('platform_dispatch',{p_tenant:chosen,p_order:order.id,p_previous:order.tour_id||null,p_tour:select.value||null});
      if(area.isConnected){await dashboard(tab,chosen);notice('Affectation enregistrée.');}
     }catch(err){notice(err.message);select.disabled=false;select.onchange();}
    };
   });
   async function save(button,fn,args){
    if(button.disabled)return;
    button.disabled=true;
    try{
     await db.rpc(fn,{p_tenant:chosen,...args});
     if(area.isConnected){notice('Enregistré.');await dashboard(tab,chosen);}
    }catch(err){button.disabled=false;notice(err.message);}
   }
   area.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{
    if(confirm('Clôturer définitivement cette tournée ?'))void save(b,'platform_close_tour',{p_tour:b.dataset.close});
   });
   area.querySelectorAll('[data-finish]').forEach(form=>{
    const order=entries.find(o=>o.id===form.dataset.finish);
    const {method,paid}=form.elements;
    method.onchange=()=>{
     paid.readOnly=['credit','prepaid'].includes(method.value);
     paid.value=method.value==='credit'?'0.00':(order.total_cents/100).toFixed(2);
    };
    form.onsubmit=ev=>{
     ev.preventDefault();
     const amount=Math.round(paid.valueAsNumber*100);
     if(!confirm('Livrer '+order.name+' ? '+methods[method.value]+' · '+euros(amount)+' réglés, '+euros(order.total_cents-amount)+' restants.'))return;
     void save(form.querySelector('button'),'platform_finish_order',{p_order:order.id,p_tour:order.tour_id,p_method:method.value,p_paid:amount});
    };
   });
   const create=area.querySelector('#operation');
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
    else void save(button,'platform_add_operation',{p_kind:kind,p_data:f});
   };
   return;
  }
  const [products,sales]=await Promise.all([db.listProducts(chosen),db.listSales(chosen)]);
  if(tab==='overview'){area.innerHTML='<div class="metrics"><article class="metric"><small>Produits</small><strong>'+products.length+'</strong></article><article class="metric"><small>Lignes de vente</small><strong>'+sales.length+'</strong></article><article class="metric"><small>Chiffre des ventes</small><strong>'+euros(sales.reduce((n,s)=>n+Number(s.amount_cents),0))+'</strong></article></div>';return;}
  if(tab==='design'){
   if(!tenant.shop_enabled){area.textContent='La boutique est désactivée.';return;}
   area.innerHTML='<details class="panel global-settings"><summary>Identité et réglages du thème</summary>'+settingsForm(tenant.shop_draft?.settings||tenant.shop_settings,products)+'</details><div id="visual-editor"></div>';
   const form=area.querySelector('form'),root=area.querySelector('#visual-editor');
   const {mountEditor}=await import('./visual-editor.js');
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
   else if(field.name.startsWith('image:'))field.value=data.productImages?.[field.name.slice(6)]||'';
   else if(field.type==='checkbox')field.checked=Boolean(data[field.name]);
   else if(Object.hasOwn(data,field.name))field.value=data[field.name];
  }
 });
   form.querySelector('#reset-settings').onclick=()=>{form.reset();form.dispatchEvent(new Event('input'));};
   return;
  }
  area.innerHTML=tab==='stock'?'<section class="panel"><h2>Stock</h2>'+products.map(p=>'<div class="record"><strong>'+e(p.name)+'</strong><span>'+e(p.quantity)+' '+e(p.unit)+'</span><b>'+euros(p.price_cents)+'</b></div>').join('')+'</section><section class="panel"><h2>Ajouter un produit</h2><form id="addP"><label>Produit<input name="name" required></label><label>Unité<input name="unit" value="pièce" required></label><label>Quantité<input name="qty" type="number" min="0" step=".001" required></label><label>Prix (€)<input name="price" type="number" min="0" step=".01" required></label><button>Ajouter</button></form></section>'+
   '<section class="panel"><h2>Importer des produits</h2>'+(tenant.plan_code==='premium'?'<form id="importP"><label>Liste JSON des produits<textarea name="rows" required placeholder=\'[{"name":"Fleurs","unit":"pièce","quantity":10,"price_cents":500}]\'></textarea></label><button>Importer</button></form>':'<p>Disponible avec la formule Premium.</p>')+'</section>':
   '<section class="panel"><h2>Enregistrer une vente</h2><form id="sellP"><label>Produit<select name="product">'+products.map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('')+'</select></label><label>Quantité<input name="qty" type="number" min=".001" step=".001" required></label><button>Valider</button></form></section>';
  area.querySelector('#addP')?.addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.rpc('platform_add_product',{p_tenant:chosen,p_name:f.get('name'),p_unit:f.get('unit'),p_qty:Number(f.get('qty')),p_price:Math.round(Number(f.get('price'))*100)});await dashboard(tab,chosen);notice('Produit ajouté.');}catch(err){notice(err.message);}});
  area.querySelector('#sellP')?.addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{await db.rpc('platform_record_sale',{p_tenant:chosen,p_product:f.get('product'),p_qty:Number(f.get('qty'))});await dashboard(tab,chosen);notice('Vente enregistrée.');}catch(err){notice(err.message);}});
  area.querySelector('#importP')?.addEventListener('submit',async ev=>{ev.preventDefault();try{const rows=JSON.parse(new FormData(ev.target).get('rows'));await db.rpc('platform_import_products',{p_tenant:chosen,p_rows:rows});await dashboard(tab,chosen);notice('Import terminé.');}catch(err){notice(err.message);}});
 }
 // The login form invokes dashboard after authentication.
}
