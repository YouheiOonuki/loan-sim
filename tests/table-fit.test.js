// 項目名と 3 つの値の表（.tbl.fit）が、狭い幅で項目名を上の行に出して 3 列に収まる形のまま在るか（Q-2344）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('繰上返済の効果の表は .tbl.fit', () => {
  const sec = /<section [^>]*id="effect"[\s\S]*?<\/section>/.exec(read('index.html'));
  assert.ok(sec);
  assert.match(sec[0], /<table class="tbl fit">/);
});

test('.tbl.fit は幅 480px まで、項目名を 1 行に出し、値を縮められる 3 列に並べる', () => {
  const block = /@media \(max-width: 480px\) \{\n((?:  \.tbl\.fit.*\n)+)\}/.exec(read('style.css'));
  assert.ok(block);
  assert.match(block[1], /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(block[1], /tbody th \{ grid-column: 1 \/ -1;/);
});
