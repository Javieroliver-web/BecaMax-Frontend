'use strict';
// Qué archivos se publican en la web. Se pregunta a git, que entiende las
// mismas reglas que Vercel para .vercelignore.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const git = (args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(Boolean);
const publicados = () => {
  const fuera = new Set(git(['ls-files', '-ci', '--exclude-from=.vercelignore']));
  return git(['ls-files']).filter((f) => !fuera.has(f));
};

test('ni las notas internas ni los archivos de trabajo salen en la web', () => {
  const raros = publicados().filter((f) => !/^(index|404)\.html$|^(robots|ads)\.txt$|^sitemap\.xml$|^vercel\.json$|^\.(git|vercel)ignore$|^(css|data|img|js|pages)\//.test(f));
  assert.deepStrictEqual(raros, []);
});

test('lo que la web necesita sí se publica, también robots.txt, ads.txt y la licencia de la letra', () => {
  const lista = publicados();
  for (const f of ['index.html', '404.html', 'robots.txt', 'ads.txt', 'sitemap.xml', 'vercel.json', 'data/becas.js', 'js/becas-comun.js',
    'js/vendor/supabase-js-2.121.0.js', 'css/fuentes/OFL.txt', 'css/fuentes/inter-latin.woff2', 'pages/nueva-contrasena.html']) {
    assert.ok(lista.includes(f), f);
  }
});
