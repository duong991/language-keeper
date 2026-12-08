import test from 'node:test';
import assert from 'node:assert/strict';
import { detect, languageCode, prose } from '../scripts/lib/detect.mjs';
import { SAMPLES } from './samples.mjs';

const EN = 'All gates pass. Now for the pre-commit review. I changed the port in the config file to 4000 and the tests are green, so the branch is ready for a pull request.';

test('recognises languages with their own script', () => {
  for (const lang of ['ja', 'ko', 'zh', 'ru', 'he']) {
    const d = detect(SAMPLES[lang]);
    assert.equal(d.lang, lang, lang);
    assert.equal(d.strong, true, lang);
  }
});

test('tells Latin-script languages apart by their common words', () => {
  for (const lang of ['de', 'fr', 'es', 'pt', 'it', 'nl']) {
    const d = detect(SAMPLES[lang]);
    assert.equal(d.lang, lang, lang);
    assert.equal(d.strong, true, lang);
  }
  assert.deepEqual([detect(EN).lang, detect(EN).strong], ['en', true]);
});

test('reads Japanese full of English technical terms as Japanese', () => {
  const d = detect(SAMPLES.jaMixed);
  assert.equal(d.lang, 'ja');
  assert.equal(d.strong, true);
});

test('ignores code, paths, links and commit ids', () => {
  const text = 'Run this:\n```sh\nnpm run build && npm test -- --watch=false\n```\nThen open `src/app.ts`, see vscode://settings/editor and [the guide](./docs/setup.md) and C:\\work\\repo\\README.md at 3f9a2c1d.';
  const left = prose(text);
  for (const gone of ['npm', 'src/app.ts', 'vscode:', 'settings/editor', 'docs/setup', 'README.md', '3f9a2c1d']) assert.ok(!left.includes(gone), gone);
  assert.ok(left.includes('the guide'));
  const japaneseAroundCode = SAMPLES.ja + '\n```ts\nexport function handleTheRequestAndReturnTheResult(input: string) { return input; }\n```';
  assert.equal(detect(japaneseAroundCode).lang, 'ja');
});

test('makes no strong call on short or empty text', () => {
  for (const text of ['', 'OK', 'Done.', SAMPLES.koShort, '42', '```js\nconst a = 1;\n```']) {
    assert.equal(detect(text).strong, false, JSON.stringify(text));
  }
});

test('turns a configured language into a code', () => {
  for (const [value, code] of [['Japanese', 'ja'], ['ja', 'ja'], [' korean ', 'ko'], ['Deutsch', 'de'], ['Espanol', 'es'], ['pt', 'pt'], ['English', 'en']]) {
    assert.equal(languageCode(value), code, value);
  }
  for (const value of ['auto', '', 'Klingon', '${user_config.reply_language}', undefined]) assert.equal(languageCode(value), null, String(value));
});

test('recognises Vietnamese with and without accents', () => {
  for (const key of ['viAccent', 'viPlain']) {
    const d = detect(SAMPLES[key]);
    assert.equal(d.lang, 'vi', key);
    assert.equal(d.strong, true, key);
  }
  assert.equal(detect(SAMPLES.viShortPlain).lang, 'vi');
  assert.equal(languageCode('Vietnamese'), 'vi');
  assert.equal(languageCode('vi'), 'vi');
});

test('does not mistake other Latin languages for Vietnamese', () => {
  for (const lang of ['de', 'fr', 'es', 'pt', 'it', 'nl']) assert.notEqual(detect(SAMPLES[lang]).lang, 'vi', lang);
  assert.equal(detect(EN).lang, 'en');
});
