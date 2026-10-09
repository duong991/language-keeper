// The user's own recent messages, read from the end of the session transcript. Tool results,
// command output, notifications and other rows Claude Code writes as "user" rows are skipped.

import fs from 'node:fs';

const TAIL_BYTES = 768 * 1024;

function readTail(file) {
  try {
    const size = fs.statSync(file).size;
    const length = Math.min(size, TAIL_BYTES);
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(length);
      fs.readSync(fd, buf, 0, length, size - length);
      const text = buf.toString('utf8');
      return length < size ? text.slice(text.indexOf('\n') + 1) : text;
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return '';
  }
}

function promptText(row) {
  if (!row || row.type !== 'user' || row.isMeta || row.isCompactSummary || row.isSidechain || row.toolUseResult) return null;
  const content = row.message && row.message.content;
  let text = null;
  if (typeof content === 'string') text = content;
  else if (Array.isArray(content) && !content.some((b) => b && b.type === 'tool_result')) {
    text = content.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
  }
  if (!text) return null;
  const trimmed = text.trim();
  if (trimmed === '' || trimmed.startsWith('<') || trimmed.startsWith('[Request interrupted') || trimmed.startsWith('Caveat:')) return null;
  return trimmed;
}

// The user's messages in the transcript, newest last, at most `limit` of them.
export function userMessages(file, limit = 20) {
  if (typeof file !== 'string' || !file) return [];
  const out = [];
  for (const line of readTail(file).split('\n')) {
    if (!line.includes('"user"')) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const text = promptText(row);
    if (text) out.push(text);
  }
  return out.slice(-limit);
}
