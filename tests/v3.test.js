// 住宅ローンの頁（v3 の皮。yorozu-plans SCREEN.md 1.1「v3 の頁」・DESIGN.md 4.2）の形と、開いた時点の答え
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Calc = require('../calc.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r/g, '');
const html = read('index.html'), main = read('main.js');
const fn = (name) => { const i = main.indexOf(`  function ${name}(`); assert.ok(i >= 0, name); return main.slice(i, main.indexOf('\n  }\n', i) + 4); };

test('開いた時点の条件は 3,000 万円・35 年・1% で、答えは毎月 84,686 円。金利が 1% 上がると 14,693 円 増える', () => {
  const s = vm.runInNewContext(`${fn('nextMonth')}\n${fn('defaults')}\ndefaults()`, {});
  assert.deepEqual([s.mode, s.loan, s.years, s.rate0], ['direct', 3000, 35, 1]);
  assert.equal(Calc.loanFromPurchase(s.price * 10000, s.down * 10000, s.costs * 10000), 30000000, '物件価格からに替えても同じ額');
  const pay = (up) => Math.round(Calc.simulate({ principal: 30000000, months: 420, method: s.method, rates: [{ from: 1, rate: s.rate0 + up }], rule5: s.rule5, rule125: s.rule125, prepayments: [], prepayFee: 0 }).payments[0].payment);
  assert.equal(pay(0), 84686);
  assert.equal(pay(1) - pay(0), 14693);
});

test('次の 1 文は、どの時期の金利も 1% 上げて、答えと同じ計算の関数で出す', () => {
  assert.match(main, /var up = Calc\.simulate\(Object\.assign\(toInput\(state, true\), \{ rates: ratesOf\(state\)\.map\(function \(r\) \{ return \{ from: r\.from, rate: r\.rate \+ 1 \}; \}\) \}\)\);/);
  assert.match(main, /金利が1%上がると、/);
});

test('面と必須の 3 つは 1 つの section の直の子で、間に何も無い。つまみは 3 つの箱に 1 つずつ', () => {
  assert.match(html, /<html lang="ja" data-field="kakei">/);
  assert.ok(html.indexOf('./skin-v3.css') > html.indexOf('./style.css'));
  const first = html.match(/<section class="v3-first"[\s\S]*?<\/section>/)[0];
  assert.match(first, /<\/h1>\s*<div class="v3-out"[\s\S]*<\/div><\/div>\s*<\/div>\s*<fieldset class="v3-in"/);
  assert.deepEqual([...first.matchAll(/<input type="number" id="(\w+)"/g)].map((m) => m[1]), ['loan', 'years', 'rate0']);
  assert.deepEqual([...first.matchAll(/<input type="range" data-for="(\w+)"/g)].map((m) => m[1]), ['loan', 'years', 'rate0']);
  assert.ok(html.indexOf('この計算は目安です') > html.indexOf('</section>'), '免責は入力の後ろ');
  assert.ok(!html.includes('▸'));
});

test('頭の探す窓: 触った時に読む形（data-lazy）。JSON-LD の name は h1 と同じ', () => {
  assert.match(html, /<div class="yt-search" role="search" data-base="\/" data-lazy>/);
  assert.ok(html.indexOf('./screen-v3.js') < html.indexOf('./main.js'));
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '');
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).name, h1);
});
