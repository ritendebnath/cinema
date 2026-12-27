// turns TMDB's long provider names into a short, clean list per title
const search = {
  'netflix':'https://www.netflix.com/search?q=', 'prime video':'https://www.primevideo.com/search?phrase=', 'mx player':'https://www.primevideo.com/search?phrase=',
  'jiohotstar':'https://www.hotstar.com/in/explore?search_query=', 'zee5':'https://www.zee5.com/search?q=', 'sonyliv':'https://www.sonyliv.com/search?q=',
  'sun nxt':'https://www.sunnxt.com/search?q=', 'shemaroome':'https://www.shemaroome.com/search?q=', 'manoramamax':'https://www.manoramamax.com/search?q=',
  'aha':'https://www.aha.video/search?q=', 'rent on youtube':'https://www.youtube.com/results?search_query=', 'rent on prime video':'https://www.primevideo.com/search?phrase=', 'rent on apple tv':'https://tv.apple.com/in/search?term='};
const main = {'Netflix':'netflix', 'Amazon Prime Video':'prime video', 'Amazon Prime Video with Ads':'prime video', 'Amazon MX Player':'mx player', 'MX Player':'mx player', 'Amazon Prime Video Free with Ads':'mx player',
  'JioHotstar':'jiohotstar', 'Zee5':'zee5', 'Sony Liv':'sonyliv', 'Sun Nxt':'sun nxt', 'ShemarooMe':'shemaroome', 'ManoramaMax':'manoramamax', 'aha':'aha'};
const rent = {'YouTube':'rent on youtube', 'Amazon Video':'rent on prime video', 'Apple TV Store':'rent on apple tv'};
const uniq = a => [...new Set(a)];
export function tidy(raw, logos) {
  const services = {}, watch = {};
  const use = (name, from) => { services[name] ??= {logo:logos[main[from] === 'prime video' ? 'Amazon Prime Video' : main[from] === 'mx player' && logos['Amazon MX Player'] ? 'Amazon MX Player' : from], link:search[name] || (/ on prime$/.test(name) ? search['prime video'] : 'https://www.google.com/search?q=' + encodeURIComponent(name + ' ')) }; return name; };
  for (const [id, {s, r}] of Object.entries(raw)) {
    let list = uniq(s.filter(n => main[n]).map(n => use(main[n], n)));
    // small add-on channels only when no main service has it. VI is a bundle of other apps, so it is left out.
    if (!list.length) list = uniq(s.filter(n => !/^VI movies/.test(n)).map(n => use(n.trim().toLowerCase().replace(/ amazon channel$/, ' on prime').replace(/ select apple tv channel$/, ' on apple tv'), n)));
    if (!list.length) list = uniq(r.filter(n => rent[n]).map(n => use(rent[n], n)));
    if (list.length > 1) list = list.filter(n => n !== 'rent on apple tv');
    if (list.length) watch[id] = list.slice(0, 5);
  }
  return {services, watch};
}
export const file = (day, {services, watch}) => `/* where to watch in india. made by scripts/watch-providers.mjs, source: JustWatch, via TMDB */\nconst WATCH_DAY=${JSON.stringify(day)};\nconst SERVICES=${JSON.stringify(services)};\nconst WATCH={\n${Object.entries(watch).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n')}\n};\n`;
