/* The route lines are schematic. Directions links open a road-routing service. */
let active = null;
let tileServiceUnavailable = false;
const BASES = ['Unawatuna', 'Ella', 'Kandy', 'Sigiriya', 'Colombo'];
const AIRPORT = {name: 'Bandaranaike International Airport (CMB)', lat: 7.1802, lon: 79.8842};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = value => typeof value === 'string' || typeof value === 'number' ? String(value) : value?.label || value?.name || value?.base || '';
const baseName = value => BASES.find(b => b.toLowerCase() === String(value ?? '').toLowerCase()) || 'All';
const url = value => { try { const u = new URL(String(value)); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
const link = (href, text) => url(href) ? `<a href="${esc(url(href))}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : '';
const number = value => Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : null;
const coords = p => { const lat=number(p?.lat), lon=number(p?.lon ?? p?.lng); return lat !== null && lon !== null && Math.abs(lat)<=90 && Math.abs(lon)<=180 ? [lat,lon] : null; };
const range = (v, suffix='') => Array.isArray(v) ? `${v.map(String).join('–')}${suffix}` : typeof v === 'string' || typeof v === 'number' ? `${v}${suffix}` : '';
const compact = xs => xs.filter(Boolean).join(' · ');
const money = (currency, amount, digits=0) => `${currency} ${Number(amount).toLocaleString('en-GB',{minimumFractionDigits:digits,maximumFractionDigits:digits})}`;
function price(p) {
  if(p.kind==='hotel' && number(p.usd)!==null) {
    const nightly=number(p.daily_usd) ?? (number(p.n)>0 ? Number(p.usd)/Number(p.n) : null);
    return compact([money('USD',p.usd)+' stay total for two',nightly!==null?money('USD',nightly,2)+'/night':'']);
  }
  if(p.kind==='gym') {
    const fee=number(p.cost) ?? (number(p.cost_pp)!==null?Number(p.cost_pp)*2:null);
    return fee===null?'Admission fee unverified':money('LKR',fee)+' admission for two';
  }
  const v=p.price ?? p.cost;
  if (typeof v==='string' || typeof v==='number') return String(v);
  if (v && typeof v==='object') {
    if(v.label || v.display || v.text) return String(v.label || v.display || v.text);
    const n=v.amount_for_two ?? v.amount ?? v.total;
    if(n !== undefined) return `${v.currency || ''} ${Number(n).toLocaleString('en-GB')} for two`.trim();
  }
  const c=p.cost_detail;
  return c && c.amount_for_two !== undefined ? `${c.currency} ${Number(c.amount_for_two).toLocaleString('en-GB')} for two` : '';
}
function records(D, opts={}) {
  const selectedHotels=Array.isArray(opts.hotels)?opts.hotels:(D.hotels || []).slice(0,5);
  const hotels=selectedHotels.slice(0,5).map((p,i)=>{
    const original=(D.hotels || []).slice(0,5).find(h=>h.base===p.base);
    const changed=original && (original.id || original.name)!==(p.id || p.name);
    return {...p,kind:'hotel',key:String(p.id || `hotel-${i+1}`),title:p.name || p.title || p.base,base:baseName(p.base || BASES[i]),symbol:String(i+1),selectionChanged:!!changed,originalHotel:changed?original.name:''};
  });
  const gyms=(D.gyms || []).map((p,i)=>({...p,kind:'gym',key:`gym-${p.id || i+1}`,title:p.name || p.title,base:baseName(p.base),symbol:'G'}));
  const activities=(D.activities || []).map((p,i)=>({...p,kind:'attraction',key:String(p.id || `attraction-${i+1}`),title:p.title || p.name,base:baseName(p.base),symbol:'★'}));
  [...gyms,...activities].forEach(p=>{
    const selected=hotels.find(h=>h.base===p.base);
    if(selected?.selectionChanged) p.estimate_note=`Distance, travel time and ride-budget estimates are from ${selected.originalHotel}. Directions now start at ${selected.title}; recheck the journey before leaving.`;
  });
  return [...hotels,...gyms,...activities];
}
function mapLink(p) {
  return url(p.map) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.query || `${p.title}, Sri Lanka`)}`;
}
function routeLink(p, points) {
  if(/balloon/i.test(p.title || '')) return '';
  const supplied=url(p.directions) || url(p.route);
  const hotel=points.find(h=>h.kind==='hotel' && h.base===p.base);
  if(supplied && !hotel?.selectionChanged) return supplied;
  if(supplied && hotel?.selectionChanged) {
    try { const rebased=new URL(supplied); rebased.searchParams.set('origin',hotel.query || hotel.title+', Sri Lanka'); return rebased.href; } catch {}
  }
  if(!hotel || p.kind==='hotel') return '';
  let destination='';
  try { destination=new URL(mapLink(p)).searchParams.get('query') || ''; } catch {}
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(hotel.query || hotel.title+', Sri Lanka')}&destination=${encodeURIComponent(destination || p.title+', Sri Lanka')}&travelmode=driving`;
}
function meta(p) {
  if(p.kind==='hotel') return compact([p.dates, p.base, price(p)]);
  const km=p.road_km ?? p.road_km_oneway;
  const drive=p.drive ?? p.drive_minutes_oneway;
  const distance=km ? range(km, ' km each way') : label(p.distance);
  const time=drive ? (typeof drive==='string' && /min|hour|h\b/.test(drive) ? drive : range(drive,' min each way')) : label(p.time);
  const ride=number(p.transport_each_trip);
  const rideLabel=p.kind==='gym' ? (ride===null ? 'Return ride: quote needed' : ride===0 ? 'Return ride: on site / walk / shared outing' : money('LKR',ride)+' return ride for two, extra') : '';
  return compact([p.date_label, distance, time, price(p),rideLabel]);
}
function row(p) {
  return `<div class="map-row"><span class="pin ${p.kind==='hotel'?'':esc(p.kind)}" aria-hidden="true">${esc(p.symbol)}</span><button type="button" data-map-focus="${esc(p.key)}" aria-label="Locate ${esc(p.title)}"><strong>${esc(p.title)}</strong><small>${esc(meta(p) || p.base)}</small>${p.estimate_note?'<small style="display:block;margin-top:5px">'+esc(p.estimate_note)+'</small>':''}</button></div>`;
}
function thumbnail(p,D) {
  const key=p.kind==='hotel'?p.pics?.[0]:p.kind==='gym'?p.photo:p.pic;
  const photo=D.images?.[key],file=photo?.file;
  if(!file || !/^assets\/[a-zA-Z0-9_./-]+\.(webp|jpg|jpeg|png)$/i.test(file) || file.includes('..')) return '';
  const caption=p.kind==='hotel'?'Actual property gallery':p.image_note || p.photo_note || 'Representative location photograph';
  return `<figure style="margin:0 0 10px"><img src="${esc(file)}" alt="${esc(p.title)}" loading="lazy" width="260" height="145" style="width:100%;height:145px;object-fit:cover;border-radius:4px"><figcaption style="font-size:10px;margin-top:3px">${esc(caption)}${photo.credit?' · '+esc(photo.credit):''}</figcaption></figure>`;
}
function popup(p,points,D) {
  const balloon=/balloon/i.test(p.title || '');
  const reference=balloon ? '<p><strong>Reference area only.</strong> The operator confirms the launch point; launch and landing depend on wind. This is not a booked meeting point.</p>' : '';
  const oneWay=p.kind==='hotel' ? 'Hotel location pin is approximate; use the named map for arrival.' : 'Pins, road distances and travel times are approximate planning information. Confirm the meeting point before leaving.';
  const fit=p.fit ? `<p>${esc(p.fit)}</p>` : '';
  const estimate=p.estimate_note?`<p><small>${esc(p.estimate_note)}</small></p>`:'';
  const feeEvidence=p.kind==='gym'&&p.fees_status?`<p><small>${esc(p.fees_status)}</small></p>`:'';
  return `${thumbnail(p,D)}<b>${esc(p.title)}</b><p>${esc(meta(p) || p.base)}</p>${fit}${reference}${estimate}${feeEvidence}<p>${compact([link(mapLink(p),'Open named place'),link(routeLink(p,points),'Road directions'),link(p.source || p.src || p.cost_detail?.source,'Source')])}</p><small>${esc(oneWay)}</small>`;
}
function findPlace(value, points) {
  if(coords(value)) return {name:label(value),...value};
  const q=label(value).toLowerCase();
  if(!q) return null;
  if(/airport|\bcmb\b|bandaranaike|katunayake/.test(q)) return AIRPORT;
  const exact=points.find(p=>[p.key,p.title,p.base].some(v=>String(v || '').toLowerCase()===q));
  if(exact) return exact;
  return points.find(p=>String(p.title || '').toLowerCase().includes(q) || (p.base && q.includes(p.base.toLowerCase())) || (/udawalawe/.test(q) && /udawalawe/i.test(p.title || ''))) || null;
}
function legs(D, points) {
  let result=(D.transfers || []).map(t=>{
    const from=findPlace(t.from,points), to=findPlace(t.to,points);
    const rawVia=Array.isArray(t.via)?t.via:t.via?[t.via]:[];
    const via=rawVia.map(v=>findPlace(v,points)).filter(Boolean);
    return {...t,from,to,via,routeRebased:!!(from?.selectionChanged || to?.selectionChanged)};
  }).filter(t=>coords(t.from) && coords(t.to));
  if(!result.length) {
    const hotels=points.filter(p=>p.kind==='hotel');
    const path=[AIRPORT,...hotels,AIRPORT];
    const safari=points.find(p=>/udawalawe/i.test(p.title || ''));
    result=path.slice(0,-1).map((p,i)=>({from:p,to:path[i+1],via:i===1&&safari?[safari]:[]}));
  }
  return result;
}
function transferLink(t) {
  const explicit=url(t.directions)||url(t.route)||url(t.map);
  if(explicit && !t.routeRebased) return explicit;
  const query=new URLSearchParams({api:'1',origin:t.from.query || label(t.from.title || t.from.name || t.from.base)+', Sri Lanka',destination:t.to.query || label(t.to.title || t.to.name || t.to.base)+', Sri Lanka',travelmode:'driving'});
  if(t.via.length) query.set('waypoints',t.via.map(p=>p.title || p.name).join('|'));
  return 'https://www.google.com/maps/dir/?'+query.toString();
}
function proposedSchedule(value) {
  if(typeof value==='string')return value;
  if(!value || typeof value!=='object')return '';
  const names={pickup:'Pickup',safari:'Safari',caves:'Caves',arrival:'Arrival',flight:'Flight',total_hours:'Total day'};
  return Object.entries(value).map(([k,v])=>`${names[k] || k} ${Array.isArray(v)?range(v,k==='total_hours'?' h':''):label(v)}`).join(' · ');
}
function transferCard(t) {
  const date=t.date_label || t.date;
  const distance=number(t.road_km)!==null?'Approx. '+t.road_km+' km':label(t.distance || t.km);
  const driving=Array.isArray(t.driving_hours)?range(t.driving_hours,' h driving'):label(t.time || t.duration);
  const cost=t.cost && number(t.cost.base)!==null?money(t.cost.currency || 'LKR',t.cost.base)+' for the car for two':'';
  const safari=t.via.some(p=>/udawalawe/i.test(p.title || p.name || '')) || (t.schedule && typeof t.schedule==='object' && t.schedule.safari);
  const caves=t.via.some(p=>/dambulla/i.test(p.title || p.name || ''));
  const additional=safari?'Safari time is additional to the driving hours. Jeep and park tickets are a separate expense.':caves?'Cave visit is additional to the driving hours. Entry tickets are a separate expense.':'';
  const revised=t.routeRebased?'Road directions use your selected hotel; transfer time and fare remain estimates from the original hotel choice.':'';
  return `<div class="panel"><h4>${esc(t.from.base || t.from.title || t.from.name)} → ${esc(t.to.base || t.to.title || t.to.name)}</h4><p class="small">${esc(compact([date,distance,driving]))}</p>${t.via.length?`<p class="small">Via ${esc(t.via.map(v=>v.title || v.name).join(', '))}</p>`:''}${cost?`<p class="small"><strong>${esc(cost)}</strong> · planning allowance</p>`:''}<p class="small"><strong>Proposed schedule</strong> · ${esc(proposedSchedule(t.schedule) || 'Confirm pickup and arrival with the driver.')}</p>${additional?`<p class="small">${esc(additional)}</p>`:''}${revised?`<p class="small">${esc(revised)}</p>`:''}<p class="small">${link(transferLink(t),'Open road route ↗')}</p></div>`;
}
export function renderMap(D, opts={}) {
  const points=records(D,opts), base=baseName(opts.base), shown=points.filter(p=>base==='All'||p.base===base);
  const route=legs(D,points);
  return `<section id="places-view"><div class="heading"><div><span class="overline">One island · five bases</span><h2>See how the trip connects.</h2><p>Locate every hotel, gym and outing. Pick a base to see the everyday distances, then open road directions for the actual journey.</p></div></div><div class="filters" aria-label="Map base filter">${['All',...BASES].map(b=>`<button type="button" data-map-base="${b}" class="${b===base?'active':''}" aria-pressed="${b===base}">${b==='All'?'All Sri Lanka':b}</button>`).join('')}</div><div class="map-legend" aria-label="Map layers"><label><input type="checkbox" data-map-layer="hotel" checked><span class="pin" aria-hidden="true">1</span>Hotels</label><label><input type="checkbox" data-map-layer="gym" checked><span class="pin gym" aria-hidden="true">G</span>Gyms</label><label><input type="checkbox" data-map-layer="attraction" checked><span class="pin attraction" aria-hidden="true">★</span>Attractions</label><span class="muted">Dashed line = schematic island route</span></div><div class="map-layout"><div class="map-wrap"><div id="trip-map" class="map" role="region" aria-label="Interactive Sri Lanka map of hotels, gyms and attractions"></div><p id="map-status" class="map-note" role="status" aria-live="polite"></p><p id="map-tile-notice" class="note small" hidden>Background map tiles could not load. Pins and the place list still work; open a named place or road directions for navigation.</p><p class="map-note">Numbered pins are your five main stays; blue G pins are gyms; coral stars are attractions. Locations and distances are approximate. Dashed connectors show the trip sequence, not drivable roads. Balloon marker = reference area only.</p></div><aside><h3 style="font-size:23px;margin-bottom:12px">Places in view</h3><div id="map-place-list" class="map-list" aria-label="Mapped places">${shown.map(row).join('')}</div></aside></div><div class="section-head"><div><h3>The journeys between bases</h3><p>These links open the named stops in Google Maps. Confirm the chosen route and timing with your driver; local excursion estimates are shown on each place.</p></div></div><div class="grid two">${route.map(transferCard).join('')}</div></section>`;
}
export function attachMap(D,opts={}) {
  destroyMap();
  const root=document.getElementById('places-view'), container=document.getElementById('trip-map');
  if(!root || !container) return;
  const points=records(D,opts), route=legs(D,points), filters=new Set(['hotel','gym','attraction']);
  const requested=String(opts.focus || ''), focusPoint=points.find(p=>p.key===requested || p.title===requested);
  let base=baseName(opts.base);
  if(focusPoint && base!=='All' && focusPoint.base!==base) base=focusPoint.base;
  const L=globalThis.L, markerById=new Map(), cleanup=[];
  let map=null, pointLayer=null, routeLayer=null, resizeObserver=null, frame=null;
  const notice=root.querySelector('#map-tile-notice'), status=root.querySelector('#map-status'), list=root.querySelector('#map-place-list');
  if(L?.map) {
    try {
      map=L.map(container,{scrollWheelZoom:false,zoomControl:true}).setView([7.24,80.67],8);
      pointLayer=L.layerGroup().addTo(map); routeLayer=L.layerGroup().addTo(map);
      const unavailable='Background map tiles are unavailable. Pins, the place list and directions links still work. Reload the page to retry.';
      if(tileServiceUnavailable){notice.textContent=unavailable;notice.hidden=false;}
      else {
        let tileErrors=0;
        // Only the website origin is sent to the tile service; paths and URL parameters stay private.
        const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',updateWhenIdle:true,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
        tiles.on('tileload',()=>{tileErrors=0;}).on('tileerror',event=>{
          if(tileServiceUnavailable)return;
          if(event.tile)event.tile.style.visibility='hidden';
          notice.hidden=false;
          if(++tileErrors>=3){tileServiceUnavailable=true;tiles.off('tileerror');tiles.remove();notice.textContent=unavailable;}
        }).addTo(map);
      }
    } catch { if(map) map.remove(); map=null; }
  }
  if(!map) {
    container.innerHTML='<div class="panel" style="margin:20px"><h3>Map unavailable</h3><p>Use the place list below and the road-route links. All trip information remains available.</p></div>';
    notice.hidden=false;
    notice.textContent='The interactive map library did not load. Named-place and road-route links remain available in the place list.';
  }
  function showPoint(key,pan=true) {
    const p=points.find(v=>v.key===key || v.title===key);
    if(!p) return;
    const marker=markerById.get(p.key);
    if(marker && map) {
      if(pan) map.setView(marker.getLatLng(),Math.max(map.getZoom(),p.kind==='hotel'?13:14),{animate:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
      marker.openPopup();
      if(pan) container.scrollIntoView({block:'nearest',behavior:'auto'});
    }
    list.querySelectorAll('[data-map-focus]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapFocus===p.key)));
    status.textContent=`${p.title}. ${meta(p)}${coords(p)?'':' Location is not pinned; use the named place link.'}`;
  }
  function refresh(focus='') {
    const shown=points.filter(p=>(base==='All'||p.base===base)&&filters.has(p.kind));
    root.querySelectorAll('[data-map-base]').forEach(b=>{const selected=b.dataset.mapBase===base;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
    list.innerHTML=shown.length?shown.map(p=>row(p)+(map&&coords(p)?'':`<p class="small" style="padding:0 6px 12px">${compact([link(mapLink(p),'Open place'),link(routeLink(p,points),'Road directions')])}</p>`)).join(''):'<p class="empty">No places selected. Switch a layer on above.</p>';
    status.textContent=`${shown.length} places${base==='All'?' across the trip':' around '+base}. Select a place to see its route and cost.`;
    if(map) {
      pointLayer.clearLayers(); routeLayer.clearLayers(); markerById.clear();
      const bounds=[];
      if(base==='All') route.forEach(t=>{
        const path=[t.from,...t.via,t.to].map(coords).filter(Boolean);
        if(path.length>1) L.polyline(path,{color:'#476861',weight:2.5,dashArray:'7 7',opacity:.68,interactive:false}).addTo(routeLayer);
      });
      shown.forEach(p=>{
        const loc=coords(p); if(!loc) return;
        bounds.push(loc);
        const icon=L.divIcon({className:'trip-marker',html:`<span class="pin ${p.kind==='hotel'?'':esc(p.kind)}" aria-hidden="true">${esc(p.symbol)}</span>`,iconSize:[28,28],iconAnchor:[14,14],popupAnchor:[0,-15]});
        const marker=L.marker(loc,{icon,title:p.title,alt:p.title,keyboard:true,zIndexOffset:p.kind==='hotel'?300:p.kind==='gym'?150:0}).bindPopup(popup(p,points,D),{maxWidth:290,maxHeight:390}).addTo(pointLayer);
        marker.on('click',()=>showPoint(p.key,false)); markerById.set(p.key,marker);
      });
      if(base==='All' && route.length) {
        const airport=L.marker(coords(AIRPORT),{icon:L.divIcon({className:'trip-marker',html:'<span class="pin" aria-hidden="true">✈</span>',iconSize:[28,28],iconAnchor:[14,14]}),title:AIRPORT.name,alt:AIRPORT.name}).bindPopup(`<b>${esc(AIRPORT.name)}</b><p>${link('https://www.google.com/maps/search/?api=1&query=Bandaranaike+International+Airport+Sri+Lanka','Open airport')}</p>`).addTo(routeLayer);
        bounds.push(airport.getLatLng());
      }
      if(bounds.length) map.fitBounds(bounds,{padding:[28,28],maxZoom:base==='All'?9:13});
      if(focus) showPoint(focus);
    }
  }
  const click=e=>{
    const baseButton=e.target.closest('[data-map-base]');
    if(baseButton && root.contains(baseButton)){base=baseName(baseButton.dataset.mapBase);refresh();return;}
    const placeButton=e.target.closest('[data-map-focus]');
    if(placeButton && root.contains(placeButton)) showPoint(placeButton.dataset.mapFocus);
  };
  const change=e=>{if(e.target.matches('[data-map-layer]')){e.target.checked?filters.add(e.target.dataset.mapLayer):filters.delete(e.target.dataset.mapLayer);refresh();}};
  root.addEventListener('click',click);root.addEventListener('change',change);
  cleanup.push(()=>root.removeEventListener('click',click),()=>root.removeEventListener('change',change));
  const resize=()=>{if(map && container.isConnected) map.invalidateSize({pan:false});};
  window.addEventListener('resize',resize);cleanup.push(()=>window.removeEventListener('resize',resize));
  if(globalThis.ResizeObserver && map){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(container);}
  refresh(focusPoint?.key || requested);
  if(map) frame=requestAnimationFrame(()=>{resize();if(focusPoint)showPoint(focusPoint.key,false);});
  active={map,cleanup,resizeObserver,frame};
}
export function destroyMap() {
  if(!active)return;
  if(active.frame!==null)cancelAnimationFrame(active.frame);
  active.resizeObserver?.disconnect();
  active.cleanup.forEach(fn=>fn());
  active.map?.remove();
  active=null;
}
