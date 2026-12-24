// TOURNEO CORE 0.1.0 — pure ES module, never reads session or database.
export const version='0.1.0';
export function cents(text){
 const raw=String(text).trim().replace(',','.');
 if(!/^-?\d{1,9}(?:\.\d{1,2})?$/.test(raw))throw Error('Montant invalide. Deux décimales au maximum.');
 const [whole,part='']=raw.replace('-','').split('.');
 return (raw.startsWith('-')?-1:1)*(Number(whole)*100+Number(part.padEnd(2,'0')));
}
export function units(value){
 const n=Number(value), scaled=Math.round(n*1000);
 if(value==null||value===''||!Number.isSafeInteger(scaled)||n<0||Math.abs(n-scaled/1000)>1e-8)throw Error('Quantité invalide.');
 return scaled;
}
export function stock(physical,reservations){
 const total=units(physical),reserved=reservations.reduce((s,n)=>s+units(n),0);
 return {physical:total/1000,reserved:reserved/1000,available:(total-reserved)/1000,consistent:reserved<=total};
}
export function margin(revenue,cost){
 if(cost==null)return null;
 if(!Number.isSafeInteger(revenue)||!Number.isSafeInteger(cost))throw Error('Montant hors limites.');
 return revenue-cost;
}
export function completed(status){return ['delivered','cancelled'].includes(status)}
export function explain(err){
 const message=String(err?.message||'');
 if(/premium_required/.test(message))return 'Cette importation nécessite la formule Premium.';
 if(/duplicate key|23505/.test(message))return 'Écriture déjà enregistrée. Actualisez avant de réessayer.';
 if(/failed to fetch|network|timeout/i.test(message))return 'Connexion interrompue. Vérifiez le dernier mouvement avant de recommencer.';
 return message||'Action indisponible.';
}
