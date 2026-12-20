import {_electron as electron} from '@playwright/test';
import {resolve} from 'node:path';
import {rmSync} from 'node:fs';
import assert from 'node:assert/strict';
const app=await electron.launch({args:[resolve('apps/desktop'),'--use-fake-device-for-media-stream'],env:{...process.env,PRINTFLOW_SMOKE_TEST:'1'}});
let directory;
try{
 directory=await app.evaluate(({app})=>app.getPath('userData'));
 const page=await app.firstWindow();await page.evaluate(()=>location.hash='#jobs');
 await page.getByRole('button',{name:'Webcam scan',exact:true}).click();
 await page.getByRole('button',{name:'Start camera',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('video')?.srcObject?.active===true,{},{timeout:15000});
 const info=await page.evaluate(()=>{window.qaStream=document.querySelector('video').srcObject;return {video:window.qaStream.getVideoTracks().length,audio:window.qaStream.getAudioTracks().length};});
 assert.deepEqual(info,{video:1,audio:0});
 await page.getByRole('button',{name:'Stop camera',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.qaStream.getTracks().every(t=>t.readyState==='ended')),true);
 console.log('PASS: Electron native fake camera permission, video only, stop releases stream');
}finally{await app.close();if(directory?.includes('printflow-smoke'))rmSync(directory,{recursive:true,force:true});}
