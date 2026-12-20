import {chromium} from '@playwright/test';
import QRCode from 'qrcode';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'chrome'});
const page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
await page.goto('http://127.0.0.1:5175/#jobs');
await page.getByRole('button',{name:'New job',exact:true}).click();
assert.equal(await page.getByLabel('Job paper',{exact:true}).isVisible(),false);
await page.getByLabel('Job title',{exact:true}).fill('Camera test');
await page.getByLabel('Job customer',{exact:true}).fill('Camera QA');
await page.getByLabel('Job operator',{exact:true}).fill('QA');
await page.getByRole('button',{name:'Save job card',exact:true}).click();
await page.getByRole('heading',{name:'Camera test',exact:true}).waitFor();
const id=page.url().split('/').at(-1);
await page.getByLabel('Scan job code',{exact:true}).fill('1');
await page.getByRole('button',{name:'Open job',exact:true}).click();
assert.equal(page.url().split('/').at(-1),id);
const qr=await QRCode.toDataURL('PRINTFLOW:JOB:'+id,{width:480,margin:5});
await page.evaluate(async image=>{
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=640;
 const ctx=canvas.getContext('2d');const img=new Image();img.src=image;await img.decode();
 ctx.fillStyle='white';ctx.fillRect(0,0,640,640);ctx.drawImage(img,80,80,480,480);
 window.qaStreams=[];
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async constraints=>{
  if(constraints.audio!==false)throw Error('Microphone requested');
  const stream=canvas.captureStream(10);const pulse=setInterval(()=>{ctx.drawImage(img,80,80,480,480);if(stream.getTracks().every(t=>t.readyState==='ended'))clearInterval(pulse);},100);window.qaStreams.push(stream);return stream;
 },configurable:true});
},qr);
await page.getByRole('button',{name:'Webcam scan',exact:true}).click();
await page.getByRole('button',{name:'Start camera',exact:true}).click();
await page.getByRole('dialog',{name:'Scan job with webcam'}).waitFor({state:'hidden'});
assert.equal(await page.evaluate(()=>window.qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))),true);
await page.getByRole('button',{name:'Webcam scan',exact:true}).click();
await page.getByRole('button',{name:'Close webcam scanner',exact:true}).click();
await page.setViewportSize({width:390,height:844});
await page.getByRole('button',{name:'New job',exact:true}).click();
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await page.screenshot({path:'artifacts/job-simple-form-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);
console.log('PASS: short job number, simplified form, webcam QR decode, stopped tracks, close, mobile layout');
}finally{await browser.close();}
