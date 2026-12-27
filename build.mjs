// makes dist/: the home page, one real page per title, a sitemap and robots.txt
// run: node build.mjs
import fs from 'node:fs';import vm from 'node:vm';
const SITE='https://cinema.ritendn.com';
const {WATCH}=vm.runInNewContext(fs.readFileSync('site/watch.js','utf8')+';({WATCH})');
const {FILMS,TOPIC_Q}=vm.runInNewContext(fs.readFileSync('site/films.js','utf8')+';({FILMS,TOPIC_Q})');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
fs.rmSync('dist',{recursive:true,force:true});fs.cpSync('site','dist',{recursive:true});
const src=fs.readFileSync('site/index.html','utf8').replace(/<meta name="claude:search"[^>]*>\n/,'');
const abs=p=>!p?SITE+'/share.png':/^https?:/.test(p)?p:SITE+'/'+p.replace(/^\//,'');
const meta=(t,d,p,type,img)=>`<title>${esc(t)}</title>
<meta name="description" content="${esc(d)}">
<link rel="canonical" href="${SITE}${p}"><link rel="icon" href="/icon.svg">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="world of cinema"><meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(d)}"><meta property="og:url" content="${SITE}${p}"><meta property="og:image" content="${esc(abs(img))}"><meta name="twitter:card" content="${img?'summary':'summary_large_image'}"><meta name="twitter:image" content="${esc(abs(img))}">`;
const base=src.replace(/<title>.*?<\/title>\n/,'').replace(/<meta name="description"[^>]*>/,'<!--meta-->').replace('src="films.js"','src="/films.js"').replace('src="watch.js"','src="/watch.js"');
if(!base.includes('<!--meta-->'))throw Error('no meta slot');
fs.writeFileSync('dist/index.html',base.replace('<!--meta-->',()=>meta('world of cinema for aspiring founders and professionals in india',`${FILMS.length} indian movies and series for founders and professionals, sorted by what you want to learn.`,'/','website')));
FILMS.forEach((f,n)=>{
 const next=FILMS[(n+1)%FILMS.length],by=f.d.includes('(creator')?'created by '+f.d.replace(/ \(creators?\)/,''):f.d&&'directed by '+f.d;
 const ld=JSON.stringify({'@context':'https://schema.org','@type':f.f=='series'?'TVSeries':'Movie',name:f.t,inLanguage:f.l,description:f.c,image:abs(f.p),url:`${SITE}/${f.id}`}).replace(/</g,'\\u003c');
 const body=`<main id="page"><div class="bar"><div><a href="/">world of cinema</a><a href="/#library">all titles</a></div></div><article class="band"><div class="in one">${f.p?`<div class="poster p1"><img src="${esc(f.p)}" alt="${esc(f.t)} poster"></div>`:'<div></div>'}<div><h1>${esc(f.t)}</h1><p>${f.y} · ${f.l} · ${f.f}</p><p>${esc(by)}</p>${WATCH[f.id]?`<p>watch in india on: ${esc(WATCH[f.id].join(', '))}. source: justwatch</p>`:''}<div class="txt"><h3>what is it about?</h3><p>${esc(f.c)}</p><h3>why should an entrepreneur watch it?</h3><p>${esc(f.w)}</p><h3>what will you learn?</h3><ul>${f.k2.map(k=>`<li>${esc(k)}</li>`).join('')}</ul><h3>best suited for</h3><p>${esc(f.b)}</p><h3>a question to think about after watching</h3><p>${esc(f.q||TOPIC_Q[f.g[0]])}</p></div><p><a href="/${next.id}">next: ${esc(next.t)}</a></p></div></div></article></main>`;
 const h=base.replace('<!--meta-->',()=>meta(`${f.t} (${f.y}): what founders can learn from it`,f.c,'/'+f.id,'video.other',f.p)+`\n<script type="application/ld+json">${ld}</script>`).replace('</head><body>','</head><body class="solo">').replace('<main id="page" hidden></main>',()=>body);
 if(!h.includes('body class="solo"')||h.includes('<main id="page" hidden>'))throw Error(f.id);
 fs.writeFileSync(`dist/${f.id}.html`,h)});
fs.writeFileSync('dist/404.html',base.replace('<!--meta-->',()=>'<title>not found</title><meta name="robots" content="noindex">'));
fs.writeFileSync('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['',...FILMS.map(f=>f.id)].map(p=>`<url><loc>${SITE}/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(FILMS.length,'title pages built');
