import {describe,expect,it} from 'vitest';
import {normalizeJobNumber} from './jobLookup';
describe('typed job numbers',()=>{
 it('accepts short numbers and full printed numbers',()=>{
  for(const input of ['1','00001','JOB-00001','job 1',' job-1 ']) expect(normalizeJobNumber(input)).toBe('JOB-00001');
  expect(normalizeJobNumber('100000')).toBe('JOB-100000');
 });
 it('does not treat URLs, partial matches or decimals as job numbers',()=>{
  for(const input of ['','https://example.com/1','1.2','other-1','-1']) expect(normalizeJobNumber(input)).toBe('');
 });
});
