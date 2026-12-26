import {loadCampaign} from "./research-data.js";
import {renderSystemBars} from "./research-ui.js";
const out=document.querySelector("#overview-bars");
loadCampaign().then(({cases})=>renderSystemBars(out,cases)).catch(()=>{out.textContent="Comparison unavailable. Open the pinned research release or retry the page.";});
