// Offline seed source inspection, heuristic only. Never executes seed scripts.
'use strict';const fs=require('node:fs');const path=require('node:path');
for(const name of ['lessons.ts','quizzes.ts']) {
 const file=path.resolve(__dirname,'../../prisma/seed',name);
 if(!fs.existsSync(file)) throw new Error('Missing '+file);
 const s=fs.readFileSync(file,'utf8');
 const terms=['contentJson','content','summary','thumbnail','difficulty','estimatedTime','question','answer','upsert'];
 const counts=Object.fromEntries(terms.map(t=>[t,(s.match(new RegExp('\\b'+t+'\\b','g'))||[]).length]));
 console.log(name,JSON.stringify(counts));
}
console.log('NOTE: term counts are heuristic; no seed executed or data mutated.');
