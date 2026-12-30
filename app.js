import{ym,range,lastDay,quarterEnd,costIn,calcMonths,parseMoney,readStatement,newRows,orders,payouts}from'./engine.js';
import{check,commit,empty,restore,view as viewOf}from'./store.js';
import{FOLDER,prepareSignIn,soon,startSync,sync,syncNow,turnOff,turnOn}from'./drive.js';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}),z=v=>Math.abs(v)<.005?0:v,eur=v=>nf.format(z(v)).replace('-','−')+' €',e0=v=>Math.round(z(v)).toLocaleString('de-DE').replace('-','−')+' €';
const MS='Jan Feb Mär Apr Mai Jun Jul Aug Sep Okt Nov Dez'.split(' '),ML='Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' ');
const mS=m=>MS[m.slice(5)-1]+' '+m.slice(2,4),mL=m=>ML[m.slice(5)-1]+' '+m.slice(0,4),dd=d=>d.split('-').reverse().join('.');
const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
const SAVE='einnahmen-daten';let doc=null,S=null,per='alles',edit=null,pend=null;
function load(){const t=localStorage.getItem(SAVE);if(!t)return empty();try{return check(JSON.parse(t))}catch(e){localStorage.setItem(SAVE+'-defekt',t);setTimeout(()=>toast('Gespeicherte Daten waren nicht lesbar. Bitte Drive verbinden oder eine Sicherung einlesen.'));return empty()}}
function keep(d){try{localStorage.setItem(SAVE,JSON.stringify(d))}catch{toast('Speicher voll. Die Änderung wurde nicht gespeichert.');return false}doc=d;S=viewOf(doc);return true}
doc=load();S=viewOf(doc);
const clone=o=>JSON.parse(JSON.stringify(o)),num=v=>parseMoney(v);
function toast(msg,label,f){$('toast').innerHTML='<span>'+esc(msg)+'</span>'+(f?`<button id="undo">${label}</button>`:'');$('toast').hidden=false;if(f)$('undo').onclick=()=>{$('toast').hidden=true;f()};clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').hidden=true,8000)}
function change(msg,f){const before=doc;const T=clone(S);f(T);if(!keep(commit(doc,T)))return render();render();soon();
  // Rückgängig nimmt nur die eigene Änderung zurück, auch wenn inzwischen etwas vom anderen Gerät kam
  toast(msg,'Rückgängig',()=>{const now=Date.now(),items={...doc.items};for(const id of new Set([...Object.keys(before.items),...mineIds]))if(JSON.stringify(items[id])===JSON.stringify(after.items[id])&&JSON.stringify(before.items[id])!==JSON.stringify(after.items[id])){const o=before.items[id];items[id]={...(o||{k:after.items[id].k,d:1,v:null}),u:Math.max(now,after.items[id].u+1)}}keep({v:doc.v,items});render();soon()});const after=doc,mineIds=Object.keys(after.items)}
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
function quarters(){const Q={};for(const o of calcMonths(S)){const q=quarterEnd(o.m);if(q>='2025-12')(Q[q]??={q,base:0}).base+=o.gross}return Object.values(Q).reverse()}
const qN=q=>Math.ceil(q.slice(5)/3)+'. Quartal '+q.slice(0,4);
function overview(){
  const none=!S.tx.length&&!S.manual.length;$('start').hidden=!none;$('full').hidden=none;if(none)return;
  const all=calcMonths(S).filter(o=>o.costs||o.n||o.net||o.contrib),years=[...new Set(all.map(o=>o.m.slice(0,4)))].reverse();
  $('per').innerHTML=['alles',...years].map(y=>`<button data-p="${y}" aria-pressed="${per===y}">${y==='alles'?'Gesamt':y}</button>`).join('');
  const M=per==='alles'?all:all.filter(o=>o.m.startsWith(per)),T=k=>sum(M,o=>o[k]),P=T('profit'),n=T('n'),G=T('gross'),N=T('net');
  $('find').textContent=(per==='alles'?'Seit dem Start':per)+(P>=0?' bleiben dir ':' fehlen dir ')+e0(Math.abs(P));
  const cur=sum(S.costs.filter(c=>c.start<=today&&(!c.end||c.end>=today)),c=>c.amount/c.months);
  $('stats').innerHTML=`<div class="hero">Gewinn<span class="big">${eur(P)}</span><span class="mut">${eur(P/M.length)} im Monat, ${M.length} Monate</span></div><div>Einnahmen<span class="big">${eur(G)}</span><span class="mut">${n} Verkäufe${n?', im Schnitt '+eur(G/n):''}</span></div><div>Nach Etsy-Abzügen<span class="big">${eur(N)}</span><span class="mut">${n?eur(N/n)+' je Verkauf':'noch kein Verkauf'}</span></div><div>Kosten und Abgaben<span class="big">${eur(T('costs')+T('contrib'))}</span><span class="mut">Fixkosten jetzt ${eur(cur)} im Monat</span></div>`;
  const miss=missing();
  $('warn').innerHTML=miss.length?`<div class="warn"><span><b>Es fehlt noch: ${miss.map(mL).join(', ')}.</b> Die letzte Etsy-Buchung ist vom ${dd(lastTx())}.</span><a class="btn" style="text-decoration:none;display:flex;align-items:center" href="#daten">Abrechnung einlesen</a></div>`:'';
  bars($('c1'),M);line($('c2'),all);
  const up=all.find((o,i)=>all.slice(i).every(x=>x.cum>=0));$('c2t').textContent=up?'Seit '+mL(up.m)+' im Plus':'Noch im Minus';
  $('wt').textContent=`Von ${e0(G)} bleiben ${e0(P)}`;
  const W=[['Laufende Kosten',-T('costs')],['Etsy-Gebühren',-T('fee')],['Abgaben',-T('contrib')],['Etsy-Werbung',-T('ads')],['MwSt. auf Gebühren',-T('vat')],['Andere Gebühren',-T('mfee')]].filter(w=>w[1]>.004).sort((a,b)=>b[1]-a[1]),mx=Math.max(...W.map(w=>w[1]),P);
  $('where').innerHTML=[...W,['Bleibt dir',P,1]].map(([l,v,k])=>`<div class="bar${k?' k':''}"><span>${l}</span><i style="width:${Math.max(0,v/mx*100)}%"></i><b>${eur(v)}</b></div>`).join('');
  $('mtb').innerHTML=[...M].reverse().map(o=>`<tr><td class="l name">${mS(o.m)}<td>${o.n}<td>${eur(o.gross)}<td>${eur(o.net-o.gross)}<td>${eur(o.costs)}<td>${eur(o.contrib)}<td><b>${eur(o.profit)}</b><td>${eur(o.cum)}</tr>`).join('')}
const lastTx=()=>S.tx.map(t=>t.date).sort().pop();
const missing=()=>{if(!S.tx.length)return[];const has=new Set(S.tx.map(t=>ym(t.date)));return range([...has].sort()[0],ym(today)).filter(m=>m<ym(today)&&!has.has(m))};
function ticks(lo,hi){const r=hi-lo,s=[10,20,50,100,200,500,1000,2000,5000].find(s=>r/s<=5)||10000,t=[];for(let v=Math.floor(lo/s)*s;v<=hi+s*.999;v+=s)t.push(v);return t}
function frame(svg,vals){const w=svg.clientWidth,h=230,t=ticks(Math.min(0,...vals),Math.max(0,...vals)),lo=t[0],hi=t.at(-1),L=58,B=26,y=v=>12+(hi-v)/(hi-lo)*(h-B-12);
  return{w,h,L,y,g:t.map(v=>`<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="${v?'var(--line)':'var(--mut)'}"/><text x="${L-8}" y="${y(v)+5}" text-anchor="end">${e0(v)}</text>`).join('')}}
const xl=(M,i,bw)=>{const k=Math.ceil(54/bw);return(M.length-1-i)%k===0};
function bars(svg,M){if(!svg.clientWidth||!M.length)return;const F=frame(svg,M.map(o=>o.profit)),bw=(F.w-F.L)/M.length,b=Math.min(24,bw-4),best=M.reduce((a,o)=>o.profit>a.profit?o:a);
  svg.innerHTML=F.g+M.map((o,i)=>{const x=F.L+bw*i+(bw-b)/2,y0=F.y(0),y1=F.y(o.profit),r=Math.min(4,Math.abs(y1-y0)),s=o.profit>=0?1:-1;
    return`<path fill="var(--${s>0?'blue':'neg'})" d="M${x} ${y0}V${y1+s*r}Q${x} ${y1} ${x+r} ${y1}H${x+b-r}Q${x+b} ${y1} ${x+b} ${y1+s*r}V${y0}Z"/>`+(o===best||i===M.length-1?`<text class="v" x="${x+b/2}" y="${y1+(s>0?-6:18)}" text-anchor="${i>M.length-3?'end':'middle'}" ${i>M.length-3?`dx="${b/2}"`:''}>${e0(o.profit)}</text>`:'')+(xl(M,i,bw)?`<text x="${x+b/2}" y="${F.h-4}" text-anchor="${i===M.length-1?'end':'middle'}" ${i===M.length-1?`dx="${b/2}"`:''}>${mS(o.m)}</text>`:'')}).join('');
  hover(svg,M,F.L,bw,o=>`<b>${mL(o.m)}</b>Gewinn ${eur(o.profit)}<br>Einnahmen ${eur(o.gross)}<br>Etsy ${eur(o.net-o.gross)}<br>Kosten ${eur(o.costs)}<br>Abgaben ${eur(o.contrib)}`)}
function line(svg,M){if(!svg.clientWidth||!M.length)return;const F=frame(svg,M.map(o=>o.cum)),bw=(F.w-F.L-8)/M.length,X=i=>F.L+bw*(i+.5),p=M.map((o,i)=>X(i)+' '+F.y(o.cum)).join('L'),n=M.length-1;
  svg.innerHTML=F.g+`<path d="M${X(0)} ${F.y(0)}L${p}L${X(n)} ${F.y(0)}Z" fill="var(--blue)" opacity=".1"/><path d="M${p}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(n)}" cy="${F.y(M[n].cum)}" r="5" fill="var(--blue)" stroke="var(--bg)" stroke-width="2"/><text class="v" x="${X(n)-10}" y="${F.y(M[n].cum)-4}" text-anchor="end">${e0(M[n].cum)}</text>`+M.map((o,i)=>xl(M,i,bw)?`<text x="${X(i)}" y="${F.h-4}" text-anchor="${i===n?'end':'middle'}" ${i===n?'dx="8"':''}>${mS(o.m)}</text>`:'').join('')+`<line id="xh" y1="12" y2="${F.h-26}" stroke="var(--mut)" visibility="hidden"/>`;
  hover(svg,M,F.L,bw,o=>`<b>${mL(o.m)}</b>Gesamt ${eur(o.cum)}`,i=>{const l=svg.querySelector('#xh');l.setAttribute('visibility',i<0?'hidden':'visible');if(i>=0){l.setAttribute('x1',X(i));l.setAttribute('x2',X(i))}})}
function hover(svg,M,L,bw,f,g){svg.onpointermove=svg.onpointerdown=e=>{const i=Math.floor((e.clientX-svg.getBoundingClientRect().left-L)/bw);if(i<0||i>=M.length)return svg.onpointerleave();const t=$('tip');t.innerHTML=f(M[i]);t.hidden=false;const w=t.offsetWidth;t.style.left=Math.max(8,Math.min(innerWidth-w-8,e.clientX+14))+'px';t.style.top=Math.max(8,e.clientY-t.offsetHeight-14)+'px';g?.(i)};svg.onpointerleave=()=>{$('tip').hidden=true;g?.(-1)}}
function income(){const O=orders(S),q=$('eq').value.trim().toLowerCase(),y=$('ey').value,ys=[...new Set(O.map(o=>o.date.slice(0,4)))];
  $('ey').innerHTML='<option value="">Alle Jahre'+ys.map(v=>`<option${v===y?' selected':''}>${v}`).join('');
  const R=O.filter(o=>(!y||o.date.startsWith(y))&&(!q||(o.id+o.prod+o.src).toLowerCase().includes(q)));
  $('esum').textContent=`${R.filter(o=>!o.refund).length} Verkäufe, ${eur(sum(R,o=>o.gross))} eingenommen`;
  $('eb').innerHTML=R.map(o=>`<tr class="${o.refund?'off':''}"><td class="l">${dd(o.date)}<td class="l">${esc(o.prod)}${o.refund?' <span class="tag">erstattet</span>':''}<td class="l">${esc(o.src)}${o.man?'':' '+esc(o.id)}<td>${eur(o.gross)}<td>${eur(o.cut)}<td><b>${eur(o.gross+o.cut)}</b><td>${o.man?`<button class="x" data-ds="${esc(o.id)}">Löschen</button>`:''}</tr>`).join('')||'<tr><td colspan="7" class="l">Nichts gefunden.</tr>'}
function costs(){const act=c=>c.start<=today&&(!c.end||c.end>=today),mon=calcMonths(S).map(o=>o.m),C={};
  const A=S.costs.filter(act);$('ksum').textContent=`Zurzeit ${eur(sum(A,c=>c.amount/c.months))} im Monat, ${eur(sum(A,c=>c.amount/c.months*12))} im Jahr`;
  S.costs.forEach(c=>C[c.cat]=(C[c.cat]||0)+sum(mon,m=>costIn(c,m)));const E=Object.entries(C).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),mx=E[0]?.[1];
  $('kcat').innerHTML=E.map(([n,v])=>`<div class="bar k"><span>${esc(n)}</span><i style="width:${v/mx*100}%"></i><b>${eur(v)}</b></div>`).join('');$('cats').innerHTML=Object.keys(C).map(c=>`<option value="${esc(c)}">`).join('');
  $('kb').innerHTML=[...S.costs].sort((a,b)=>act(b)-act(a)||b.start.localeCompare(a.start)).map(c=>`<tr class="${act(c)?'':'off'}"><td class="l w"><b>${esc(c.name)}</b>${c.note?`<br><small>${esc(c.note)}</small>`:''}<td class="l">${esc(c.cat)}<td>${eur(c.amount)}<td>${eur(c.amount/c.months)}<td class="l z">${dd(c.start)} bis ${c.end?dd(c.end):'heute, läuft'}<td><button class="x" data-ek="${esc(c.id)}">Ändern</button><button class="x" data-dk="${esc(c.id)}">Löschen</button></tr>`).join('')}
