// Telling which language a piece of text is written in, well enough to notice a reply that
// came out in English for a user who writes in Japanese, German or Korean. Languages with
// their own script are recognised by their characters. Latin-script languages are told apart
// by their commonest short words. Code, paths and links are removed first, because they are
// English-looking in every language.

// Languages this plugin knows, with the English name used in its messages.
export const NAMES = {
  en: 'English', ja: 'Japanese', ko: 'Korean', zh: 'Chinese', ru: 'Russian', el: 'Greek', he: 'Hebrew',
  ar: 'Arabic', th: 'Thai', hi: 'Hindi', de: 'German', fr: 'French', es: 'Spanish', pt: 'Portuguese',
  it: 'Italian', nl: 'Dutch', pl: 'Polish', tr: 'Turkish', sv: 'Swedish', vi: 'Vietnamese',
};

// Common words, written without accents (text is compared with its accents removed).
const WORDS = {
  en: 'the and is are to of in that it for with this was be not you on have will can we as at but or an by from if they there which would has what all now so then when been were do does should could',
  de: 'der die das und ist nicht ich sie es mit den dem ein eine zu auf auch sich wir noch wird sind bei oder aber wenn wie nur kann dass schon jetzt hier mehr fur uber habe hat werden einen einem durch',
  fr: 'le la les et est des une que pas pour dans qui sur avec ce sont mais nous vous il elle ou aussi plus cette au du se je tu ont fait peut tout bien deja',
  es: 'el la los las que de y es en un una por para con no se del al lo como pero sus este esta son hay muy ya sobre tambien he yo puede todo ahora',
  pt: 'o os as que de e do da dos das em um uma para com nao por se mais como mas ao ele ela isso isto sao tem foi esta voce ja tambem agora',
  it: 'il lo gli le che di e un una per non sono con del della nel anche come ma questo questa si ci ha al alla dei ho gia ora tutti',
  nl: 'de het een en is van dat niet op te met zijn voor er maar ook als aan bij nog wel wat dit deze kan wordt ik je we heb',
  pl: 'i w nie na to jest z sie do ze co jak ale tak czy po o dla od tylko juz sa ten ta jestem bedzie oraz',
  tr: 've bir bu da de ile icin ne gibi daha cok olarak var yok ama sonra kadar olan her mi bunu simdi',
  vi: 'toi khong cua nhung duoc cac nay voi nhu trong nguoi roi thi dang nen vao lai qua nhieu cung rat minh ban gi sao nao dau day kia lam biet muon xin chao tieng viet la va da doc cho mot de may khi ma',
  sv: 'och att det som en ett ar jag inte med for till den har pa om av men kan var vi du nu ocksa',
};
const WORD_SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));

// Unicode blocks of the scripts that identify a language by themselves.
const SCRIPTS = [
  ['kana', [[0x3040, 0x30ff], [0x31f0, 0x31ff], [0xff66, 0xff9d]]],
  ['han', [[0x4e00, 0x9fff], [0x3400, 0x4dbf], [0xf900, 0xfaff]]],
  ['ko', [[0xac00, 0xd7af], [0x1100, 0x11ff], [0x3130, 0x318f]]],
  ['ru', [[0x0400, 0x04ff]]],
  ['el', [[0x0370, 0x03ff]]],
  ['he', [[0x0590, 0x05ff]]],
  ['ar', [[0x0600, 0x06ff], [0x0750, 0x077f], [0xfb50, 0xfdff], [0xfe70, 0xfeff]]],
  ['th', [[0x0e00, 0x0e7f]]],
  ['hi', [[0x0900, 0x097f]]],
];
// One character of these scripts carries about as much as a short word, so it counts for more
// than a Latin letter when weighing a mixed reply such as Japanese with English terms in it.
const WEIGHT = 3;

function scriptOf(cp) {
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f && cp !== 0xd7 && cp !== 0xf7)) return 'latin';
  if (cp >= 0x1e00 && cp <= 0x1eff) return 'latin'; // Vietnamese tone-marked letters
  for (const [name, ranges] of SCRIPTS) {
    for (const [a, b] of ranges) if (cp >= a && cp <= b) return name;
  }
  return null;
}

