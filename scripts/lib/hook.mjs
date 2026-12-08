// What language-keeper does on each hook event. It works out the language the user writes in
// (or the one chosen in the plugin's reply_language option), then:
// - after a tool returns a lot of text in another language, the drift's usual trigger, it adds
//   a one-line reminder to keep writing to the user in their language;
// - when Claude's final reply comes out in another language, it asks Claude to write that
//   reply again in the user's language.
// It only acts for users who write in a language other than English, and skips a turn whose
// last message asks for English or for a translation.

import { NAMES, detect, languageCode } from './detect.mjs';
import { userMessages } from './transcript.mjs';

const OUTPUT_MIN_WORDS = 60;
const OUTPUT_MAX_CHARS = 40000;

// Words that ask for English or for a translation, in the languages this plugin knows.
// Non-ASCII words are built from code points so this file stays plain ASCII.
const cp = (...codes) => String.fromCodePoint(...codes);
const ASKS_FOR_ENGLISH = [
  'english', 'englisch', 'anglais', 'ingles', 'inglese', 'engels', 'angielsk', 'ingilizce', 'engelska',
  'translat', 'bersetz', 'tradu', 'vertaal', 'przetlum', 'cevir', 'oversatt',
  'tieng anh', 'dich sang', 'dich ra', 'dich giup', 'hay dich', 'phien dich',
  cp(0x82f1, 0x8a9e), cp(0x82f1, 0x6587), cp(0x82f1, 0x8bed), cp(0x7ffb, 0x8a33), cp(0x7ffb, 0x8bd1),
  cp(0xc601, 0xc5b4), cp(0xbc88, 0xc5ed),
  cp(0x0430, 0x043d, 0x0433, 0x043b, 0x0438, 0x0439, 0x0441, 0x043a), cp(0x043f, 0x0435, 0x0440, 0x0435, 0x0432, 0x0435, 0x0434),
  cp(0x05d0, 0x05e0, 0x05d2, 0x05dc, 0x05d9, 0x05ea), cp(0x05ea, 0x05e8, 0x05d2, 0x05dd),
];

function asksForEnglish(message) {
  const folded = String(message || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return ASKS_FOR_ENGLISH.some((w) => folded.includes(w));
}

// The options the hook was started with: --language=<name or code>.
export function settings(argv = []) {
  const arg = argv.find((a) => a.startsWith('--language='));
  return { language: languageCode(arg ? arg.slice('--language='.length) : '') };
}

// The user's language: the configured one, or the one the user's recent messages are written
// in. Returns { lang, last } where last is the user's latest message, or null when unknown.
export function userLanguage(input, config) {
  const messages = userMessages(input.transcript_path);
  const last = messages.length ? messages[messages.length - 1] : '';
  if (config.language) return { lang: config.language, last };
  for (let i = messages.length - 1; i >= 0; i--) {
    const d = detect(messages[i]);
    if (d.lang && d.weight >= 25 && (d.strong || d.lang !== 'en')) return { lang: d.lang, last };
  }
  const joined = detect(messages.slice(-8).join('\n'));
  return { lang: joined.lang && joined.strong ? joined.lang : null, last };
}

const LATIN = new Set(['en', 'de', 'fr', 'es', 'pt', 'it', 'nl', 'pl', 'tr', 'sv', 'vi']);

// The language a detected text is clearly in when that isn't `target`, or null. Between two
// Latin-script languages only English counts, so close neighbours such as Spanish and
// Portuguese are never confused, and a kanji-only stretch of Japanese isn't taken for Chinese.
export function wrongLanguage(d, target, minWeight) {
  if (!d.lang || !d.strong || d.lang === target || d.weight < minWeight) return null;
  if (LATIN.has(target) && d.lang !== 'en') return null;
  if (target === 'ja' && d.lang === 'zh') return null;
  return d.lang;
}

function name(code) {
  return NAMES[code] || code;
}

function toolText(response) {
  if (typeof response === 'string') return response.slice(0, OUTPUT_MAX_CHARS);
  const parts = [];
  let total = 0;
  const walk = (v, depth) => {
    if (total > OUTPUT_MAX_CHARS || depth > 6 || v === null || v === undefined) return;
    if (typeof v === 'string') {
      if (v.length > 20) {
        parts.push(v);
        total += v.length;
      }
    } else if (Array.isArray(v)) {
      for (const x of v) walk(x, depth + 1);
    } else if (typeof v === 'object') {
      for (const x of Object.values(v)) walk(x, depth + 1);
    }
  };
  walk(response, 0);
  return parts.join('\n').slice(0, OUTPUT_MAX_CHARS);
}

// PostToolUse: a reminder after a tool returns a lot of text in another language.
export function handlePostToolUse(input, config) {
  if (input.agent_id) return null;
  const d = detect(toolText(input.tool_response));
  if (!d.lang || !d.strong || (d.words < OUTPUT_MIN_WORDS && d.weight < OUTPUT_MIN_WORDS * 5)) return null;
  const user = userLanguage(input, config);
  if (!user.lang || user.lang === 'en' || asksForEnglish(user.last)) return null;
  const wrong = wrongLanguage(d, user.lang, 0);
  if (!wrong) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: 'language-keeper: that output is in ' + name(wrong) + '. Keep writing to the user in ' + name(user.lang) + ', short progress notes included.',
    },
  };
}

// Stop: when the final reply came out in another language, ask for it again in the user's.
export function handleStop(input, config) {
  if (input.stop_hook_active) return null;
  const reply = typeof input.last_assistant_message === 'string' ? input.last_assistant_message : '';
  if (!reply.trim()) return null;
  const user = userLanguage(input, config);
  if (!user.lang || user.lang === 'en' || asksForEnglish(user.last)) return null;
  const wrong = wrongLanguage(detect(reply), user.lang, 40);
  if (!wrong) return null;
  return {
    hookSpecificOutput: {
      hookEventName: 'Stop',
      additionalContext: 'language-keeper: your last reply was in ' + name(wrong) + ', but this user writes to you in ' + name(user.lang) +
        '. Write that reply again in ' + name(user.lang) + ', keeping code, commands, file names and quoted output as they are.',
    },
  };
}

export function handle(input, config = settings()) {
  if (!input || typeof input !== 'object') return null;
  if (input.hook_event_name === 'PostToolUse') return handlePostToolUse(input, config);
  if (input.hook_event_name === 'Stop') return handleStop(input, config);
  return null;
}