function taxes(){const Q=quarters(),o=Q.find(q=>S.taxes[q.q]===undefined);
  $('asum').textContent=o?`Für das ${qN(o.q)} solltest du bisher etwa ${eur(o.base*.124)} zurücklegen.`:'Alle Quartale sind eingetragen.';
  $('qb').innerHTML=Q.map(q=>{const p=S.taxes[q.q];return`<tr><td class="l">${qN(q.q)}<td>${eur(q.base)}<td>${eur(q.base*.124)}<td><input style="max-width:120px;text-align:right" inputmode="decimal" id="t${q.q}" data-t="${q.q}" aria-label="Bezahlt im ${qN(q.q)}" value="${p===undefined?'':nf.format(p)}" placeholder="offen"><td>${p===undefined||!q.base?'':nf.format(p/q.base*100)+' %'}</tr>`}).join('');
  $('ib').innerHTML=payouts(S).map(p=>`<tr><td class="l name">${dd(p.date)}<td><b>${eur(p.amt)}</b><td>${eur(p.vente)}<td>${eur(p.frais)}<td>${eur(p.impots)}</tr>`).join('')}
const looks=()=>$('look').innerHTML=[['auto','Automatisch'],['light','Tag'],['dark','Nacht']].map(([k,l])=>`<button data-l="${k}" aria-pressed="${ansicht.get()===k}">${l}</button>`).join('');
function data(){status();looks();if(!S.tx.length){$('mon').innerHTML='<p class="mut" style="grid-column:1/-1">Noch keine.</p>';return}const has=new Set(S.tx.map(t=>ym(t.date)));$('mon').innerHTML=range([...has].sort()[0],ym(today)).map(m=>{const st=m===ym(today)?['part','läuft noch']:has.has(m)?['','da']:['miss','fehlt'];return`<div class="${st[0]}">${mS(m)}<span>${st[1]}</span></div>`}).join('')}
function preview(name,text){const R=readStatement(text);if(R.error){pend=null;$('prev').innerHTML=`<div class="box"><b>${esc(name)}</b><p class="n">${R.error}</p></div>`;return}
  const N=newRows(S.tx,R.rows),T={tx:N,manual:[]},O=orders(T).filter(o=>o.gross||o.refund),s=(...k)=>sum(N.filter(t=>k.includes(t.type)),t=>t.net);pend=N;
  $('prev').innerHTML=`<div class="box"><h3>${esc(name)}</h3><p>${R.rows.length} Zeilen gelesen, <b>${N.length} neu</b>, ${R.rows.length-N.length} schon vorhanden${R.bad.length?`, <span class="n">${R.bad.length} nicht lesbar (Zeile ${R.bad.slice(0,8).join(', ')})</span>`:''}.</p>`+(N.length?`<div class="bar"><span>Einnahmen</span><span></span><b>${eur(s('Sale','Refund','Tax','VAT Buyer'))}</b></div><div class="bar"><span>Etsy-Abzüge</span><span></span><b>${eur(s('Fee','Marketing','VAT'))}</b></div>${O.map(o=>`<div class="bar o"><span>${dd(o.date)}</span><span>${esc(o.prod)}</span><b>${eur(o.gross)}</b></div>`).join('')}<div class="row"><button class="p" id="take">${N.length} Zeilen übernehmen</button><button class="x" id="nope">Verwerfen</button></div>`:'<p>Es gibt nichts zu übernehmen.</p>')+'</div>';
  if(N.length){$('take').onclick=()=>{const n=pend;$('prev').innerHTML='';change(n.length+' Zeilen übernommen',S=>S.tx.push(...n))};$('nope').onclick=()=>$('prev').innerHTML=''}}
