"""Build the static itinerary. Source prices are dated observations, never live inventory."""
import json, re, shutil
from pathlib import Path
from datetime import date, timedelta
from urllib.parse import urlencode, urlparse, parse_qs

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'source'
def read(name): return json.loads((SRC/(name+'.json')).read_text())
old=read('prior-plan'); costs=read('costs'); audit=read('attractions')['attractions']
BASES=['Unawatuna','Ella','Kandy','Sigiriya','Colombo']
PINS=[(6.022949,80.253861),(6.870058,81.046771),(7.2754,80.6262),(7.949608,80.761271),(6.9000496,79.8516646)]
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def location(q):return 'https://www.google.com/maps/search/?'+urlencode({'api':1,'query':q+', Sri Lanka'})
def directions(origin,to,via=None):
 q={'api':1,'origin':origin,'destination':to,'travelmode':'driving'}
 if via:q['waypoints']='|'.join(via)
 return 'https://www.google.com/maps/dir/?'+urlencode(q)
hotels=old['hotels']
for i,h in enumerate(hotels):
 h['id']='stay-'+slug(h['name']);h['lat'],h['lon']=PINS[BASES.index(h['base'])]
 h['query']=parse_qs(urlparse(h['map']).query)['query'][0]
 h['snapshot']='14 December 2026 quote · recheck availability'
 h['daily_usd']=h['usd']/h['n'];h['alternative']=i>4
 h['standard']=['Tropical bungalow · pool','Guesthouse · mountain terrace','Hillside resort · infinity pool','Garden cottages · rock-view pool','City hotel · rooftop pool','Hillside hotel · twin beds'][i]
 h['breakfast']=i in [0,1,3]
 h['scene']=['The strongest fit for a long stay. Quiet pool mornings, beach rides and a local lifting gym.','The budget compromise. Lovely terrace and breakfast views, simple bedrooms and no pool. Gym access is uncertain.','A three-night weekend splurge. The infinity pool is the main reason to spend more.','The pool faces Lion Rock. Good for dawn trips, but a serious gym takes a longer drive.','The easiest routine. A rooftop pool, on-site gym and city dinners, with a shorter airport ride.','Save about 1,230 zł across three nights. The quoted room has separate beds.'][i]
if len(hotels)>5:hotels[5]['lat'],hotels[5]['lon']=7.2836,80.6578
images=old['images']
for k,v in images.items():v['file']='assets/'+k.replace('/','-')+'.webp'
gyms=read('gyms-normalized')
for p in read('gym-photos'):
 images[p['photo_key']]={'file':p['file'],'page':p['source_url'],'credit':p['credit'],'alt':p['alt'],'url':p['url']}
images={k:v for k,v in images.items() if (ROOT/v['file']).exists() and k!='cover' and not k.startswith('local')}
for g in gyms:
 if g['id']=='palm':g['photo']='coast/palmfit'
