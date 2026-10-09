# language-keeper plugin privacy policy

Last updated: October 9, 2026

The language-keeper plugin for Claude Code collects no data. It has no servers, no accounts, no
analytics and no telemetry, and it never connects to the network.

## What the plugin accesses

After each tool call, Claude Code passes the plugin the call's output; when Claude finishes a
reply, it passes the text of that reply. The plugin reads that text to tell which language it is
in. It also reads the end of the session's transcript, which Claude Code keeps on your computer,
to find your recent messages and the language they are written in. It reads no other files.

## What happens to that data

The plugin either says nothing or returns a one-line message to Claude: a reminder to keep
writing in your language, or a request to write a reply again in your language. The message names
languages only and quotes none of your text. The plugin writes nothing to disk and keeps no logs,
caches or copies.

Its messages become part of your conversation with Claude, like any other hook output. How
Anthropic handles your conversations is covered by Anthropic's own privacy policy, not this one.

## Retention

None. Nothing outlives the hook call that read it.

## Changes and contact

Changes to this policy are made in this file and recorded in the repository's history. Questions
go to [github.com/derekwden-droid/language-keeper/issues](https://github.com/derekwden-droid/language-keeper/issues).