async function take(files){const f=[...files];if(!f.length)return;const t=await Promise.all(f.map(x=>x.text()));if(f.length===1)return preview(f[0].name,t[0]);const E=t.findIndex(x=>readStatement(x).error);if(E>=0)return preview(f[E].name,t[E]);preview(f.length+' Dateien',t.map((x,i)=>i?x.replace(/^\uFEFF/,'').replace(/^[^\n]*\n/,''):x.replace(/\s*$/,'')).join('\n'))}
$('file').onchange=e=>{take(e.target.files);e.target.value=''};for(const k of['dragover','dragleave','drop'])$('drop').addEventListener(k,e=>{e.preventDefault();$('drop').classList.toggle('on',k==='dragover');if(k==='drop')take(e.dataTransfer.files)});
const VIEW={uebersicht:overview,einnahmen:income,ausgaben:costs,urssaf:taxes,daten:data};let view='uebersicht';
function render(){VIEW[view]()}
function route(top){const h=location.hash.slice(1);view=VIEW[h]?h:'uebersicht';for(const k in VIEW)$(k).hidden=k!==view;document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));render();if(top)scrollTo(0,0)}
addEventListener('hashchange',()=>route(true));
$('eq').oninput=$('ey').onchange=income;
const openF=(f,on)=>{$(f).hidden=!on;if(on)$(f).querySelector('input').focus()};
$('addS').onclick=()=>{$('sD').value=today;$('sE').textContent='';openF('fS',true)};
$('addK').onclick=()=>{edit=null;$('fK').reset();$('kM').value='12';$('kS').value=today;$('kT').textContent='Neue Ausgabe';$('kX').textContent='';openF('fK',true)};
$('fS').onsubmit=e=>{e.preventDefault();const g=num($('sG').value),f=num($('sF').value)||0;if(!(g>0)||f<0)return $('sE').textContent='Bitte einen gültigen Betrag eintragen.';const r={id:'m|'+crypto.randomUUID(),date:$('sD').value,src:$('sQ').value,prod:$('sP').value,gross:g,fee:f};$('fS').reset();openF('fS');change('Verkauf gespeichert',S=>S.manual.push(r))};
$('fK').onsubmit=e=>{e.preventDefault();const a=num($('kA').value),s=$('kS').value,n=$('kE').value||null;if(!(a>0))return $('kX').textContent='Bitte einen gültigen Betrag eintragen.';if(n&&n<s)return $('kX').textContent='Das Ende liegt vor dem Anfang.';const o=S.costs.find(c=>c.id===edit),r={...(o||{note:''}),id:edit||'k|'+crypto.randomUUID(),name:$('kN').value.trim(),cat:$('kC').value.trim(),amount:a,months:+$('kM').value,start:s,end:n};openF('fK');change('Ausgabe gespeichert',S=>{const i=S.costs.findIndex(c=>c.id===r.id);if(i<0)S.costs.push(r);else S.costs[i]=r})};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.p){per=d.p;overview()}else if(d.l){ansicht.set(d.l);looks()}else if(d.close)openF(d.close);
  else if(d.ds)change('Verkauf gelöscht',S=>S.manual=S.manual.filter(x=>x.id!==d.ds));else if(d.dk)change('Ausgabe gelöscht',S=>S.costs=S.costs.filter(x=>x.id!==d.dk));
  else if(d.ek){const c=S.costs.find(x=>x.id===d.ek);edit=c.id;$('kN').value=c.name;$('kC').value=c.cat;$('kA').value=nf.format(c.amount);$('kM').value=c.months;$('kS').value=c.start;$('kE').value=c.end||'';$('kT').textContent='Ausgabe ändern';$('kX').textContent='';openF('fK',true);$('fK').scrollIntoView({block:'center'})}});
