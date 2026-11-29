import {readFileSync} from 'node:fs';

const workspaceFiles = [
  'index.html','workspace.css','workspace.mjs','design.css','dashboard.css','theme.mjs','dashboard-today.mjs','command.html','command.css','command-ui.mjs',
  'fullcalendar/index.global.min.js','fullcalendar/LICENSE.txt',
  'lucide/LICENSE','lucide/archive.svg','lucide/chart-no-axes-combined.svg',
  'lucide/clipboard-check.svg','lucide/printer.svg','lucide/user-round.svg'
];
const domainFiles = ['calendar.mjs','command-center.mjs','command-context.mjs','organization.mjs','command-import.mjs','education-store.mjs','report-draft.mjs','growth.mjs','domain.mjs','student-memory.mjs'];
const types = {html:'text/html',css:'text/css',mjs:'text/javascript',js:'text/javascript',svg:'image/svg+xml'};
export const educationAssets = new Map([...workspaceFiles,...domainFiles].map(name => {
  const extension = name.split('.').at(-1);
  const path = workspaceFiles.includes(name) ? './education/' : './';
  return [name,{
    type:(types[extension] ?? 'text/plain') + '; charset=utf-8',
    content:readFileSync(new URL(path + name,import.meta.url))
  }];
}));