// The prose of a message: fenced and inline code, links, paths and similar removed.
export function prose(text) {
  return String(text || '')
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/~~~[\s\S]*?(~~~|$)/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/<[^>\n]{1,200}>/g, ' ')
    .replace(/\]\([^)\s]*\)/g, ']')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, ' ')
    .replace(/(^|\s)(?:[A-Za-z]:)?[\\/]?(?:[\w.@~-]+[\\/])+[\w.@~-]*/g, ' ')
    .replace(/\b[\w-]+\.(?:ts|tsx|js|mjs|cjs|jsx|py|rb|go|rs|java|kt|cs|cpp|c|h|json|ya?ml|toml|md|txt|html|css|sh|ps1|sql|lock)\b/gi, ' ')
    .replace(/\b[0-9a-f]{7,40}\b/gi, ' ');
}

function fold(word) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\u0111/g, 'd');
}

// Detects the language of a text. Returns { lang, strong, weight, words }:
// lang is a code from NAMES or null, strong says the call is clear-cut, weight is the amount
// of prose (Latin letters plus weighted script characters) and words the Latin word count.
export function detect(text) {
  const clean = prose(text);
  const counts = { latin: 0 };
  for (const ch of clean) {
    const s = scriptOf(ch.codePointAt(0));
    if (s) counts[s] = (counts[s] || 0) + 1;
  }
  const kana = counts.kana || 0;
  const han = counts.han || 0;
  const scriptWeight = {};
  if (kana + han > 0) {
    // Japanese mixes kana into its kanji; Chinese has none.
    if (kana >= 0.08 * (kana + han) || kana >= 8) scriptWeight.ja = (kana + han) * WEIGHT;
    else scriptWeight.zh = han * WEIGHT;
  }
  for (const s of ['ko', 'ru', 'el', 'he', 'ar', 'th', 'hi']) if (counts[s]) scriptWeight[s] = counts[s] * WEIGHT;
  const nonLatin = Object.values(scriptWeight).reduce((a, b) => a + b, 0);
  const weight = counts.latin + nonLatin;
  const words = (clean.match(/[\p{L}']+/gu) || []).filter((w) => /^[\p{Script=Latin}']+$/u.test(w)).map(fold);

  if (nonLatin > 0 && nonLatin >= 0.4 * weight) {
    const [lang, w] = Object.entries(scriptWeight).sort((a, b) => b[1] - a[1])[0];
    return { lang, strong: w >= 0.6 * weight && w >= 30, weight, words: words.length };
  }
  if (words.length < 4) return { lang: null, strong: false, weight, words: words.length };
  // Vietnamese is told by its letters, not its words: stripped of accents its words collide with
  // French, Spanish and Portuguese. ă ơ ư đ and the tone-marked letters are all but unique to it.
  const viWords = (clean.normalize('NFC').match(/[\p{L}']+/gu) || []).filter((w) => /[ăơưđĂƠƯĐ\u1ea0-\u1ef9]/.test(w)).length;
  if (viWords / words.length >= 0.25) return { lang: 'vi', strong: words.length >= 8 && viWords / words.length >= 0.35, weight, words: words.length };
  const scores = Object.entries(WORD_SETS)
    .map(([lang, vocab]) => [lang, words.reduce((n, w) => n + (vocab.has(w) ? 1 : 0), 0) / words.length])
    .sort((a, b) => b[1] - a[1]);
  const [[best, top], [, second]] = scores;
  if (top < 0.08) return { lang: null, strong: false, weight, words: words.length };
  const strong = words.length >= 8 && top >= 0.14 && top >= 1.6 * second && nonLatin < 0.15 * weight;
  return { lang: best, strong, weight, words: words.length };
}

// The language code for a name or code a user typed, such as "Japanese", "ja" or "Deutsch";
// null for "auto", an empty value, or a language this plugin doesn't know.
const ALIASES = {
  japanese: 'ja', korean: 'ko', chinese: 'zh', mandarin: 'zh', russian: 'ru', ukrainian: 'ru', greek: 'el', hebrew: 'he',
  arabic: 'ar', persian: 'ar', farsi: 'ar', thai: 'th', hindi: 'hi', german: 'de', deutsch: 'de', french: 'fr',
  francais: 'fr', spanish: 'es', espanol: 'es', portuguese: 'pt', portugues: 'pt', italian: 'it', italiano: 'it',
  dutch: 'nl', nederlands: 'nl', polish: 'pl', polski: 'pl', turkish: 'tr', turkce: 'tr', swedish: 'sv', svenska: 'sv',
  english: 'en', vietnamese: 'vi', 'tieng viet': 'vi',
};
export function languageCode(value) {
  if (typeof value !== 'string') return null;
  const v = fold(value.trim());
  if (!v || v === 'auto' || v.includes('{')) return null;
  if (NAMES[v]) return v;
  return ALIASES[v] || null;
}