activities=[]
original_days={a['pic']:i for i,d in enumerate(old['days']) for a in d['acts']}
optional={'extra/gshoot','extra/dining2','ny/alaia-crowd','coast/mirissa','hill/ellarock','hill/zipline','hill/ravanafalls','city/lotus'}
standouts={'coast/sailday','coast/elephant','hill/ravanapool','tri/balloon','ny/kai-poster'}
greatvalue={'coast/palm','coast/koggala','coast/galle','hill/littleadam','hill/ninearch','tri/pidu','city/peradeniya'}
slots={'coast/koggala':'07:30–09:30 · 2 h','coast/elephant':'14:20–18:00 · about 3 h 40','tri/lion':'07:00–09:45 · 2 h 45','hill/ravanafalls':'09:00–09:30 · 30 min','ny/kai-poster':'22:00–03:00 after work','ny/alaia-fireworks':'21:40–03:00 after work'}
for a in audit:
 k=a['pic'];a['id']=k.replace('/','-');a['day']=original_days.get(k,12)
 if k=='hill/ravanafalls':a['day']=20
 a['date']=(date(2026,12,19)+timedelta(days=a['day'])).isoformat()
 a['date_label']=(date.fromisoformat(a['date'])).strftime('%a %-d %b')
 a['slot']=slots.get(k,a.get('slot',a['time']))
 a['selected']=k not in optional and k!='ny/alaia-fireworks'
 a['tier']='Standout' if k in standouts else 'Great value' if k in greatvalue else 'Optional' if k in optional else 'Lifestyle'
 a['session']='Weekend' if 'Saturday' in a['fit'] or 'Sunday' in a['fit'] or 'Full day' in a['fit'] else 'After work' if 'After work' in a['fit'] or 'evening' in a['fit'].lower() else 'Before work'
 if date.fromisoformat(a['date']).weekday() in (5,6):a['session']='Weekend'
 a['home_by']='12:45' if a['session']=='Before work' else ''
 a['from']=hotels[BASES.index(a['base'])]['name']
 a['onsite']=a['onsite_minutes'];a['road_km']=a['road_km_oneway'];a['drive']=a['drive_minutes_oneway'];a['walk_km']=a.get('walk_km_return',[0,0]);a['total_time']=a['door_to_door_minutes']
 a['price']=a['cost_detail'];a['price']['source']=a['cost_detail'].get('source') or a['src'];a['source']=a['price']['source']
 a['origin']=hotels[BASES.index(a['base'])]['query']
 destination=parse_qs(urlparse(a['map']).query).get('query',[a['title']+', Sri Lanka'])[0]
 a['directions']=directions(a['origin'],destination)
 a['image_note']='Representative photograph of this location. Tap for full view and credit.'
 if k.startswith('ny/'):a['image_note']='Venue promotional photograph. The setup and crowd on 31 December may differ.'
 if k=='coast/koggala':
  a['image_note']='Koggala Lake setting. The planned experience is a guided double kayak.'
  a['directions']=directions(a['origin'],'Koggala Lake Boat Safari with Malish Sri Lanka');a['src']=a['source']
  a['map']=location('Koggala Lake Boat Safari with Malish')
 if k=='coast/palm':
  a['road_km']=[19,23]
  a['tip']='Pool pass and open-gym entry are separate. One gym session for each of you is already in the training budget. Book the pool day ahead and bring towels.'
 if k=='extra/gshoot':
  a['shot']='Ask Yehen Fernando for a wide vertical composition, a close portrait and walking shots. The published service is still photography.'
  a['tip']='Travel to Galle is extra. Request the full fee, shoot permission and delivery time before paying. Short video is not included.'
 if k=='coast/palm':
  a['price']['note']='Sunbeds first come, first served. The full LKR 14,000 venue credit remains included; the budget deducts only LKR 5,500 of ordinary meals and refreshments replaced. The rest buys venue extras rather than reducing other days’ meals.'
 if k=='extra/dining2':
  a['price']['amount_for_two']=90000
  a['price']['status']='Gross allowance; published base price excludes tax'
  a['price']['note']='Published base LKR 67,604.07 before tax. LKR 90,000 is a gross planning allowance, not a quoted tax calculation. Ask for the final bill. Replaces one ordinary dinner.'
  a['price']['excludes']='Hotel transfers and spending above the chosen order'
 if k=='hill/acres':a['price']['note']='An additional terrace breakfast/snack. Breakfast at Leisure Dream is already included, so no meal saving is assumed.'
 if k=='ny/alaia-crowd':a['slot']='21:30–23:00 at best after calls · early finish recommended'
 if k in ('ny/kai-poster','ny/alaia-fireworks'):
  a['ride_lkr_for_two_round_trip']=[14000,25000]
  a['ride_estimate']=18000
 if k=='coast/elephant':
  a['time']=a['slot']
  a['road_km']=[130,155];a['total_time']=[480,540]
  a['route_comment']='About 225 km for the whole Unawatuna–park–Ella transfer. Private through-car is counted once in transport.'
  a['tip']='Proposed noon pickup, afternoon safari and Ella arrival around 20:00–20:30. Confirm the full package and timing. Leave the bags with the through-car.'
 if k=='hill/ravanafalls':
  a['base']='Ella';a['from']=hotels[1]['name'];a['origin']=hotels[1]['query'];a['road_km']=[6,8];a['drive']=[15,25];a['total_time']=[60,80]
  a['transport_group']='ravana-falls';a['ride_lkr_for_two_round_trip']=[1800,3000]
  a['directions']=directions(a['origin'],'Ravana Falls Ella');a['tip']='An optional separate morning visit. The safari transfer now reaches the hills after dark. Stay on the roadside viewpoint.'
 if k=='tri/balloon':
  a['map']=location('Kandalama');a['directions']='';a['image_note']='Actual operator photograph. Launch and landing fields depend on the wind.'
 if k=='hotel/col0':a['session']='Weekend';a['ride_lkr_for_two_round_trip']=[0,0]
 activities.append(a)
