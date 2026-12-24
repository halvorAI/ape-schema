// Checks your own event files: `npm run validate -- path/to/event.json [more.json]`.
// Prints `valid`, or the rule each event broke (`schema` or `pan`) and why. Exits 1 if any event
// is not valid, 2 if a file cannot be read or no file is given.
import { readFileSync } from 'node:fs';
import { verdict } from './verdict.mjs';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: npm run validate -- path/to/event.json [more.json]');
  process.exit(2);
}

let exitCode = 0;
for (const file of files) {
  let event;
  try {
    event = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    console.error(`${file}: cannot read (${err.message})`);
    exitCode = 2;
    continue;
  }
  if (event === null || typeof event !== 'object' || Array.isArray(event)) {
    console.error(`${file}: schema (expected one event object)`);
    exitCode ||= 1;
    continue;
  }
  const v = verdict(event);
  if (v.result === 'valid') console.log(`${file}: valid`);
  else {
    console.error(`${file}: ${v.result} (${v.why})`);
    exitCode ||= 1;
  }
}
process.exitCode = exitCode;
