// Prints the invite rows for Neon: one per gift, by the same hash the gift link uses. No code or name is printed or needed.
//   node tools/invites.mjs   then paste the output into the Neon SQL editor
import { readFileSync } from 'node:fs';
const ids = JSON.parse(readFileSync(new URL('../public/gifts.json', import.meta.url))).map(g => g.id);
console.log(`insert into invites (code_hash) values ${ids.map(i => `('${i}')`).join(', ')} on conflict do nothing;`);
