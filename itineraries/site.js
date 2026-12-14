(function travelRuntime(){
 const root=document.querySelector("#app"),slug=document.body.dataset.trip||"sri-lanka",fmt=n=>new Intl.NumberFormat("pl-PL",{maximumFractionDigits:0}).format(n)+" zł",esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x])),safe=u=>/^https:\/\//.test(u||""),link=(u,t)=>safe(u)?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t} ↗</a>`:String(u||"").startsWith("#")?`<a href="${esc(u)}">${t} →</a>`:"",date=(d)=>new Date(d+"T12:00:00Z");
 let data, selected={},hotelChoices={},valueMode=true,dayFilter="All",baseFilter="All",map=null,mapTilesUnavailable=false;
 const eur=4.35;
 let privateInput=typeof window.takePrivateTripInput==="function"?window.takePrivateTripInput():null;
 let hourlyRateEur=privateInput?.hourlyRateEur??null,weeklyHours=privateInput?.weeklyHours??null,lossPercent=privateInput?.lossPercent??null,privateMode=hourlyRateEur!==null;
 privateInput=null;
 const stateKey="travel-protocol-"+slug+"-2026";
 try { const x=JSON.parse(localStorage.getItem(stateKey)||"{}");selected=x.selected||{};hotelChoices=x.hotels||{};valueMode=x.valueMode!==false; } catch {}
 const store=()=>{try{localStorage.setItem(stateKey,JSON.stringify({selected,hotels:hotelChoices,valueMode}))}catch{}};
 store();
 const chosen=a=>selected[a.id]??a.selected;
 const currentHotel=b=>b.hotels[Number(hotelChoices[b.id]||0)]||b.hotels[0];
 const workDays=()=>{let a=date(data.dateStart),b=date(data.dateEnd),n=0;for(let p=new Date(a);p<=b;p.setUTCDate(p.getUTCDate()+1)){if(p.getUTCDay()>0&&p.getUTCDay()<6)n++}return n};
 const cash=()=>{const p=data.budget,agency=data.kind==="agency",h=[...data.bases].reverse().map(currentHotel).find(h=>Number.isFinite(h.packagePLN)),base=agency?(h?.packagePLN??p.packagePLN):p.flightPLN+data.bases.reduce((v,b)=>v+b.nights*currentHotel(b).nightPLN,0);const cats={travel:base,food:h?.foodPLN??p.foodPLN,car:p.transportPLN,training:h?.gymPLN??p.gymPLN,entry:p.visaPLN,insurance:p.insurancePLN,sim:p.dataPLN,other:p.otherPLN,experiences:0};for(const a of data.activities)if(chosen(a))cats.experiences+=a.pricePLN||0;const sub=Object.values(cats).reduce((a,b)=>a+b,0),reserve=sub*p.reserve/100,items=agency?[{label:"Complete package for two · "+(h?.name||"operator quote"),value:base,source:h?.url}]:[{label:"Return flights for two",value:p.flightPLN},...data.bases.map(b=>({label:b.name+" · "+b.nights+" room nights · "+currentHotel(b).name,value:b.nights*currentHotel(b).nightPLN,source:currentHotel(b).url}))];for(const [k,l] of [["food","Meals outside included board"],["car","Private transfers and local transport"],["training","Gym passes and rides for two"],["entry","Visa / entry / work-permission reserve"],["insurance","Travel insurance for two"],["sim","SIM cards and mobile data"],["other","Laundry, tips and minor costs"]])items.push({label:l,value:cats[k]});for(const a of data.activities)if(chosen(a)&&a.pricePLN)items.push({label:"Experience · "+a.name,value:a.pricePLN,source:a.source});for(const item of p.itemDetails||[])items.push({label:"Included sub-allocation · "+item.name,value:null,note:item.note});return {cats,sub,reserve,total:sub+reserve,items};};
 const econ=()=>{
   if(!privateMode||hourlyRateEur===null||weeklyHours===null||lossPercent===null)return null;
   const days=workDays();
   return {days,percentage:lossPercent,amount:days*(weeklyHours/5)*hourlyRateEur*eur*lossPercent/100};
 };
 const google=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
 const getPhoto=x=>x?.photo||x?.image||data.hero.photo;
 const photobox=(x,cl="")=>`<div class="${cl}"><img loading="lazy" src="${esc(getPhoto(x))}" alt="${esc(x.name||x.title||data.name)}" onerror="this.style.opacity='.32'"><div class="small" style="padding:5px 8px;background:#f1eee6">${link(x.photoSource||x.source||data.hero.source,"Photo source")} · ${esc(x.photoCredit||"Source photography; may show a different room or season")}</div></div>`;
 const tags=(...list)=>`<div class="meta">${list.filter(Boolean).map(x=>`<span class="chip ${/Optional|not before|Full day|expedition|unverified|unavailable/i.test(x)?"warn":/after work|night/i.test(x)?"night":"must"}">${esc(x)}</span>`).join("")}</div>`;
 const title=(k,t,desc)=>`<div class="section-head"><div><div class="caps">${esc(k)}</div><h2>${esc(t)}</h2>${desc?`<p>${esc(desc)}</p>`:""}</div></div>`;
 const head=()=>`<div class="sitebar"><a class="brand" href="../"><span>TRAVEL</span> PROTOCOL</a><div class="switch"><a href="../itineraries/">Compare destinations</a><a href="../">Packing checklist</a>${slug==="sri-lanka"?'<a href="previous.html">Earlier Sri Lanka plan</a>':""}</div></div>
 <div class="hero"><div class="hero-copy"><span class="eyebrow">${esc(data.dateLabel)} · For two</span><h1>${esc(data.title)}</h1><p>${esc(data.tagline)}</p><p class="hero-quote">${esc(data.workLabel)}</p></div><div class="hero-photo"><img src="${esc(data.hero.photo)}" alt="${esc(data.hero.alt||data.name)}"><div class="credit">${link(data.hero.source,"Representative photo")}</div></div></div>
 <nav class="nav" id="guide-nav">${["route","days","experiences","hotels","gyms","budget"].map(k=>`<a href="#${k}">${k[0].toUpperCase()+k.slice(1)}</a>`).join("")}<a href="../itineraries/">Compare 6</a></nav>`;
 const placeCard=b=>`<a href="#hotels" title="${esc(b.name)}"><b>${esc(b.name)}</b><span>${esc(b.dates)} · ${b.nights} nights</span><small>${esc(b.mood)} · ${esc(b.drive||"stay")}</small></a>`;
 const primary=()=>{const c=cash(),e=econ();return `${title("First look","The route in one view",data.routeNote)}<div class="grid ${e?"":"two"}" data-summary-grid><div class="panel"><div class="caps">Cash for two</div><h3 style="margin-top:8px">${fmt(c.total)}</h3><p>Includes the current experience choices and ${data.budget.reserve}% variable reserve; estimates, not live package availability.</p></div>${e?`<div class="panel" data-private><div class="caps">Private income estimate</div><h3 style="margin-top:8px">${fmt(e.amount)}</h3><p>${e.days} calendar weekdays with your entered hours and work reduction. Separate from cash spend.</p></div>`:""}<div class="panel"><div class="caps">Everyday lifestyle</div><h3 style="margin-top:8px">${esc(data.gymHeadline)}</h3><p>${esc(data.lifestyle)}</p></div></div><div class="route" style="margin:22px 0">${data.bases.map(placeCard).join("")}</div><div class="map-layout"><div><div id="route-map" class="mapbox" aria-label="Interactive map of route and places"></div><p id="route-map-warning" class="warntext" role="status" aria-live="polite" hidden></p></div><div class="maplist">${data.bases.map((b,i)=>`<a href="${google(b.name+', '+data.country)}" target="_blank" rel="noopener noreferrer"><b>${i+1} · ${esc(b.name)}</b><small>${esc(b.dates)} · ${esc(b.drive||"Arrival from previous base")}</small></a>`).join("")}${data.gyms.map(g=>`<a href="${google(g.name+', '+g.location+', '+data.country)}" target="_blank" rel="noopener noreferrer"><b>🏋️ ${esc(g.name)}</b><small>${esc(g.location)} · ${g.roadKm} km from hotel</small></a>`).join("")}</div></div><div class="warntext">${esc(data.critical||"Verify operators, room internet and weather before booking.")}</div>`;};
 const timeline=()=>title("Practical day planning","How the days fit","Before-work outings protect calls; full-day trips are on weekends or require time off. Times are local.")+`<div class="pills" style="margin-bottom:15px">${["All","Before work","Weekend","Transfer","After work"].map(k=>`<button data-day-filter="${k}" class="${k===dayFilter?"active":""}">${k}</button>`).join("")}</div><div id="day-rows">${data.days.filter(d=>dayFilter==="All"||d.type===dayFilter).map(d=>`<details class="day" ${d.open?"open":""}><summary><span><b>${esc(d.date)}</b><small>${esc(d.weekday||"")}</small></span><span><b>${esc(d.title)}</b><small>${esc(d.summary)}</small></span><span class="chip ${d.type==="Weekend"?"warn":""}">${esc(d.type)}</span></summary><div class="day-body"><p>${esc(d.detail)}</p><div class="step"><b>Timing</b><span>${esc(d.time||"Flexible")}</span><b>${esc(d.work||"")}</b></div>${d.activities?.length?`<div class="dayphotos">${d.activities.map(id=>{const a=data.activities.find(a=>a.id===id);return a?`<a class="dayphoto" href="#exp-${esc(a.id)}"><img loading="lazy" src="${esc(a.photo)}" alt="${esc(a.name)}"><span><b>${esc(a.name)}</b><small>${esc(a.duration)} · ${fmt(a.pricePLN||0)} for two · ${esc(a.fit)}</small></span></a>`:""}).join("")}</div>`:""}<p class="small">${esc(d.risk||"Allow a traffic/weather buffer.")}</p></div></details>`).join("")||'<p>No days match this filter.</p>'}</div>`;
 const activityCards=()=>title("Adventure, nature and views","Experiences worth their place","The photo, time commitment, distance and actual trade-off matter more than a generic top-ten ranking.")+`<div class="pills" style="margin-bottom:17px">${["All",...data.bases.map(x=>x.name)].map(k=>`<button data-area="${esc(k)}" class="${k===baseFilter?"active":""}">${esc(k)}</button>`).join("")}</div><div class="grid" id="activity-grid">${data.activities.filter(a=>baseFilter==="All"||a.base===baseFilter).map(a=>`<article class="card" id="exp-${esc(a.id)}">${photobox(a)}<div class="inside"><div class="caps">${esc(a.base)}</div><h3 class="title">${esc(a.name)}</h3>${tags(a.priority,a.fit)}<p>${esc(a.why)}</p><div class="facts rowline"><div class="fact">At the attraction<strong>${esc(a.duration)}</strong></div><div class="fact">From base / transport<strong>${esc(a.travel)}</strong></div><div class="fact">Walking / distance<strong>${esc(a.distance||"See directions")}</strong></div><div class="fact">For two<strong class="em">${a.pricePLN?fmt(a.pricePLN):"Free / included"}</strong></div></div><p style="margin-top:14px"><b>Instagram:</b> ${esc(a.shot)}</p><div class="warntext">${esc(a.downside||"Confirm operating conditions and availability.")}</div><div class="links">${link(a.source,"Price / operator")} · ${link(google(a.name+", "+data.country),"Map / directions")}</div><label class="rowline" style="display:block"><input type="checkbox" data-act="${a.id}" ${chosen(a)?"checked":""}> Include in the trip and budget ${a.pricePLN?`(+${fmt(a.pricePLN)})`:""}</label></div></article>`).join("")}</div>`;
 const hotelCards=()=>title("Affordable luxury over luxury","Hotels you actually live in","Self-booked prices are room targets for TWO, not confirmed holiday availability. Agency pages compare TOTAL package quotes for two; different hotel choices may mean different departure airports and trip lengths.")+`<div class="grid two">${data.bases.map(b=>`<article class="card"><div class="inside"><div class="caps">${esc(b.name)} · ${esc(b.dates)} · ${b.nights} nights</div><h3 style="margin:8px 0 14px">${esc(b.mood)}</h3><p>${esc(b.benefit)}</p>${b.hotels.map((h,i)=>`<div style="border-top:1px solid var(--line);margin:13px 0;padding-top:13px">${h.photo?photobox(h):""}<label style="display:block;margin:10px 0"><input type="radio" name="hotel-${b.id}" data-hotel="${b.id}" value="${i}" ${currentHotel(b)===h?"checked":""}> <b>${esc(h.name)}</b> · <strong class="em">${data.kind==="agency"?fmt(h.packagePLN||data.budget.packagePLN)+" complete two-person package":fmt(h.nightPLN)+" / night for two"}</strong></label><p>${esc(h.reason)}</p><p class="small">${h.board?"Board: "+esc(h.board)+". ":""}${data.kind==="agency"?"Compare departure airport, trip length and festive supplements. ":""}Price status: ${esc(h.status||"Planning budget, not an available quote")}</p>${link(h.url,"View hotel / check your dates")}</div>`).join("")}</div></article>`).join("")}</div>`;
 const gymCards=()=>title("Lift properly, don't just tick the box","Gyms near each base","Passes and journeys for two. Where the hotel gym is basic, this is stated plainly.")+`<div class="grid">${data.gyms.map(g=>`<article class="card">${g.photo?photobox(g):""}<div class="inside"><div class="caps">${esc(g.location)}</div><h3 class="title">${esc(g.name)}</h3><p>${esc(g.equipment)}</p><div class="facts rowline"><div class="fact">Return commute<strong>${esc(g.travel)} · ${g.roadKm} km each way</strong></div><div class="fact">Passes for two<strong>${fmt(g.costPLN)}</strong></div></div><div class="warntext">${esc(g.caveat)}</div>${link(g.source,"Gym fees / evidence")} · ${link("https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(currentHotel(data.bases.find(b=>b.name===g.location)||data.bases[0]).name+", "+data.country)+"&destination="+encodeURIComponent(g.name+", "+g.location+", "+data.country)+"&travelmode=driving","Hotel → gym route")} · ${link(google(g.name+", "+g.location),"Gym pin")}</div></article>`).join("")}</div>`;
 const privateControls=()=>{
   if(!privateMode)return "";
   const e=econ();
   return `<form class="rowline private-inputs" data-private data-private-form autocomplete="off"><h3>Private work estimate</h3><p class="small">Only for this visit. These inputs are excluded from saved selections and exports.</p><div class="facts"><label>Hourly rate · EUR<input id="private-rate" data-private-input="hourlyRateEur" type="number" min="0.01" step="any" inputmode="decimal" autocomplete="off" value="${hourlyRateEur??""}"></label><label>Hours per week<input id="private-hours" data-private-input="weeklyHours" type="number" min="0.01" max="168" step="any" inputmode="decimal" autocomplete="off" value="${weeklyHours??""}"></label><label>Work reduction / leave · %<input id="private-loss" data-private-input="lossPercent" type="number" min="0" max="100" step="any" inputmode="decimal" autocomplete="off" value="${lossPercent??""}"></label></div>${e?`<p class="small">${e.days} weekdays × (${weeklyHours} hours ÷ 5) × €${hourlyRateEur} × ${e.percentage}% × ${eur} PLN/EUR = ${fmt(e.amount)}.</p>`:'<p class="small">Enter your weekly hours and expected work reduction to calculate an estimate.</p>'}<p class="small">Calendar weekdays include both travel dates. Public holidays are not subtracted. The exchange rate is a planning assumption.</p><button class="pill" type="button" data-clear-private>Clear private estimate</button></form>`;
 };
 const budget=()=>{const c=cash(),e=econ();const cats=c.cats;return title("Complete trip budget","No hidden costs","Select or remove each experience, adjust hotel options, and compare the cash totals for two.")+`<div class="money-grid"><div class="panel"><div class="pills" style="margin-bottom:18px"><button data-mode="value" class="${valueMode?"active":""}">High-value choices</button><button data-mode="all" class="${!valueMode?"active":""}">All experiences</button></div>${Object.entries(cats).map(([k,v])=>`<div class="money-row"><label>${({travel:"Flights + hotel / package",food:"Meals not already included",car:"Main transfers + local transport",training:"Gyms for both",entry:"Entry / work permission reserve",insurance:"Insurance",sim:"Mobile data",other:"Laundry, tips, contingency items",experiences:"Chosen excursions and entrance fees"})[k]||k}</label><strong>${fmt(v)}</strong></div>`).join("")}<div class="money-row"><label>Planning reserve · ${data.budget.reserve}%</label><strong>${fmt(c.reserve)}</strong></div><div class="money-row"><label><b>Cash total for two</b></label><strong>${fmt(c.total)}</strong></div><details class="rowline"><summary style="cursor:pointer;font-weight:700;margin-bottom:12px">Show all counted expenses · ${c.items.filter(x=>x.value!==null).length} entries</summary>${c.items.map(x=>`<div class="money-row"><label>${x.value===null?"↳ Detail: ":""}${esc(x.label)}${x.source?` · ${link(x.source,"price source")}`:""}${x.note?`<small style="display:block">${esc(x.note)}</small>`:""}</label><strong>${x.value===null?"Included above":fmt(x.value)}</strong></div>`).join("")}</details><p class="small">Agency packages include flights, hotel and stated board. Package offers can have different dates and airports, and changing a hotel does NOT confirm a matching bookable package. Meals are reduced for all-inclusive options. All amounts are planning figures.</p>${privateControls()}${data.budget.notes?`<div class="warntext">${esc(data.budget.notes)}</div>`:""}</div><div class="total"><span class="overline">Cash total for two</span><div class="big">${fmt(c.total)}</div><p>Includes the selected hotels, experiences and planning reserve.</p>${e?`<div class="rowline" data-private><span class="overline">Private income reduction</span><div class="big" style="font-size:30px">${fmt(e.amount)}</div><p>Cash plus income reduction: <b>${fmt(c.total+e.amount)}</b></p></div>`:""}<p class="small">${esc(data.costConclusion||"Adjust the hotel and activity choices to find the best value.")}</p><p><button class="pill" data-export style="color:var(--forest)">Export selection JSON</button></p></div></div>`;};
 function initMap(){
   const el=document.querySelector("#route-map");if(!el)return;
   const fallback=()=>{el.textContent="The interactive map is unavailable. Use the map and directions links beside each place.";el.classList.add("map-unavailable")};
   if(!window.L){fallback();return}
   try {
     const L=window.L,bounds=[],route=[];
     const valid=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
     map=L.map(el,{scrollWheelZoom:false}).setView(data.map.center,data.map.zoom||7);
     const renderedMap=map,notice=document.querySelector("#route-map-warning");
     const showTileWarning=message=>{if(notice){notice.textContent=message;notice.hidden=false}};
     const unavailable="Background map tiles are unavailable. Pins, the place list and directions links still work. Reload the page to retry.";
     if(mapTilesUnavailable)showTileWarning(unavailable);
     else {
       let tileErrors=0;
       // Identify this website to the tile service without sending its path or URL parameters.
       const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:17,referrerPolicy:"origin",updateWhenIdle:true,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
       tiles.on("tileload",()=>{tileErrors=0}).on("tileerror",event=>{
         if(map!==renderedMap||mapTilesUnavailable)return;
         if(event.tile)event.tile.style.visibility="hidden";
         showTileWarning("Some background tiles could not load. The place list and directions links are still available.");
         if(++tileErrors>=3){mapTilesUnavailable=true;tiles.off("tileerror");tiles.remove();showTileWarning(unavailable)}
       }).addTo(map);
     }
     data.bases.forEach((b,i)=>{const h=currentHotel(b),point=[h.lat??b.lat,h.lon??b.lon];if(!valid(...point))return;bounds.push(point);route.push(point);const icon=L.divIcon({className:"route-stop-marker",html:`<span aria-hidden="true">${i+1}</span>`,iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-17]});L.marker(point,{icon,title:b.name+" · "+h.name,alt:b.name,keyboard:true}).addTo(map).bindPopup(`<b>${esc(b.name)}</b><br>${esc(b.dates)}<br>${esc(h.name)}<br>${link(google(h.name+" "+data.country),"Directions")}`)});
     data.gyms.forEach(g=>{if(!valid(g.lat,g.lon))return;bounds.push([g.lat,g.lon]);L.circleMarker([g.lat,g.lon],{color:"#b35436",radius:5,weight:2}).addTo(map).bindPopup(`🏋️ ${esc(g.name)}<br>${link(google(g.name+" "+g.location),"Directions")}`)});
     data.activities.filter(a=>valid(a.lat,a.lon)&&chosen(a)).forEach(a=>{bounds.push([a.lat,a.lon]);L.circleMarker([a.lat,a.lon],{color:"#18765c",radius:4,weight:1.6,fillOpacity:.9}).addTo(map).bindPopup("<b>"+esc(a.name)+"</b><br>"+esc(a.fit)+" · "+fmt(a.pricePLN||0)+" for two<br>"+link(google(a.name+" "+data.country),"Directions"))});
     if(route.length>1)L.polyline(route,{color:"#b35436",weight:3,dashArray:"8 7",opacity:.9}).addTo(map);
     if(bounds.length>1)map.fitBounds(bounds,{padding:[35,35],maxZoom:data.map.zoom||8});
     else if(bounds.length===1)map.setView(bounds[0],data.map.zoom||10);
     setTimeout(()=>{if(map===renderedMap)renderedMap.invalidateSize()},150);
   } catch {try{map?.remove()}catch{}map=null;fallback()}
 }
 const render=()=>{if(!data)return;root.innerHTML=head()+`<main><section class="section" id="route">${primary()}</section><section class="section" id="days">${timeline()}</section><section class="section" id="experiences">${activityCards()}</section><section class="section" id="hotels">${hotelCards()}</section><section class="section" id="gyms">${gymCards()}</section><section class="section" id="budget">${budget()}</section><footer class="foot">${esc(data.disclaimer)}<br><br>Photo credits and source links appear beside the images and prices. Hotels, park opening, New Year galas and weather can change. ${link(data.planningSource||"https://www.google.com/travel/", "Check trip logistics")}</footer></main>`;initMap();}
 function update(){if(!data)return;const pos=scrollY;if(map)map.remove();map=null;render();scrollTo(0,pos);store();}
 function clearPrivate(){
   hourlyRateEur=null;weeklyHours=null;lossPercent=null;privateMode=false;
   document.querySelectorAll("[data-private]").forEach(el=>{el.querySelectorAll("input").forEach(input=>{input.value="";input.removeAttribute("value")});el.replaceChildren();el.remove()});
   document.querySelector("[data-summary-grid]")?.classList.add("two");
 }
 window.addEventListener("travel-private-input",()=>{
   clearPrivate();
   let input=typeof window.takePrivateTripInput==="function"?window.takePrivateTripInput():null;
   if(input){hourlyRateEur=input.hourlyRateEur;weeklyHours=input.weeklyHours;lossPercent=input.lossPercent;privateMode=true;input=null}
   if(data)update();
 });
 window.addEventListener("pagehide",clearPrivate);
 window.addEventListener("pageshow",event=>{if(event.persisted)clearPrivate()});
 const inputNumber=(raw,max,allowZero=false)=>{if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim()))return null;const n=Number(raw);return Number.isFinite(n)&&(allowZero?n>=0:n>0)&&n<=max?n:null};
 document.addEventListener("submit",event=>{if(event.target.matches("[data-private-form]"))event.preventDefault()});
 document.addEventListener("change",event=>{
   const t=event.target;
   if(t.matches("[data-act]")){selected[t.dataset.act]=t.checked;update()}
   if(t.matches("[data-hotel]")){hotelChoices[t.dataset.hotel]=t.value;update()}
   if(privateMode&&t.matches("[data-private-input]")){
     if(t.dataset.privateInput==="hourlyRateEur")hourlyRateEur=inputNumber(t.value,Number.MAX_SAFE_INTEGER);
     if(t.dataset.privateInput==="weeklyHours")weeklyHours=inputNumber(t.value,168);
     if(t.dataset.privateInput==="lossPercent")lossPercent=inputNumber(t.value,100,true);
     update();
   }
 });
 document.addEventListener("click",event=>{
   const target=event.target;
   if(target.closest("[data-retry]")){loadTrip();return}
   if(target.closest("[data-clear-private]")){clearPrivate();return}
   if(!data)return;
   let b=target.closest("[data-day-filter]");if(b){dayFilter=b.dataset.dayFilter;update()}
   b=target.closest("[data-area]");if(b){baseFilter=b.dataset.area;update()}
   b=target.closest("[data-mode]");if(b){valueMode=b.dataset.mode==="value";selected=Object.fromEntries(data.activities.map(a=>[a.id,valueMode?a.selected:true]));update()}
   b=target.closest("[data-export]");if(b){const x={trip:data.name,date:data.dateLabel,hotels:hotelChoices,experiences:data.activities.filter(chosen).map(a=>a.name),cash:cash()};const url=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download=data.slug+"-trip-budget.json";a.click();URL.revokeObjectURL(url)}
 });
 async function loadTrip(){
   root.innerHTML='<div class="panel" style="margin:30px" role="status">Opening travel guide…</div>';
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
   try {
     const response=await fetch("./trip.json",{cache:"no-store",referrerPolicy:"no-referrer",signal:controller.signal});
     if(!response.ok)throw new Error("Unavailable");
     const trip=await response.json();
     if(!trip?.hero||!trip?.budget||!trip?.map||![trip.bases,trip.activities,trip.gyms,trip.days].every(Array.isArray))throw new Error("Invalid trip data");
     data=trip;render();
   } catch {
     if(map){map.remove();map=null}
     data=null;
     root.innerHTML='<div class="panel" style="margin:30px" role="alert"><h2>Trip data could not load</h2><p>Please check your connection and try again.</p><button class="pill" data-retry>Try again</button></div>';
   } finally {clearTimeout(timeout)}
 }
 loadTrip();
})();
