import { createServer } from 'vite';
const srv = await (await createServer({ server: { port: Number(process.env.PORT ?? 5210) } })).listen();
import { chromium } from 'playwright-core';
const b = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const id of process.argv.slice(2)) for (let v=0;v<6;v++){const p=await b.newPage({viewport:{width:800,height:500}});p.on('pageerror',e=>console.log(e.message));await p.goto(`http://localhost:${process.env.PORT ?? 5210}/scripts/sheet.html?id=${id}&v=${v}`);await p.waitForTimeout(2000);console.log(id,v,await p.evaluate('window.I'));await p.screenshot({path:`shots/rv-${id}-${v}.png`});await p.close();}
await b.close(); await srv.close();
