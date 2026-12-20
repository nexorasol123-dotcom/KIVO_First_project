import {documentTotals, type BusinessState} from '../../../electron/business-domain.mjs';
import {jobDate, jobDeadline} from '../../../electron/job-domain.mjs';

export function buildReport(state:BusinessState,from:string,to:string,today:string){
 if(!jobDate(from)||!jobDate(to)||from>to)throw Error('Choose a valid date range. The start date must come before the end date.');
 const within=(date:string)=>date>=from&&date<=to;
 const documents=state.documents.filter(d=>within(d.date)).map(d=>({...d,...documentTotals(d)})).sort((a,b)=>b.date.localeCompare(a.date)||a.number.localeCompare(b.number));
 const issued=state.documents.filter(d=>d.type==='Invoice'&&d.status==='Issued');
 // Collections use payment dates independently of the invoice issue-date filter.
 const payments=issued.flatMap(d=>d.payments.filter(p=>within(p.date)).map(p=>({...p,invoice:d.number,customer:d.customer}))).sort((a,b)=>b.date.localeCompare(a.date));
 const invoices=documents.filter(d=>d.type==='Invoice'&&d.status==='Issued');
 const quotations=documents.filter(d=>d.type==='Quotation'&&d.status==='Issued');
 const methods=['Cash','Card','Bank'].map(method=>({method,cents:payments.filter(p=>p.method===method).reduce((n,p)=>n+p.cents,0)}));
 const dailyMap=new Map<string,number>();for(const p of payments)dailyMap.set(p.date,(dailyMap.get(p.date)||0)+p.cents);
 const daily=[...dailyMap].map(([date,cents])=>({date,cents})).sort((a,b)=>a.date.localeCompare(b.date));
 const jobs=(state.jobs||[]).filter(j=>within(j.dueDate)).map(j=>({...j,deadline:jobDeadline(j,today)})).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
 const cheques=state.cheques.filter(c=>within(c.date)).sort((a,b)=>b.date.localeCompare(a.date));
 return {documents,invoices,quotations,payments,methods,daily,jobs,cheques,
  collected:payments.reduce((n,p)=>n+p.cents,0),
  invoiced:invoices.reduce((n,d)=>n+d.total,0),
  outstanding:invoices.reduce((n,d)=>n+d.balance,0),
  quotationValue:quotations.reduce((n,d)=>n+d.total,0),
  overdue:jobs.filter(j=>j.deadline==='Overdue').length};
}
export function reportCsv(rows:(string|number)[][]){
 return '\ufeff'+rows.map(row=>row.map(value=>{
  let text=String(value);
  if(typeof value==='string'&&/^[\s]*[=+\-@]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
}