days=[]
for i,d in enumerate(old['days']):
 d={k:v for k,v in d.items() if k!='acts'};dt=date(2026,12,19)+timedelta(days=i)
 d['id']=i;d['iso']=dt.isoformat();d['acts']=[a['id'] for a in activities if a['day']==i and a['pic']!='ny/alaia-fireworks']
 d['type']='Transfer' if i in (0,1,14,21,24,28,31,32) else 'Workday' if d['work'] else 'Weekend'
 d['routine']='Gym, breakfast and a swim. Keep 12:45–14:45 for lunch, a shower and getting ready for calls.' if d['work'] else 'Leave room for a slow meal and time at the hotel.'
 if i==4:d.update(title='Paddle through the mangroves',detail='07:30 guided double kayak for two. Return around 10:15, with time for lunch before work.')
 if i==14:d.update(title='An afternoon with the elephants',detail='Leave Seraya around noon. Safari 14:20–18:00, then drive to Ella for 20:00–20:30. One through-transfer and one jeep booking.')
 if i==15:d.update(title='A quiet first morning in Ella',detail='Sleep in, breakfast on the terrace and explore town. Ella Rock is an optional four-hour hike if you feel fresh.')
 if i==20:d.update(title='Your final mountain morning',detail='Choose terrace breakfast at 98 Acres or the short Ravana Falls outing. Avoid filling both slots. Pack before work.')
 if i==31:d.update(detail='Pack and pay by lunch. Calls until 20:45, car at 20:50, airport around 21:35–22:05. The room remains yours until you leave.')
 days.append(d)

ledger=[]
def row(id,name,category,currency,amount,qty=1,**kw):
 r=dict(id=id,name=name,category=category,currency=currency,amount=amount,qty=qty,selected=True,evidence='Planning allowance',unit='For two',note='',source='',low=amount,high=amount)
 r.update(kw);ledger.append(r);return r
row('flights','GDN–Dubai–CMB return flights','Flights & stays','PLN',9396,evidence='Your fare screenshot',note='Two passengers. Check baggage and seat selections before purchase.')
for i,h in enumerate(hotels):
 row(h['id'],h['name']+' · '+str(h['n'])+' paid nights','Flights & stays','USD',h['usd'],evidence='Dated room quote',note=h['room']+' · '+h['refund'],source=h['src'],condition='kandy-alt' if i==5 else 'kandy-main' if i==2 else None)
transfers=costs['transfers']
for x in transfers:
 if x['id']=='sigiriya-colombo':
  x['schedule']['arrival']='13:30–15:30';x['schedule']['total_hours']=[6,8]
 c=x['cost'];x['directions']=directions(x['from']+', Sri Lanka',x['to']+', Sri Lanka',x['via']);source=costs['sources'][x['sources'][0]]['url']
 row('transfer-'+x['id'],x['from'].split(',')[0]+' → '+x['to'].split(',')[0],'Intercity transport',c['currency'],c['base'],low=c['low'],high=c['high'],source=source,note=str(x['road_km'])+' km approx. · '+x['mode']+'. '+('Car portion only. Jeep and park fees are in experiences.' if x['id']=='south-ella' else x['notes']),evidence='Published references + allowance')
for a in activities:
 p=a['price'];row('activity-'+a['id'],a['title'],'Experiences',p['currency'],p['amount_for_two'],act=a['id'],low=p['low_for_two'],high=p['high_for_two'],note=p['includes']+'. '+('Extra '+p['excludes']+'.' if p['excludes'] else ''),source=p['source'],evidence=p['status'],selected=a['selected'])
row('photographer-travel','Photographer travel to Galle','Experiences','PLN',250,low=125,high=500,dependencies=['extra-gshoot'],source=next(a['source'] for a in activities if a['id']=='extra-gshoot'),evidence='Planning allowance · quote required',note='Estimated extra travel charge for the photographer, separate from the USD 190 shoot and your own hotel–Galle ride. No travel quote has been obtained; replace this reserve with the confirmed fee.')
groups={}
for a in activities:
 g=a['transport_group'];lo,hi=a['ride_lkr_for_two_round_trip']
 if not hi or g=='nye-driver':continue
 if g not in groups:groups[g]={'acts':[],'low':lo,'high':hi,'name':a['title'],'source':a['directions']}
 groups[g]['acts'].append(a['id']);groups[g]['low']=max(groups[g]['low'],lo);groups[g]['high']=max(groups[g]['high'],hi)
for g,v in groups.items():
 row('ride-'+g,v['name']+' · local rides','Local transport','LKR',round((v['low']+v['high'])/2),dependencies=v['acts'],low=v['low'],high=v['high'],source=v['source'],note='Return vehicle fare for two. Shared once for outings in this route group.')
