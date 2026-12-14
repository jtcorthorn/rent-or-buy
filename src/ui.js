'use strict';
(()=>{
 // Capture the original example before creating controls. An HTML download never includes the user's inputs.
 const cleanHTML='<!doctype html>\n'+document.documentElement.outerHTML;
 const el=id=>document.getElementById(id);
 const keys=[
  ['price','Purchase price','$'],['rent','Comparable rent','$','Monthly rent for this home.'],
  ['down','Down payment','%','Share of the purchase price.'],['rate','Mortgage rate','%','Quoted annual interest rate.']
 ];
 const groups=[
  ['Cash and your current home',[
   ['stayRent','Current rent','$','What you pay today, per month.'],['capital','Available savings','$','Cash and investments, including the reserve.'],
   ['reserve','Protected reserve','$','Minimum cash left after housing costs.'],['budget','Monthly budget','$','Available each month for housing and saving.']
  ]],
  ['Loan terms',[
   ['term','Mortgage term','yr','Full loan duration.'],['amortization','Repayment method','option','Equal principal starts with a larger payment.'],
   ['reset','Rate change','pp','One change in percentage points. Set to 0 for fixed.'],['resetYear','After year','yr','First year at the new rate is the following year.']
  ]],
  ['Upfront and sale costs',[
   ['buyFees','Closing costs','%','Transfer taxes and other fees, as a share of price.'],['initialWorks','Initial work','$','One-time repairs, furnishing and moving.'],
   ['sellFees','Selling costs','%','Share of sale price, including fees and taxes.'],['gainTax','Tax on net gain','%','Optional simplified rate on a positive gain.'],
   ['resaleDiscount','Sale discount','%','One-time reduction at exit, before fees.'],['deposit','Rental deposit','mo','Months of comparable rent returned at exit.'],
   ['leaseFees','Rental setup','$','One-time moving and lease fees.']
  ]],
  ['Recurring costs',[
   ['propertyTax','Property tax','%','Yearly share of original purchase price.'],['repairs','Maintenance','%','Annual repair budget as a share of price.'],
   ['insurance','Home insurance','$','Per month. Include mortgage insurance if needed.'],['dues','Building fees','$','Monthly dues, service charges or ground rent.'],
   ['renterInsurance','Renter insurance','$','Monthly cost in both rental options.']
  ]],
  ['Changes over time',[
   ['growth','Home appreciation','%','Annual change after purchase.'],['preGrowth','Price while waiting','%','Annual change before a delayed purchase.'],
   ['returns','Investment return','%','Annual return after tax and fees.'],['rentGrowth','Rent growth','%','Annual change for both rental options.'],
   ['inflation','Cost inflation','%','Annual change for other ongoing costs.']
  ]],
  ['Optional housing support',[
   ['rentCredit','Renter credit','$','Net monthly support, capped at rent.'],['ownCredit','Owner credit','$','Net support up to monthly ownership costs.'],
   ['creditMonths','Support period','mo','From today, including any wait. Use 0 to switch off.']
  ]]
 ];
 let values={...Housing.defaults},view,undo=null,timer,numberFormat,abbreviate;
 function notify(text){
  clearTimeout(timer);el('notice').textContent=text;el('notice').hidden=false;
  timer=setTimeout(()=>{el('notice').hidden=true},3900);
 }
 const num=(x,d=0)=>x.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
 const cash=x=>numberFormat.format(Math.abs(x)<.5?0:x);
 const pct=n=>num(n,2)+'%';
 const signed=x=>(x>=.5?'+':'')+cash(x);
 const tone=x=>Math.abs(x)<.5?'':x>0?'buyText':'rentText';
 const duration=months=>[Math.floor(months/12)?Math.floor(months/12)+' year'+(months>=24?'s':''):'',months%12?(months%12)+' month'+(months%12>1?'s':''):''].filter(Boolean).join(', ');
 const currencySign=()=>values.currency==='Other'?'¤':numberFormat.formatToParts(1).find(t=>t.type==='currency').value;
 function setFormat(){
  numberFormat=new Intl.NumberFormat('en-US',values.currency==='Other'?{maximumFractionDigits:0}:{style:'currency',currency:values.currency,currencyDisplay:'narrowSymbol',maximumFractionDigits:0,minimumFractionDigits:0});
  abbreviate=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
 }
 function field([key,label,unit,note]){
  const id='v-'+key;
  const help=note?`<small id="hint-${key}">${note}</small>`:'';
  const attr=`id="${id}" data-key="${key}" aria-label="${label}${unit==='%'?', percent':unit==='pp'?', percentage points':''}" ${note?'aria-describedby="hint-'+key+'"':''}`;
  let control;
  if(unit==='option'){
   control=`<select ${attr}><option value="level">Level payment</option><option value="equal">Equal principal</option></select>`;
  }else{
   const [min,max,whole]=Housing.ranges[key];
   control=`<div class="box">${unit==='$'?'<span class="unit" aria-hidden="true"></span>':''}<input type="number" step="${whole?1:'any'}" min="${min}" max="${max}" inputmode="decimal" ${attr}>${unit==='$'?'':'<span aria-hidden="true">'+unit+'</span>'}</div>`;
  }
  return `<div class="field"><span><label for="${id}">${label}</label></span>${control}${help}</div>`;
 }
 el('keys').innerHTML=keys.map(field).join('');
 el('extra').innerHTML=groups.map(([title,fields])=>`<fieldset><legend>${title}</legend><div class="grid">${fields.map(field).join('')}</div></fieldset>`).join('');
 el('currency').innerHTML=Housing.choices.currency.map(v=>`<option value="${v}">${v}</option>`).join('');
 const controls=[...document.querySelectorAll('[data-key]')];
 function fill(){
  for(const c of controls){c.value=values[c.dataset.key];c.removeAttribute('aria-invalid')}
 }
 function error(message){
  el('feedback').hidden=!message;el('feedback').textContent=message||'';
  for(let k of ['save','csv','scrub','years'])el(k).disabled=!!message;
  document.querySelectorAll('[data-shock]').forEach(b=>b.disabled=!!message);
 }
 function collect(){
  const next={};let issue='';
  for(const c of controls){
   let key=c.dataset.key;
   if(c.tagName==='SELECT'){next[key]=c.value;continue}
   let n=c.valueAsNumber,[lo,hi,whole]=Housing.ranges[key];
   let bad=!Number.isFinite(n)||n<lo||n>hi||(whole&&!Number.isInteger(n));
   c.setAttribute('aria-invalid',bad?'true':'false');
   if(bad&&!issue)issue=c.getAttribute('aria-label')+' needs '+(whole?'a whole number':'a value')+' between '+num(lo)+' and '+num(hi)+'.';
   next[key]=n;
  }
  if(!issue){try{values=Housing.validate(next)}catch(e){issue=e.message}}
  if(issue){error(issue+' Results still show the last valid inputs.');return}
  error('');undo=null;render();
 }
 function replace(next){
  values=Housing.validate(next);fill();error('');render();
 }
 function save(blob,name){
  let a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
 function setYear(n){
  if(!el('feedback').hidden)return;
  el('years').value=n;collect();
 }
 function header(){
  const {s,result:r,crossing,reversal}=view,z=r.last,diff=z.difference;
  const changed=Object.keys(s).some(k=>s[k]!==Housing.defaults[k]);
  el('state').textContent=(changed?'Custom scenario':'Fictional example')+' · '+(s.currency==='Other'?'currency units':s.currency);
  el('yearText').textContent=duration(s.years*12);
  const sign=currencySign();document.querySelectorAll('.unit').forEach(u=>u.textContent=sign);
  for(const name of ['years','scrub']){
   let range=el(name);
   range.value=s.years;range.style.setProperty('--pos',((s.years-1)/29*100)+'%');
   range.setAttribute('aria-valuetext',duration(s.years*12));
  }
  el('call').innerHTML=Math.abs(diff)<.5?`Renting and buying are level after ${duration(r.length)}.`:
   `<strong class="${tone(diff)}">${diff>0?'Buying':'Renting'}</strong> leaves you <strong class="${tone(diff)}">${cash(Math.abs(diff))} more</strong> after ${duration(r.length)}.`;
  el('rentEnd').textContent=cash(z.rent);el('buyEnd').textContent=cash(z.own);
  el('caption').textContent='Net value at the end of year '+s.years+' · '+s.currency;
  document.querySelector('.houses').dataset.winner=Math.abs(diff)<.5?'even':diff>0?'buy':'rent';
  document.querySelector('.orb').style.transform='translate('+(-7.25*(s.years-5))+'px,'+(Math.abs(s.years-16)*2.25-24.75)+'px)';
  el('breakTeaser').innerHTML=crossing===null?'<a class="text" href="#timeline">Renting leads for all 30 years ↓</a>':
    `Buying ${crossing===1?'is level or ahead from':'first catches up at'} <a href="#timeline" class="text">${duration(crossing)} ↓</a>${reversal?' · Lead changes again':''}`;
  const flags=[];
  if(r.shortfall>.005)flags.push('Buying requires '+cash(r.shortfall)+' more cash at closing.');
  else if(r.minOwn<-.005)flags.push('Buying runs out of cash in month '+r.firstDeficit+'.');
  else if(!r.meetsReserve)flags.push('Buying dips '+cash(s.reserve-r.minOwn)+' below your reserve.');
  if(!r.withinBudget)flags.push('Peak ownership costs exceed the monthly budget by '+cash(r.peak-s.budget)+'.');
  if(r.minRent<s.reserve-.005)flags.push('Renting '+(r.minRent<-.005?'runs out of cash.':'uses some of your reserve.'));
  if(r.minStay<s.reserve-.005)flags.push('Staying dips below the reserve.');
  el('warning').hidden=!flags.length;el('warning').textContent=flags.join(' ');
  el('feasibility').textContent=flags.length?flags.join(' '):'Both main paths keep your '+cash(s.reserve)+' reserve intact. Ownership costs stay within the '+cash(s.budget)+' monthly budget for the selected period.';
 }
 function chart(){
  const {s,path,crossing,result:r}=view;
  const box=el('chart'),w=Math.max(245,Math.round(box.getBoundingClientRect().width)),small=w<580;
  const h=small?235:310,L=small?48:65,R=small?12:27,T=28,B=35;
  let end=Math.min(30,Math.max(10,Math.ceil((s.years+2)/5)*5,Math.min(15,Math.ceil((crossing||0)/60)*5)));
  const rows=path.slice(0,end*12+1);
  const lo=Math.min(0,...rows.map(q=>q.difference)),hi=Math.max(0,...rows.map(q=>q.difference));
  const step0=Math.max(1,(hi-lo)/4.1),power=10**Math.floor(Math.log10(step0));
  const step=[1,2,2.5,5,10].map(n=>n*power).find(v=>v>=step0)||step0;
  let yMin=Math.floor(lo/step)*step,yMax=Math.ceil(hi/step)*step;
  if(yMin===yMax){yMin=-1;yMax=1}
  const x=month=>L+month/(end*12)*(w-L-R),y=n=>T+(1-(n-yMin)/(yMax-yMin))*(h-T-B);
  const y0=y(0),xEnd=w-R,txt=(xx,yy,label,anchor='middle',color='#536061')=>`<text x="${xx}" y="${yy}" text-anchor="${anchor}" fill="${color}">${label}</text>`;
  let lines='',ticks='';
  for(let i=0;i<=Math.round((yMax-yMin)/step);i++){
   const val=yMin+i*step,yy=y(val);
   lines+=`<path d="M${L} ${yy}H${xEnd}" stroke="${Math.abs(val)<1e-5?'#25363a':'#e4e2d9'}" stroke-width="${Math.abs(val)<1e-5?1.35:1}"/>`+txt(L-8,yy+4,abbreviate.format(val).replace('-','−'),'end');
  }
  let by=small?(end===10?2:5):(end>15?5:end===10?1:3);
  for(let year=0;year<=end;year+=by)ticks+=txt(x(year*12),h-9,year===0?'Now':year===end?year+'y':year);
  const line=rows.map((q,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(q.difference).toFixed(2)).join('');
  const area=line+'L'+xEnd+' '+y0+'H'+L+'Z';
  const section=(key,color,start,stop)=>`<clipPath id="${key}"><rect x="0" y="${start}" width="${w}" height="${stop-start}"/></clipPath><g clip-path="url(#${key})"><path d="${area}" fill="${color}" opacity=".11"/><path d="${line}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-width="3"/></g>`;
  const x1=x(r.length),y1=y(r.last.difference);
  const dot=(xx,yy,color)=>`<circle cx="${xx}" cy="${yy}" r="5.5" stroke="#fffef9" stroke-width="2" fill="${color}"/>`;
  const marker=crossing&&crossing<=end*12?dot(x(crossing),y0,'#1f2b2e'):'';
  const description='Year '+s.years+'. Buying minus renting is '+signed(r.last.difference)+' '+s.currency+'. '+(crossing?'First break-even at month '+crossing+'.':'Renting leads through year 30.');
  box.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${description}" font-size="${small?11:12}" font-family="Consolas, monospace">${lines}${ticks}${section('positive','#a93f23',0,y0)}${section('negative','#234f89',y0,h)}${marker}<path d="M${x1} ${T-8}V${h-B}" stroke="#25363a" stroke-dasharray="4 4"/>${txt(x1,12,'Y'+s.years,'middle','#1f2b2e')}${dot(x1,y1,r.last.difference>=0?'#a93f23':'#234f89')}</svg>`;
  el('chartOutput').textContent='Year '+s.years+' · '+signed(r.last.difference);
  el('chartOutput').className=tone(r.last.difference);
  el('chartUnit').textContent='Buy minus rent · '+s.currency;
 }
 function results(){
  const {s,result:r,crossing,reversal,parity,priceStatus,required,growthStatus,waits,tests}=view,d=r.last;
  const metric=(title,value,help)=>`<div class="metric"><span>${title}</span><b>${value}</b><p>${help}</p></div>`;
  el('timelineText').textContent=(crossing?'Buying first matches or beats renting in month '+crossing+' ('+duration(crossing)+').':'Renting stays ahead for all 30 years.')+
    (reversal?' Renting moves ahead again in month '+reversal+'.':'')+' The line shows the difference after selling in each month. Move the slider to change your exit year.';
  el('thresholds').innerHTML=metric('Break-even price',parity===null?(priceStatus==='flat'?'Any price':'Outside range'):cash(parity),parity===null?
   (priceStatus==='flat'?'Prices across the search range give the same outcome to the nearest cent.':priceStatus==='reverse'?'A lower price does not consistently favor buying here.':priceStatus==='above'?'Buying stays competitive up to the search limit.':'No price in the search range ties renting.'):'At the same rent, with all other assumptions fixed.')+
   metric('Growth needed',required===null?(growthStatus==='below'?'≤ −30%':'> 40%'):pct(required),'Annual price change needed to tie renting after '+duration(r.length)+'.')+
   metric('In today’s money',signed(r.presentDifference),'Buying minus renting, discounted at your '+pct(s.returns)+' investment return.');
  const ledger=(title,rows,note='')=>`<div class="ledger"><h3>${title}</h3><dl>${rows.map(([name,val,total])=>`<div class="${total?'total':''}"><dt>${name}</dt><dd>${cash(val)}</dd></div>`).join('')}</dl>${note?'<p class="note">'+note+'</p>':''}</div>`;
  el('ledger').innerHTML=ledger('At closing',[
     ['Down payment',r.down],['Taxes and fees',r.fees],['Initial work',s.initialWorks],['Cash required',r.closing,true],
     ['Cash left',r.freeAtClose],['Target reserve',s.reserve],['Cash above reserve',r.freeAtClose-s.reserve,true]],
     'A new lease needs '+cash(r.deposit+s.leaseFees)+' upfront, including a refundable deposit of '+cash(r.deposit)+'.')+
   ledger('In the first month',[
    ['Principal',r.first.principal],['Interest',r.first.interest],['Loan payment',r.first.paid,true],
    ['Tax, repairs, insurance and dues',r.first.operating],['Owner support',-r.first.credit],['Total to own',r.first.total,true],
    ['Total to rent',r.firstRental],['Extra to own',r.first.total-r.firstRental,true]],
    'The largest monthly cost of owning over this period is '+cash(r.peak)+'.');
  el('exitMath').innerHTML='<div class="ledgers">'+ledger('Sale in year '+s.years,[
    ['Selling price',d.sold],['Sale fees',-d.saleFees],['Tax on gain',-d.gainTax],['Remaining loan',-d.balance],['Sale proceeds',d.proceeds,true],
    ['Invested cash',d.ownCash],['Buyer’s net value',d.own,true]])+
    ledger('Alternative uses of cash',[
     ['Renter’s invested cash',d.rentCash],['Returned deposit',r.deposit],['Renter’s net value',d.rent,true],
     ['If you stayed',d.stay],['Buy minus rent',d.difference,true],['Buy minus stay',d.vsStay,true]])+'</div><p>Totals use unrounded amounts. Over this period you pay '+cash(r.interestPaid)+' of interest, repay '+cash(r.principalPaid)+' of principal and spend '+cash(r.operatingPaid)+' on operating costs before any credit.</p>';
  const delta=n=>`<strong class="${tone(n)}">${signed(n)}</strong>`;
  const table=(columns,rows)=>`<table><thead><tr>${columns.map(n=>'<th scope="col">'+n+'</th>').join('')}</tr></thead><tbody>${rows.map(([title,...rest])=>`<tr><th scope="row">${title}</th>${rest.map(v=>'<td>'+v+'</td>').join('')}</tr>`).join('')}</tbody></table>`;
  el('waitText').textContent='Stay at your current rent of '+cash(s.stayRent)+' until purchase. Before closing, prices change by '+pct(s.preGrowth)+' a year. All paths end at the same date, '+duration(r.length)+' from today.';
  const status=x=>x<-.005?'Funding gap':x<s.reserve-.005?'Uses reserve':'Intact';
  el('waitTable').innerHTML=table(['Choice','Purchase price','Cash at entry','Net at exit','vs. rent','Reserve'],[
   ['Stay put','n/a',cash(0),cash(d.stay),delta(d.stay-d.rent),status(r.minStay)],
   ['Rent this home','n/a',cash(r.deposit+s.leaseFees),cash(d.rent),cash(0),status(r.minRent)],
   ...waits.map(z=>[z.delay?'Buy in '+z.delay+' months':'Buy today',cash(z.price),cash(z.closing),cash(z.last.own),delta(z.last.difference),status(z.minOwn)])
  ]);
  const best=waits.reduce((x,y)=>x.last.own>=y.last.own?x:y);
  el('waitNote').textContent='Among purchase dates, '+(best.delay?'waiting '+best.delay+' months':'buying today')+' gives the highest modeled exit value.'+
   (best.meetsReserve&&best.withinBudget?'':' This path breaches a cash or spending limit.')+' Only purchases before the exit month are shown. “Intact” means the modeled balance stays above your reserve.';
  el('stressTable').innerHTML=table(['Scenario','First month owning','Buy minus rent','Change in lead',''],tests.map(({title,result:q},i)=>[
   title,cash(q.first.total),delta(q.last.difference),signed(q.last.difference-d.difference),
   `<button class="text" data-shock="${i}" aria-label="Try ${title.toLowerCase()}">Try it ↑</button>`
  ]));
  el('undo').hidden=undo===null;
 }
 function render(){
  setFormat();view=Housing.compare(values);header();chart();results();
 }
 function toggle(show){
  el('extra').hidden=!show;el('edit').setAttribute('aria-expanded',String(show));
  el('edit').innerHTML=(show?'Hide assumptions':'All assumptions')+' <span aria-hidden="true">'+(show?'−':'+')+'</span>';
 }
 el('edit').onclick=()=>toggle(el('extra').hidden);
 el('reset').onclick=()=>{undo=null;replace({...Housing.defaults});notify('Example restored.');};
 controls.forEach(c=>c.addEventListener(c.tagName==='SELECT'?'change':'input',()=>{
   collect();if(c.id==='currency')notify('Only the unit label changed. No currency conversion was applied.');
 }));
 el('scrub').addEventListener('input',e=>setYear(+e.target.value));
 el('download').onclick=()=>save(new Blob([cleanHTML],{type:'text/html;charset=utf-8'}),'Rent-or-Buy.html');
 el('save').onclick=()=>save(new Blob([JSON.stringify(values,null,2)+'\n'],{type:'application/json'}),'housing-inputs.json');
 el('open').onclick=()=>el('choose').click();
 el('choose').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   if(f.size>65536)throw Error('Input files must be smaller than 64 KB.');
   let obj;try{obj=JSON.parse(await f.text())}catch{throw Error('Choose a valid JSON file.')}
   if(!obj||typeof obj!=='object'||!Object.hasOwn(obj,'price')||!Object.hasOwn(obj,'rent'))throw Error('Provide both price and rent.');
   const next=Housing.validate(obj);undo=null;replace(next);notify('Loaded. Any omitted inputs use the example defaults.');
  }catch(ex){notify('Could not load file. '+ex.message.slice(0,140))}
  e.target.value='';
 };
 el('csv').onclick=()=>{
  const rows=view.result.rows,fields=Object.keys(rows[0]);
  const data=[['currency',...fields].join(','),...rows.map(row=>[values.currency,...fields.map(k=>k==='month'?row[k]:row[k].toFixed(2))].join(','))].join('\r\n');
  save(new Blob([data+'\r\n'],{type:'text/csv;charset=utf-8'}),'housing-monthly.csv');
 };
 el('stressTable').addEventListener('click',e=>{
  const b=e.target.closest('button[data-shock]');if(!b)return;
  undo={...values};replace({...values,...view.tests[+b.dataset.shock].patch});el('top').scrollIntoView();
  el('years').focus({preventScroll:true});notify('Applied. Undo below the scenario table.');
 });
 el('undoButton').onclick=()=>{if(undo!==null){const prev=undo;undo=null;replace(prev);notify('Previous inputs restored.')}};
 let lastWidth=0;
 new ResizeObserver(entries=>{const w=entries[0].contentRect.width;if(Math.abs(w-lastWidth)>1){lastWidth=w;chart()}}).observe(el('chart'));
 fill();render();
})();

