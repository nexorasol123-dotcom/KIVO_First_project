const fs = require('node:fs/promises');
exports.saveChequePdf = async function(dialog,parent,request){
 if(!request||!Array.isArray(request.bytes)||request.bytes.length<5||request.bytes.length>6000000||!request.bytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255)||typeof request.name!=='string'||!/^cheque-[a-zA-Z0-9_-]{1,70}\.pdf$/.test(request.name))throw Error('Invalid cheque PDF save request');
 const bytes=Buffer.from(request.bytes);if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Invalid cheque PDF header');
 const options={title:'Save cheque PDF on this computer',defaultPath:request.name,filters:[{name:'PDF document',extensions:['pdf']}],properties:['showOverwriteConfirmation','createDirectory']};
 const result=parent?await dialog.showSaveDialog(parent,options):await dialog.showSaveDialog(options);
 if(result.canceled||!result.filePath)return {saved:false};
 await fs.writeFile(result.filePath,bytes);return {saved:true};
};
