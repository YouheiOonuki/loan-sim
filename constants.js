// ===========================
// 住宅ローン 返済シミュレーター — 前提と出典（値・出典・確認日をセットで）
// 制度の値は KOJO（住宅ローン控除の率・年数・控除限度額）だけ。5 年ルール・125% ルール・未払利息の扱いは
// 金融機関の一般的な説明に合わせた。見直すときは CHECKED を更新する
// ブラウザでは window.Constants、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  // 2026-11-12 の確認: 5 か所は Q-198 で開いて確認。unpaid の注記を全銀協の原文に合わせ、unpaid-final（三菱UFJ銀行）を本文で確認して足した（Q-211）
  var CONSTANTS = {
    CHECKED: '2026-11-12',    // 下の出典を最後に確かめた日
    STALE_MONTHS: 12,          // 確認日からこの月数がたったら画面に注意を出す

    SOURCES: [
      {
        key: 'overview',
        label: '固定金利・変動金利など金利タイプの違い（金融商品なんでも百科）',
        publisher: '知るぽると（金融経済教育推進機構）',
        url: 'https://www.shiruporuto.jp/public/document/container/hyakka/part2/jutaku_loan/jutaku_loan005.html',
        note: '変動金利は年 2 回（4 月と 10 月）に金利を改定し、返済額は 5 年ごとに見直す。増える場合はもとの返済額の 1.25 倍を超えないよう調整するため、金利上昇時には未払い利息が発生することもある',
      },
      {
        key: 'jhf',
        label: '金利のある世界での住宅ローンの注意点（PDF）',
        publisher: '住宅金融支援機構',
        url: 'https://www.jhf.go.jp/files/a/public/jhf/400372398.pdf',
        note: '「返済額は 5 年ごとに見直し」「増えても従前の 125％まで」の商品が多い。未払利息をいつどう徴収するかは金融機関により不明な点が多い。見直しのたびに返済額を変える商品もある',
      },
      {
        key: 'unpaid',
        label: '変動金利住宅ローンの未払利息とは？',
        publisher: '一般社団法人 全国銀行協会',
        url: 'https://www.zenginkyo.or.jp/article/tag-d/7824/',
        note: '未払利息が生じるしくみ。未払利息の精算の方法は、金融機関によって異なる',
      },
      {
        key: 'unpaid-final',
        label: '住宅ローンの5年ルール・125％ルールとは？変動金利の仕組みや注意点を解説',
        publisher: '三菱UFJ銀行',
        url: 'https://www.bk.mufg.jp/kariru/jutaku/column/008/index.html',
        note: '未払利息は翌月以降に繰り延べる。最終返済日に未返済残高が生じる場合は、原則として一括返済。このツールの計算（最終返済期日に残りの元金とあわせて払う）の裏付け',
      },
      {
        key: 'rules',
        label: '住宅ローンの5年ルール・125%ルールについて知りたい。',
        publisher: '三菱UFJ銀行 よくあるご質問',
        url: 'https://faq01.bk.mufg.jp/faq/show/5787?site_domain=default',
        note: '返済額の見直しは 5 年ごと、見直し後の返済額は前回の 1.25 倍まで',
      },
      {
        key: 'principal',
        label: '変動金利ご利用時における金利見直しルール',
        publisher: '京都銀行',
        url: 'https://www.kyotobank.co.jp/kojin/loan/jyutaku/kiso/review.html',
        note: '5 年ルール・125% ルールは元利均等返済のもの。元金均等返済は金利の見直しのたびに返済額が変わる',
      },
    ],

    // 住宅ローン控除。SOURCES は使い方の「1 年目の確定申告と、添える書類」と TABLE（2022 年から）の両方の出どころ、
    // CALC_SOURCES は TABLE（2021 年まで・13 年の特例）と 10 年の決まりの出どころ。
    // 2026-12-22 に開いた時点で、タックスアンサーはどれも [令和8年4月1日現在法令等]、質疑応答事例は令和8年8月1日現在
    KOJO: {
      CHECKED: '2026-12-22',  // 下のページを開いて、手続と提出書類・表の値を確かめた日
      SOURCES: [
        { publisher: '国税庁', label: 'No.1211-1 住宅の新築等をし、令和4年以降に居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-1.htm' },
        { publisher: '国税庁', label: 'No.1211-2 買取再販住宅を取得し、令和4年以降に居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-2.htm' },
        { publisher: '国税庁', label: 'No.1211-3 中古住宅を取得し、令和4年以降に居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-3.htm' },
        { publisher: '国税庁', label: 'No.1211-4 増改築等をし、令和4年以降に居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-4.htm' },
      ],
      CALC_SOURCES: [
        { publisher: '国税庁', label: 'No.1212 住宅の新築等をし、令和3年までに居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1212.htm' },
        { publisher: '国税庁', label: 'No.1213 認定住宅の新築等をし、令和3年までに居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1213.htm' },
        { publisher: '国税庁', label: 'No.1214 中古住宅を取得し、令和3年までに居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1214.htm' },
        { publisher: '国税庁', label: 'No.1216 増改築等をし、令和3年までに居住の用に供した場合（住宅借入金等特別控除）', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1216.htm' },
        { publisher: '国税庁', label: 'No.1225 住宅借入金等特別控除の対象となる住宅ローン等', url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1225.htm' },
        { publisher: '国税庁', label: '質疑応答事例 繰上返済等をした場合の償還期間', url: 'https://www.nta.go.jp/law/shitsugi/shotoku/06/10.htm' },
        { publisher: 'e-Gov 法令検索', label: '租税特別措置法 第41条', url: 'https://laws.e-gov.go.jp/law/332AC0000000026' },
      ],
      // 入居の年（from〜to）と住宅の区分ごとの控除。permille は年末残高に掛ける率（‰）、years は控除期間、max は各年の控除限度額（円）
      // lateCap の在る行（13 年の特例）は、11〜13 年目が「年末残高 × 1%」と「建物の価格（消費税を除く。lateCap まで）× 2% ÷ 3」の少ないほう
      // 同じ id は、年をまたいで選んだ区分を引き継ぐための名前
      TABLE: [
        { id: 'old-nintei', group: '控除 10 年', label: '認定住宅の新築（消費税 8%・10%）', from: 2017, to: 2021, permille: 10, years: 10, max: 500000 },
        { id: 'old-nintei-0', group: '控除 10 年', label: '認定住宅の新築（消費税が 8%・10% 以外）', from: 2017, to: 2021, permille: 10, years: 10, max: 300000 },
        { id: 'old', group: '控除 10 年', label: 'そのほかの新築・中古・増改築（消費税 8%・10%）', from: 2017, to: 2021, permille: 10, years: 10, max: 400000 },
        { id: 'old-0', group: '控除 10 年', label: 'そのほかの新築・中古・増改築（消費税が 8%・10% 以外）', from: 2017, to: 2021, permille: 10, years: 10, max: 200000 },
        { id: 'n-nintei', group: '新築・買取再販', label: '認定住宅', from: 2022, to: 2023, permille: 7, years: 13, max: 350000 },
        { id: 'n-nintei', group: '新築・買取再販', label: '認定住宅', from: 2024, to: 2030, permille: 7, years: 13, max: 315000 },
        { id: 'n-nintei-k', group: '新築・買取再販', label: '認定住宅・子育て世帯などの上乗せ', from: 2024, to: 2030, permille: 7, years: 13, max: 350000 },
        { id: 'n-zeh', group: '新築・買取再販', label: 'ZEH水準省エネ住宅', from: 2022, to: 2023, permille: 7, years: 13, max: 315000 },
        { id: 'n-zeh', group: '新築・買取再販', label: 'ZEH水準省エネ住宅', from: 2024, to: 2030, permille: 7, years: 13, max: 245000 },
        { id: 'n-zeh-k', group: '新築・買取再販', label: 'ZEH水準省エネ住宅・子育て世帯などの上乗せ', from: 2024, to: 2030, permille: 7, years: 13, max: 315000 },
        { id: 'n-sho', group: '新築・買取再販', label: '省エネ基準適合住宅', from: 2022, to: 2023, permille: 7, years: 13, max: 280000 },
        { id: 'n-sho', group: '新築・買取再販', label: '省エネ基準適合住宅', from: 2024, to: 2025, permille: 7, years: 13, max: 210000 },
        { id: 'n-sho-k', group: '新築・買取再販', label: '省エネ基準適合住宅・子育て世帯などの上乗せ', from: 2024, to: 2025, permille: 7, years: 13, max: 280000 },
        { id: 'n-sho', group: '新築・買取再販', label: '省エネ基準適合住宅', from: 2026, to: 2027, permille: 7, years: 13, max: 140000 },
        { id: 'n-sho-k', group: '新築・買取再販', label: '省エネ基準適合住宅・子育て世帯などの上乗せ', from: 2026, to: 2027, permille: 7, years: 13, max: 210000 },
        { id: 'n-sho', group: '新築・買取再販', label: '省エネ基準適合住宅（新築。2027年末までに建築確認か、2028年6月末までに建築）', from: 2028, to: 2030, permille: 7, years: 10, max: 140000 },
        { id: 'k-sho', group: '新築・買取再販', label: '省エネ基準適合住宅（買取再販）', from: 2028, to: 2030, permille: 7, years: 13, max: 140000 },
        { id: 'k-sho-k', group: '新築・買取再販', label: '省エネ基準適合住宅（買取再販）・子育て世帯などの上乗せ', from: 2028, to: 2030, permille: 7, years: 13, max: 210000 },
        { id: 'n-other', group: '新築・買取再販', label: 'その他の住宅', from: 2022, to: 2023, permille: 7, years: 13, max: 210000 },
        { id: 'n-other', group: '新築・買取再販', label: 'その他の住宅（新築は 2023年末までに建築確認か、2024年6月末までに建築）', from: 2024, to: 2030, permille: 7, years: 10, max: 140000 },
        { id: 'c-nintei', group: '中古', label: '認定住宅・ZEH水準省エネ住宅・省エネ基準適合住宅', from: 2022, to: 2025, permille: 7, years: 10, max: 210000 },
        { id: 'c-nintei', group: '中古', label: '認定住宅・ZEH水準省エネ住宅', from: 2026, to: 2030, permille: 7, years: 13, max: 245000 },
        { id: 'c-nintei-k', group: '中古', label: '認定住宅・ZEH水準省エネ住宅・子育て世帯などの上乗せ', from: 2026, to: 2030, permille: 7, years: 13, max: 315000 },
        { id: 'c-sho', group: '中古', label: '省エネ基準適合住宅', from: 2026, to: 2030, permille: 7, years: 13, max: 140000 },
        { id: 'c-sho-k', group: '中古', label: '省エネ基準適合住宅・子育て世帯などの上乗せ', from: 2026, to: 2030, permille: 7, years: 13, max: 210000 },
        { id: 'c-other', group: '中古', label: 'その他の住宅', from: 2022, to: 2030, permille: 7, years: 10, max: 140000 },
        { id: 'z', group: '増改築', label: '増改築', from: 2022, to: 2030, permille: 7, years: 10, max: 140000 },
        { id: 'sp-nintei', group: '13 年の特例', label: '認定住宅の新築（消費税 10%）', from: 2019, to: 2020, permille: 10, years: 13, max: 500000, lateCap: 50000000 },
        { id: 'sp-nintei', group: '13 年の特例', label: '認定住宅の新築（消費税 10%・契約が 2021年9月末〈分譲は 11月末〉まで）', from: 2021, to: 2022, permille: 10, years: 13, max: 500000, lateCap: 50000000 },
        { id: 'sp', group: '13 年の特例', label: 'そのほかの新築・中古・増改築（消費税 10%）', from: 2019, to: 2020, permille: 10, years: 13, max: 400000, lateCap: 40000000 },
        { id: 'sp', group: '13 年の特例', label: 'そのほかの新築・中古・増改築（消費税 10%・契約が 2021年9月末〈分譲・中古・増改築は 11月末〉まで）', from: 2021, to: 2022, permille: 10, years: 13, max: 400000, lateCap: 40000000 },
      ],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CONSTANTS;
  else root.Constants = CONSTANTS;
})(this);