document.addEventListener('change',e=>{const q=e.target.dataset?.t;if(!q)return;const v=e.target.value.trim()?num(e.target.value):undefined;if(v===null||v<0)return taxes();change('Abgabe gespeichert',S=>{if(v===undefined)delete S.taxes[q];else S.taxes[q]=v})});
const ro=new ResizeObserver(()=>{if(view==='uebersicht')overview()});ro.observe(document.querySelector('main'));

const hm=t=>new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function status(){const T={on:['Abgeglichen','Dein Stand liegt im Ordner „'+FOLDER+'“ in deinem Google Drive.'],busy:['Gleicht ab …','Der Abgleich läuft.'],tap:['Abgleich antippen','Google möchte ein kurzes Antippen. Danach läuft der Abgleich etwa eine Stunde von selbst. Bis dahin ist alles auf diesem Gerät gespeichert.'],offline:['Offline','Kein Netz. Alles ist auf diesem Gerät gespeichert und wird später abgeglichen.'],error:['Abgleich gestört','Der Abgleich hat nicht geklappt: '+(sync.text||'')+' Deine Daten auf diesem Gerät sind unverändert.'],newer:['App neu laden','In Drive liegen Daten einer neueren App-Version. Bitte schließe die App und öffne sie neu.'],off:['','Lege deine Daten in einen eigenen Ordner in deinem Google Drive. Dann haben Handy und Computer denselben Stand. Die App sieht in deinem Drive nur, was sie selbst angelegt hat.'+(sync.text?' Zuletzt: '+sync.text:'')]}[sync.state],c=$('chip');
  c.hidden=sync.state==='off';c.textContent=T[0];c.classList.toggle('go',['tap','error','newer'].includes(sync.state));
  $('dT').textContent=T[1]+(sync.last?' Letzter Abgleich: '+hm(sync.last)+'.':'')+(sync.email?' Konto: '+sync.email+'.':'');
  $('dB').innerHTML=sync.state==='off'?'<button class="p" data-a="drive">Mit Google Drive verbinden</button>':'<button data-a="now">Jetzt abgleichen</button>'+(/^[\w-]+$/.test(sync.folder)?`<a class="btn" style="text-decoration:none" target="_blank" rel="noopener" href="https://drive.google.com/drive/folders/${sync.folder}">Ordner öffnen</a>`:'')+'<button class="x" data-a="off">Verbindung trennen</button>'}
