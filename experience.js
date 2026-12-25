export const defaults = Object.freeze({
  tagline:'Bienvenue dans notre boutique', intro:'Découvrez notre catalogue et nos nouveautés.',
  announcement:'', accent:'#8b5cf6', background:'#100d20', surface:'#1b1530',
  text:'#f1eaff', radius:'rounded', layout:'cards', hero:'gradient', showPrices:true,
  showAvailability:true, showAnnouncement:true, showIntro:true, logo:'', heroImage:'', font:'modern', sectionTitle:'Nos produits', footer:'', alignment:'left', density:'comfortable', showBrand:true, brandName:'', catalogSubtitle:'', heroTone:'balanced', productImages:{}, buttonStyle:'rounded', cardStyle:'gradient', headingScale:'normal', mobileColumns:'2', headerStyle:'standard', logoSize:'medium', contentWidth:'wide',
  buttonColor:'#8b5cf6', mutedColor:'#b9aaca', bodySize:'normal', cardRatio:'landscape',
  showSearch:true, showNavigation:true, navigation:[], footerLinks:[]
});
const colors=['accent','background','surface','text','buttonColor','mutedColor'];
const options={radius:['rounded','soft','square'],layout:['cards','list'],hero:['gradient','minimal','image'],font:['modern','classic'],alignment:['left','center'],density:['comfortable','compact'],heroTone:['subtle','balanced','strong'],buttonStyle:['rounded','square','pill'],cardStyle:['gradient','flat','outline'],headingScale:['small','normal','large'],mobileColumns:['1','2'],headerStyle:['standard','centered','compact'],logoSize:['small','medium','large'],
 contentWidth:['narrow','wide','full'],bodySize:['small','normal','large'],cardRatio:['square','portrait','landscape']};
