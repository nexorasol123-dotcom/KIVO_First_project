import {describe,it,expect} from 'vitest';
import {emptyBusiness,type BusinessDocument} from '../../../electron/business-domain.mjs';
import {buildReport,reportCsv} from './reportData';
function doc(changes:Partial<BusinessDocument>={}):BusinessDocument{return {id:'one',number:'INV-00001',type:'Invoice',status:'Issued',customer:'Test',contact:'',date:'2026-12-01',validUntil:'2026-12-31',notes:'',lines:[{description:'Cards',quantity:2,unitCents:5000}],discountCents:1000,payments:[],createdAt:'2026-12-01T00:00:00Z',...changes};}
describe('business reporting',()=>{
 it('uses payment dates for collections and current balances for period invoices',()=>{
  const s=emptyBusiness();s.documents=[doc({payments:[{id:'p',cents:3000,date:'2027-01-01',method:'Card',reference:''}]}),doc({id:'old',date:'2026-11-01',payments:[{id:'o',cents:2000,date:'2026-12-01',method:'Bank',reference:''}]})];
  const r=buildReport(s,'2026-12-01','2026-12-31','2026-12-20');
  expect(r.collected).toBe(2000);expect(r.invoiced).toBe(9000);expect(r.outstanding).toBe(6000);expect(r.methods.find(m=>m.method==='Bank')?.cents).toBe(2000);expect(r.daily).toEqual([{date:'2026-12-01',cents:2000}]);
 });
 it('includes both date endpoints and excludes drafts/cancellations from financial totals',()=>{
  const s=emptyBusiness();s.documents=[doc({status:'Draft'}),doc({id:'cancel',status:'Cancelled'}),doc({id:'quote',type:'Quotation'}),doc({id:'last',date:'2026-12-31',payments:[{id:'p',cents:1000,date:'2026-12-31',method:'Cash',reference:''}]})];
  const r=buildReport(s,'2026-12-01','2026-12-31','2026-12-20');
  expect(r.documents).toHaveLength(4);expect(r.invoiced).toBe(9000);expect(r.quotationValue).toBe(9000);expect(r.collected).toBe(1000);expect(r.outstanding).toBe(8000);
 });
 it('rejects invalid ranges and handles empty legacy state',()=>{
  const s=emptyBusiness();for(const range of [['2026-12-31','2026-12-01'],['','2026-12-01'],['2026-02-30','2026-12-01']])expect(()=>buildReport(s,range[0],range[1],'2026-12-20')).toThrow();
  expect(buildReport(s,'2026-12-01','2026-12-31','2026-12-20').collected).toBe(0);
 });
 it('escapes CSV text and prevents spreadsheet formulas in customer fields',()=>{
  const csv=reportCsv([['=HYPERLINK("bad")','a,b','x\ny',100],['  @SUM(1)',-2]]);
  expect(csv).toContain('"\'=HYPERLINK(""bad"")"');expect(csv).toContain('"a,b"');expect(csv).toContain('"\'  @SUM(1)"');expect(csv).toContain('"-2"');
 });
});
