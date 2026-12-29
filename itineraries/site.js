(function travelRuntime(){
 const root=document.querySelector("#app"),slug=document.body.dataset.trip||"sri-lanka",fmt=n=>new Intl.NumberFormat("pl-PL",{maximumFractionDigits:0}).format(n)+" zł",esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x])),safe=u=>/^https:\/\//.test(u||""),link=(u,t)=>safe(u)?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t} ↗</a>`:String(u||"").startsWith("#")?`<a href="${esc(u)}">${t} →</a>`:"",date=(d)=>new Date(d+"T12:00:00Z");
 let data, selected={},hotelChoices={},valueMode=true,dayFilter="All",baseFilter="All",map=null,mapTilesUnavailable=false;
 const eur=4.35;
 let privateInput=typeof window.takePrivateTripInput==="function"?window.takePrivateTripInput():null;
 let hourlyRateEur=privateInput?.hourlyRateEur??null,weeklyHours=privateInput?.weeklyHours??null,lossPercent=privateInput?.lossPercent??null,privateMode=hourlyRateEur!==null;
 privateInput=null;
 const stateKey="travel-protocol-"+slug+"-"+(document.body.dataset.plan||"2026");
 try { const x=JSON.parse(localStorage.getItem(stateKey)||"{}");selected=x.selected||{};hotelChoices=x.hotels||{};valueMode=x.valueMode!==false; } catch {}
 const store=()=>{try{localStorage.setItem(stateKey,JSON.stringify({selected,hotels:hotelChoices,valueMode}))}catch{}};
 // Retire saved indices only once, without changing unrelated room or activity choices.
 if(document.body.dataset.roomRevision){
   const migrationKey=stateKey+"-rooms-"+document.body.dataset.roomRevision;
   try {
     if(!localStorage.getItem(migrationKey)){
       if(slug==="sri-lanka"&&document.body.dataset.roomRevision==="20261219-ella-confirmed"){
         delete hotelChoices.ella;
         delete hotelChoices.verde;
       }else if(slug==="sri-lanka"&&[3,4,8,9].includes(Number(hotelChoices.ella)))delete hotelChoices.ella;
       store();
       localStorage.setItem(migrationKey,"1");
     }
   } catch {}
 }
 store();
 const chosen=a=>!a.routeAlternative&&!a.pricePending&&(selected[a.id]??a.selected);
 const currentHotel=b=>b.hotels[Number(hotelChoices[b.id]??b.defaultHotel??0)]||b.hotels[b.defaultHotel??0]||b.hotels[0];
 const hotelPlace=(b,h=currentHotel(b))=>(h.id==="coast-unselected"||h.id==="ella-unselected")?b.name:(h.stays?.at(-1)?.name||h.name);
 const hotelFor=id=>{const b=data.bases.find(b=>b.id===id);return b&&currentHotel(b)};
 const planForStay=row=>{
   if(!row.singleStay)return row;
   const h=hotelFor(row.baseId);
   if(!h||h.stays?.length)return row;
   return {...row,...row.singleStay,...(row.overnight?{overnight:h.name}:{})};
 };
 const stayCosts=b=>{
   const h=currentHotel(b);
   if(h.stays?.length)return h.stays.map(x=>({label:b.name+" · "+x.dates+" · "+x.name,value:x.pricePLN,source:x.url}));
   return [{label:(b.provisionalComparison?"Provisional prior comparison · ":"")+b.name+" · "+b.nights+" room nights · "+h.name,value:b.nights*h.nightPLN,source:h.url}];
 };
 const viaActivities=b=>(b.viaActivityIds||[]).map(id=>data.activities.find(a=>a.id===id)).filter(Boolean);
 const workDays=()=>{let a=date(data.dateStart),b=date(data.dateEnd),n=0;for(let p=new Date(a);p<=b;p.setUTCDate(p.getUTCDate()+1)){if(p.getUTCDay()>0&&p.getUTCDay()<6)n++}return n};
 const cash=()=>{const p=data.budget,agency=data.kind==="agency",h=[...data.bases].reverse().map(currentHotel).find(h=>Number.isFinite(h.packagePLN)),base=agency?(h?.packagePLN??p.packagePLN):p.flightPLN+data.bases.reduce((v,b)=>v+b.nights*currentHotel(b).nightPLN,0);const cats={travel:base,food:h?.foodPLN??p.foodPLN,car:p.transportPLN+data.bases.reduce((v,b)=>v+(currentHotel(b).extraTransportPLN||0),0),training:h?.gymPLN??p.gymPLN,entry:p.visaPLN,insurance:p.insurancePLN,sim:p.dataPLN,other:p.otherPLN,experiences:0};for(const a of data.activities)if(chosen(a))cats.experiences+=a.pricePLN||0;const sub=Object.values(cats).reduce((a,b)=>a+b,0),reserve=sub*p.reserve/100,items=agency?[{label:"Complete package for two · "+(h?.name||"operator quote"),value:base,source:h?.url}]:[{label:p.flightLabel||"Return flights for two",value:p.flightPLN},...data.bases.flatMap(stayCosts)];for(const [k,l] of [["food","Meals outside included board"],["car","Transfers, rail and local transport"],["training","Gym passes and rides for two"],["entry","Visa / entry / work-permission reserve"],["insurance","Travel insurance for two"],["sim","SIM cards and mobile data"],["other","Laundry, tips and minor costs"]])items.push({label:l,value:cats[k]});for(const a of data.activities)if(chosen(a)&&a.pricePLN)items.push({label:"Experience · "+a.name,value:a.pricePLN,source:a.source});for(const item of p.itemDetails||[])items.push({label:"Included sub-allocation · "+item.name,value:null,note:item.note});return {cats,sub,reserve,total:sub+reserve,items};};
 const econ=()=>{
   if(!privateMode||hourlyRateEur===null||weeklyHours===null||lossPercent===null)return null;
   const days=workDays();
   return {days,percentage:lossPercent,amount:days*(weeklyHours/5)*hourlyRateEur*eur*lossPercent/100};
 };
 const google=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
 const getPhoto=x=>x?.photo||x?.image||null;
 const photobox=(x,cl="")=>getPhoto(x)?`<div class="${cl}"><img loading="lazy" src="${esc(getPhoto(x))}" alt="${esc(x.photoAlt||x.name||x.title||data.name)}" onerror="this.style.opacity='.32'"><div class="small" style="padding:5px 8px;background:#f1eee6">${link(x.photoSource||x.source||data.hero.source,"Photo source")} · ${esc(x.photoCredit||"Source photography; may show a different room or season")}${x.photoLicense?" · "+link(x.photoLicense,"Licence"):""}</div></div>`:"";
 const tags=(...list)=>`<div class="meta">${list.filter(Boolean).map(x=>`<span class="chip ${/Optional|not before|Full day|expedition|unverified|unavailable/i.test(x)?"warn":/after work|night/i.test(x)?"night":"must"}">${esc(x)}</span>`).join("")}</div>`;
 const title=(k,t,desc)=>`<div class="section-head"><div><div class="caps">${esc(k)}</div><h2>${esc(t)}</h2>${desc?`<p>${esc(desc)}</p>`:""}</div></div>`;
 const head=()=>`<div class="sitebar"><a class="brand" href="../"><span>TRAVEL</span> PROTOCOL</a><div class="switch"><a href="../itineraries/">Compare destinations</a><a href="../">Packing checklist</a>${slug==="sri-lanka"?'<a href="previous.html">Earlier Sri Lanka plan</a>':""}</div></div>
 <div class="hero"><div class="hero-copy"><span class="eyebrow">${esc(data.dateLabel)} · For two</span><h1>${esc(data.title)}</h1><p>${esc(data.tagline)}</p><p class="hero-quote">${esc(data.workLabel)}</p></div><div class="hero-photo"><img src="${esc(data.hero.photo)}" alt="${esc(data.hero.alt||data.name)}"><div class="credit">${link(data.hero.source,"Representative photo")}</div></div></div>
 <nav class="nav" id="guide-nav">${[...(data.ellaPlan?["ella-plan"]:[]),...(data.bookingPlan?["bookings"]:[]),"route",...(data.money?["money"]:[]),...(data.newYear?["new-year"]:[]),...(data.poolGuide?["ella-pools"]:[]),...(data.bases.some(b=>b.featuredHotels||b.id==="ella"&&currentHotel(b).booked)?["hotel-base-ella"]:[]),...(data.firstStay?["first-hotel"]:[]),"days","experiences","hotels",...(data.transport?["transport"]:[]),"gyms","budget"].map(k=>`<a href="#${k}">${k==="ella-plan"?"Ella plan":k==="money"?"Money & ATMs":k==="first-hotel"?"First hotel":k==="new-year"?"New Year’s Eve":k==="ella-pools"?"Mountain pools":k==="hotel-base-ella"?"Ella rooms":k[0].toUpperCase()+k.slice(1)}</a>`).join("")}<a href="../itineraries/">Compare 6</a></nav>`;
 let slotPreview;
 const localPlan=()=>{
   const p=data.ellaPlan;
   if(!p)return "";
   const options=p.options, current=slotPreview??options.findIndex(o=>o.label==="Confirmed");
   const result=options[current];
   const links=items=>items.map(l=>link(l.url,esc(l.label))).join("");
   const photo=data.activities.find(a=>a.id==="acres");
   return `<section class="section" id="ella-plan">
     ${title("Wednesday · 30 December · Ella",p.title,p.intro)}
     <div class="ella-layout">
       <div class="panel ella-clock">
         <div class="caps">Local time · work at 14:45</div>
         <ol>${p.steps.map(([time,step])=>`<li><time>${esc(time)}</time><span>${esc(step)}</span></li>`).join("")}</ol>
         <div class="ella-directions">${links(p.links)}</div>
       </div>
       <div class="panel ella-preview">
         <figure><img src="${esc(photo.photo)}" alt="${esc(photo.name)}"><figcaption>${link(photo.photoSource,"98 Acres")}</figcaption></figure>
         <div class="ella-body"><div class="caps">HairPort · ${esc(p.status)}</div>
         <h3>When can we meet?</h3>
         <div class="ella-options" role="group" aria-label="Preview a salon start time">${options.map((o,i)=>`<button data-preview-slot="${i}" aria-pressed="${i===current}"><strong>${esc(o.time)}</strong><small>${esc(o.label)}</small></button>`).join("")}</div>
         <div class="ella-result" aria-live="polite" aria-atomic="true"><b>${esc(result.meet)}</b><p>${esc(result.detail)}</p></div>
         <small>Preview only. Allow about an hour at the salon. No booking changes here.</small></div>
       </div>
     </div>
     <div class="ella-places"><span class="caps">Near Villa Verde</span>${links(p.nearby)}</div>
   </section>`;
 };
 const bookings=()=>{
   const p=data.bookingPlan;
   if(!p)return "";
   const item=(v,confirmed)=>`<article class="panel booking-item"><div class="caps">${esc(confirmed?v.label:v.when)}</div><h3>${esc(v.title)}</h3><p>${esc(v.detail)}</p><div class="links">${link(v.url,esc(v.action))}</div></article>`;
   return `<section class="section" id="bookings">${title("Trip status · "+p.asOf,p.title,"")}<div class="grid two booked-items">${p.confirmed.map(v=>item(v,true)).join("")}</div><h3 class="pending-title">Still to arrange</h3><div class="grid pending-items">${p.next.map(v=>item(v,false)).join("")}</div></section>`;
 };
 const firstStayGuide=()=>{
   const stay=data.firstStay;
   if(!stay)return "";
   const amount=(n,approximate)=>`${approximate?"≈ ":""}${new Intl.NumberFormat("pl-PL",{minimumFractionDigits:approximate?0:2,maximumFractionDigits:approximate?0:2}).format(n)} zł`;
   const photos=h=>`<div class="first-hotel-photos">${(h.photos||[]).map(p=>`<figure><img loading="lazy" src="${esc(p.url)}" alt="${esc(p.alt)}"><figcaption>${esc(p.label)}</figcaption></figure>`).join("")}</div><p class="first-photo-credit">${link(h.photoSource,"Property photo source")} · ${esc(h.photoNote)}</p>`;
   const cards=stay.hotels.map(h=>`<article class="card first-hotel-card" id="first-${esc(h.id)}">
     ${photos(h)}<div class="inside"><div class="caps">${esc(h.area)}</div><h3 class="title">${esc(h.name)}</h3><p class="first-hotel-dates">${esc(h.dateLabel)} · ${h.nights} nights · two adults</p><p class="first-hotel-status">${esc(h.status)}</p>
     <div class="first-hotel-price">${h.pricePending?'<strong>Room-only quote needed</strong><p>No dated price or availability confirmed</p>':`<strong>${amount(h.nightlyPLN,h.approximatePLN)}</strong><span>per room / night</span><p>${amount(h.totalPLN,h.approximatePLN)} for this ${h.nights}-night stay</p>`}</div>
     <p class="first-price-note">${esc(h.priceNote)}</p><p>${esc(h.summary)}</p>
     <dl class="first-hotel-facts">${h.facts.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>
     <details class="first-hotel-checks"><summary>${stay.eyebrow?"Arrival and room checks":"Rate terms and remaining checks"}</summary>${h.checks.map(c=>`<p>${esc(c)}</p>`).join("")}<div class="links">${h.sources.map(s=>link(s.url,s.label)).join(" · ")}</div></details>
     <div class="links first-hotel-actions">${link(h.quoteUrl,h.quoteAction||"Recheck these dates")}${h.officialUrl?" · "+link(h.officialUrl,"Hotel / room details"):""}</div></div></article>`).join("");
   const days=stay.days.map(planForStay).map(d=>`<li><div class="first-day-date"><b>${esc(d.date)}</b><span>${esc(d.weekday)}</span></div><div><h4>${esc(d.title)}</h4>${d.detail?`<p>${esc(d.detail)}</p>`:""}${d.unawatuna||d.weligama?`<div class="first-day-branches">${d.unawatuna?`<p><b>Unawatuna</b>${esc(d.unawatuna)}</p>`:""}${d.weligama?`<p><b>Gurubebila / Weligama</b>${esc(d.weligama)}</p>`:""}</div>`:""}</div></li>`).join("");
   const itinerary=`<details class="panel first-days" ${stay.hotels.length===1?"open":""}><summary>${esc(stay.daysTitle)}</summary><p class="first-days-intro">${esc(stay.workNote)}</p><ol class="first-days-list">${days}</ol><p class="small first-days-footer">${esc(stay.daysNote)}</p><div class="links">${stay.sources.map(s=>link(s.url,s.label)).join(" · ")}</div></details>`;
   return title(stay.eyebrow||"First stay",stay.title,stay.intro)+`<div class="first-stay-brief"><p><b>${esc(stay.budgetLabel)}</b> ${esc(stay.budgetRule)}</p><p>${esc(stay.status)}</p></div><div class="grid two first-hotel-grid${stay.hotels.length===1?" one-stay":""}">${cards}${stay.hotels.length===1?itinerary:""}</div><div class="first-budget-note"><b>${esc(stay.budgetTitle||"First-stay budget")}</b><p>${esc(stay.budgetNote)}</p></div>${stay.hotels.length===1?"":itinerary}`;
 };
 const areaPlan=()=>data.areaPlan?`<div class="area-plan"><h3>${esc(data.areaPlan.title)}</h3><p>${esc(data.areaPlan.intro)}</p><div class="weekend-grid">${data.areaPlan.anchors.map(a=>`<article class="panel"><div class="caps">${esc(a.date)}</div><h4>${esc(a.title)}</h4><p>${esc(a.detail)}</p></article>`).join("")}</div><div class="area-rules"><p><b>Weekdays:</b> ${esc(data.areaPlan.weekdayRule)}</p><p><b>Evenings:</b> ${esc(data.areaPlan.eveningRule)}</p></div></div>`:"";

 const mountainPools=()=>{
   const p=data.poolGuide;
   if(!p)return "";
   const base=p.baseId&&data.bases.find(b=>b.id===p.baseId);
   const comparison=base&&p.options?`<div class="panel" style="margin-bottom:16px">
     <div class="caps">Compare the route and budget</div>
     <div class="pills" style="margin:12px 0">${p.options.map(o=>`<button data-stay-base="${esc(base.id)}" data-stay-index="${o.index}" aria-pressed="${currentHotel(base)===base.hotels[o.index]}" class="${currentHotel(base)===base.hotels[o.index]?"active":""}">${esc(o.label)}</button>`).join("")}</div>
     <b>${esc(currentHotel(base).name)} · ${fmt(currentHotel(base).nightPLN*base.nights)} for rooms</b>
     <p class="small">${currentHotel(base).extraTransportPLN?"Includes an extra "+fmt(currentHotel(base).extraTransportPLN)+" under transport in the trip total. ":""}Any optional swim is priced separately. ${link("#days","See daily schedule")} · ${link("#budget","Trip budget")}</p></div>`:"";
   const cards=p.cards.map(c=>`<article class="card">${photobox(c)}<div class="inside">
     <div class="caps">${esc(c.tag)}</div><h3 class="title">${esc(c.name)}</h3>
     <p>${esc(c.detail)}</p><div class="links">${link(c.url,esc(c.action))}</div>
   </div></article>`).join("");
   return `<section class="section" id="ella-pools">${title(p.eyebrow||"Ella · pool comparison",p.title,p.intro)}
     ${comparison}<div class="grid">${cards}</div><div class="panel" style="margin-top:16px">
     <h3>${esc(p.noteTitle||"How much is the view worth?")}</h3><p>${esc(p.note)}</p><p class="small">${esc(p.other)}</p>
     <div class="links">${p.alternatives.map(q=>link(q.url,esc(q.label))).join(" · ")}</div></div></section>`;
 };
 const newYearGuide=()=>{const n=data.newYear;if(!n)return "";return title("31 December 2026 → 1 January 2027",n.title,n.intro)+`<div class="nye-layout"><article class="card nye-poster">${photobox(n)}<div class="inside"><div class="caps">${esc(n.venue)}</div><h3>${esc(n.event)}</h3>${tags(n.status)}<p>${esc(n.experience)}</p><div class="links">${n.sources.map(s=>link(s.url,s.label)).join(" · ")}</div></div></article><div><div class="panel nye-details"><h3>${esc(n.priceTitle)}</h3><p class="nye-price">${esc(n.price)}</p><p>${esc(n.priceNote)}</p><div class="warntext"><b>${esc(n.entryTitle)}</b><p>${esc(n.entryNotice)}</p></div><dl class="first-hotel-facts">${n.facts.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl><details><summary>${esc(n.confirmationTitle||"What to confirm before paying")}</summary><p class="rowline">${esc(n.confirmation)}</p></details></div><div class="panel nye-backup"><div class="caps">${esc(n.fallbackLabel||"If late admission is declined")}</div><h3>${esc(n.fallback.title)}</h3><p>${esc(n.fallback.detail)}</p><p class="small">${esc(n.fallback.status)}</p><div class="links">${n.fallback.sources.map(s=>link(s.url,s.label)).join(" · ")}</div></div></div></div>`;};
 const placeCard=b=>`<a href="#hotel-base-${esc(b.id)}" title="${esc(b.name)}"><b>${esc(b.name)}</b><span>${esc(b.dates)} · ${b.nights} ${b.nights===1?"night":"nights"}</span><small>${esc(b.mood)} · ${esc(b.drive||"stay")}</small></a>`;
 const primary=()=>{const c=cash(),e=econ();return `${title("First look","The route in one view",data.routeNote)}<div class="grid ${e?"":"two"}" data-summary-grid><div class="panel"><div class="caps">Cash for two</div><h3 style="margin-top:8px">${fmt(c.total)}</h3><p>Includes the current experience choices and ${data.budget.reserve}% variable reserve; planning figures, not confirmed availability.</p></div>${e?`<div class="panel" data-private><div class="caps">Private income estimate</div><h3 style="margin-top:8px">${fmt(e.amount)}</h3><p>${e.days} calendar weekdays with your entered hours and work reduction. Separate from cash spend.</p></div>`:""}<div class="panel"><div class="caps">Everyday lifestyle</div><h3 style="margin-top:8px">${esc(data.gymHeadline)}</h3><p>${esc(data.lifestyle)}</p></div></div><div class="route" style="margin:22px 0">${data.bases.map(placeCard).join("")}</div>${areaPlan()}<div class="map-layout"><div>${data.money?`<div class="pills" id="atm-tools"><button id="atm-toggle" disabled aria-pressed="false">Show ATMs</button><button id="atm-reset" disabled>Full route</button><a class="pill" href="#money">Money &amp; ATM list</a></div>`:""}<div id="route-map" class="mapbox" aria-label="Interactive map of route and places"></div><p id="route-map-warning" class="warntext" role="status" aria-live="polite" hidden></p></div><div class="maplist">${data.bases.map((b,i)=>viaActivities(b).map(a=>`<a href="${google(a.name+', '+data.country)}" target="_blank" rel="noopener noreferrer"><b>En route · ${esc(a.name)}</b><small>On the way to ${esc(b.name)} · no overnight stay</small></a>`).join("")+`<a href="${google((currentHotel(b).booked?currentHotel(b).name:b.name)+', '+data.country)}" target="_blank" rel="noopener noreferrer"><b>${i+1} · ${esc(b.name)}</b><small>${esc(b.dates)} · ${esc(b.drive||"Arrival from previous base")}</small></a>`).join("")}${(data.exitRoute||[]).map(x=>link(x.url,esc(x.name))).join("")}${data.gyms.filter(g=>g.destination!==false).map(g=>`<a href="${google(g.name+', '+g.location+', '+data.country)}" target="_blank" rel="noopener noreferrer"><b>🏋️ ${esc(g.name)}</b><small>${esc(g.location)} · ${esc(g.distanceLabel||g.roadKm+" km from hotel")}</small></a>`).join("")}</div></div><div class="warntext">${esc(data.critical||"Verify operators, room internet and weather before booking.")}</div>`;};
 const dayLinks=d=>Array.isArray(d.links)&&d.links.length?`<div class="links">${d.links.map(x=>link(x.url,esc(x.label))).join(" · ")}</div>`:"";
 const timeline=()=>title("Practical day planning","How the days fit","Allow time to get back and connect before work. Full-day trips need a weekend or time off. Times are local.")+`<div class="pills" style="margin-bottom:15px">${["All","Before work",...(data.days.some(d=>d.fullDay)?["Full day"]:[]),"Weekend","Transfer","After work"].map(k=>`<button data-day-filter="${k}" class="${k===dayFilter?"active":""}">${k}</button>`).join("")}</div><div id="day-rows">${data.days.map(planForStay).filter(d=>dayFilter==="All"||d.type===dayFilter||(dayFilter==="Full day"&&d.fullDay)||(dayFilter==="Weekend"&&(d.fullDay||d.weekendTransfer))||(dayFilter==="Before work"&&d.alsoBeforeWork)).map(d=>`<details class="day" ${d.open?"open":""}><summary><span><b>${esc(d.date)}</b><small>${esc(d.weekday||"")}</small></span><span><b>${esc(d.title)}</b><small>${esc(d.summary)}</small></span><span class="chip ${d.type==="Weekend"?"warn":""}">${esc(d.fullDay?"Full day · "+d.type:d.type)}</span></summary><div class="day-body">${d.overnight?`<p class="overnight"><b>Overnight:</b> ${esc(d.overnight)}</p>`:""}<p>${esc(d.detail)}</p><div class="step"><b>Timing</b><span>${esc(d.time||"Flexible")}</span><b>${esc(d.work||"")}</b></div>${d.activities?.length?`<div class="dayphotos">${d.activities.map(id=>{const a=data.activities.find(a=>a.id===id);return a?`<a class="dayphoto" href="#exp-${esc(a.id)}">${a.photo?`<img loading="lazy" src="${esc(a.photo)}" alt="${esc(a.name)}">`:""}<span><b>${esc(a.name)}</b><small>${esc(a.duration)} · ${a.pricePending?esc(a.priceLabel):!chosen(a)?"Optional · not counted":esc(a.priceLabel||fmt(a.pricePLN||0)+" for two")} · ${esc(a.fit)}</small></span></a>`:""}).join("")}</div>`:""}<p class="small">${esc(d.risk||"Allow a traffic/weather buffer.")}</p>${dayLinks(d)}</div></details>`).join("")||'<p>No days match this filter.</p>'}</div>`;
 const activityCards=()=>title("Adventure, nature and views","Experiences worth their place",data.activitiesNote||"The photo, time commitment, distance and actual trade-off matter more than a generic top-ten ranking.")+`<div class="pills" style="margin-bottom:17px">${["All",...data.bases.map(x=>x.name)].map(k=>`<button data-area="${esc(k)}" class="${k===baseFilter?"active":""}">${esc(k)}</button>`).join("")}</div><div class="grid" id="activity-grid">${data.activities.filter(a=>baseFilter==="All"||a.base===baseFilter).map(a=>`<article class="card" id="exp-${esc(a.id)}">${photobox(a)}<div class="inside"><div class="caps">${esc(a.base)}</div><h3 class="title">${esc(a.name)}</h3>${tags(a.priority,a.fit)}<p>${esc(a.why)}</p><div class="facts rowline"><div class="fact">At the attraction<strong>${esc(a.duration)}</strong></div><div class="fact">From base / transport<strong>${esc(a.travel)}</strong></div><div class="fact">Walking / distance<strong>${esc(a.distance||"See directions")}</strong></div><div class="fact">For two<strong class="em">${esc(a.priceLabel||(a.pricePLN?fmt(a.pricePLN):"Free / included"))}</strong></div></div><p style="margin-top:14px"><b>Instagram:</b> ${esc(a.shot)}</p><div class="warntext">${esc(a.downside||"Confirm operating conditions and availability.")}</div><div class="links">${link(a.source,a.mapQuery?"Visit details":"Price / operator")} · ${link(google((a.mapQuery||a.name)+", "+data.country),"Map / directions")}</div>${dayLinks(a)}${a.pricePending?'<p class="rowline small">Price pending · excluded from totals</p>':a.routeAlternative?`<p class="rowline small">Alternative route only · excluded from this budget. ${link("#transport","See route changes")}</p>`:`<label class="rowline" style="display:block"><input type="checkbox" data-act="${a.id}" ${chosen(a)?"checked":""}> Include in the budget ${a.pricePLN?`(+${fmt(a.pricePLN)})`:""}</label>`}</div></article>`).join("")}</div>`;
 const hotelCheckTable=()=>data.hotelChecks?.length?`<details class="panel hotel-checks"><summary>Availability and price checks · ${esc(data.checkDate||"15 December 2026")}</summary><div class="table-scroll"><table class="table"><thead><tr><th>Property / dates</th><th>What the check established</th></tr></thead><tbody>${data.hotelChecks.map(x=>`<tr><td><b>${esc(x.name)}</b><small>${esc(x.dates)}</small></td><td>${esc(x.result)}<br>${link(x.url,"Checked source / date search")}</td></tr>`).join("")}</tbody></table></div></details>`:"";

 const hotelOption=(b,i,h=b.hotels[i])=>`<div class="hotel-option">${h.photo?photobox(h):""}<label class="hotel-choice"><input type="radio" name="hotel-${b.id}" data-hotel="${b.id}" value="${i}" ${currentHotel(b)===h?"checked":""}> <b>${esc(h.name)}</b><span class="hotel-price">${data.kind==="agency"?fmt(h.packagePLN||data.budget.packagePLN)+" complete two-person package":`${h.booked?"Booked · ≈ ":h.budgetOnly?"Planning allowance · ":h.quoteVerified?"Observed quote · ":""}${fmt(h.nightPLN)} / room night for two${h.quoteTotalPLN?" · "+fmt(h.quoteTotalPLN)+" for this stay":""}`}</span></label>${h.badge?tags(h.badge):""}<p>${esc(h.reason)}</p>${h.roomType?`<p class="small"><b>${h.booked?"Booked room":"Room to compare"}</b> ${esc(h.roomType)}</p>`:""}${h.workspace?`<p class="small"><b>Work setup:</b> ${esc(h.workspace)}</p>`:""}${h.locationNote?`<p class="small"><b>Location:</b> ${esc(h.locationNote)}</p>`:""}<p class="small">${h.board?"Board: "+esc(h.board)+". ":""}Price / availability: ${esc(h.status||"Planning budget, not an available quote")}</p>${h.rateEvidence?`<div class="rate-evidence">${esc(h.rateEvidence)}</div>`:""}<div class="links">${h.stays?.length?h.stays.map(x=>link(x.url,esc(x.name+" · "+x.dates))).join(" · "):link(h.url,"Official hotel / evidence")+(h.datedUrl?" · "+link(h.datedUrl,"Search these dates for two"):"")}${h.offerUrl?" · "+link(h.offerUrl,"Offer terms"):""}</div></div>`;
 const roomList=b=>{
   if(b.stayOptions){
     const opt=b.stayOptions,main=b.defaultHotel??0;
     const other=b.hotels.map((_,i)=>i).filter(i=>i!==main);
     return hotelOption(b,main)+`<div class="panel"><h3>${esc(opt.title)}</h3><p>${esc(opt.split)}</p><p>${esc(opt.premium)}</p><p class="small">${esc(opt.schedule)}</p><div class="links">${opt.links.map(item=>link(item.url,item.label)).join(" · ")}</div></div>
       <details ${currentHotel(b)!==b.hotels[main]?"open":""}><summary>Earlier comparisons · ${other.map(i=>esc(b.hotels[i].name)).join(" · ")}</summary>${other.map(i=>hotelOption(b,i)).join("")}</details>`;
   }
   const featured=b.featuredHotels;
   if(!featured)return b.hotels.map((_,i)=>hotelOption(b,i)).join("");
   const more=b.hotels.map((_,i)=>i).filter(i=>!featured.includes(i));
   const u=b.upgrade;
   const options=ids=>`<div class="grid two">${ids.map(i=>hotelOption(b,i)).join("")}</div>`;
   return `<div class="panel"><div class="caps">Upgrade request · availability unknown</div><h3>${esc(u.title)}</h3><p>${esc(u.detail)}</p><div class="links">${link(u.url,"Deluxe views")} · ${link(u.premium,"Premium terrace")} · ${link("#new-year","Check party times")}${data.poolGuide?" · "+link("#ella-pools","Pool comparison"):""}</div></div>
     <p class="small">Budget selection · <b>${esc(currentHotel(b).name)}</b> · ${fmt(currentHotel(b).nightPLN*b.nights)} for two. Select any room to recalculate.</p>
     ${options(featured)}
     <details ${more.some(i=>currentHotel(b)===b.hotels[i])?"open":""}><summary>Compare earlier options · ${more.map(i=>esc(b.hotels[i].name)).join(" · ")}</summary>${options(more)}</details>`;
 };
 const hotelCards=()=>title("Room quality, location and honest prices",data.ellaPlan?"Three confirmed stays":data.bookingPlan?"Booked and proposed stays":"Hotels worth quoting",data.hotelIntro||"Self-booked prices are room targets for TWO, not confirmed holiday availability. Agency pages compare TOTAL package quotes for two; different hotel choices may mean different departure airports and trip lengths.")+`${data.hotelNotes?`<div class="panel hotel-note"><p>${esc(data.hotelNotes)}</p></div>`:""}${data.hotelPrinciples?`<div class="grid hotel-principles">${data.hotelPrinciples.map(p=>`<div class="panel"><h3>${esc(p.title)}</h3><p>${esc(p.detail)}</p></div>`).join("")}</div>`:""}${hotelCheckTable()}<div class="grid two">${data.bases.map(b=>`<article class="card" ${b.featuredHotels?'style="grid-column:1/-1"':""} id="hotel-base-${esc(b.id)}"><div class="inside"><div class="caps">${esc(b.name)} · ${esc(b.dates)} · ${b.nights} ${b.nights===1?"night":"nights"}</div><h3 style="margin:8px 0 14px">${esc(b.mood)}</h3><p>${esc(b.benefit)}</p>${roomList(b)}</div></article>`).join("")}</div>`;
 const gymBase=g=>data.bases.find(b=>b.id===g.baseId)||data.bases.find(b=>b.name===g.location);
 const gymCards=()=>title("Training around the actual route","Gyms and realistic commutes","Passes and journeys for two. Distances are planning ranges; use directions from the currently selected hotel.")+`<div class="grid">${data.gyms.map(g=>{const base=gymBase(g),hotel=base?currentHotel(base):null;return `<article class="card">${g.photo?photobox(g):""}<div class="inside"><div class="caps">${esc(g.location)}</div><h3 class="title">${esc(g.name)}</h3><p>${esc(g.equipment)}</p><div class="facts rowline"><div class="fact">Travel from hotel<strong>${esc(g.travel)} · ${esc(g.distanceLabel||g.roadKm+" km each way")}</strong></div><div class="fact">Passes for two<strong>${esc(g.costLabel||fmt(g.costPLN))}</strong></div></div><div class="warntext">${esc(g.caveat)}</div>${link(g.source,"Gym evidence")}${hotel&&g.destination!==false?" · "+link("https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(hotelPlace(base,hotel)+", "+data.country)+"&destination="+encodeURIComponent(g.mapQuery||g.name+", "+g.location+", "+data.country)+"&travelmode=driving","Selected hotel → gym"):""}</div></article>`}).join("")}</div>`;
 const transportGuide=()=>{const t=data.transport;return title("Route choices and travel days","Make the journey part of the trip",t.intro)+`<div class="panel train-plan"><div class="caps">Road and rail</div><h3>${esc(t.trainTitle)}</h3><p>${esc(t.trainDetail)}</p><div class="warntext">${esc(t.trainStatus)}</div><p class="rowline">${esc(t.bridgeNote)}</p><div class="links">${t.sources.map(x=>link(x.url,x.label)).join(" · ")}</div></div><div class="table-scroll"><table class="table transfer-table"><caption>Transfers · approximate distances and times</caption><thead><tr><th>Date / journey</th><th>Mode / distance</th><th>Time allowance</th><th>Work fit</th></tr></thead><tbody>${t.transfers.filter(x=>!x.requiresSplit||hotelFor(x.requiresSplit)?.stays?.length).map(planForStay).map(x=>`<tr><td><small>${esc(x.date)}</small><b>${esc(x.leg)}</b></td><td>${esc(x.mode)}<small>${esc(x.distance)}</small></td><td>${esc(x.time)}</td><td>${esc(x.work)}</td></tr>`).join("")}</tbody></table></div><div class="grid two route-decisions">${t.decisions.map(x=>`<article class="panel"><div class="caps">${esc(x.verdict)}</div><h3>${esc(x.title)}</h3><p>${esc(x.detail)}</p>${link(x.url,"Source / details")}</article>`).join("")}</div>${t.tuktuk?`<div class="panel tuk-plan"><div class="caps">Optional coastal experience</div><h3>tuktukrental.com</h3><p>${esc(t.tuktuk.recommendation)}</p><div class="table-scroll"><table class="table"><caption>Five-day Weligama rental example · one driver</caption><tbody>${t.tuktuk.costs.map(x=>`<tr><th scope="row">${esc(x.label)}</th><td>${esc(x.value)}</td></tr>`).join("")}</tbody></table></div><p class="rowline">${esc(t.tuktuk.permit)}</p><p class="small">${esc(t.tuktuk.caveat)}</p><div class="links">${t.tuktuk.sources.map(x=>link(x.url,x.label)).join(" · ")}</div></div>`:""}`;};
 const privateControls=()=>{
   if(!privateMode)return "";
   const e=econ();
   return `<form class="rowline private-inputs" data-private data-private-form autocomplete="off"><h3>Private work estimate</h3><p class="small">Only for this visit. These inputs are excluded from saved selections and exports.</p><div class="facts"><label>Hourly rate · EUR<input id="private-rate" data-private-input="hourlyRateEur" type="number" min="0.01" step="any" inputmode="decimal" autocomplete="off" value="${hourlyRateEur??""}"></label><label>Hours per week<input id="private-hours" data-private-input="weeklyHours" type="number" min="0.01" max="168" step="any" inputmode="decimal" autocomplete="off" value="${weeklyHours??""}"></label><label>Work reduction / leave · %<input id="private-loss" data-private-input="lossPercent" type="number" min="0" max="100" step="any" inputmode="decimal" autocomplete="off" value="${lossPercent??""}"></label></div>${e?`<p class="small">${e.days} weekdays × (${weeklyHours} hours ÷ 5) × €${hourlyRateEur} × ${e.percentage}% × ${eur} PLN/EUR = ${fmt(e.amount)}.</p>`:'<p class="small">Enter your weekly hours and expected work reduction to calculate an estimate.</p>'}<p class="small">Calendar weekdays include both travel dates. Public holidays are not subtracted. The exchange rate is a planning assumption.</p><button class="pill" type="button" data-clear-private>Clear private estimate</button></form>`;
 };
 const budget=()=>{const c=cash(),e=econ();const cats=c.cats;return title("Complete trip budget","No hidden costs","Select or remove each experience, adjust hotel options, and compare the cash totals for two.")+`${data.firstStay?`<div class="first-budget-note"><b>${esc(data.firstStay.budgetTitle||"First-stay budget")}</b><p>${esc(data.firstStay.budgetNote)}</p></div>`:""}<div class="money-grid"><div class="panel"><div class="pills" style="margin-bottom:18px"><button data-mode="value" class="${valueMode?"active":""}">High-value choices</button><button data-mode="all" class="${!valueMode?"active":""}">${data.transport?"Add optional activities (budget only)":"All experiences"}</button></div>${Object.entries(cats).map(([k,v])=>`<div class="money-row"><label>${({travel:"Flights + hotel / package",food:"Meals not already included",car:"Transfers, rail + local transport",training:"Gyms for both",entry:"Entry / work permission reserve",insurance:"Insurance",sim:"Mobile data",other:"Laundry, tips, contingency items",experiences:"Chosen excursions and entrance fees"})[k]||k}</label><strong>${fmt(v)}</strong></div>`).join("")}<div class="money-row"><label>Planning reserve · ${data.budget.reserve}%</label><strong>${fmt(c.reserve)}</strong></div><div class="money-row"><label><b>Cash total for two</b></label><strong>${fmt(c.total)}</strong></div><details class="rowline"><summary style="cursor:pointer;font-weight:700;margin-bottom:12px">Show all counted expenses · ${c.items.filter(x=>x.value!==null).length} entries</summary>${c.items.map(x=>`<div class="money-row"><label>${x.value===null?"↳ Detail: ":""}${esc(x.label)}${x.source?` · ${link(x.source,"price source")}`:""}${x.note?`<small style="display:block">${esc(x.note)}</small>`:""}</label><strong>${x.value===null?"Included above":fmt(x.value)}</strong></div>`).join("")}</details>${data.kind==="agency"?`<p class="small">Agency packages include flights, hotel and stated board. Check the dates and departure airport for the selected package.</p>`:""}${privateControls()}${data.budget.notes?`<div class="warntext">${esc(data.budget.notes)}</div>`:""}</div><div class="total"><span class="overline">Cash total for two</span><div class="big">${fmt(c.total)}</div><p>Includes the selected hotels, experiences and planning reserve.</p>${e?`<div class="rowline" data-private><span class="overline">Private income reduction</span><div class="big" style="font-size:30px">${fmt(e.amount)}</div><p>Cash plus income reduction: <b>${fmt(c.total+e.amount)}</b></p></div>`:""}<p class="small">${esc(data.costConclusion||"Adjust the hotel and activity choices to find the best value.")}</p><p><button class="pill" data-export style="color:var(--forest)">Export selection JSON</button></p></div></div>`;};
 const atmDirections=a=>"https://www.google.com/maps/dir/?api=1&destination="+a.lat+","+a.lon;
 const atmLinks=a=>link(atmDirections(a),"Directions")+" · "+link(a.source,"Listing");
 function moneyGuide(){
   if(!data.money)return "";
   const {tips,refs,atms}=data.money;
   return `<section class="section" id="money">
     ${title("Money · Two travellers","Cash and ATMs","At CMB, try 50,000 LKR on debit. Choose LKR and decline conversion. Keep the agreed car fare separate.")}
     <div class="grid two">${tips.map(([heading,text])=>`<div class="panel"><h3>${esc(heading)}</h3><p>${esc(text)}</p></div>`).join("")}</div>
     <p>${Object.entries(refs).map(([name,url])=>link(url,name)).join(" · ")}</p>
     <h3>Where to withdraw</h3>
     <p>Choose a stop to zoom in on the route map. Directions work independently. Listings checked 16 Dec 2026. Access, fees and cash availability can change.</p>
     <div class="atm-list">${atms.map((a,i)=>`<div class="atm-row">
       <div><strong>${esc(a.area)}</strong><br>${esc(a.bank)}</div>
       <div>${esc(a.note)}</div>
       <div><button class="pill" data-atm="${i}" aria-label="Show ${esc(a.area)} ATM on map">Show on map</button><br>${atmLinks(a)}</div>
     </div>`).join("")}</div>
   </section>`;
 }
 function addAtms(L,instance,bounds){
   const pins=data.money.atms.map(a=>{
     const point=[a.lat,a.lon];
     bounds.push(point);
     const icon=L.divIcon({className:"atm-icon",html:"ATM",iconSize:[38,24],iconAnchor:[19,12],popupAnchor:[0,-12]});
     return L.marker(point,{icon,title:a.bank+" · "+a.area}).bindPopup(`<b>${esc(a.area)} · ${esc(a.bank)}</b><br>${esc(a.note)}<br>${atmLinks(a)}<br><a href="#money">All ATMs</a>`);
   });
   const group=L.layerGroup(pins);
   const toggle=document.querySelector("#atm-toggle");
   toggle.disabled=false;
   const show=on=>{
     if(on)group.addTo(instance);else group.remove();
     toggle.setAttribute("aria-pressed",String(on));
     toggle.textContent=on?"Hide ATMs":"Show ATMs";
   };
   toggle.onclick=()=>show(!instance.hasLayer(group));
   document.querySelector("#atm-reset").onclick=()=>{
     instance.closePopup();
     instance.fitBounds(bounds,{padding:[35,35],maxZoom:data.map.zoom||8,animate:false});
   };
   document.querySelector("#atm-reset").disabled=false;
   document.querySelectorAll("[data-atm]").forEach(button=>{
     button.onclick=()=>{
       show(true);
       const pin=pins[Number(button.dataset.atm)];
       instance.setView(pin.getLatLng(),16,{animate:false});
       pin.openPopup();
       document.querySelector("#atm-tools").scrollIntoView();
     };
   });
   show(location.hash==="#money");
 }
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
     const viaIds=new Set(data.bases.flatMap(b=>b.viaActivityIds||[]));
     data.bases.forEach((b,i)=>{
       viaActivities(b).forEach(a=>{
         if(!valid(a.lat,a.lon))return;
         const point=[a.lat,a.lon];bounds.push(point);route.push(point);
         L.circleMarker(point,{color:"#b35436",radius:7,weight:2,fillOpacity:.9}).addTo(map).bindPopup(`<b>En route · ${esc(a.name)}</b><br>On the way to ${esc(b.name)} · no overnight stay<br>${link(google((a.mapQuery||a.name)+" "+data.country),"Directions")}`);
       });
       const choice=currentHotel(b),stops=choice.stays?.length?choice.stays:[choice];
       stops.forEach((h,j)=>{
         const point=[h.lat??b.lat,h.lon??b.lon];
         if(!valid(...point))return;
         bounds.push(point);route.push(point);
         const label=String(i+1)+(stops.length>1?String.fromCharCode(97+j):"");
         const icon=L.divIcon({className:"route-stop-marker",html:`<span aria-hidden="true">${label}</span>`,iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-17]});
         const approx=h.lat==null||h.approximate?"<br><small>Approximate pin. Confirm the pickup with the hotel.</small>":"";
         L.marker(point,{icon,title:b.name+" · "+h.name,alt:b.name+" · "+h.name,keyboard:true}).addTo(map).bindPopup(`<b>${esc(b.name)}</b><br>${esc(h.dates||b.dates)}<br>${esc(h.name)}${approx}<br>${link(google(hotelPlace(b,h)+" "+data.country),"Directions")}`);
       });
     });
     for(const stop of data.exitRoute||[]){
       const pt=[stop.lat,stop.lon];
       bounds.push(pt);route.push(pt);
       L.circleMarker(pt,{color:"#b35436",radius:7,weight:2}).addTo(map).bindPopup("<b>"+esc(stop.name)+"</b><br>"+link(stop.url,"Directions"));
       viaIds.add(stop.id);
     }
     data.gyms.forEach(g=>{if(!valid(g.lat,g.lon))return;bounds.push([g.lat,g.lon]);L.circleMarker([g.lat,g.lon],{color:"#b35436",radius:5,weight:2}).addTo(map).bindPopup(`🏋️ ${esc(g.name)}<br>${link(google(g.name+" "+g.location),"Directions")}`)});
     data.activities.filter(a=>valid(a.lat,a.lon)&&(chosen(a)||a.showOnMap)&&!viaIds.has(a.id)).forEach(a=>{bounds.push([a.lat,a.lon]);L.circleMarker([a.lat,a.lon],{color:"#18765c",radius:4,weight:1.6,fillOpacity:.9}).addTo(map).bindPopup("<b>"+esc(a.name)+"</b><br>"+esc(a.fit)+" · "+esc(a.priceLabel||fmt(a.pricePLN||0)+" for two")+"<br>"+link(google((a.mapQuery||a.name)+" "+data.country),"Directions"))});
     if(data.money)addAtms(L,map,bounds);
     if(route.length>1)L.polyline(route,{color:"#b35436",weight:3,dashArray:"8 7",opacity:.9}).addTo(map);
     if(bounds.length>1)map.fitBounds(bounds,{padding:[35,35],maxZoom:data.map.zoom||8,animate:false});
     else if(bounds.length===1)map.setView(bounds[0],data.map.zoom||10);
     setTimeout(()=>{if(map===renderedMap)renderedMap.invalidateSize()},150);
   } catch {try{map?.remove()}catch{}map=null;fallback()}
 }
 const render=()=>{if(!data)return;root.innerHTML=head()+`<main>${localPlan()}${bookings()}<section class="section" id="route">${primary()}</section>${moneyGuide()}${data.newYear?`<section class="section" id="new-year">${newYearGuide()}</section>`:""}${mountainPools()}${data.firstStay?`<section class="section" id="first-hotel">${firstStayGuide()}</section>`:""}${data.transport?`<section class="section" id="transport">${transportGuide()}</section>`:""}<section class="section" id="days">${timeline()}</section><section class="section" id="experiences">${activityCards()}</section><section class="section" id="hotels">${hotelCards()}</section><section class="section" id="gyms">${gymCards()}</section><section class="section" id="budget">${budget()}</section><footer class="foot">${esc(data.disclaimer)}<br><br>Photo credits and source links appear beside the images and prices. Hotels, park opening, New Year galas and weather can change. ${link(data.planningSource||"https://www.google.com/travel/", "Check trip logistics")}</footer></main>`;initMap();if(!map)root.querySelectorAll("[data-atm],#atm-tools").forEach(el=>el.remove());}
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
   const activity=target.closest('a[href^="#exp-"]');
   if(activity&&baseFilter!=="All"&&!document.getElementById(activity.hash.slice(1))){
     event.preventDefault();
     baseFilter="All";
     update();
     if(location.hash!==activity.hash)location.hash=activity.hash;
     document.getElementById(activity.hash.slice(1))?.scrollIntoView();
     return;
   }
   const option=target.closest("[data-preview-slot]");
   if(option&&data.ellaPlan){
     const panel=option.closest(".ella-preview");
     slotPreview=Number(option.dataset.previewSlot);
     const o=data.ellaPlan.options[slotPreview];
     panel.querySelectorAll("[data-preview-slot]").forEach(el=>el.setAttribute("aria-pressed",String(el===option)));
     panel.querySelector(".ella-result b").textContent=o.meet;
     panel.querySelector(".ella-result p").textContent=o.detail;
     return;
   }
   let b=target.closest("[data-day-filter]");if(b){dayFilter=b.dataset.dayFilter;update()}
   b=target.closest("[data-stay-base]");if(b){hotelChoices[b.dataset.stayBase]=b.dataset.stayIndex;update();return}
   b=target.closest("[data-area]");if(b){baseFilter=b.dataset.area;update()}
   b=target.closest("[data-mode]");if(b){valueMode=b.dataset.mode==="value";selected=Object.fromEntries(data.activities.map(a=>[a.id,valueMode?a.selected:true]));update()}
   b=target.closest("[data-export]");if(b){const x={trip:data.name,date:data.dateLabel,hotels:hotelChoices,experiences:data.activities.filter(chosen).map(a=>a.name),cash:cash()};const url=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download=data.slug+"-trip-budget.json";a.click();URL.revokeObjectURL(url)}
 });
 async function loadTrip(){
   root.innerHTML='<div class="panel" style="margin:30px" role="status">Opening travel guide…</div>';
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
   try {
     const response=await fetch(document.body.dataset.tripRevision?"./trip.json?v="+encodeURIComponent(document.body.dataset.tripRevision):"./trip.json",{cache:"no-store",referrerPolicy:"no-referrer",signal:controller.signal});
     if(!response.ok)throw new Error("Unavailable");
     const trip=await response.json();
     if(!trip?.hero||!trip?.budget||!trip?.map||![trip.bases,trip.activities,trip.gyms,trip.days].every(Array.isArray))throw new Error("Invalid trip data");
     data=trip;render();
     if(data.bookingPlan&&/^#[a-z0-9-]+$/.test(location.hash))document.getElementById(location.hash.slice(1))?.scrollIntoView();
   } catch {
     if(map){map.remove();map=null}
     data=null;
     root.innerHTML='<div class="panel" style="margin:30px" role="alert"><h2>Trip data could not load</h2><p>Please check your connection and try again.</p><button class="pill" data-retry>Try again</button></div>';
   } finally {clearTimeout(timeout)}
 }
 loadTrip();
})();
