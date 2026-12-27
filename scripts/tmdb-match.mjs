import fs from 'node:fs';
import vm from 'node:vm';

const key = process.env.TMDB_API_KEY;
if (!key) throw new Error('TMDB_API_KEY is required');
const films = vm.runInNewContext(fs.readFileSync('site/films.js', 'utf8') + ';FILMS');
const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const languages = {hindi:'hi', tamil:'ta', telugu:'te', malayalam:'ml', marathi:'mr', bengali:'bn', kannada:'kn', gujarati:'gu', punjabi:'pa', english:'en'};
const results = [];
for (const film of films) {
  const type = film.f === 'series' ? 'tv' : 'movie';
  const url = new URL(`https://api.themoviedb.org/3/search/${type}`);
  url.searchParams.set('query', film.t);
  url.searchParams.set('include_adult', 'false');
  url.searchParams.set('api_key', key);
  let response;
  for (let attempt = 0; attempt < 4; attempt++) {
    response = await fetch(url);
    if (response.ok || (response.status !== 429 && response.status < 500)) break;
    await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 2000));
  }
  if (!response.ok) throw new Error(`TMDB lookup failed: HTTP ${response.status}`);
  const data = await response.json();
  const candidates = data.results.filter(x => x.poster_path).map(x => {
    const title = x.title || x.name;
    const original = x.original_title || x.original_name;
    const year = Number((x.release_date || x.first_air_date || '').slice(0, 4));
    const exact = [title, original].some(s => s && normalize(s) === normalize(film.t));
    return {title, original, year, language:x.original_language, tmdb_id:x.id, poster_path:x.poster_path,
      score:(exact ? 10 : 0) + (year === film.y ? 5 : 0) + (x.original_language === languages[film.l] ? 3 : 0)};
  }).sort((a,b) => b.score - a.score);
  results.push({id:film.id, title:film.t, year:film.y, language:film.l, format:type, candidates:candidates.slice(0, 4)});
}
fs.writeFileSync('tmdb-results.json', JSON.stringify(results, null, 2) + '\n');
console.log(`Looked up ${results.length} titles`);
