// Small, municipality-specific coats of arms. Sources in data/city-emblems.json.
const emblems=require('./data/city-emblems.json');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
module.exports=function(html,en=false,cities=[]){
 const names=[...new Set(cities)];
 const entries=names.map(name=>({name,...emblems[name]})).filter(e=>e.src);
 if(!entries.length)return html;
 const host=en?'https://winterswim.fi':'https://talviuintipaikat.fi';
 const alt=name=>en?`${name} coat of arms`:`${name} – vaakuna`;
 const figure=`<div class="city-emblems">${entries.map(e=>`<img src="${esc(e.src)}" width="56" height="64" alt="${esc(alt(e.name))}" decoding="async">`).join('')}</div>`;
 html=html.replace(/(<section class="intro">)/,'$1'+figure);
 if(!html.includes('class="city-emblems"'))html=html.replace('<p class="intro"',figure+'<p class="intro"');
 const image=entries[0];
 const meta=`<meta property="og:image" content="${host}${image.preview}"><meta property="og:image:alt" content="${esc(alt(image.name))}"><meta name="twitter:card" content="summary"><meta name="twitter:image" content="${host}${image.preview}"><link rel="image_src" href="${host}${image.preview}"><style>.city-emblems{float:right;display:flex;align-items:center;gap:12px;margin:0 0 12px 20px}.city-emblems img{display:block;width:56px;height:64px;object-fit:contain;filter:drop-shadow(0 1px 2px #0003)}.intro::after{content:"";display:block;clear:both}@media(max-width:540px){.city-emblems{gap:8px;margin:0 0 10px 12px}.city-emblems img{width:36px;height:44px}}</style>`;
 html=html.replace('</head>',meta+'</head>');
 return html;
};
