import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,channel:'chrome'}),page=await browser.newPage({viewport:{width:1550,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
await page.goto('http://127.0.0.1:5175/#reports');
await page.getByRole('heading',{name:'Your studio, in perspective.',exact:true}).waitFor();
await page.locator('.reports-empty').filter({hasText:'No received payments in this date range.'}).waitFor();
await page.evaluate(async()=>{
 const {businessCommand:run}=await import('/src/features/business/storage.ts');
 let s=await run({op:'saveDocument',payload:{type:'Invoice',customer:'=QA Client',contact:'',date:'2026-12-01',validUntil:'2026-12-31',notes:'',lines:[{description:'Cards',quantity:10,unitCents:10000}],discountCents:0}});
 await run({op:'payment',payload:{id:s.documents[0].id,cents:25000,date:'2026-12-20',method:'Bank',reference:'Advance'}});
 await run({op:'saveJob',payload:{title:'Report job',customer:'Report QA',contact:'',dueDate:'2026-12-20',specs:{paper:'',size:'',finishing:'',notes:''},lines:[{description:'Cards',quantity:1,unitCents:1000}],discountCents:0,operator:'QA'}});
});
await page.getByLabel('Report start date').fill('2026-12-01');await page.getByLabel('Report end date').fill('2026-12-31');
await page.waitForFunction(()=>document.querySelector('.reports-metrics')?.textContent.includes('750.00'));
assert.match(await page.locator('.reports-metrics').innerText(),/250\.00/);
await page.getByRole('navigation',{name:'Report types'}).getByRole('button',{name:'Payments',exact:true}).click();
await page.getByRole('cell',{name:'Advance',exact:true}).waitFor();
const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export Payments CSV',exact:true}).click();const download=await pending;await download.saveAs('artifacts/reports-payments.csv');
const csv=readFileSync('artifacts/reports-payments.csv','utf8');assert.ok(csv.includes("'=QA Client"));assert.ok(csv.includes('"250"'));
await page.getByRole('navigation',{name:'Report types'}).getByRole('button',{name:'Jobs',exact:true}).click();await page.getByRole('cell',{name:'Report job',exact:true}).waitFor();
await page.getByRole('navigation',{name:'Report types'}).getByRole('button',{name:'Overview',exact:true}).click();await page.screenshot({path:'artifacts/reports-overview.png',fullPage:true});
await page.getByLabel('Report start date').fill('2027-01-01');await page.getByRole('alert').filter({hasText:'Choose a valid date range'}).waitFor();assert.equal(await page.getByRole('button',{name:'Export Overview CSV',exact:true}).isDisabled(),true);
await page.getByLabel('Report start date').fill('2026-12-01');await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:'artifacts/reports-mobile.png',fullPage:true});
await page.reload();await page.getByRole('navigation',{name:'Report types'}).getByRole('button',{name:'Documents',exact:true}).click();await page.getByRole('cell',{name:'=QA Client',exact:true}).waitFor();assert.deepEqual(errors,[]);
console.log('PASS: reports saved financial records, current balances, jobs, safe CSV export, invalid range, empty state, reload and mobile');
}finally{await browser.close();}