row('errands','Short errands and spare local rides','Local transport','LKR',20000,low=10000,high=35000,note='Whole-trip allowance beyond the named outing and gym rides.')
row('other-costs','Other confirmed costs','Daily essentials','PLN',0,low=0,high=0,note='Add personal baggage/seat upgrades, document or medical fees, shopping, or other costs specific to your bookings. Zero until you enter them.')
row('daily-food','Lunch, dinner, cafés, water & snacks','Food & drinks','LKR',10000,qty=31,low=6500,high=15000,unit='Per day for two',note='31 local days. Lunch 3,000, dinner 4,500, coffee 1,200, snacks/water 1,300 LKR per day.')
row('breakfasts','Six breakfasts outside the room rate','Food & drinks','LKR',3000,qty=6,low=2000,high=5000,unit='Per morning for two',note='Three mornings in Kandy and three in Colombo. Other breakfasts are included in room quotes.')
for ac,amt,cu,name in [('coast-palm',5500,'LKR','PALM replaces lunch, cafés and snacks'),('hill-ravanapool',5000,'LKR','Ravana replaces lunch and refreshments'),('coast-sailday',3000,'LKR','Sailing replaces one lunch'),('ny-alaia-fireworks',30,'USD','ALĀIA bar credit'),('city-virticle',4500,'LKR','Rooftop dinner replaces ordinary dinner'),('extra-dining2',4500,'LKR','Seafood dinner replaces ordinary dinner')]:
 note='Offset against ordinary food spending. Credits are usable only at the venue.'
 if ac=='coast-palm':note='The day passes still include LKR 14,000 of venue credit for two. Only LKR 5,500 is deducted for ordinary lunch, cafés and snacks replaced. The remaining LKR 8,500 allows venue extras; it is not a cash saving against meals on other days.'
 if ac=='hill-ravanapool':note='The lounge still includes LKR 10,000 of venue credit. Only LKR 5,000 is deducted for an early lunch and refreshments replaced. The remaining LKR 5,000 allows venue extras; hotel breakfast is already paid and dinner remains in the daily budget.'
 row('credit-'+ac,name,'Food & drinks',cu,-amt,dependencies=[ac],note=note,credit=True)
row('nye-drinks','NYE extra drinks and late food','Food & drinks','LKR',18000,low=10000,high=32000,note='For two, above the ordinary meal allowance. A bottle package can replace some of this.')
for ex in costs['extras']:
 if ex['id']=='special-food-topups':continue
 co=ex['cost'];cat='Local transport' if ex['id']=='nye-car' else 'Daily essentials'
 row(ex['id'],ex['name'],cat,co['currency'],co['base'],low=co['low'],high=co['high'],unit=ex['unit'],note=ex['notes'],source=costs['sources'][ex['sources'][0]]['url'] if ex['sources'] else '',evidence='Planning allowance')
for g in gyms:
 if not g['sessions']:continue
 row('gym-pass-'+g['id'],g['name']+' · day passes','Training','LKR',g['cost_pp'],qty=g['sessions'],perPerson=True,unit='Per person per visit',source=g['source'],evidence=g['fees_status'],note=g['caveat'])
 if g['id']=='palm':ledger[-1]['dependencies']=['coast-palm']
 if g['transport_each_trip']:
  row('gym-ride-'+g['id'],g['name']+' · return rides','Training','LKR',g['transport_each_trip'],qty=g['sessions'],gymRide=True,low=g['transport_minmax'][0],high=g['transport_minmax'][1],unit='Shared return vehicle per visit',source=g['route'],note=g['transport_note'])
row('permits','Entry and work-permission reserve','Entry & work permission','USD',1000,low=1000,high=1000,note='Two separate digital-nomad applicants at the published USD 500 each. Eligibility and timing need confirmation. Replace with the cost of the permission you actually qualify for.',source=costs['sources']['nomad']['url'],evidence='Provisional work-visa reserve')

data=dict(meta=dict(updated='2026-12-14',priceChecked='14 December 2026',USD_PLN=4.1325,LKR_per_PLN=80.3,EUR_PLN=4.35,people=2,work='14:45–20:45',workPoland='10:15–16:15',nights=31,fxSource=costs['sources']['nbp']['url'],lkrSource=costs['sources']['lkr']['url']),hotels=hotels,activities=activities,days=days,images=images,transfers=transfers,budget=ledger,bases=BASES,gyms=gyms,notes=old['notes'])
data['ellaUpgrade']=read('ella-upgrade')
if (SRC/'gyms.json').exists():data['gymResearch']=read('gyms')
(ROOT/'data.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
print('Created',len(activities),'experiences,',len(days),'dates,',len(ledger),'budget rows')
