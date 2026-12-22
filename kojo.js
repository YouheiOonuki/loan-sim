// ===========================
// 住宅ローン 返済シミュレーター — 繰上返済で減る住宅ローン控除（純粋関数）
// 率・年数・控除限度額と出典は constants.js の KOJO。返済の計算は calc.js を呼ぶ。金額は円
// ブラウザでは window.Kojo、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var MIN_MONTHS = 120;   // 最初の返済の月から最後の返済の月までが 10 年以上（国税庁 No.1225、措通41-19）

  /** その年に入居した人が選べる区分（constants.js の KOJO.TABLE の行） */
  function kinds(table, year) {
    return table.filter(function (x) { return x.from <= year && year <= x.to; });
  }

  function floor100(v) { return Math.floor(v / 100 + 1e-9) * 100; }

  /**
   * 1 年分の控除額。n は入居の年を 1 とした年目、balance は年末残高
   * price: 住宅（と土地）の取得の対価。年末残高がこれより多い時は、これで数える。分からなければ 0
   * house: 13 年の特例の 11〜13 年目に使う、建物の価格（消費税を除く）
   */
  function credit(row, n, balance, price, house) {
    if (n < 1 || n > row.years) return 0;
    var b = price > 0 ? Math.min(balance, price) : balance;
    var a = Math.min(b * row.permille / 1000, row.max);
    if (row.lateCap && n > 10) a = Math.min(a, Math.min(house, row.lateCap) * 2 / 100 / 3);
    return floor100(a);
  }

  /**
   * 繰上返済の「なし」「あり」で、最初の繰上返済の年から控除の終わりの年までの控除額の合計
   * opt = { row, year: 入居の年, startYear, startMonth: 返済開始の年月, price, house }
   * 返り: { from, to, none, withPre, lostFrom, maybe } か { short: true }
   *   lostFrom … 完済までが 10 年を切り、控除を受けられなくなる最初の年（切らなければ 0）
   *   maybe    … 入居の年より後の月から計算していて、最初の返済の月によって 10 年を切るかが変わる
   *   short    … 繰上返済をしなくても 10 年に満たない（控除の対象外）
   */
  function loss(Calc, input, opt) {
    var start = opt.startYear * 12 + opt.startMonth;
    // 返済開始の年月が入居の翌年以後なら、途中からの計算。最初の返済は入居の年の 12 月〜1 月のどこかとして、済んだ月数の幅を取る
    var midway = opt.year < opt.startYear;
    var paidMin = midway ? start - (opt.year * 12 + 12) : 0;
    var paidMax = midway ? start - (opt.year * 12 + 1) : 0;

    function run(list) { return Calc.simulate(Object.assign({}, input, { prepayments: list })); }
    var pre = input.prepayments.slice().sort(function (a, b) { return a.month - b.month; });
    var yearOf = function (month) { return Calc.ymOf(opt.startYear, opt.startMonth, month).year; };
    var none = run([]), all = run(input.prepayments);
    if (none.months + paidMax < MIN_MONTHS) return { short: true };

    var to = opt.year + opt.row.years - 1, lostFrom = 0;
    if (all.months + paidMax < MIN_MONTHS) {
      for (var i = 1; i <= pre.length && !lostFrom; i++) {
        if (run(pre.slice(0, i)).months + paidMax < MIN_MONTHS) lostFrom = yearOf(pre[i - 1].month);
      }
    }
    if (lostFrom > to) lostFrom = 0;
    var maybe = !lostFrom && all.months < none.months && all.months + paidMin < MIN_MONTHS && yearOf(pre[0].month) <= to;

    function balances(r) {
      var m = {};
      Calc.yearly(r.rows, opt.startYear, opt.startMonth).forEach(function (x) { m[x.year] = x.balance; });
      return m;
    }
    var from = Math.max(opt.year, yearOf(pre[0].month));
    var a = balances(none), b = balances(all), sumA = 0, sumB = 0;
    for (var y = from; y <= to; y++) {
      sumA += credit(opt.row, y - opt.year + 1, a[y] || 0, opt.price, opt.house);
      if (!lostFrom || y < lostFrom) sumB += credit(opt.row, y - opt.year + 1, b[y] || 0, opt.price, opt.house);
    }
    return { from: from, to: to, none: sumA, withPre: sumB, lostFrom: lostFrom, maybe: maybe };
  }

  var Kojo = { kinds: kinds, credit: credit, loss: loss };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kojo;
  else root.Kojo = Kojo;
})(this);
