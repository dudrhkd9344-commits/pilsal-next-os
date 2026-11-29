import {readFileSync} from 'node:fs';

const names = ['index.html','workspace.css','workspace.mjs','education-store.mjs','report-draft.mjs','growth.mjs','domain.mjs','student-memory.mjs'];
const types = {html:'text/html',css:'text/css',mjs:'text/javascript'};
export const educationAssets = new Map(names.map(name => {
  const extension = name.split('.').at(-1);
  const path = names.indexOf(name) < 3 ? './education/' : './';
  return [name,{ type:types[extension] + '; charset=utf-8', content:readFileSync(new URL(path + name,import.meta.url)) }];
}));
