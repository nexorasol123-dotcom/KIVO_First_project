import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
const {createJobCameraPolicy}=createRequire(import.meta.url)('./job-camera-policy.cjs');
describe('job camera permission scope',()=>{
 it('requires explicit temporary video-only permission on the local main frame',()=>{
  let time=100,url='file:///app/index.html#jobs';
  const contents={id:1,isDestroyed:()=>false,getURL:()=>url};
  const p=createJobCameraPolicy('file:///app/index.html',()=>time);
  const details={isMainFrame:true,requestingUrl:url,mediaType:'video',mediaTypes:['video']};
  expect(p.check(contents,'media',details)).toBe(false);
  p.arm(contents);expect(p.check(contents,'media',details)).toBe(true);
  expect(p.request(contents,'media',details)).toBe(true);
  expect(p.request(contents,'media',{...details,mediaTypes:['audio','video']})).toBe(false);
  expect(p.check(contents,'media',{...details,mediaType:'audio'})).toBe(false);
  expect(p.check(contents,'media',{...details,isMainFrame:false})).toBe(false);
  expect(p.check(contents,'media',{...details,requestingUrl:'https://example.com'})).toBe(false);
  time+=60001;expect(p.check(contents,'media',details)).toBe(false);
  p.arm(contents);p.revoke(contents);expect(p.check(contents,'media',details)).toBe(false);
  url='file:///app/index.html#dashboard';expect(()=>p.arm(contents)).toThrow();
 });
});
