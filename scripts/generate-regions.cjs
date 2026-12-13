const i18n=require('./localization.cjs');
const fs=require('node:fs'),path=require('node:path');
const areas=require('./regions.cjs');
const root=path.resolve(__dirname,'..');
const cssVersion=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'assets/regions.css'))).digest('hex').slice(0,12);
const mapping=require('./data/municipality-regions-2026.json').municipalities;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aliases={'Kittilä':['Levi'],'Kolari':['Ylläs'],'Inari':['Saariselkä'],'Kuusamo':['Ruka'],'Sotkamo':['Vuokatti'],'Pelkosenniemi':['Pyhä'],'Sodankylä':['Luosto'],'Savonlinna':[],'Puumala':[],'Lappeenranta':[],'Imatra':[]};
const brand='<header class="site-header"><a class="brand" href="/"><img src="/assets/images/logo-v1-mobile.png" width="72" height="86" alt=""><span><strong>Talviuintipaikat.fi</strong><small>Suomen kattavin avantokarttapalvelu</small></span></a><a class="button" href="/#kartta">Pääkartalle ↗</a></header>';
function shell(title,description,url,body,map=false,lang="fi"){let html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Talviuintipaikat.fi</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="https://talviuintipaikat.fi${url}"><link rel="stylesheet" href="/assets/regions.css?v=${cssVersion}"><link rel="stylesheet" href="/assets/analytics.css"><script src="/assets/locale.js"></script><script defer src="/assets/analytics.js"></script>${map?'<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><script defer src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>':''}<link rel="stylesheet" href="/assets/dippaajat.css?v=approved-20261023"><script defer src="/assets/dippaajat-data.js?v=approved-20261023"></script><script defer src="/assets/dippaajat.js?v=20261120"></script><script defer src="/assets/regions.js?v=20261120"></script><link rel="stylesheet" href="/assets/partner-cards.css?v=20261120"><script src="/assets/partner-profiles-data.js?v=20261123"></script><script src="/assets/partner-profiles.js?v=20261123"></script></head><body><main>${brand}${body}<footer><a href="/kunnat.html">Tutustu alueisiin</a><a href="/analytiikan-tietosuoja.html">Analytiikan tietosuoja</a></footer></main></body></html>`;
 if(lang==='en'){
  html=i18n.markup(html).replace('lang="fi"','lang="en"').replace('https://talviuintipaikat.fi'+url,'https://talviuintipaikat.fi'+i18n.route(url));
 }
 if(i18n.routes[url]) html=html.replace('<link rel="stylesheet" href="/assets/partner-cards.css?v=20261120"><script src="/assets/partner-profiles-data.js?v=20261123"></script><script src="/assets/partner-profiles.js?v=20261123"></script></head>',i18n.alternates(url)+'<link rel="stylesheet" href="/assets/partner-cards.css?v=20261120"><script src="/assets/partner-profiles-data.js?v=20261123"></script><script src="/assets/partner-profiles.js?v=20261123"></script></head>');
 html=html.replace('</header>',i18n.switcher(url,i18n.route(url),lang)+'</header>');
 return html;
}
function safeUrl(v){try {let u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
module.exports=function(out,cities,lang="fi"){
 const en=lang==="en";
 const features=JSON.parse(fs.readFileSync(path.join(root,'talviuintipaikat_enriched.geojson'))).features;
 const memberships=new Map();
 for(const f of features){const city=f.properties.kunta;const matches=areas.filter(a=>a.regions.includes(mapping[city]));if(matches.length!==1)throw Error('Region missing/ambiguous: '+city);memberships.set(f,matches[0].slug);}
 const publicCities=new Map(cities.filter(c=>c.published).map(c=>[c.name,c]));
 const summary=areas.map(a=>({...a,name:en?i18n.text(a.name):a.name,intro:en?i18n.text(a.intro):a.intro,features:features.filter(f=>memberships.get(f)===a.slug)}));
 const cityDestinations=require('./city-destinations.cjs').map(c=>({...c,name:en?(c.en||c.name):c.name,url:(c.fiSlug?'/kaupungit/'+c.fiSlug+'/':'/'+c.slug+'/'),intro:c.cities.join(' · '),regions:c.cities,features:features.filter(f=>c.cities.includes(f.properties.kunta))}));
 const municipalityPages=en?[]:cities.filter(c=>c.published && !cityDestinations.some(d=>d.url===`/${c.route}/`)).map(c=>({name:c.name,url:`/${c.route}/`,intro:`Löydä avantouinti- ja talviuintipaikat kartalta ja listasta: ${c.name}.`,regions:[c.name],features:features.filter(f=>f.properties.kunta===c.name)}));
 const outline=require('./data/finland-outline.json');
 const visitPartners=require('./data/visit-partners.json');
 // Spherical transverse Mercator, central meridian 27°E.
 // Fit both axes with one scale so Finland is not stretched horizontally.
 const projected=([lon,lat])=>{
  const phi=lat*Math.PI/180,lambda=(lon-27)*Math.PI/180;
  return [Math.atanh(Math.cos(phi)*Math.sin(lambda)),-Math.atan2(Math.tan(phi),Math.cos(lambda))];
 };
 const coordinates=[...outline.rings.flat(),...features.map(f=>f.geometry.coordinates)].map(projected);
 const xs=coordinates.map(p=>p[0]),ys=coordinates.map(p=>p[1]);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const scale=Math.min(90/(maxX-minX),125/(maxY-minY));
 const project=p=>{const [x,y]=projected(p);return [(50+(x-(minX+maxX)/2)*scale).toFixed(2),(67.5+(y-(minY+maxY)/2)*scale).toFixed(2)];};
 const silhouette=outline.rings.map(r=>r.map((p,i)=>(i?'L':'M')+project(p).join(',')).join(' ')+'Z').join(' ');
 function miniMap(area){
  const dots=features.slice().sort((a,b)=>(memberships.get(a)===area.slug)-(memberships.get(b)===area.slug)).map(f=>{const [x,y]=project(f.geometry.coordinates);const active=memberships.get(f)===area.slug;return `<circle cx="${x}" cy="${y}" r="${active?'1.8':'1.05'}" class="${active?'area-dot':'other-dot'}" fill="${active?'#7cc6d8':'#a9b7ce'}" fill-opacity="${active?'1':'.48'}"/>`;}).join('');
  return `<svg class="area-map" viewBox="0 0 100 135" aria-hidden="true"><path class="finland-outline" fill="#7cc6d8" fill-opacity=".07" stroke="#a9b7ce" stroke-opacity=".25" stroke-width=".45" stroke-linejoin="round" d="${silhouette}"/>${dots}</svg>`;
 }
 function partnerLogos(area){
  const partners=(visitPartners[area.slug]||[]).filter(p=>p.approved===true);
  if(!partners.length)return '';
  return `<div class="visit-partners"><span class="visit-label">Näkyvyysyhteistyössä</span><div class="visit-logos">${partners.map(p=>{
   if(!p.name||!p.scope||!/^\/assets\/images\/[a-zA-Z0-9_/-]+\.(svg|png|webp)$/.test(p.logo)||!fs.existsSync(path.join(root,p.logo)))throw Error('Invalid approved Visit partner: '+area.slug);
   return `<span class="visit-partner"><img src="${esc(p.logo)}" alt="${esc(p.name)}" loading="lazy"><small>${esc(p.scope)}</small></span>`;
  }).join('')}</div></div>`;
 }
 const cards=summary.map(a=>`<a class="area-card" href="/alueet/${a.slug}/">${miniMap(a)}<div class="area-copy"><h2>${esc(a.name)}</h2><span class="area-count">${a.features.length} talviuintipaikkaa</span><p>${esc(a.intro)}</p><span class="discover">Tutustu alueeseen →</span>${partnerLogos(a)}</div></a>`).join('');
 const searchItems=summary.map(a=>({label:a.name,aliases:a.slug==='ita-suomi'?['Saimaa']:[],area:`Koko alue · ${a.features.length} kohdetta`,url:`/alueet/${a.slug}/`}));
 for(const a of summary){const names=[...new Set(a.features.map(f=>f.properties.kunta))].sort((a,b)=>a.localeCompare(b,'fi'));for(const name of names){const city=en?null:publicCities.get(name);searchItems.push({label:name,aliases:aliases[name]||[],area:a.name,url:city?`/${city.route}/`:`/alueet/${a.slug}/?kunta=${encodeURIComponent(name)}`});}}
 for(const c of cityDestinations){const existing=searchItems.find(x=>x.label===c.name);if(existing)existing.url=c.url;else searchItems.push({label:c.name,aliases:c.cities,area:en?'City destinations':'Kaupunkikohteet',url:c.url});}
 searchItems.push({label:'Ylläs / Kolari',aliases:['Ylläs'],area:'Ei vielä kohteita aineistossa – selaa Lapin muita kohteita',url:'/alueet/lappi/'});
 const directoryCities=en?cityDestinations:cityDestinations.flatMap(c=>c.fiSlug==='helsingin-seutu'?c.cities.map(name=>({name,url:`/${publicCities.get(name).route}/`,cities:[name],features:features.filter(f=>f.properties.kunta===name)})): [c]);
 const large=`<section class="city-destinations" aria-label="${en?'Browse by city':'Selaa kaupungeittain'}"><div class="section-heading"><h2>${en?'Cities':'Kaupungit'}</h2></div><div class="destination-city-grid">${directoryCities.map(c=>`<a class="destination-city-card" href="${c.url}"><h3>${esc(c.name)}</h3><span>${c.features.length} ${en?'winter swimming spots':'talviuintipaikkaa'}</span>${c.cities.length>1?`<p>${esc(c.intro)}</p>`:''}<strong>${en?'Explore the city →':'Tutustu kohteisiin →'}</strong></a>`).join('')}</div></section>`;
 const body=`<section class="intro"><span class="eyebrow">Löydä oma pulahduspaikkasi</span><h1>${en?'Explore by city or region':'Tutustu kaupunkeihin ja alueisiin'}</h1><p>Selaa talviuintipaikkoja alueittain tai etsi tuttu kaupunki ja matkailukohde.</p><div class="search-box"><label for="destination">Etsi kaupunki tai matkailukohde</label><input id="destination" type="search" placeholder="Esimerkiksi Helsinki, Levi tai Saimaa" autocomplete="off" aria-controls="destinations"><p id="search-status" role="status" hidden></p><ul id="destinations" hidden></ul><noscript><p>Nimihaku tarvitsee JavaScriptin. Voit selata alueita alla.</p></noscript></div></section>${large}<section aria-label="Selaa alueittain"><div class="section-heading"><h2>Tutustu alueisiin</h2><span>${features.length} kohdetta · 6 aluetta</span></div><div class="area-grid">${cards}</div><p class="note">Turkoosit pisteet ovat alueen talviuintipaikkoja. Harmaat pisteet ovat palvelun muita kohteita. Kohdemäärät perustuvat nykyiseen aineistoomme.</p></section><script type="application/json" id="destination-data">${JSON.stringify(en?searchItems.map(item=>({...item,label:i18n.text(item.label),area:i18n.text(item.area),url:i18n.route(item.url)})):searchItems).replace(/</g,'\\u003c')}</script>`;
 const directory=en?path.join(out,'en/regions/index.html'):path.join(out,'kunnat.html');fs.mkdirSync(path.dirname(directory),{recursive:true});
 fs.writeFileSync(directory,shell(en?'Explore by city or region':'Tutustu kaupunkeihin ja alueisiin', 'Löydä talviuintipaikat Lapista, Itä-Suomesta ja muualta Suomesta. Hae kaupunkia tai matkailukohdetta ja tutustu alueiden karttoihin.','/kunnat.html',body,false,lang));
 for(const a of [...summary,...cityDestinations,...municipalityPages]){
 const pageUrl=a.url||`/alueet/${a.slug}/`;
 const names=[...new Set(a.features.map(f=>f.properties.kunta))].sort((a,b)=>a.localeCompare(b,'fi'));
 const citylinks=names.map(n=>!en&&publicCities.has(n)?`<a href="/${publicCities.get(n).route}/">${esc(n)}</a>`:`<a href="?kunta=${encodeURIComponent(n)}#kohteet">${esc(n)}</a>`).join('');
 const list=a.features.slice().sort((x,y)=>x.properties.kunta.localeCompare(y.properties.kunta,'fi')||x.properties.nimi.localeCompare(y.properties.nimi,'fi')).map((f,i)=>{const p=f.properties;const [lon,lat]=f.geometry.coordinates;const website=safeUrl(p.website||p.url||p.lipas_url);return `<article class="place-card" data-place-id="${esc(p.id)}" data-place-name="${esc(p.nimi||p.name)}" data-place-address="${esc(p.address||'')}" data-place-website="${esc(website)}" id="kohde-${i}" data-city="${esc(p.kunta)}" data-lat="${lat}" data-lon="${lon}"><span class="eyebrow">${esc(p.kunta)}</span><h3>${esc(p.nimi||p.name)}</h3>${p.address?`<p>${esc(p.address)}</p>`:''}<div data-dippaajat-key="${esc(p.id?'id:'+p.id:'lipas:'+p.lipas_id)}" hidden></div><div class="actions"><a href="https://www.google.com/maps?q=${lat},${lon}" target="_blank" rel="noopener noreferrer">Reittiohjeet ↗</a>${website?`<a href="${esc(website)}" target="_blank" rel="noopener noreferrer">Kohteen lisätiedot ↗</a>`:''}</div></article>`;}).join('');
 const body=`<nav class="breadcrumb" aria-label="Murupolku"><a href="/kunnat.html">Alueet</a><span> / ${esc(a.name)}</span></nav><section class="intro"><span class="eyebrow">${a.features.length} talviuintipaikkaa · ${names.length} paikkakuntaa</span><h1>Talviuintipaikat – ${esc(a.name)}</h1><p>${esc(a.intro)}</p>${en?'<p class="note">Before you go, check opening hours, entry fees and whether you need to book or be a member. Check sauna and changing facilities too, as these vary by location. Follow the link on each card for details; some linked pages are in Finnish.</p>':''}<details class="coverage"><summary>Mitä alueeseen kuuluu?</summary><p>${esc(a.regions.join(', '))}. ${en?"These are our browsing areas, grouped to help you plan a trip. The map shows all the swimming spots we currently list within this area.":"Kartta ja lista sisältävät kaikki tämän alueen kohteet palvelun aineistosta, myös kunnista, joilla ei vielä ole omaa esittelysivua."}</p></details></section><section aria-label="Alueen kartta"><div id="region-map" role="region" aria-label="Talviuintipaikkojen kartta: ${esc(a.name)}"></div><p id="map-status" class="note" role="status">Kohteet löytyvät myös alla olevasta listasta.</p></section><section id="kohteet"><div class="section-heading"><h2>${a.url?(en?'Winter swimming spots':'Talviuintipaikat'):'Alueen talviuintipaikat'}</h2><span id="place-count" role="status">${a.features.length} kohdetta</span></div><div class="filter-row" hidden><label for="city-filter">Rajaa paikkakuntaan</label><select id="city-filter"><option value="">Kaikki paikkakunnat</option>${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select><button id="clear-filter" type="button">Näytä kaikki</button></div><div class="places-grid">${list}</div></section><section><h2>Paikkakunnat alueella</h2><div class="city-links">${citylinks}</div></section>`;
 let englishFallback='';
 if(!en&&!i18n.routes[pageUrl]){const region=areas.find(r=>r.regions.includes(mapping[a.name]));if(region)englishFallback=i18n.route('/alueet/'+region.slug+'/')+'?kunta='+encodeURIComponent(a.name);}
 const dir=path.join(out,en?i18n.route(pageUrl):pageUrl);fs.mkdirSync(dir,{recursive:true});let page=shell(`Talviuintipaikat – ${a.name}`,`${a.intro} Tutustu ${a.features.length} talviuintipaikkaan kartalla ja listassa.`,pageUrl,body,true,lang);
 if(a.url)page=require('./city-image.cjs')(page,en,a.regions);
 if(englishFallback)page=page.replace(`href="${pageUrl}" lang="en"`,`href="${englishFallback}" lang="en"`);
 fs.writeFileSync(path.join(dir,'index.html'),page);
 }
 console.log('Areas: '+summary.map(a=>a.name+' '+a.features.length).join('; '));
};
