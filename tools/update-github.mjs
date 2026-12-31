// GitHubの活動を調べて github.js に書く。使い方: GH_TOKEN=… node tools/update-github.mjs
import { writeFileSync } from 'node:fs';

const query = `{ user(login: "abesandao") { contributionsCollection {
  totalCommitContributions contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`;
const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
});
const result = await response.json();
if (!response.ok || result.errors) throw new Error(JSON.stringify(result));

const { totalCommitContributions, contributionCalendar } = result.data.user.contributionsCollection;
const days = contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount]));
const data = { commits: totalCommitContributions, updated: days.at(-1)[0], days };
writeFileSync(new URL('../github.js', import.meta.url), `window.GITHUB = ${JSON.stringify(data)};\n`);
console.log(`コミット${data.commits}回、${data.updated}まで`);
