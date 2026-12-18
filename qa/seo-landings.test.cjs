// Post-build smoke test: npm run build && node --test qa/seo-landings.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const moduleShim = { exports: {} };
vm.runInNewContext(fs.readFileSync(new URL('../public/pelab-v2/route.js', 'file://' + __filename), 'utf8'), { module: moduleShim });
const { ROUTES } = moduleShim.exports;
const built = (path) => fs.readFileSync('dist/' + path, 'utf8');

test('tool pages are emitted as distinct, crawlable static documents', () => {
  const routes = Object.keys(ROUTES).filter((id) => !['home', 'archive'].includes(id));
  const toolsIndex = built('tools/index.html');
  const home = built('index.html');
  const sitemap = built('sitemap.xml');
  const robots = built('robots.txt');
  const titles = new Set();
  const descriptions = new Set();
  assert.match(home, /href="\/tools\/"/);
  assert.match(robots, /^Sitemap: https?:\/\/[^\n]+\/sitemap\.xml$/m);
  for (const id of routes) {
    const page = built('tools/' + id + '/index.html');
    const path = '/tools/' + id + '/';
    assert.ok(toolsIndex.includes('href="' + path + '"'), id + ' index link');
    const canonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(new URL(canonical).pathname, path);
    assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'));
    assert.ok(page.includes('href="/#/' + id + '"'), id + ' launch link');
    assert.match(page, /<h1[ >]/);
    assert.match(page, /怎麼用/);
    assert.match(page, /模型與使用限制/);
    const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
    const desc = page.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && desc, id + ' title and description');
    titles.add(title);
    descriptions.add(desc);
  }
  assert.equal(titles.size, routes.length);
  assert.equal(descriptions.size, routes.length);
});
