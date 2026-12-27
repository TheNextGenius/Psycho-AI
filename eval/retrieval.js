import { embed } from '@ternlight/base';
import { indexDocument } from '../public/search.js';
import { passages, questions } from './fixtures.js';

const document = passages.join('\n\n');
const report = {};
for (const [mode, encoder] of [['Keyword', undefined], ['Hybrid', embed]]) {
  const search = indexDocument(document, encoder);
  let top1 = 0, top3 = 0, abstained = 0, answered = 0, missing = 0;
  for (const [question, expected] of questions) {
    const hits = search(question);
    if (expected === null) {
      missing++;
      if (!hits.length) abstained++;
    } else {
      answered++;
      const rank = hits.findIndex(hit => hit.body.includes(passages[expected]));
      if (rank === 0) top1++;
      if (rank >= 0) top3++;
      if (rank !== 0) console.log(mode, question, rank < 0 ? 'missed' : 'rank ' + (rank + 1));
    }
  }
  report[mode] = { top1, top3, abstained, answered, missing };
}
console.table(report);
if (report.Hybrid.top3 < report.Keyword.top3 || report.Hybrid.abstained < report.Keyword.abstained) {
  process.exitCode = 1;
}
