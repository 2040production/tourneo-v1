import {normalizeSections,sectionTypes,escapeHtml as e,icon,storefront} from './experience.js?v=b86f3dc5249ac9a0';

export function mountEditor(root,{name,products,settings,sections,onSave}){
 let draft=normalizeSections(sections),selected=draft[0]?.id,mode='desktop',dirty=false,busy=false;
 let history=[],future=[],lastSnapshot='',previewTimer,drawer='';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const snapshot=()=>JSON.stringify({draft,settings});
 lastSnapshot=snapshot();
 root.innerHTML=`<div class="visual-editor studio">
  <header class="studio-bar"><div class="studio-title"><span class="studio-mark">✦</span><div><strong>Éditeur de boutique</strong><small id="studio-status">À jour</small></div></div>
  <div class="studio-tools"><div class="studio-modes" aria-label="Format de l’aperçu"><button type="button" data-mode="desktop" class="active">▣ <span>Ordinateur</span></button><button type="button" data-mode="mobile">▯ <span>Mobile</span></button></div>
  <button type="button" class="secondary" id="undo" aria-label="Annuler la modification" title="Annuler">↶</button><button type="button" class="secondary" id="redo" aria-label="Rétablir" title="Rétablir">↷</button>
  <button type="button" class="secondary" id="save-draft">Brouillon</button><button type="button" id="publish">Publier</button></div></header>
  <div class="studio-mobile-tabs"><button type="button" class="secondary" data-drawer="tree">Sections</button><button type="button" class="secondary" data-drawer="controls">Réglages</button><button type="button" class="secondary" data-drawer="">Aperçu</button></div>
  <div class="editor-grid studio-grid"><aside class="editor-tree panel"></aside><div class="editor-canvas"><div class="canvas-label">APERÇU EN DIRECT</div><div class="preview-frame"></div></div><section class="editor-controls panel"></section></div>
  <dialog class="studio-confirm"><form method="dialog"><h2>Publier la boutique ?</h2><p>Les modifications seront visibles dans la boutique publique.</p><div class="actions"><button value="cancel" class="secondary">Retour</button><button value="publish">Confirmer</button></div></form></dialog>
 </div>`;
 const tree=root.querySelector('.editor-tree'),controls=root.querySelector('.editor-controls'),frame=root.querySelector('.preview-frame'),bar=root.querySelector('.studio-bar'),studio=root.querySelector('.studio'),status=root.querySelector('#studio-status');
 const undo=bar.querySelector('#undo'),redo=bar.querySelector('#redo');
 function statusUpdate(){status.textContent=busy?'Enregistrement…':dirty?'Modifications non enregistrées':'À jour';status.classList.toggle('unsaved',dirty);undo.disabled=!history.length;redo.disabled=!future.length;}
 function remember(){
  const next=snapshot();if(next===lastSnapshot)return;
  history.push(lastSnapshot);if(history.length>60)history.shift();future=[];lastSnapshot=next;dirty=true;statusUpdate();
 }
 function restore(str){const state=JSON.parse(str);draft=state.draft;settings=state.settings;root.dispatchEvent(new CustomEvent('theme-restore',{detail:clone(settings)}));if(!draft.some(b=>b.id===selected))selected=draft[0]?.id;lastSnapshot=str;dirty=true;draw();preview();statusUpdate();}
 undo.onclick=()=>{if(!history.length)return;future.push(snapshot());restore(history.pop());};
 redo.onclick=()=>{if(!future.length)return;history.push(snapshot());restore(future.pop());};
 if(root.onThemeChange)root.removeEventListener('theme-change',root.onThemeChange);
 root.onThemeChange=ev=>{settings=ev.detail;changed();};root.addEventListener('theme-change',root.onThemeChange);
 function changed(){remember();preview();}
 function selectSection(id,open=false){if(!draft.some(b=>b.id===id))return;selected=id;draw();highlight();if(open&&studio.getBoundingClientRect().width<=740)setDrawer('controls');}
 function highlight(){frame.querySelectorAll('[data-section]').forEach(el=>el.classList.toggle('inspected',el.dataset.section===selected));}
 function preview(){
  const canvas=root.querySelector('.editor-canvas'),scroll=canvas.scrollTop;
  frame.className='preview-frame '+mode;frame.innerHTML=storefront(name,products,settings,draft);
  frame.querySelectorAll('[data-section]').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Modifier la section');el.onclick=ev=>{ev.preventDefault();selectSection(el.dataset.section,true);};el.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();selectSection(el.dataset.section,true);}};});
  const search=frame.querySelector('.shop-search input');
  if(search)search.oninput=()=>{const q=search.value.trim().toLocaleLowerCase();frame.querySelectorAll('[data-product-name]').forEach(p=>p.hidden=!p.dataset.productName.includes(q));};
  highlight();canvas.scrollTop=scroll;
 }
 function queuePreview(){clearTimeout(previewTimer);previewTimer=setTimeout(preview,100);}
 function setDrawer(d){drawer=d;studio.dataset.drawer=d;studio.querySelectorAll('[data-drawer]').forEach(b=>b.classList.toggle('active',b.dataset.drawer===d));}
 studio.querySelectorAll('[data-drawer]').forEach(b=>b.onclick=()=>setDrawer(b.dataset.drawer));setDrawer('');
 function move(id,to){const from=draft.findIndex(b=>b.id===id);if(from<0||to<0||to>=draft.length||from===to)return;draft.splice(to,0,draft.splice(from,1)[0]);selected=id;changed();draw();preview();}
 function draw(){
  tree.innerHTML='<div class="studio-panel-title"><span>STRUCTURE</span><h2>Sections</h2></div><p class="lead">Déplacez les sections ou utilisez les flèches.</p><div class="tree-list">'+
   draft.map((b,i)=>'<div class="tree-row '+(selected===b.id?'selected':'')+'" draggable="true" data-id="'+e(b.id)+'"><span class="drag-grip" title="Déplacer" aria-hidden="true">⠿</span><button type="button" class="tree-select" data-select="'+e(b.id)+'">'+(b.visible?'':'◌ ')+e(sectionTypes[b.type])+'</button><div class="move-tools"><button type="button" data-up="'+e(b.id)+'" aria-label="Monter" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-down="'+e(b.id)+'" aria-label="Descendre" '+(i===draft.length-1?'disabled':'')+'>↓</button></div></div>').join('')+'</div>'+
   '<div class="add-section-box"><label>Ajouter une section<select id="section-type"><option value="">Choisir un bloc</option>'+Object.entries(sectionTypes).map(([k,v])=>'<option value="'+k+'">'+e(v)+'</option>').join('')+'</select></label><button type="button" id="add-section">+ Ajouter</button></div>';
  tree.querySelectorAll('[data-select]').forEach(x=>x.onclick=()=>selectSection(x.dataset.select,true));
  tree.querySelectorAll('[data-up]').forEach(x=>x.onclick=()=>move(x.dataset.up,draft.findIndex(b=>b.id===x.dataset.up)-1));
  tree.querySelectorAll('[data-down]').forEach(x=>x.onclick=()=>move(x.dataset.down,draft.findIndex(b=>b.id===x.dataset.down)+1));
  tree.querySelectorAll('.tree-row').forEach(row=>{
   row.ondragstart=ev=>{ev.dataTransfer.setData('text/plain',row.dataset.id);ev.dataTransfer.effectAllowed='move';row.classList.add('dragging');};
   row.ondragend=()=>tree.querySelectorAll('.tree-row').forEach(x=>x.classList.remove('dragging','drop-target'));
   row.ondragover=ev=>{ev.preventDefault();row.classList.add('drop-target');};
   row.ondragleave=()=>row.classList.remove('drop-target');
   row.ondrop=ev=>{ev.preventDefault();move(ev.dataTransfer.getData('text/plain'),draft.findIndex(b=>b.id===row.dataset.id));};
  });
  tree.querySelector('#add-section').onclick=()=>{const type=tree.querySelector('#section-type').value;if(!type||draft.length>=30)return;const id='block-'+crypto.randomUUID();draft.push({id,type,visible:true,mobileVisible:true,title:'',body:'',image:'',align:'left',tone:'theme',columns:'auto',productIds:[],blocks:[]});selected=id;changed();draw();preview();};
  const b=draft.find(x=>x.id===selected);
  if(!b){controls.innerHTML='<h2>Réglages</h2><p>Ajoutez une section.</p>';return;}
  const select=(key,label,values)=>'<label>'+label+'<select name="'+key+'">'+values.map(([v,l])=>'<option value="'+v+'" '+(b[key]===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>';
  controls.innerHTML='<div class="studio-panel-title"><span>SECTION</span><h2>'+e(sectionTypes[b.type])+'</h2></div><form>'+
   '<label class="check"><input name="visible" type="checkbox" '+(b.visible?'checked':'')+'> Afficher la section</label><label class="check"><input name="mobileVisible" type="checkbox" '+(b.mobileVisible!==false?'checked':'')+'> Afficher sur mobile</label>'+
   '<label>Titre<input name="title" maxlength="120" value="'+e(b.title)+'"></label><label>Texte<textarea name="body" maxlength="1500">'+e(b.body)+'</textarea></label>'+
   (b.type==='image'?'<label>Image HTTPS<input type="url" name="image" value="'+e(b.image)+'"></label>':'')+
   '<label>Libellé du lien<input name="linkLabel" maxlength="60" value="'+e(b.linkLabel||'')+'"></label><label>Destination HTTPS ou ancre<input name="link" value="'+e(b.link||'')+'"></label>'+
   (b.type==='video'?'<label>Vidéo HTTPS<input type="url" name="video" value="'+e(b.video||'')+'"></label>':'')+
   select('spacing','Espacement',[['compact','Compact'],['normal','Standard'],['large','Large']])+
   select('align','Alignement',[['left','Gauche'],['center','Centre'],['right','Droite']])+select('tone','Style',[['theme','Thème'],['accent','Accent'],['surface','Carte']])+
   (['catalog','featured','collection'].includes(b.type)?select('columns','Colonnes',[['auto','Automatique'],['2','2'],['3','3'],['4','4']]):'')+
   (['featured','collection'].includes(b.type)?'<fieldset><legend>Produits en vedette</legend>'+products.map(p=>'<label class="check"><input type="checkbox" name="product" value="'+e(p.id)+'" '+(b.productIds.includes(p.id)?'checked':'')+'> '+e(p.name)+'</label>').join('')+'</fieldset>':'')+
   '<div class="actions"><button type="button" class="secondary" id="duplicate">Dupliquer</button><button type="button" class="secondary danger" id="remove">Supprimer</button></div></form>';
  const form=controls.querySelector('form');form.onsubmit=ev=>ev.preventDefault();
  form.oninput=()=>{const f=new FormData(form);for(const k of ['title','body','image','align','tone','columns','linkLabel','link','video','spacing'])if(f.has(k))b[k]=f.get(k);b.visible=f.has('visible');b.mobileVisible=f.has('mobileVisible');b.productIds=f.getAll('product');remember();queuePreview();};
  if(['columns','gallery','accordion'].includes(b.type)){
   const box=document.createElement('div');box.className='nested-blocks';
   const renderBlocks=()=>{
    box.innerHTML='<h3>Éléments</h3>'+b.blocks.map((item,i)=>'<fieldset><legend>Élément '+(i+1)+'</legend>'+
     ['title','body','image','label','link'].map(k=>'<label>'+({title:'Titre',body:'Texte',image:'Image HTTPS',label:'Libellé du lien',link:'Lien HTTPS ou ancre'}[k])+'<input data-item="'+i+'" data-field="'+k+'" value="'+e(item[k]||'')+'"></label>').join('')+
     '<div class="actions"><button type="button" class="secondary" data-item-up="'+i+'" '+(i===0?'disabled':'')+'>Monter</button><button type="button" class="secondary" data-item-remove="'+i+'">Retirer</button></div></fieldset>').join('')+
     '<button type="button" id="add-item" '+(b.blocks.length>=12?'disabled':'')+'>Ajouter un élément</button>';
    box.querySelectorAll('[data-item]').forEach(input=>input.oninput=()=>{b.blocks[Number(input.dataset.item)][input.dataset.field]=input.value;remember();queuePreview();});
    box.querySelectorAll('[data-item-remove]').forEach(btn=>btn.onclick=()=>{b.blocks.splice(Number(btn.dataset.itemRemove),1);remember();renderBlocks();preview();});
    box.querySelectorAll('[data-item-up]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.itemUp);if(i>0){b.blocks.splice(i-1,0,b.blocks.splice(i,1)[0]);remember();renderBlocks();preview();}});
    box.querySelector('#add-item').onclick=()=>{if(b.blocks.length<12){b.blocks.push({title:'',body:'',image:'',label:'',link:''});remember();renderBlocks();preview();}};
   };
   b.blocks=b.blocks||[];form.prepend(box);renderBlocks();
  }
  controls.querySelector('#duplicate').onclick=()=>{if(draft.length>=30)return;const copy={...clone(b),id:'block-'+crypto.randomUUID()};draft.splice(draft.indexOf(b)+1,0,copy);selected=copy.id;changed();draw();preview();};
  controls.querySelector('#remove').onclick=()=>{draft=draft.filter(x=>x!==b);selected=draft[0]?.id;changed();draw();preview();};
 }
 bar.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;bar.querySelectorAll('[data-mode]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});preview();});
 async function save(publish){
  if(busy)return;busy=true;statusUpdate();const buttons=[bar.querySelector('#save-draft'),bar.querySelector('#publish')];buttons.forEach(b=>b.disabled=true);
  try{const saved=snapshot();await onSave({settings:clone(settings),sections:normalizeSections(draft)},publish);if(snapshot()===saved)dirty=false;}
  catch(err){dirty=true;}finally{busy=false;buttons.forEach(b=>b.disabled=false);statusUpdate();}
 }
 bar.querySelector('#save-draft').onclick=()=>void save(false);
 const dialog=root.querySelector('.studio-confirm');
 bar.querySelector('#publish').onclick=()=>{dialog.returnValue='';dialog.showModal();};
 dialog.onclose=()=>{if(dialog.returnValue==='publish')void save(true);dialog.returnValue='';};
 preview();draw();statusUpdate();
}