const flags=['showPrices','showAvailability','showAnnouncement','showIntro','showBrand','showSearch','showNavigation'];
export function normalizeSettings(input={}){
 input=input && typeof input==='object' ? input : {};
 const s={...defaults};
 for(const k of ['tagline','intro','announcement','sectionTitle','footer','brandName','catalogSubtitle'])if(typeof input[k]==='string')s[k]=input[k].trim().slice(0,k==='intro'?400:120);
 for(const k of colors)if(/^#[0-9a-f]{6}$/i.test(input[k]))s[k]=input[k];
 for(const [k,v] of Object.entries(options))if(v.includes(input[k]))s[k]=input[k];
 for(const k of flags)if(typeof input[k]==='boolean')s[k]=input[k];
 for(const k of ['logo','heroImage']){
  if(typeof input[k]==='string' && /^https:\/\/[^\s<>"']{1,1000}$/i.test(input[k]))s[k]=input[k];
 }
 for(const key of ['navigation','footerLinks']){
  if(Array.isArray(input[key]))s[key]=input[key].slice(0,8).filter(x=>x&&typeof x.label==='string'&&typeof x.url==='string'&&/^(https:\/\/[^\s<>"']{1,1000}|#[a-zA-Z0-9-]+)$/i.test(x.url)).map(x=>({label:x.label.slice(0,50),url:x.url}));
 }
 if(input.productImages && typeof input.productImages==='object' && !Array.isArray(input.productImages)){
  s.productImages=Object.fromEntries(Object.entries(input.productImages).slice(0,100).filter(([id,url])=>/^[a-zA-Z0-9-]{1,80}$/.test(id)&&typeof url==='string'&&/^https:\/\/[^\s<>"']{1,1000}$/i.test(url)));
 }
 s.offers=Object.fromEntries(Object.entries(input.offers||{}).filter(([id,v])=>/^[a-zA-Z0-9-]{1,80}$/.test(id)&&Number.isSafeInteger(v)&&v>0));
 return s;
}
export const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const euros=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(c||0)/100);
const icons={
 message:'<path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 store:'<path d="M3 9l2-6h14l2 6M4 13v8h16v-8M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9z"/>',
 box:'<path d="m12 3 9 5-9 5-9-5 9-5zm-9 5v9l9 5 9-5V8M12 13v9"/>',
 chart:'<path d="M3 3v18h18M7 16l5-6 4 3 5-8"/>',
 users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 6"/>',
 palette:'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-4h2a3 3 0 0 0 3-3c0-4-4-7-9-7z"/><path d="M7 10h.01M10 6h.01M15 7h.01"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 11h-6a3 3 0 0 0 0 6h6"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>'
};
export const icon=k=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||icons.grid)+'</svg>';
export function tabs(items,current){
 return '<nav class="tabs" aria-label="Rubriques">'+items.map(([id,label,ico])=>'<button type="button" class="tab '+(current===id?'active':'')+'" data-tab="'+id+'" '+(current===id?'aria-current="page"':'')+'>'+icon(ico)+escapeHtml(label)+'</button>').join('')+'</nav>';
}
export const sectionTypes={"hero":"Bannière d’accueil","catalog":"Catalogue","text":"Texte enrichi","image":"Image avec texte","announcement":"Bandeau d’annonce","featured":"Produits en vedette","faq":"Questions fréquentes","divider":"Séparateur","video":"Vidéo","quote":"Citation","columns":"Colonnes de contenu","gallery":"Galerie","collection":"Collection de produits","accordion":"Accordéon","button":"Bouton avec lien"};
export function defaultSections(){
 return ['hero','catalog'].map(type=>({id:type,type,visible:true,mobileVisible:true,spacing:'normal',title:'',body:'',image:'',align:'left',tone:'theme',columns:'auto'}));
}
export function normalizeSections(input){
 if(!Array.isArray(input))input=defaultSections();
 const seen=new Set();
 return input.slice(0,30).filter(x=>x&&Object.hasOwn(sectionTypes,x.type)&&typeof x.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x.id)&&!seen.has(x.id)&&seen.add(x.id)).map(x=>({
  id:x.id,type:x.type,visible:x.visible!==false,title:String(x.title||'').slice(0,120),body:String(x.body||'').slice(0,1500),
  image:typeof x.image==='string'&&/^https:\/\/[^\s<>"']{1,1000}$/i.test(x.image)?x.image:'',
  align:['left','center','right'].includes(x.align)?x.align:'left',
  tone:['theme','accent','surface'].includes(x.tone)?x.tone:'theme',
  columns:['auto','2','3','4'].includes(x.columns)?x.columns:'auto',
  spacing:['compact','normal','large'].includes(x.spacing)?x.spacing:'normal',
  mobileVisible:x.mobileVisible!==false,
  linkLabel:String(x.linkLabel||'').slice(0,60),
  link:typeof x.link==='string' && /^(https:\/\/[^\s<>"']{1,1000}|#[a-zA-Z0-9-]+)$/i.test(x.link)?x.link:'',
  video:typeof x.video==='string' && /^https:\/\/[^\s<>"']{1,1000}$/i.test(x.video)?x.video:'',
  blocks:Array.isArray(x.blocks)?x.blocks.slice(0,12).filter(y=>y&&typeof y==='object').map(y=>({
   title:String(y.title||'').slice(0,120),body:String(y.body||'').slice(0,1000),
   image:typeof y.image==='string'&&/^https:\/\/[^\s<>"']{1,1000}$/i.test(y.image)?y.image:'',
   link:typeof y.link==='string'&&/^(https:\/\/[^\s<>"']{1,1000}|#[a-zA-Z0-9-]+)$/i.test(y.link)?y.link:'',
   label:String(y.label||'').slice(0,50)
  })):[],
  productIds:Array.isArray(x.productIds)?x.productIds.filter(id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)).slice(0,100):[]
 }));
}
export function storefront(name,products,raw,sections){
 const s=normalizeSettings(raw),e=escapeHtml;
 const css=['accent','background','surface','text','buttonColor','mutedColor'].map(k=>'--shop-'+k+':'+s[k]).join(';');
 const hero=s.hero==='image'&&s.heroImage?'image':s.hero==='minimal'?'minimal':'gradient';
 const blocks=normalizeSections(sections);
 const offer=p=>s.showPrices&&!p.sold_out&&s.offers[p.id]>(p.price??p.price_cents);
 const pricing=p=>{
  const price=p.price??p.price_cents,old=s.offers[p.id];
  if(!s.showPrices)return '';
  return '<div class="shop-price"><b>'+euros(price)+'</b>'+(offer(p)?'<del aria-label="Ancien prix">'+euros(old)+'</del>':'')+'</div>';
 };
 const catalog=(list,title,subtitle='')=>'<div class="shop-section-title"><span class="shop-kicker">CATALOGUE</span><h2>'+e(title)+'</h2>'+(subtitle?'<p>'+e(subtitle)+'</p>':'')+'</div><div class="shop-products '+s.layout+'">'+(list.length?list.map(p=>'<article class="shop-product" data-product-id="'+e(p.id)+'" data-product-name="'+e(p.name.toLowerCase())+'">'+(offer(p)?'<span class="offer-tag">Promo · −'+euros(s.offers[p.id]-(p.price??p.price_cents))+'</span>':'')+(p.mediaUrl&&/[.](mp4|webm)$/.test(p.mediaUrl)?'<video class="product-image" aria-label="'+e(p.name)+'" playsinline controls preload="metadata" src="'+e(p.mediaUrl)+'"></video>':p.mediaUrl||s.productImages[p.id]?'<img loading="lazy" class="product-image" src="'+e(p.mediaUrl||s.productImages[p.id])+'" alt="">':'<span class="product-symbol">'+icon('box')+'</span>')+'<div><h3>'+e(p.name)+'</h3><small>'+e(p.unit)+(p.sold_out?' · Épuisé':s.showAvailability?' · '+(Number(p.quantity??1)>0?'Disponible':'Indisponible'):'')+'</small></div>'+pricing(p)+'</article>').join(''):'<p>Aucun produit pour le moment.</p>')+'</div>';
 const first=blocks.find(b=>b.visible&&b.mobileVisible&&['catalog','collection','featured'].includes(b.type));
 const render=b=>{
  const title=b.title||'',body=b.body||'';
  const cta=b.link&&b.linkLabel?'<a class="shop-cta" href="'+e(b.link)+'">'+e(b.linkLabel)+'</a>':'';
  if(b.type==='hero')return '<div class="shop-hero '+hero+' tone-'+s.heroTone+'">'+(hero==='image'?'<img class="hero-image" src="'+e(s.heroImage)+'" alt="">':'')+'<div class="hero-copy"><span class="shop-kicker">BOUTIQUE</span><h2>'+e(title||s.tagline||name)+'</h2>'+(s.showIntro&&s.intro?'<p>'+e(body||s.intro)+'</p>':'')+(cta||(first?'<a class="shop-cta" href="#'+e(first.id)+'">Voir les produits ↓</a>':''))+'</div></div>';
  if(b.type==='catalog'||b.type==='featured'||b.type==='collection')return catalog(['featured','collection'].includes(b.type)&&b.productIds.length?products.filter(p=>b.productIds.includes(p.id)):products,title||(b.type==='featured'?'En vedette':s.sectionTitle||'Nos produits'),body||s.catalogSubtitle);
  if(b.type==='announcement')return '<div class="shop-banner">'+e(body||title||s.announcement)+'</div>';
  if(b.type==='video')return '<div class="shop-content">'+(b.video?'<video controls playsinline preload="none" src="'+e(b.video)+'"></video>':'')+'<h2>'+e(title)+'</h2>'+cta+'</div>';
  if(b.type==='quote')return '<blockquote class="shop-content">'+e(body)+(title?'<footer>'+e(title)+'</footer>':'')+'</blockquote>';
  if(b.type==='button')return cta||'<div class="shop-content">Ajoutez un lien</div>';
  if(['columns','gallery','accordion'].includes(b.type)){
   const items=b.blocks.map(item=>{
    const link=item.link&&item.label?'<a class="shop-cta" href="'+e(item.link)+'">'+e(item.label)+'</a>':'';
    const img=item.image?'<img class="block-image" src="'+e(item.image)+'" alt="">':'';
    return b.type==='accordion'?'<details class="shop-content"><summary>'+e(item.title)+'</summary><p>'+e(item.body)+'</p>'+link+'</details>':
     '<article class="shop-content">'+img+'<h3>'+e(item.title)+'</h3><p>'+e(item.body)+'</p>'+link+'</article>';
   }).join('');
   return '<div class="shop-section-title"><h2>'+e(title)+'</h2></div><div class="content-blocks '+b.type+'">'+items+'</div>';
  }
  if(b.type==='divider')return '<hr class="shop-divider">';
  if(b.type==='image')return '<div class="shop-content image-text">'+(b.image?'<img src="'+e(b.image)+'" alt="">':'')+'<div><h2>'+e(title)+'</h2><p>'+e(body)+'</p></div></div>';
  return '<div class="shop-content"><h2>'+e(title||(b.type==='faq'?'Questions fréquentes':''))+'</h2><p>'+e(body)+'</p>'+cta+'</div>';
 };
 return '<div class="storefront radius-'+s.radius+' font-'+s.font+' align-'+s.alignment+' density-'+s.density+' buttons-'+s.buttonStyle+' cards-'+s.cardStyle+' scale-'+s.headingScale+' mobile-cols-'+s.mobileColumns+' header-'+s.headerStyle+' logo-'+s.logoSize+' width-'+s.contentWidth+' body-'+s.bodySize+' ratio-'+s.cardRatio+'" style="'+css+'">'+
 (s.showAnnouncement&&s.announcement?'<div class="shop-banner">'+e(s.announcement)+'</div>':'')+
 (s.showBrand?'<div class="shop-brand">'+(s.logo?'<img src="'+e(s.logo)+'" alt="">':'<span class="shop-mark">'+e(name.slice(0,1).toUpperCase())+'</span>')+'<strong>'+e(s.brandName||name)+'</strong></div>':'')+
 (s.showNavigation&&s.navigation.length?'<nav class="shop-nav">'+s.navigation.map(l=>'<a href="'+e(l.url)+'">'+e(l.label)+'</a>').join('')+'</nav>':'')+
 (s.showSearch?'<label class="shop-search">Rechercher un produit<input type="search" placeholder="Rechercher…"></label>':'')+
 blocks.filter(b=>b.visible).map(b=>'<section id="'+e(b.id)+'" class="shop-block block-'+b.type+' tone-'+b.tone+' spacing-'+b.spacing+(b.mobileVisible?'':' desktop-only')+'" data-section="'+e(b.id)+'" style="text-align:'+b.align+';--block-columns:'+ (b.columns==='auto'?'auto-fit':b.columns) +'">'+render(b)+'</section>').join('')+
 (s.footer||s.footerLinks.length?'<footer class="shop-footer">'+e(s.footer)+s.footerLinks.map(l=>'<a href="'+e(l.url)+'">'+e(l.label)+'</a>').join('')+'</footer>':'')+'</div>';
}
export function wireStorefront(container){
 container.querySelectorAll('.shop-search input').forEach(input=>{
  input.oninput=()=>{
   const q=input.value.trim().toLocaleLowerCase();
   const root=input.closest('.storefront');
   root.querySelectorAll('[data-product-name]').forEach(p=>p.hidden=!p.dataset.productName.includes(q));
   root.querySelectorAll('.shop-products').forEach(group=>{
    let msg=group.querySelector('.no-results');
    if(!msg){msg=document.createElement('p');msg.className='no-results';msg.setAttribute('role','status');group.append(msg)}
    msg.textContent=q&&group.querySelector('[data-product-name]')&&!group.querySelector('[data-product-name]:not([hidden])')?'Aucun produit trouvé.':'';
    msg.hidden=!msg.textContent;
   });
  };
 });
}
export function settingsForm(raw,products=[]){
 const s=normalizeSettings(raw),e=escapeHtml;
 const field=(k,label,type='text')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+e(s[k])+'" '+(type==='text'?'maxlength="120"':'')+'></label>';
 const select=(k,label,opts)=>'<label>'+label+'<select name="'+k+'">'+opts.map(([v,l])=>'<option value="'+v+'" '+(s[k]===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>';
 const check=(k,l)=>'<label class="check"><input type="checkbox" name="'+k+'" '+(s[k]?'checked':'')+'> '+l+'</label>';
 return '<form id="shop-settings" class="settings-form"><section class="panel"><div class="section-heading">'+icon('store')+'<h2>Accueil de la boutique</h2></div>'+
 field('brandName','Nom affiché de la boutique')+field('tagline','Titre d’accueil')+'<label>Introduction<textarea name="intro" maxlength="400">'+e(s.intro)+'</textarea></label>'+field('announcement','Message du bandeau')+
 field('logo','Adresse HTTPS du logo','url')+field('heroImage','Adresse HTTPS de l’image d’accueil','url')+
 select('hero','En-tête',[['gradient','Dégradé'],['minimal','Épuré'],['image','Image']])+
 select('heroTone','Intensité du dégradé',[['subtle','Douce'],['balanced','Équilibrée'],['strong','Marquée']])+
 select('alignment','Alignement',[['left','À gauche'],['center','Centré']])+'</section>'+
 '<section class="panel"><div class="section-heading">'+icon('palette')+'<h2>Identité visuelle</h2></div><div class="color-grid">'+
 [['accent','Couleur principale'],['background','Fond'],['surface','Cartes'],['text','Texte']].map(([k,l])=>field(k,l,'color')).join('')+'</div>'+
 select('radius','Angles',[['rounded','Arrondis'],['soft','Légèrement arrondis'],['square','Droits']])+
 select('font','Typographie',[['modern','Moderne'],['classic','Classique']])+
 select('layout','Catalogue',[['cards','Cartes'],['list','Liste']])+
 select('density','Espacement',[['comfortable','Confortable'],['compact','Compact']])+
 select('buttonStyle','Forme des boutons',[['rounded','Arrondis'],['square','Droits'],['pill','Pilule']])+
 select('headerStyle','En-tête',[['standard','Standard'],['centered','Centré'],['compact','Compact']])+
 select('logoSize','Taille du logo',[['small','Petite'],['medium','Moyenne'],['large','Grande']])+
 select('contentWidth','Largeur du contenu',[['narrow','Étroite'],['wide','Large'],['full','Pleine largeur']])+
 select('bodySize','Taille du texte',[['small','Petite'],['normal','Standard'],['large','Grande']])+
 select('cardRatio','Format des images produit',[['square','Carré'],['portrait','Portrait'],['landscape','Paysage']])+
 field('buttonColor','Couleur des boutons','color')+field('mutedColor','Couleur secondaire','color')+
  select('headingScale','Taille des titres',[['small','Petite'],['normal','Standard'],['large','Grande']])+
 select('mobileColumns','Colonnes sur mobile',[['1','Une'],['2','Deux']])+
 select('cardStyle','Fond des fiches',[['gradient','Dégradé'],['flat','Uni'],['outline','Contour']])+'</section>'+
 '<section class="panel"><h2>Affichage</h2>'+field('sectionTitle','Titre du catalogue')+field('catalogSubtitle','Sous-titre du catalogue')+field('footer','Texte de pied de page')+
 [['showPrices','Afficher les prix'],['showAvailability','Afficher la disponibilité'],['showAnnouncement','Afficher le bandeau'],['showIntro','Afficher l’introduction'],['showBrand','Afficher le nom et le logo'],['showNavigation','Afficher la navigation'],['showSearch','Afficher la recherche']].map(([k,l])=>check(k,l)).join('')+'</section>'+
 '<details class="panel"><summary>Menus et liens</summary>'+
 ['navigation','footerLinks'].map((key)=>'<fieldset><legend>'+(key==='navigation'?'Menu principal':'Liens de pied de page')+'</legend>'+
 Array.from({length:8},(_,i)=>'<div class="link-fields"><label>Libellé '+(i+1)+'<input name="'+key+'-label-'+i+'" value="'+e(s[key][i]?.label||'')+'"></label><label>Adresse HTTPS ou ancre<input name="'+key+'-url-'+i+'" value="'+e(s[key][i]?.url||'')+'"></label></div>').join('')+'</fieldset>').join('')+'</details>'+
 '<details class="panel"><summary>Promotions</summary><p>Le prix de vente du catalogue reste le prix facturé. Pour afficher une réduction, indiquez un ancien prix supérieur au prix actuel. Effacez-le pour retirer le badge.</p>'+products.map(p=>'<label>'+e(p.name)+' · '+euros(p.price_cents??p.price)+' · Ancien prix (€)<input type="number" step="0.01" min="0" inputmode="decimal" name="offer:'+e(p.id)+'" value="'+(s.offers[p.id]?s.offers[p.id]/100:'')+'"></label>').join('')+'</details>'+
 '<details class="panel"><summary>Images des produits</summary><small>En formule gratuite, la boutique affiche jusqu’à trois photos. Les fichiers envoyés depuis Stocks sont prioritaires sur les liens.</small>'+products.map(p=>'<label>'+e(p.name)+'<input type="url" name="image:'+e(p.id)+'" value="'+e(s.productImages[p.id]||'')+'" placeholder="https://…"></label>').join('')+'</details><div class="form-actions"><button type="button" class="secondary" id="reset-settings">Réinitialiser les champs</button></div></form>';
}
export function readSettings(form){
 const f=new FormData(form),data=Object.fromEntries(f);
 for(const k of flags)data[k]=f.has(k);
 for(const key of ['navigation','footerLinks'])data[key]=Array.from({length:8},(_,i)=>({label:f.get(key+'-label-'+i)||'',url:f.get(key+'-url-'+i)||''})).filter(x=>x.label&&x.url);
 data.offers=Object.fromEntries([...f.entries()].filter(([k,v])=>k.startsWith('offer:')&&v).map(([k,v])=>[k.slice(6),Math.round(Number(v)*100)]));
 data.productImages=Object.fromEntries([...f.entries()].filter(([k,v])=>k.startsWith('image:')&&v).map(([k,v])=>[k.slice(6),v]));
 return normalizeSettings(data);
}
export const monthly={free:0,standard:90,pro:100,unlimited:200,premium:100};
export function netCents(t){
 const plan=t.plan==='free'?(t.trialPlan||'standard'):t.plan;
 const base=t.priceCents??monthly[plan]*100;
 return Math.round(base*(100-(t.discount??0))/100);
}
