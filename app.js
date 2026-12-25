
import * as db from './supabase-client.js?v=e3de34de7ecb9a55';
import {openInvite,openConnected} from './connected.js?v=e3de34de7ecb9a55';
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
