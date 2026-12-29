// Rechenwerk: gleiche Regeln wie die Blätter „Dashboard“, „Tax“ und „Indy“ der Tabelle „Sales & Income“
const r2=x=>Math.round(x*100)/100, ym=d=>d.slice(0,7);
const lastDay=m=>{const[y,k]=m.split('-').map(Number);return m+'-'+String(new Date(y,k,0).getDate()).padStart(2,'0')};
const addM=(m,n)=>{const[y,k]=m.split('-').map(Number),t=y*12+k-1+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')};
const range=(a,b)=>{const o=[];for(let m=a;m<=b;m=addM(m,1))o.push(m);return o};
const quarterEnd=m=>{const[y,k]=m.split('-').map(Number);return y+'-'+String(Math.ceil(k/3)*3).padStart(2,'0')};
const costIn=(c,m)=>{const e=lastDay(m);return c.start<=e&&(!c.end||c.end>=e)?r2(c.amount/c.months*1e6)/1e6:0};
function calcMonths(S){
  const incomeEnd=[...S.tx.map(t=>t.date),...S.manual.map(t=>t.date)].sort().pop();
  if(!incomeEnd)return[];
  const start=[incomeEnd,...S.tx.map(t=>t.date),...S.manual.map(t=>t.date),...S.costs.map(c=>c.start)].sort()[0];
  let cum=0;
  return range(ym(start),ym(incomeEnd)).map(m=>{
    const o={m,sale:0,tax:0,vatb:0,ads:0,fee:0,vat:0,manual:0,mfee:0,n:0};
    for(const t of S.tx)if(ym(t.date)===m){
      if(t.type==='Sale'||t.type==='Refund'){o.sale+=t.net;o.n+=t.type==='Sale'?1:-1}
      else if(t.type==='Tax')o.tax+=t.net;else if(t.type==='VAT Buyer')o.vatb+=t.net;
      else if(t.type==='Marketing')o.ads+=t.net;else if(t.type==='Fee')o.fee+=t.net;else if(t.type==='VAT')o.vat+=t.net}
    for(const t of S.manual)if(ym(t.date)===m){o.manual+=t.gross;o.mfee-=t.fee||0;o.n++}
    o.gross=o.sale+o.tax+o.vatb+o.manual;o.net=o.gross+o.ads+o.fee+o.vat+o.mfee;
    o.costs=-S.costs.reduce((s,c)=>s+costIn(c,m),0);
    // Abgabe gleichmäßig auf die drei Monate ihres Quartals
    o.contrib=0;for(const[q,v]of Object.entries(S.taxes)){if(quarterEnd(m)===q)o.contrib-=v/3}
    o.profit=o.net+o.costs+o.contrib;cum+=o.profit;o.cum=cum;return o});
}
function classify(type,title){
  if(/VAT paid by buyer|Refund to buyer for VAT/i.test(title))return'VAT Buyer';
  if(/sales tax paid by buyer/i.test(title))return'Tax';
  if(/^VAT\b/i.test(title))return'VAT';
  if(/offsite ads|etsy ads/i.test(title))return'Marketing';
  return type}
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const ALIAS={'mär':'mar',mrz:'mar',mai:'may',okt:'oct',dez:'dec',jui:'',fév:'feb',fev:'feb',avr:'apr',aoû:'aug',aou:'aug',déc:'dec'};
function parseDate(s,mdy){s=s.trim();let m;
  if(m=s.match(/^(\d{4})-(\d\d)-(\d\d)/))return m[0];
  if(m=s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)){const[a,b]=mdy?[m[2],m[1]]:[m[1],m[2]];return +b>=1&&+b<=12&&+a>=1&&+a<=31?`${m[3]}-${b.padStart(2,'0')}-${a.padStart(2,'0')}`:null}
  const y=s.match(/\d{4}/),d=s.replace(/\d{4}/,'').match(/\d{1,2}/),w=s.match(/\p{L}{3,}/u);
  if(!y||!d||!w)return null;const f=w[0].toLowerCase();let k=f.slice(0,3);
  if(/^juin/.test(f))k='jun';else if(/^juil/.test(f))k='jul';else if(ALIAS[k])k=ALIAS[k];
  const i=MON.indexOf(k);return i<0?null:`${y[0]}-${String(i+1).padStart(2,'0')}-${d[0].padStart(2,'0')}`}
function parseMoney(s){s=(s||'').replace(/[^\d.,\-−]/g,'').replace('−','-');if(!/\d/.test(s))return null;
  const c=s.lastIndexOf(','),p=s.lastIndexOf('.');
  if(c>p)s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');
  const v=parseFloat(s);return isNaN(v)?null:v}
