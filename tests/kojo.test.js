// 繰上返済で減る住宅ローン控除（kojo.js と constants.js の KOJO.TABLE。Q-2347）
// 突き合わせる額は、返済と控除の式を calc.js を使わず 40 桁の小数で別に計算した値
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');
const J = require('../kojo.js');
const T = require('../constants.js').KOJO.TABLE;

const MAN = 10000;
const row = (year, id) => { const r = J.kinds(T, year).find((x) => x.id === id); assert.ok(r, `${year} ${id}`); return r; };
const input = (over) => Object.assign({ principal: 3000 * MAN, months: 420, method: 'annuity', rates: [{ from: 1, rate: 1 }], rule5: false, rule125: false, prepayments: [{ month: 60, amount: 100 * MAN, type: 'shorten' }], prepayFee: 0 }, over);
const opt = (over) => Object.assign({ row: row(2027, 'n-nintei'), year: 2027, startYear: 2027, startMonth: 1, price: 0, house: 0 }, over);

test('表: 国税庁の表の控除期間・率・控除限度額（万円）と同じ', () => {
  const at = (y) => Object.fromEntries(J.kinds(T, y).map((x) => [x.id, [x.years, x.permille / 10, x.max / MAN]]));
  const old = { 'old-nintei': [10, 1, 50], 'old-nintei-0': [10, 1, 30], old: [10, 1, 40], 'old-0': [10, 1, 20] };
  const sp = { 'sp-nintei': [13, 1, 50], sp: [13, 1, 40] };
  const n22 = { 'n-nintei': [13, 0.7, 35], 'n-zeh': [13, 0.7, 31.5], 'n-sho': [13, 0.7, 28], 'n-other': [13, 0.7, 21] };
  const n24 = { 'n-nintei': [13, 0.7, 31.5], 'n-nintei-k': [13, 0.7, 35], 'n-zeh': [13, 0.7, 24.5], 'n-zeh-k': [13, 0.7, 31.5], 'n-other': [10, 0.7, 14] };
  const c22 = { 'c-nintei': [10, 0.7, 21], 'c-other': [10, 0.7, 14], z: [10, 0.7, 14] };
  const c26 = { 'c-nintei': [13, 0.7, 24.5], 'c-nintei-k': [13, 0.7, 31.5], 'c-sho': [13, 0.7, 14], 'c-sho-k': [13, 0.7, 21], 'c-other': [10, 0.7, 14], z: [10, 0.7, 14] };
  for (const y of [2017, 2018]) assert.deepEqual(at(y), old, y);
  for (const y of [2019, 2020, 2021]) assert.deepEqual(at(y), { ...old, ...sp }, y);
  assert.deepEqual(at(2022), { ...n22, ...c22, ...sp });
  assert.deepEqual(at(2023), { ...n22, ...c22 });
  for (const y of [2024, 2025]) assert.deepEqual(at(y), { ...n24, 'n-sho': [13, 0.7, 21], 'n-sho-k': [13, 0.7, 28], ...c22 }, y);
  for (const y of [2026, 2027]) assert.deepEqual(at(y), { ...n24, 'n-sho': [13, 0.7, 14], 'n-sho-k': [13, 0.7, 21], ...c26 }, y);
  for (const y of [2028, 2029, 2030]) assert.deepEqual(at(y), { ...n24, 'n-sho': [10, 0.7, 14], 'k-sho': [13, 0.7, 14], 'k-sho-k': [13, 0.7, 21], ...c26 }, y);
  assert.deepEqual(at(2016), {}); assert.deepEqual(at(2031), {});
  for (const x of T) assert.equal(x.lateCap || 0, x.id === 'sp-nintei' ? 5000 * MAN : x.id === 'sp' ? 4000 * MAN : 0, x.id);
});

test('3,000 万・35 年・1.0%、5 年目 12 か月目に 100 万: 2031〜2039 年分で 65,700 円減る', () => {
  const r = J.loss(C, input(), opt());
  assert.deepEqual(r, { from: 2031, to: 2039, none: 1463300, withPre: 1397600, lostFrom: 0, maybe: false });
});

test('3,000 万・30 年・1.5%、1 年目の終わりに 300 万: 1 年目の減りは 21,000 円、13 年で 299,000 円', () => {
  const x = input({ months: 360, rates: [{ from: 1, rate: 1.5 }], prepayments: [{ month: 12, amount: 300 * MAN, type: 'shorten' }] });
  const r = J.loss(C, x, opt());
  assert.deepEqual([r.none, r.withPre], [2189000, 1890000]);
  const first = J.loss(C, x, opt({ row: Object.assign({}, row(2027, 'n-nintei'), { years: 1 }) }));
  assert.equal(first.none - first.withPre, 21000);
});

test('年末残高が借入の上限より多い間は、繰上返済をしても控除は減らない', () => {
  const r = J.loss(C, input(), opt({ row: row(2027, 'c-other') }));
  assert.deepEqual([r.to, r.none, r.withPre], [2036, 840000, 840000]);
});

