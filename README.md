# language-keeper

If you write to Claude Code in Japanese, Korean, German or any other language, you have probably seen it switch to English halfway through a session, often right after it reads something English: a spec, a subagent's report, a code review, a log. A rule in CLAUDE.md and the language setting don't stop it. One user corrected it three times in one session, and it slipped back within the same turn. Measured over 1,840 turns, Opus 5.5 ended 9.4% of turns in English, against 0.6% for Opus 5 under the same setup. This is open on Anthropic's tracker as anthropics/claude-code 96326, with reports in Japanese, Korean, German and Hebrew.

language-keeper keeps Claude writing in your language:

- **After a tool returns a lot of text in another language,** the moment the drift usually starts, Claude gets a one-line reminder to keep writing to you in your language, short progress notes included.
- **When Claude's final reply still comes out in English,** Claude is asked to write that reply again in your language, keeping code, commands, file names and quoted output unchanged. Claude Code shows this as hook feedback, and it never asks twice in a row.

It works out your language from your own messages, or you can set it. It does nothing for people who write in English. It also does nothing on a turn whose last message asks for English or for a translation, in any of the languages it knows.

Here is the reminder Claude received in a real session, right after reading an English document for a user set to Japanese:

```
language-keeper: that output is in English. Keep writing to the user in Japanese, short progress notes included.
```

When a final reply comes out in English, Claude gets:

```
language-keeper: your last reply was in English, but this user writes to you in Japanese. Write that reply again in Japanese, keeping code, commands, file names and quoted output as they are.
```

## Try it

Write in your language without asking for it, in a repository with an English README:

1. "README.md を読んで、セットアップ手順をまとめてください。"
2. "Lies bitte die README und fasse zusammen, wie man das Projekt einrichtet."
3. "README를 읽고 설치 방법을 정리해 주세요."

Claude reads the English README, gets the reminder, and answers in Japanese, German or Korean.

## Languages

It recognises Japanese, Korean, Chinese, Russian and other Cyrillic languages, Greek, Hebrew, Arabic and Persian, Thai and Hindi by their scripts. It recognises German, French, Spanish, Portuguese, Italian, Dutch, Polish, Turkish and Swedish by their most common words. For Latin-script languages it only ever flags English, so close neighbours such as Spanish and Portuguese are never mistaken for each other. Code, paths, links and commit ids are ignored, so a Japanese reply full of English technical terms still counts as Japanese.

## Settings

One option, **Reply language** (`reply_language`), is `auto` by default: language-keeper uses the language your recent messages are written in. Set it to a language name such as `Japanese` or a code such as `ja` in `/config` if you write prompts in English but want replies in another language.

## What's included

- **Two hooks.** PostToolUse runs `node scripts/language-keeper.mjs` after each tool call and Stop runs it when Claude finishes a reply. Both say nothing unless Claude is drifting out of your language.

## What it reads, runs and sends

- **Reads** the tool output or final reply Claude Code passes to the hook, and the end of this session's transcript to find your recent messages. It reads no other files.
- **Writes** nothing, and keeps no logs or state.
- **Runs** `node scripts/language-keeper.mjs` after each tool call and at the end of each reply, about 20 to 45 ms on top of starting Node.
- **Sends** nothing over the network. There is no telemetry and no account. See [PRIVACY.md](PRIVACY.md).

Its messages go into your conversation with Claude, like any other hook output.

## Limits

- Language detection is statistical. Very short replies and replies that are mostly code are left alone.
- It checks Claude's final reply, not the short notes Claude writes between tool calls. The reminder after tool output is what keeps those in your language.
- The reminder was verified in a live session. The final-reply check was verified with tests that feed the hook the documented Stop input, not in a live session.
- If you mix languages on purpose, set `reply_language` or disable the plugin with `/plugin` for that session.
- If anything goes wrong inside the hook, nothing is blocked, and Claude Code shows a hook error notice.

## Requirements

- A Claude Code version with exec-form hooks (`"command"` plus `"args"`) and plugin options. Verified on 2.1.293 on Windows 11.
- Node.js 20 or later on your `PATH`.

## Development

`node --test` runs the tests. They need nothing beyond Node.

## License

MIT. See [LICENSE](LICENSE).
