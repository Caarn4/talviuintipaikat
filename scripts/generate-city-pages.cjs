// Build real HTML city routes from the same published GeoJSON used by the map.
// Usage: node scripts/generate-city-pages.cjs [output-directory]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||root);
const publicNames=vm.runInNewContext(fs.readFileSync(path.join(root,'city-publication.js'),'utf8')+';PUBLIC_CITY_NAMES');
const template=fs.readFileSync(path.join(root,'municipality.html'),'utf8');
const metadata=vm.runInNewContext(fs.readFileSync(path.join(root,'municipalities.js'),'utf8')+';MUNICIPALITY_METADATA');
const normalize=s=>String(s||'').trim().normalize('NFC').toLocaleLowerCase('fi');
const slug=s=>normalize(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=new Map();
for(const f of JSON.parse(fs.readFileSync(path.join(root,'talviuintipaikat_enriched.geojson'))).features){
 const p=f.properties||{},name=String(p.kunta||p.paikkakunta||p.municipality||p.city||'').trim();
 if(!name)throw Error('Missing municipality');
 const key=normalize(name);if(!groups.has(key))groups.set(key,{name,features:[]});groups.get(key).features.push(f);
}
const outputs=[],used=new Set();
for(const {name,features} of groups.values()){
 const meta=metadata.find(m=>normalize(m.name_fi)===normalize(name));const route=meta?.slug||slug(name);
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route)||used.has(route)||['assets','scripts','index','municipality'].includes(route))throw Error('Invalid/duplicate route '+route);used.add(route);
 const heading=meta?.locative_fi?'Talviuintipaikat '+meta.locative_fi:'Talviuintipaikat – '+name;
 const description=`Löydä avantouinti- ja talviuintipaikat kartalta ja listasta: ${name}. Tutustu ${features.length} kohteeseen.`;
 const cards=features.sort((a,b)=>String(a.properties.nimi||a.properties.name).localeCompare(String(b.properties.nimi||b.properties.name),'fi')).map(f=>{
 const p=f.properties||{};return `<article class="location-card basic-card"><h3>${escape(p.nimi||p.name||'Nimetön paikka')}</h3>${typeof p.address==='string'&&p.address.trim()?'<p class="address">'+escape(p.address.trim())+'</p>':''}<p class="municipality">${escape(name)}</p><div data-dippaajat-key="${escape(p.id?'id:'+p.id:'lipas:'+p.lipas_id)}" hidden></div></article>`;
 }).join('\n');
 let html=template.replace('<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow">').replace('<title>Talviuintipaikat.fi</title>',`<title>${escape(heading)} | Talviuintipaikat.fi</title>`).replace('<meta name="description" content="">',`<meta name="description" content="${escape(description)}">\n  <link rel="canonical" href="https://talviuintipaikat.fi/${route}/">`);
 html=html.replace('data-text="back"></a>','data-text="back">← Takaisin pääkartalle</a>').replace('data-text="heading"></h1>',`data-text="heading">${escape(heading)}</h1>`).replace('data-text="intro"></p>',`data-text="intro">${escape(description)}</p>`).replace('data-text="loadingCount"></p>',`data-text="loadingCount">${features.length} talviuintipaikkaa</p>`).replace('<!-- STATIC_CITY_CONTENT -->',`<section id="static-city-content" aria-label="Kohdelista">${cards}</section>`);
 const published=publicNames.some(n=>normalize(n)===normalize(name));
 if(!published) html=html.replace('content="index,follow"','content="noindex,nofollow"');
 const area=require('./regions.cjs').find(a=>a.regions.includes(require('./data/municipality-regions-2026.json').municipalities[name]));
 if(area)html=html.replace('<body>', '<body><nav class="language-switch" aria-label="Kieli"><a href="'+require('./localization.cjs').route('/alueet/'+area.slug+'/')+'?kunta='+encodeURIComponent(name)+'" lang="en">English · '+escape(name)+'</a></nav>');
 html=require('./city-image.cjs')(html,false,[name]);
 outputs.push({route,html,count:features.length,published,name});
}
// Validate every route before writing any output.
for(const {route,html}of outputs.filter(p=>!p.published)){const dir=path.join(out,route);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'index.html'),html);}
require('./generate-regions.cjs')(out,outputs);
require('./generate-regions.cjs')(out,outputs,'en');
require('./generate-english.cjs')(out);
const hidden=outputs.filter(p=>!p.published);
const queryRedirects=[];
for(const destination of require('./city-destinations.cjs')){
 const from=destination.fiSlug?'/kaupungit/'+destination.fiSlug+'/':'/'+destination.slug+'/';
 for(const name of destination.cities){const city=outputs.find(c=>c.published&&c.name===name);if(!city||from===`/${city.route}/`)continue;
  for(const source of [from,from.slice(0,-1)])queryRedirects.push(`${source} kunta=${encodeURIComponent(name)} /${city.route}/ 301!`);
 }
}
const redirects=[...queryRedirects,'# Generated publication gates; hidden city HTML remains preserved.', '/helsinki.html /helsinki/ 301', ...hidden.flatMap(p=>[`/${p.route} / 302!`, `/${p.route}/* / 302!`])];
fs.writeFileSync(path.join(out,'_redirects'),redirects.join('\n')+'\n');
console.log(JSON.stringify({published:outputs.filter(p=>p.published).length,hidden:hidden.length,waiting:publicNames.filter(n=>!outputs.some(p=>normalize(p.name)===normalize(n))),cities:outputs.length,places:outputs.reduce((n,p)=>n+p.count,0),output:out}));
