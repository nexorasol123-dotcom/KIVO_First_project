import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const require=createRequire(import.meta.url),{saveChequePdf}=require('./cheque-save.cjs');
describe('local cheque PDF save',()=>{
 it('saves exact PDF bytes only to the user-selected dialog path',async()=>{const dir=await mkdtemp(path.join(tmpdir(),'printflow-cheque-save-'));try{const file=path.join(dir,'selected.pdf'),bytes=Array.from(Buffer.from('%PDF-1.7\nQA test'));let suggested='';const dialog={showSaveDialog:async(options:{defaultPath:string})=>{suggested=options.defaultPath;return {canceled:false,filePath:file};}};expect(await saveChequePdf(dialog,null,{bytes,name:'cheque-000123.pdf'})).toEqual({saved:true});expect(suggested).toBe('cheque-000123.pdf');expect(Array.from(await readFile(file))).toEqual(bytes);}finally{await rm(dir,{recursive:true,force:true});}});
 it('returns cancellation without writing and rejects malformed PDF or path names',async()=>{const dialog={showSaveDialog:async()=>({canceled:true})},bytes=Array.from(Buffer.from('%PDF-1.7'));expect(await saveChequePdf(dialog,null,{bytes,name:'cheque-test.pdf'})).toEqual({saved:false});await expect(saveChequePdf(dialog,null,{bytes,name:'../other.pdf'})).rejects.toThrow();await expect(saveChequePdf(dialog,null,{bytes:[1,2,3,4,5],name:'cheque-test.pdf'})).rejects.toThrow(/header/);});
});
