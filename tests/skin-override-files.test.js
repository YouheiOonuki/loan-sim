// skin-override.test.js（正本の写し）は、値のファイルの files に書いた css だけを見る（yorozu-plans D1344・Q-1624）。
// css を足した時に files へ書き忘れると、その css は見られないまま通るので、repo の中の css（node_modules・.git を除く）の集まりと files が同じ事を確かめる（D1374・Q-1649）。
// skin-v3.css は皮そのもの（正本の写し。h1 の大きさは皮が持つ）なので数えない
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const V = JSON.parse(fs.readFileSync(path.join(__dirname, 'skin-override.values.json'), 'utf8'));

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.css') && e.name !== 'skin-v3.css') out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}

test('repo の中の css の集まりと、skin-override.values.json の files が同じ', () => {
  assert.deepEqual([...V.files].sort(), walk(ROOT).sort());
});