function parseCSV(t){t=t.replace(/^\uFEFF/,'');const h=t.split(/\r?\n/)[0],sep=[',',';','\t'].sort((a,b)=>h.split(b).length-h.split(a).length)[0];
  const R=[];let r=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===sep){r.push(f);f=''}
    else if(c==='\n'){r.push(f.replace(/\r$/,''));R.push(r);r=[];f=''}else f+=c}
  if(f||r.length){r.push(f);R.push(r)}return R.filter(r=>r.some(c=>c.trim()))}
// In der Original-CSV steht die Bestellnummer bei Verkäufen nur im Titel, nicht in „Info“
const orderInfo=t=>{const m=t.match(/order\D*(\d{6,})/i);return m?'Order #'+m[1]:''};
function readStatement(text){
  const R=parseCSV(text);if(R.length<2)return{error:'Die Datei ist leer.'};
  const H=R[0].map(h=>h.trim().toLowerCase().replace(/[_&]/g,' ').replace(/\s+/g,' ')),col=n=>H.indexOf(n);
  const c={date:col('date'),type:col('type'),title:col('title'),info:col('info'),cur:col('currency'),net:col('net')};
  if(c.date<0||c.type<0||c.net<0||c.title<0)return{error:'Das ist keine Etsy-Monatsabrechnung. Erwartet werden die Spalten Date, Type, Title, Info und Net.'};
  const D=R.slice(1).map(r=>(r[c.date]||'').trim()),mdy=D.some(s=>{const m=s.match(/^\d{1,2}[./](\d{1,2})[./]\d{4}$/);return m&&+m[1]>12});
  const rows=[],bad=[];
  R.slice(1).forEach((r,i)=>{const date=parseDate(D[i],mdy),title=(r[c.title]||'').trim(),type=classify((r[c.type]||'').trim(),title);let net=parseMoney(r[c.net]);
    const cur=c.cur<0?'EUR':(r[c.cur]||'').trim();
    if(type==='Deposit'&&net===null)net=0;
    if(!date||net===null||cur!=='EUR')bad.push(i+2);else rows.push({date,type,title,info:(r[c.info]||'').trim()||orderInfo(title),net})});
  return{rows,bad}}
// Etsy hat die Texte umbenannt, deshalb zählt der Titel beim Doppelt-Erkennen nicht mit
const key=t=>[t.date,(t.info.match(/\d{6,}/)||[''])[0],t.type==='Deposit'?t.title.replace(/[^\d.,]/g,''):t.net.toFixed(2)].join('|');
function newRows(have,rows){const n={};have.forEach(t=>n[key(t)]=(n[key(t)]||0)+1);return rows.filter(t=>{const k=key(t);if(n[k]>0){n[k]--;return false}return true})}
function product(title){return/chicken/i.test(title)?'The Chicken Castle':/corner|shelf/i.test(title)?'The Corner Shelf':/goat/i.test(title)?'The Goat Chalet':null}
function orders(S){const O={};
  for(const t of S.tx){const id=(t.info.match(/order\D*(\d{6,})/i)||[])[1];if(!id)continue;
    const o=O[id]??={id,src:'Etsy',date:null,gross:0,cut:0,prod:null,refund:false};
    if(t.type==='Sale'){o.date=t.date}if(t.type==='Refund')o.refund=true;
    if(['Sale','Refund','Tax','VAT Buyer'].includes(t.type))o.gross+=t.net;else o.cut+=t.net;
    if(/transaction fee/i.test(t.title)&&t.type==='Fee')o.prod??=product(t.title)}
  return[...Object.values(O).filter(o=>o.date),...S.manual.map(m=>({id:m.id,src:m.src,date:m.date,gross:m.gross,cut:-(m.fee||0),prod:m.prod,man:true}))]
    .map(o=>({...o,gross:r2(o.gross)+0,cut:r2(o.cut)+0,prod:o.prod||'Nicht erkannt'})).sort((a,b)=>b.date.localeCompare(a.date))}
function payouts(S){const D=S.tx.filter(t=>t.type==='Deposit').sort((a,b)=>a.date.localeCompare(b.date));let prev='0000';
  return D.map(d=>{const T=S.tx.filter(t=>t.date>prev&&t.date<=d.date&&!['Deposit','Payment'].includes(t.type)),sum=(...k)=>T.filter(t=>k.includes(t.type)).reduce((s,t)=>s+t.net,0);
    const first=prev==='0000';prev=d.date;const amt=parseMoney(d.title),vente=r2(sum('Sale','Refund')),impots=r2(sum('Tax','VAT Buyer'));
    return{date:d.date,first,amt,vente,impots,frais:r2(amt-vente-impots)}}).reverse()}
export{r2,ym,lastDay,addM,range,quarterEnd,costIn,calcMonths,parseMoney,readStatement,key,newRows,orders,payouts};
