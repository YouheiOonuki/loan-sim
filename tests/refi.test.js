// 借り換え・固定への変更（refi.js。Q-2345）。突き合わせる額は、元利均等の式を 40 桁の小数で別に計算した値
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js');
const R = require('../refi.js');

const MAN = 10000;
const round = Math.round;
const v = (over) => Object.assign({ balance: 2600 * MAN, months: 360, method: 'annuity', rate: 1.5, newRate: 1.0, cost: 60 * MAN }, over);

test('残高 2,600 万・30 年・1.5% → 1.0%、費用 60 万: 毎月 −6,105 円、総額 −1,597,793 円、99 か月で取り戻す', () => {
  const r = R.compare(C, v());
  assert.deepEqual(r.errors, []);
  assert.equal(round(r.now.monthly), 89731);
  assert.equal(round(r.next.monthly), 83626);
  assert.equal(round(r.now.total), 32303252);
  assert.equal(round(r.next.total), 30705459);
  assert.equal(r.payback, 99);   // 60 万 ÷ 6,104.98 = 98.28
});

test('金利が上がる変更（変動 0.91% → 固定 1.8%）: 差は増える側に出て、費用は取り戻せない', () => {
  const r = R.compare(C, v({ balance: 3290 * MAN, rate: 0.91, newRate: 1.8, cost: 80 * MAN }));
  assert.equal(round(r.next.monthly - r.now.monthly), 13876);
  assert.equal(round(r.next.total - r.now.total), 5795364);
  assert.equal(r.payback, null);
});

test('毎月は減るが、残りの期間で費用に届かない', () => {
  const r = R.compare(C, v({ balance: 1000 * MAN, months: 60, newRate: 1.2 }));
  assert.ok(r.next.monthly < r.now.monthly);
  assert.equal(round(r.next.total - r.now.total), 522065);
  assert.equal(r.payback, null);
});

test('費用 0 は 0 回。同じ金利なら差は 0', () => {
  assert.equal(R.compare(C, v({ cost: 0 })).payback, 0);
  const r = R.compare(C, v({ newRate: 1.5, cost: 0 }));
  assert.equal(r.next.monthly, r.now.monthly);
  assert.equal(r.next.total, r.now.total);
});

test('取り戻す回は、払った額の累計が追いつく最初の回（元利均等・元金均等の乱数 300 件）', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 300; i++) {
    const x = v({ balance: (100 + rnd(8000)) * MAN, months: 1 + rnd(420), method: rnd(2) ? 'annuity' : 'principal', rate: rnd(400) / 100, newRate: rnd(400) / 100, cost: (1 + rnd(100)) * MAN });
    const r = R.compare(C, x);
    const rows = (rate) => C.simulate({ principal: x.balance, months: x.months, method: x.method, rates: [{ from: 1, rate }] }).rows;
    const a = rows(x.rate), b = rows(x.newRate);
    const saved = (k) => a.slice(0, k).reduce((s, y) => s + y.payment, 0) - b.slice(0, k).reduce((s, y) => s + y.payment, 0);
    if (r.payback === null) assert.ok(saved(x.months) < x.cost, JSON.stringify(x));
    else assert.ok(saved(r.payback) >= x.cost - 1e-3 && saved(r.payback - 1) < x.cost, JSON.stringify(x));
    // 総額の差（費用込み）が 0 以下 ⇔ 残りの期間で取り戻せる（同じ残り回数なので、累計は最後に最大か最小になる）
    assert.equal(r.next.total <= r.now.total + 1e-3, r.payback !== null, JSON.stringify(x));
  }
});

test('入力の検査: 残高 0・残り 0・金利の範囲・負の費用', () => {
  for (const over of [{ balance: 0 }, { months: 0 }, { months: 601 }, { rate: 21 }, { newRate: -1 }, { cost: -1 }]) {
    assert.equal(R.compare(C, v(over)).errors.length, 1, JSON.stringify(over));
  }
});

test('今の値: 始まる前は借入額のまま、途中なら先月までの返済の後の残高・残り・今の金利', () => {
  const input = { principal: 3000 * MAN, months: 420, method: 'annuity', rates: [{ from: 1, rate: 0.5 }, { from: 49, rate: 1.5 }], rule5: true, rule125: true, prepayments: [{ month: 12, amount: 100 * MAN, type: 'shorten' }, { month: 200, amount: 100 * MAN, type: 'shorten' }], prepayFee: 0 };
  assert.deepEqual(R.current(C, input, -3), { balance: 3000 * MAN, months: 420, rate: 0.5 });
  const past = C.simulate(Object.assign({}, input, { prepayments: [input.prepayments[0]] }));
  const now = R.current(C, input, 59);
  assert.equal(now.balance, past.rows[58].balance);
  assert.equal(now.months, past.rows.length - 59);   // 先の繰上返済（200 か月目）は、まだ残りを縮めない
  assert.equal(now.rate, 1.5);
  assert.equal(R.current(C, input, 420), null);
  assert.equal(R.current(C, Object.assign({}, input, { principal: 0 }), 0), null);
});

test('main.js の normalize: 借り換え・控除の欄は知っているキーの文字か数だけを受け取る', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8').replace(/\r\n/g, '\n');
  const m = /    \['refi', 'kojo'\]\.forEach[\s\S]*?\n    \}\);\n/.exec(src);
  assert.ok(m);
  const base = { bal: '', y: '', m: '', rate: '', newRate: '', cost: 0 };
  const run = (refi) => new Function('d', 'defaults', m[0] + 'return d;')({ refi, kojo: { year: 2024, kind: null } }, () => ({ refi: Object.assign({}, base), kojo: { year: '', kind: '', house: '' } }));
  assert.deepEqual(run('x'), { refi: base, kojo: { year: '2024', kind: '', house: '' } });
  assert.deepEqual(run({ bal: 2600, newRate: '1.0', cost: { a: 1 }, extra: 1 }).refi, Object.assign({}, base, { bal: '2600', newRate: '1.0' }));
});
