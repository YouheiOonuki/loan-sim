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

test('残高の図: 左の余白に縦の目もりの字が、右の余白に最後の年の字の半分が入る（22px。数字は 16.5、万は 24 で見る）', () => {
  const G = require('../chart-geom.js');
  for (const man of [500, 3000, 9000, 12000, 95000]) {
    const r = Calc.simulate({ principal: man * 10000, months: 360, method: 'annuity', rates: [{ from: 1, rate: 1 }], rule5: false, rule125: false, prepayments: [], prepayFee: 0 });
    const sc = G.scale(r, null), t = sc.yMax.toLocaleString('ja-JP');
    assert.ok(sc.L - 6 >= t.replace(/,/g, '').length * 16.5 + (t.split(',').length - 1) * 8 + 24, t);
    assert.ok(sc.R >= (2 * 16.5 + 24) / 2, '右');
  }
});

test('帯は本当の割合（元金と利息をそのまま渡す）。「5 年ルール」「125% ルール」は折らないひとかたまり', () => {
  assert.match(main, /V3\.bar\('bar', \[P, withPre\.totalInterest\]\);/);
  assert.match(html, /<span class="v3-nb">5 年ルール<\/span>と <span class="v3-nb">125% ルール<\/span>/);
  assert.match(main, /'5\\u00a0年ルール'/);
  assert.match(main, /'125%\\u00a0ルール'/);
});

test('金利の図の左の余白は、残高の図と同じ。印刷の「返済方式…」「変動金利…」は名と値の行だけ', () => {
  const G = require('../chart-geom.js'), RL = require('../rate-line.js');
  for (const man of [500, 3000, 12000, 999999]) {
    const input = { principal: man * 10000, months: 420, method: 'annuity', rates: [{ from: 1, rate: 1 }], rule5: false, rule125: false, prepayments: [], prepayFee: 0 };
    const sc = G.scale(Calc.simulate(input), null), f = RL.frame(Calc, input, 1, '0', '15', 0, sc.L);
    assert.deepEqual([f.L, f.R, f.W], [sc.L, sc.R, sc.W], String(man));
  }
  assert.match(main, /RL\.frame\([^)]*rateHeld, chartScale\.L\)/);
  for (const id of ['opt-method', 'opt-rules']) assert.ok(html.includes(`class="v3-opt print-state" id="${id}"`), id);
});

// 例のままの値（D2024）。画面の関数を、そのまま取り出して動かす
const ctx = (D = Date) => vm.runInNewContext(`${['nextMonth', 'defaults', 'normalize', 'untouched', 'draftOf'].map(fn).join('\n')}\nvar EX = ${main.match(/var EX = (\[[^\]]+\]);/)[1]};\n({ defaults, normalize, untouched, draftOf })`, { Date: D });
const plain = (o) => JSON.parse(JSON.stringify(o));
test('例の保存: 触っていなければ何も保存しない。1 つ触ると、その値と返済開始の年月を保存し、次に開いた時も残りは例', () => {
  const p = ctx(), ex = p.untouched(null), s = p.normalize(null);
  assert.deepEqual(Object.keys(ex), ['loan', 'years', 'rate0', 'price', 'down', 'costs']);
  assert.equal(p.draftOf(s, ex, null), null);
  s.rate0 = '1'; delete ex.rate0;   // 例と同じ値を打っても、触った値
  const saved = plain(p.draftOf(s, ex, null));
  assert.deepEqual(saved, { start: s.start, rate0: '1' });
  const again = p.normalize(saved);
  assert.deepEqual([again.loan, again.years, again.rate0], [3000, 35, '1']);
  assert.deepEqual(Object.keys(p.untouched(saved)), ['loan', 'years', 'price', 'down', 'costs']);
  again.method = 'principal';
  assert.deepEqual(plain(p.draftOf(again, p.untouched(saved), saved)), { start: s.start, rate0: '1', method: 'principal' });
  again.loan = '';
  const blank = plain(p.draftOf(again, {}, saved));
  assert.equal(blank.loan, '', '消した欄は空のまま保存する');
  assert.equal(p.untouched(blank).loan, undefined);
});
test('例の保存: 前の形（全部の欄が在る）の保存は、例と同じ値でも触った値として読み、1 つも消さない', () => {
  const p = ctx();
  const old = { mode: 'direct', price: 3300, down: 500, costs: 200, costsUnit: 'man', loan: 3000, years: 35, method: 'annuity', start: '2026-05', rate0: 1, rates: [{ y: 6, m: 1, rate: 2 }], rule5: true, rule125: false, prepays: [], fee: 0 };
  assert.deepEqual(plain(p.untouched(old)), {});
  const s = p.normalize(old), out = plain(p.draftOf(s, p.untouched(old), old));
  for (const k of Object.keys(old)) assert.deepEqual(out[k], old[k], k);
});
test('例の保存: 返済開始の年月は、初めの値（来月）のままでも保存し、月が替わって開き直しても同じ。start の無い保存は来月で開く', () => {
  const at = (iso) => ctx(class extends Date { constructor() { super(iso); } });
  const dec = at('2026-12-26T12:00:00'), jun = at('2027-06-15T12:00:00');
  const s = dec.normalize(null), ex = dec.untouched(null);
  assert.equal(s.start, '2027-01');
  s.loan = '3500'; delete ex.loan;
  const saved = plain(dec.draftOf(s, ex, null));
  assert.deepEqual(saved, { loan: '3500', start: '2027-01' });
  const again = jun.normalize(saved);
  assert.equal(again.start, '2027-01');
  assert.deepEqual(plain(jun.draftOf(again, jun.untouched(saved), saved)), saved);
  // start の無い保存（2026-12 に保存された形）
  const old = { loan: '3500' }, o = jun.normalize(old);
  assert.deepEqual([o.loan, o.start], ['3500', '2027-07']);
  assert.deepEqual(plain(jun.draftOf(o, jun.untouched(old), old)), { loan: '3500', start: '2027-07' });
  // 全部消した後（保存は空）は、触っていない人と同じ
  assert.equal(jun.draftOf(jun.normalize({}), jun.untouched({}), {}), null);
});
test('例の印: 共有の URL から開いた値は例ではなく、共有には全部の欄を入れる。つまみ・図の印・欄のどれで動かしても印が消える', () => {
  assert.match(main, /var ex = shared \? \{\} : untouched\(savedDraft\);/);
  assert.match(main, /toShareHash\(state\)/);
  assert.match(main, /state\[k\] = e\.target\.value;\n      touch\(k\);/);
  assert.match(main, /state\.rate0 = k;\n    touch\('rate0'\);/);
  assert.equal((main.match(/ex = \{\}; fromShare = false;/g) || []).length, 2, '保存した条件・ファイルから読んだ値');
  assert.match(main, /all \? '例:\\u00a0' : exs\.some\(Boolean\) \? '一部は例:\\u00a0' : ''/);
});