test('10 年を切ると、その繰上返済の年分から 0（1,000 万・15 年、3 年目に 500 万 → 90 か月で完済）', () => {
  const x = input({ principal: 1000 * MAN, months: 180, prepayments: [{ month: 36, amount: 500 * MAN, type: 'shorten' }] });
  const r = J.loss(C, x, opt({ row: row(2027, 'c-other') }));
  assert.deepEqual(r, { from: 2029, to: 2036, none: 326300, withPre: 0, lostFrom: 2029, maybe: false });
  // 返済額軽減なら期間は同じで、受けられる
  const d = J.loss(C, Object.assign({}, x, { prepayments: [{ month: 36, amount: 500 * MAN, type: 'reduce' }] }), opt({ row: row(2027, 'c-other') }));
  assert.equal(d.lostFrom, 0);
  assert.ok(d.withPre > 0 && d.withPre < d.none);
});

test('2 回の繰上返済で切るなら 2 回目の年から（行の順は問わない）', () => {
  const p = [{ month: 60, amount: 300 * MAN, type: 'shorten' }, { month: 24, amount: 100 * MAN, type: 'shorten' }];
  const x = input({ principal: 1000 * MAN, months: 180, prepayments: p });
  assert.ok(C.simulate(Object.assign({}, x, { prepayments: [p[1]] })).months >= 120);
  assert.ok(C.simulate(x).months < 120);
  assert.equal(J.loss(C, x, opt()).lostFrom, 2031);
});

test('10 年の境: 120 か月は受けられ、119 か月は対象外', () => {
  const p = [{ month: 12, amount: 1 * MAN, type: 'reduce' }];
  assert.equal(J.loss(C, input({ months: 120, prepayments: p }), opt()).lostFrom, 0);
  assert.deepEqual(J.loss(C, input({ months: 119, prepayments: p }), opt()), { short: true });
});

test('途中から（入居 2020 年・返済開始 2027 年 1 月）: 済んだ 73〜84 か月を足して 10 年を見る', () => {
  const k = opt({ row: row(2020, 'old'), year: 2020 });
  const go = (months) => J.loss(C, input({ principal: 1000 * MAN, months, prepayments: [{ month: 1, amount: 100 * MAN, type: 'shorten' }] }), k);
  const pay = (months) => C.simulate(input({ principal: 1000 * MAN, months, prepayments: [{ month: 1, amount: 100 * MAN, type: 'shorten' }] })).months;
  assert.equal(pay(100), 90); assert.deepEqual([go(100).lostFrom, go(100).maybe], [0, false]);   // 73 + 90 ≧ 120
  assert.equal(pay(46), 42); assert.deepEqual([go(46).lostFrom, go(46).maybe], [0, true]);       // 115〜126
  assert.equal(pay(38), 35); assert.equal(go(38).lostFrom, 2027);                                 // 最長でも 119
  assert.deepEqual(go(30), { short: true });
});

test('13 年の特例: 11〜13 年目は 1% と 建物の価格 × 2% ÷ 3 の少ないほう', () => {
  const r = J.loss(C, input({ prepayments: [{ month: 60, amount: 300 * MAN, type: 'shorten' }] }), opt({ row: row(2020, 'sp'), year: 2020, startYear: 2020, house: 1500 * MAN }));
  assert.equal(r.to, 2032);
  assert.equal(r.none - r.withPre, 184600);
  const sp = row(2020, 'sp');
  assert.equal(J.credit(sp, 11, 3000 * MAN, 0, 1500 * MAN), 100000);
  assert.equal(J.credit(sp, 11, 900 * MAN, 0, 1500 * MAN), 90000);
  assert.equal(J.credit(sp, 13, 9000 * MAN, 0, 9000 * MAN), 266600);   // 4,000 万 × 2% ÷ 3
  assert.equal(J.credit(sp, 14, 3000 * MAN, 0, 1500 * MAN), 0);
});

test('住宅の価格が年末残高より少なければ価格で数える。100 円未満は切り捨て', () => {
  const x = row(2027, 'n-nintei');
  assert.equal(J.credit(x, 1, 3000 * MAN, 0, 0), 210000);
  assert.equal(J.credit(x, 1, 3000 * MAN, 2500 * MAN, 0), 175000);
  assert.equal(J.credit(x, 1, 12345678, 0, 0), 86400);
});

test('控除の終わりより後の繰上返済は、数える年が無い', () => {
  const r = J.loss(C, input({ prepayments: [{ month: 200, amount: 100 * MAN, type: 'shorten' }] }), opt());
  assert.ok(r.from > r.to);
  assert.deepEqual([r.none, r.withPre], [0, 0]);
});

test('2,600 万・30 年・1.5%、5 年目 12 か月目に 100 万、入居 2024 年・認定住宅: 返済開始の年月で、減る控除の額と年分が変わる', () => {
  const x = input({ principal: 2600 * MAN, months: 360, rates: [{ from: 1, rate: 1.5 }] });
  const at = (startYear, startMonth) => J.loss(C, x, opt({ row: row(2024, 'n-nintei'), year: 2024, startYear, startMonth }));
  const got = (y, m) => { const r = at(y, m); return [r.from, r.to, r.none, r.withPre]; };
  assert.deepEqual(got(2027, 1), [2031, 2036, 862200, 818600]);
  assert.deepEqual(got(2024, 1), [2028, 2036, 1218500, 1151500]);
  assert.deepEqual(got(2024, 4), [2029, 2036, 1072400, 1012800]);
  assert.deepEqual(got(2024, 12), [2029, 2036, 1101800, 1042700]);
});
