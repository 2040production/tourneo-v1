import {actor,rpc} from './supabase-client.js?v=30c8e6614deddce5';

const prefix='Message chiffré · ';
const utf8=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
function base64(b){
 let out='';
 for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));
 return btoa(out);
}
function stored(id,value){
 return new Promise((ok,fail)=>{
  const req=indexedDB.open('tourneo.private.chats',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('devices');
  req.onerror=()=>fail(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction('devices',value?'readwrite':'readonly'),store=tx.objectStore('devices');
    const q=value?store.add(value,id):store.get(id);
    tx.oncomplete=()=>ok(q.result);tx.onabort=()=>fail(tx.error);
   }catch(e){fail(e)}finally{db.close()}
  };
 });
}
async function identity(lib,id){
 const additionalData=utf8.encode(id);
 let row=await stored(id);
 if(!row){
  const pair=await lib.generateKey({type:'ecc',curve:'curve25519Legacy',userIDs:[{name:'TOURNEO'}],format:'binary'});
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const secret=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,pair.privateKey);
  try{await stored(id,{key,iv,secret})}catch(err){if(err.name!=='ConstraintError')throw err}
  row=await stored(id);
 }
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData},row.key,row.secret);
 const key=await lib.readPrivateKey({binaryKey:new Uint8Array(raw)});
 return {key,pub:base64(key.toPublic().write())};
}
const nonce=m=>m.body?.startsWith(prefix)?m.body.slice(prefix.length):'';
const registry=new WeakMap();
export function protectedRoom(form,args){
 if(registry.has(form))return registry.get(form);
 const box=document.createElement('aside');
 box.className='chatShield';
 box.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 1 1 10 0v3"/></svg><div><strong role="status">Préparation du chiffrement…</strong><small></small><details hidden><summary>Vérifier le code de sécurité</summary><p>Comparez ce code sur les appareils participants par un autre moyen. Il change à chaque nouvel appareil. Un nouvel appareil ne peut pas lire les anciens messages.</p><code></code></details></div>';
 const title=box.querySelector('strong'),info=box.querySelector('small'),details=box.querySelector('details');
 const before=form.parentElement.querySelector('[role=log],[data-notes],[data-chat-start]')||form;
 before.before(box);
 const user=actor(),files=new Map(),plain=new Map();
 let init,last='',ready=false,review=false,updated=0;
 const legacy=' Les anciens messages non chiffrés sont signalés.';
 async function prepare(){
  if(!crypto.subtle||!indexedDB)throw Error('Navigateur incompatible');
  const lib=await import('./openpgp.js?v=30c8e6614deddce5');
  const id=await hash(JSON.stringify([location.origin,location.pathname,args.p_order,args.p_tour,args.p_token||user,args.p_token?.startsWith('account:')?user:null]));
  return {lib,...await identity(lib,id)};
 }
 async function call(data){
  if(actor()!==user||!form.isConnected)throw Error('Rouvrez la discussion.');
  return rpc('platform_envelope',{p_order:null,p_tour:null,p_tenant:null,p_token:null,...args,p_data:data});
 }
 async function sync(messages=[],force=false){
  const stamp=messages.map(m=>m.id).join(',');
  if(!force&&ready&&last===stamp&&Date.now()-updated<15000)return;
  try{
   const {pub,lib,key}=await (init??=prepare());
   const read=messages.map(nonce).filter(n=>n&&!plain.has(n));
   const state=await call({pub,read});
   const list=state.devices||[],devices=list.map(d=>d.id);
   if(!list.some(d=>d.pub===pub&&d.role===state.role))throw Error('Accès retiré');
   for(const d of list)if(await hash(d.pub)!==d.id)throw Error('Clé incorrecte');
   const code=await hash(JSON.stringify([state.room,devices]));
   const pin='tourneo.chat.code.'+await hash(pub);
   const prior=localStorage.getItem(pin);
   const changed=!!prior&&prior!==code;
   if(changed)review=true;
   box.querySelector('code').textContent=code.match(/.{4}/g).join(' ');
   details.hidden=false;
   ready=list.some(d=>d.role!==state.role);
   if(ready&&!prior)localStorage.setItem(pin,code);
   title.textContent=ready?'Chiffrement de bout en bout':'En attente du premier destinataire';
   const recipients=[...new Set(list.filter(d=>d.role!==state.role).map(d=>d.role))].sort().join(', ');
   info.textContent=(ready?'Messages et fichiers chiffrés pour les appareils enregistrés. Destinataires actuels : '+recipients+'.':'L’autre participant doit ouvrir cette discussion une première fois. Aucun envoi en clair.')+(messages.some(m=>!nonce(m)&&m.author!=='TOURNEO')?legacy:'');
   if(changed)details.open=true;
   for(const m of messages){
    const n=nonce(m),packet=state.packets?.[n];
    if(!n||!packet||(!m.managerPreview&&String(packet.id)!==String(m.id)))continue;
    try{
     const verificationKeys=await lib.readKey({binaryKey:bytes(packet.pub)});
     if(verificationKeys.isPrivate())throw Error();
     const message=await lib.readMessage({binaryMessage:bytes(packet.packet)});
     const result=await lib.decrypt({message,decryptionKeys:key,verificationKeys,expectSigned:true});
     await result.signatures[0].verified;
     const x=JSON.parse(result.data);
     if(x.room!==state.room||x.author!==(m.managerPreview?packet.author:m.author)||x.nonce!==n||typeof x.body!=='string'||x.body.length>1000)throw Error();
     if(x.file){
      if(!['jpeg','pdf'].includes(x.kind)||typeof x.file!=='string'||x.file.length>1400000)throw Error();
      const raw=atob(x.file);
      if(x.kind==='pdf'?!raw.startsWith('%PDF-'):!raw.startsWith('\xff\xd8\xff'))throw Error();
      files.set(String(m.id),x.file);
     }
     plain.set(n,{id:m.id,body:x.body,attachment:x.file?x.kind:null});
    }catch{plain.set(n,{id:m.id,body:'Message chiffré indisponible sur cet appareil.',locked:true})}
   }
   last=stamp;updated=Date.now();
   if(force&&review){
    if(!confirm('Les appareils ont changé. Comparez le code avec les participants avant de continuer.\n\n'+box.querySelector('code').textContent+'\n\nAutoriser ces appareils ?'))throw Error('Les appareils ont changé. Vérifiez le code avant de renvoyer.');
    localStorage.setItem(pin,code);review=false;
   }
   return {lib,key,pub,state,list,devices};
  }catch(err){
   if(details.open&&err.message.startsWith('Les appareils'))throw err;
   init=null;ready=false;details.hidden=true;
   title.textContent='Chiffrement indisponible';
   info.textContent='Envoi bloqué. Rouvrez la discussion pour réessayer.';
   if(force)throw Error(info.textContent);
  }
 }
 async function decode(messages){
  await sync(messages);
  return messages.map(m=>{
   const n=nonce(m),x=plain.get(n);
   if(!n)return {...m,body:(m.author==='TOURNEO'?'[Statut de livraison] ':'[Message non chiffré] ')+m.body};
   return {...m,...(x&&x.id===m.id?x:{body:'Message chiffré indisponible sur cet appareil.',locked:true})};
  });
 }
 async function send(body,file={}){
  const {lib,key,pub,state,list,devices}=await sync([],true);
  if(!ready)throw Error('Le destinataire doit ouvrir la discussion avant votre premier envoi.');
  const encryptionKeys=await Promise.all(list.map(async d=>{
   const publicKey=await lib.readKey({binaryKey:bytes(d.pub)});
   if(publicKey.isPrivate())throw Error('Clé invalide');
   return publicKey;
  }));
  const n=crypto.randomUUID();
  const message=await lib.createMessage({text:JSON.stringify({room:state.room,nonce:n,author:state.role,body,...file})});
  const encrypted=await lib.encrypt({message,encryptionKeys,signingKeys:key,format:'binary'});
  await call({pub,nonce:n,devices,packet:base64(encrypted)});
 }
 const room={decode,send,files};
 registry.set(form,room);
 return room;
}
