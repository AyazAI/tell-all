// node build.js  packs everything into one file, tell-all.html
const fs = require('fs'), read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const css = read('style.css').replace(/url\((font\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(__dirname + '/' + f, 'base64')})`);
fs.writeFileSync(__dirname + '/tell-all.html', read('index.html').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script src="(.+?)"><\/script>/g, (_, f) => `<script>${read(f)}</script>`));
