"use strict";
(() => {
 if((location.protocol!=="https:"&&location.hostname!=="localhost")||!("serviceWorker" in navigator))return;
 const footer=document.querySelector("footer");
 if(!footer)return;
 const status=document.createElement("p");status.className="offline-status";status.setAttribute("role","status");footer.append(status);
 let ready=false;
 function show(){status.textContent=ready?(navigator.onLine?"Offline demo ready on this device":"Offline mode · cached archived evidence"):(navigator.onLine?"Preparing offline archive…":"Offline archive not yet available");}
 show();window.addEventListener("online",show);window.addEventListener("offline",show);
 navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(()=>{ready=true;show();}).catch(()=>{status.textContent="Offline storage unavailable. Online research pages remain accessible.";});
})();
