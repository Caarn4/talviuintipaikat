// Shared illustrative photo; not presented as a photo of a particular city.
const image='/assets/images/city-winter-swimming.png';
module.exports=function(html,en=false){
 const host=en?'https://winterswim.fi':'https://talviuintipaikat.fi';
 const alt=en?'Winter swimmer at an ice swimming ladder':'Talviuimari avannossa uintiportaiden vieressä';
 const caption=en?'Illustrative winter swimming photo':'Talviuinnin kuvituskuva';
 const figure=`<figure class="city-photo"><img src="${image}" width="523" height="577" alt="${alt}" decoding="async"><figcaption>${caption}</figcaption></figure>`;
 html=html.replace(/(<section class="intro">)/,'$1'+figure);
 if(!html.includes('class="city-photo"'))html=html.replace('<p class="intro"',figure+'<p class="intro"');
 const meta=`<meta property="og:image" content="${host}${image}"><meta property="og:image:alt" content="${alt}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${host}${image}"><link rel="image_src" href="${host}${image}"><style>.city-photo{float:right;width:200px;max-width:40%;margin:0 0 20px 24px}.city-photo img{display:block;width:100%;height:auto;border-radius:12px}.city-photo figcaption{font-size:12px;color:inherit;opacity:.8;margin-top:6px}.intro::after{content:"";display:block;clear:both}@media(max-width:540px){.city-photo{float:none;max-width:100%;width:120px;margin:0 auto 16px}}</style>`;
 html=html.replace('</head>',meta+'</head>');
 if(html.includes('name="robots"'))html=html.replace(/(<meta name="robots" content=")([^"]*)"/,(_,start,value)=>start+value+',max-image-preview:large"');
 else html=html.replace('</head>','<meta name="robots" content="max-image-preview:large"></head>');
 return html;
};
