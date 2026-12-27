# cinema.ritendn.com

the world of cinema for aspiring founders and professionals in india.

- `site/films.js` holds every title, one per line. edit this to add, fix or remove one.
- `site/index.html` is the page itself.
- `build.mjs` makes a real page for each title (`/rocket-singh-salesman-of-the-year`), plus the sitemap.

run `node build.mjs`, then open `dist/`. cloudflare does this by itself on every push to main.

to use a poster you have permission for, put it in `site/posters/` and set `"p": "/posters/name.jpg"` on that title.

made by [@ritendn](https://ritendn.com)
