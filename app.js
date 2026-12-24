
import * as db from './supabase-client.js?v=eb4be782cd84e1b4';
import {openInvite,openConnected} from './connected.js?v=eb4be782cd84e1b4';
const host=document.querySelector('#content'), toast=document.querySelector('#toast');
function notice(s){
 toast.textContent=s;toast.hidden=false;
 clearTimeout(notice.timer);notice.timer=setTimeout(()=>toast.hidden=true,4000);
}
try{
 await db.connect();
 if(db.captureInvite())openInvite(host,notice);
 else await openConnected(host,notice);
}catch{host.textContent='Connexion indisponible. Actualisez la page.';}