// 控除の入居の年と、返済開始の年月（Q-2422）
test('返済開始の年月は、入居の年のすぐ次にも在り、2 つの欄は同じ値で動く。形の合わない字では計算しない', () => {
  assert.match(html, /<select id="kojo-year">[\s\S]{0,120}?<div class="field" id="kojo-start-field" hidden>\s*<label for="kojo-start">返済開始の年月<\/label>\s*<input type="month" id="kojo-start" aria-describedby="kojo-gap">\s*<p class="kojo-gap" id="kojo-gap" hidden><\/p>/);
  const els = {}, state = { start: '2027-01' };
  let runs = 0;
  for (const id of ['start', 'kojo-start']) els[id] = { value: '', addEventListener: (_, f) => { els[id].on = f; } };
  const i = main.indexOf("  ['start', 'kojo-start'].forEach(function (id) {\n    $(id).addEventListener");
  assert.ok(i > 0);
  vm.runInNewContext(`${fn('fillStart')}\n${main.slice(i, main.indexOf('\n  });\n', i) + 6)}\nfillStart();`, { $: (id) => els[id], state, schedule: () => { runs++; } });
  assert.deepEqual([els.start.value, els['kojo-start'].value], ['2027-01', '2027-01']);
  const put = (id, v) => { els[id].value = v; els[id].on({ target: els[id] }); };
  put('kojo-start', '2024-04');
  assert.deepEqual([state.start, els.start.value, runs], ['2024-04', '2024-04', 1]);
  put('start', '2025-12');
  assert.deepEqual([state.start, els['kojo-start'].value, runs], ['2025-12', '2025-12', 2]);
  for (const bad of ['', '20', '2025-13']) put('kojo-start', bad);
  assert.deepEqual([state.start, els.start.value, runs], ['2025-12', '2025-12', 2]);
});
test('入居の年と返済開始の年が違う時だけ、控除がどの残高から出るかを出す', () => {
  const gap = vm.runInNewContext(`var MAN = 10000;\n${main.match(/  function manShort.*\n/)[0]}${fn('termLabel')}\n${fn('gapText')}\ngapText`, {});
  const at = (year, y, m, p = 26000000, n = 360) => gap(year, { y, m }, p, n);
  assert.equal(at(2024, 2027, 1), '入居の年（2024年）と違います。控除は、2027年1月から2,600万円を30年で返す時の残高で計算します。');
  assert.equal(at(2027, 2026, 12), '入居の年（2027年）と違います。控除は、2026年12月から2,600万円を30年で返す時の残高で計算します。');
  assert.equal(at(2024, 2024, 12), '');
  assert.equal(at(0, 2027, 1), '', '控除を受けていない');
  assert.equal(at(2024, 2027, 1, 0), '入居の年（2024年）と違います。', '借入額が空の時は、額を書かない');
});
