// Entry for make.fun's "Boost make.fun's newest posts on X" bounty.
//
// The entry is the posts themselves. This program hands the gate their
// addresses: it reads POSTS.json from the repository root, checks the list,
// and copies the file to the gate's output directory.
//
// Node 22, standard library only. No network, no wall clock, no file read
// outside the repository, so two runs write the same bytes.

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const MAX_POSTS = 4;

// https://x.com/<handle>/status/<id>, the same on twitter.com, with an optional
// www. or mobile. prefix. A query or fragment after the address is read past.
const POST_URL =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/(\d{1,25})\/?(?:[?#].*)?$/;

function fail(reason: string): never {
  console.error(`POSTS.json rejected: ${reason}`);
  process.exit(1);
}

// The value named by BOT_DIR is a path, never code: nothing is evaluated,
// imported or run from it.
mkdirSync(OUTPUT_DIR, { recursive: true });

let raw: string;
try {
  raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`cannot read POSTS.json from ${BOT_DIR}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch (err) {
  fail(`not JSON: ${(err as Error).message}`);
}

if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
  fail('not a JSON object: the file must be {"posts": [...]}');
}

const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts)) {
  fail('posts is not a list');
}
if (posts.length < 1 || posts.length > MAX_POSTS) {
  fail(`posts holds ${posts.length} items, wanted 1 to ${MAX_POSTS}`);
}

// One entry per post id: the same post written with a query string, a
// fragment, a www. prefix or the twitter.com host is still the same post and
// would name it twice.
const ids = new Set<string>();
for (const [i, value] of posts.entries()) {
  if (typeof value !== 'string') {
    fail(`posts[${i}] is not a string`);
  }
  const match = POST_URL.exec(value);
  if (!match) {
    fail(`posts[${i}] is not an X post address: ${value}`);
  }
  const id = match[1];
  if (ids.has(id)) {
    fail(`posts[${i}] names post ${id} a second time`);
  }
  ids.add(id);
}

console.error(`posts accepted: ${ids.size} unique, ${posts.length} listed`);

try {
  copyFileSync(join(BOT_DIR, 'POSTS.json'), join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  fail(`cannot copy POSTS.json to ${OUTPUT_DIR}: ${(err as Error).message}`);
}
