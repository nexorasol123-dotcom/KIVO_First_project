import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'chrome'}),page=await browser.newPage({viewport:{width:1550,height:1050}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:5175/#settings');
 await page.getByRole('heading',{name:'Studio profile',exact:true}).waitFor();
 await page.getByLabel('Studio / business name',{exact:true}).fill('Settings QA Studio');
 await page.getByLabel('Default operator name',{exact:true}).fill('Settings QA');
 await page.getByLabel('Contact number',{exact:true}).fill('0771234567');
 await page.getByLabel('Business email',{exact:true}).fill('qa@example.lk');
 await page.getByLabel('Studio address',{exact:true}).fill('Colombo');
 await page.getByRole('button',{name:'Save studio details',exact:true}).click();
 await page.getByText('Your studio details are up to date.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Ocean',exact:true}).click();
 await page.getByRole('button',{name:'Dark',exact:true}).click();
 await page.locator('.settings-centre').getByLabel('Interface animations',{exact:false}).uncheck();
 await page.reload();
 await page.getByLabel('Studio / business name',{exact:true}).waitFor();
 assert.equal(await page.getByLabel('Studio / business name',{exact:true}).inputValue(),'Settings QA Studio');
 assert.equal(await page.getByRole('button',{name:'Ocean',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await page.getByRole('button',{name:'Dark',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.settings-centre').getByLabel('Interface animations',{exact:false}).isChecked(),false);
 const state=await page.evaluate(async()=>{const m=await import('/src/features/business/storage.ts');return m.readBusiness();});
 assert.equal(state.profile.operator,'Settings QA');assert.equal(state.profile.phone,'0771234567');
 await page.screenshot({path:'artifacts/settings-desktop-dark.png',fullPage:true});
 await page.getByRole('button',{name:'Light',exact:true}).click();
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:'artifacts/settings-mobile.png',fullPage:true});
 await page.getByRole('link',{name:/Open Backup & Restore/}).click();
 assert.equal(new URL(page.url()).hash,'#backup');
 assert.deepEqual(errors,[]);
 console.log('PASS: settings route, saved shared profile, reload persistence, palette/dark/motion, backup link and mobile layout');
}finally{await browser.close();}

