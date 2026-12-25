import {bootstrapApplication} from '@angular/platform-browser';
import {Game} from './app/game';
bootstrapApplication(Game).catch(error=>console.error(error));
if ('serviceWorker' in navigator && location.protocol==='https:') {
  addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