$('chip').onclick=()=>syncNow(true);
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(a==='drive')turnOn();else if(a==='now')syncNow(true);else if(a==='off')turnOff();else if(a==='backup')$('bfile').click();else if(a==='save'){const u=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download='einnahmen-sicherung-'+today+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}});
$('bfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const r=restore(doc,check(JSON.parse(await f.text())));if(keep(r.doc)){render();soon();toast(r.n?r.n+' Einträge übernommen':'Alles aus der Datei ist schon vorhanden')}}catch(x){toast(x instanceof SyntaxError?'Das ist keine Sicherungsdatei.':x.message)}};
addEventListener('storage',e=>{if(e.key===SAVE&&e.newValue){doc=load();S=viewOf(doc);calm()}});
// Wer gerade tippt, wird nicht durch neue Daten gestört
function calm(){const f=document.activeElement;if(f?.matches?.('input[data-t]')&&f.value!==f.defaultValue)return void setTimeout(calm,1000);render()}
$('chip').onpointerdown=()=>prepareSignIn().catch(()=>{});
route();startSync({doc:()=>doc,receive:d=>{if(!keep(d))throw new Error('Der Speicher auf diesem Gerät ist voll.');calm();toast('Neuer Stand vom anderen Gerät übernommen')},status});
if(sync.state==='off')setTimeout(()=>prepareSignIn().catch(()=>{}),1500);
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('Neue Version ist da','Neu laden',()=>location.reload())})}

const mt=()=>document.querySelectorAll('.stack td:not([data-l])').forEach(c=>{let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''});new MutationObserver(mt).observe(document.querySelector('main'),{childList:true,subtree:true});mt();
