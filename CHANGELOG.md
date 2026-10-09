# Changelog

## 1.0.0 - 2026-10-09

- PostToolUse hook: after a tool returns a lot of text in another language, reminds Claude to keep
  writing to the user in their language.
- Stop hook: when Claude's final reply comes out in English (or another script) for a user who
  writes in another language, asks Claude to write it again in the user's language. Never asks
  twice in a row.
- Detects 19 languages: by script for Japanese, Korean, Chinese, Cyrillic, Greek, Hebrew, Arabic,
  Thai and Hindi, and by common words for English, German, French, Spanish, Portuguese, Italian,
  Dutch, Polish, Turkish and Swedish. Ignores code, paths, links and commit ids.
- Finds the user's language from their recent messages, or from the `reply_language` option.
- Does nothing for English-writing users, and nothing on a turn that asks for English or for a
  translation.
