// ===========================
// 住宅ローン 返済シミュレーター — 今のローンと、借り換え・固定への変更の後を比べる（純粋関数）
// 返済の計算は calc.js の simulate を呼ぶ（式を写さない）。金額は円、金利は年利の %
// ブラウザでは window.Refi、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  /**
   * 上の借入条件から、今の残高・残りの回数・今の金利を出す（欄の始めの値）。
   * 先月までの返済が済んだ形で数える。繰上返済は済んだ分だけを入れる
   * input は simulate の入力、elapsed は返済開始の月から今月までの月数（始まる前は 0 以下）
   * @returns {{balance: number, months: number, rate: number} | null} 出せない（入力エラー・完済の後）なら null
   */
  function current(Calc, input, elapsed) {
    var k = Math.max(0, elapsed);
    var done = (input.prepayments || []).filter(function (p) { return p.month <= k; });
    var r = Calc.simulate(Object.assign({}, input, { prepayments: done }));
    if (r.errors.length || k >= r.rows.length) return null;
    return { balance: k ? r.rows[k - 1].balance : input.principal, months: r.rows.length - k, rate: r.rows[k].rate };
  }

  /**
   * 残りの回数と返済方式は同じまま、金利だけを替えた時との差
   * v = { balance: 今の残高, months: 残りの回数, method, rate: 今の金利, newRate: 替えた後の金利, cost: 掛かる費用 }
   * payback は、減った返済額の累計が費用に届く回（1 始まり。費用が 0 なら 0、残りの期間で届かなければ null）
   */
  function compare(Calc, v) {
    var errors = [];
    if (!(v.balance > 0)) errors.push('今の残高を 0 より大きくしてください。');
    if (!(v.months >= 1 && v.months <= 600)) errors.push('残りの年数は 1 か月〜50 年にしてください。');
    if (!(v.rate >= 0 && v.rate <= 20 && v.newRate >= 0 && v.newRate <= 20)) errors.push('金利は 0〜20% にしてください。');
    if (!(v.cost >= 0)) errors.push('費用は 0 以上にしてください。');
    if (errors.length) return { errors: errors };

    function run(rate) {
      return Calc.simulate({ principal: v.balance, months: v.months, method: v.method, rates: [{ from: 1, rate: rate }], prepayments: [] });
    }
    var a = run(v.rate), b = run(v.newRate);
    var payback = v.cost > 0 ? null : 0, saved = 0;
    for (var i = 0; payback === null && i < a.rows.length; i++) {
      saved += a.rows[i].payment - b.rows[i].payment;
      if (saved >= v.cost - 1e-6) payback = i + 1;
    }
    return {
      errors: errors,
      now: { monthly: a.rows[0].payment, total: a.totalPaid },
      next: { monthly: b.rows[0].payment, total: b.totalPaid + v.cost },
      payback: payback,
    };
  }

  var Refi = { current: current, compare: compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = Refi;
  else root.Refi = Refi;
})(this);
