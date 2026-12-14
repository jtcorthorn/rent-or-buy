'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const h=require('../model.js'),build=require('../build.js');
const start=require('../examples/starter.json');
const other=require('../examples/equal-principal.json');
const clean={price:120000,capital:150000,down:20,years:1,term:10,rate:0,rent:1000,
  stayRent:900,budget:2100,returns:0,growth:0,rentGrowth:0,inflation:0,preGrowth:0,
  propertyTax:0,repairs:0,buyFees:0,initialWorks:0,sellFees:0,insurance:0,dues:0,renterInsurance:0,leaseFees:0,deposit:0};
function near(a,b,epsilon=.00001){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=epsilon,a+' != '+b)}
test('Published example and the first month when the sign changes',()=>{
  assert.deepEqual(h.defaults,start);
  const v=h.compare(start),r=v.result;
  assert.equal(Math.round(r.last.difference),-11719);
  assert.equal(Math.round(r.last.stay),307092);
  assert.equal(Math.round(r.first.total),3141);
  assert.equal(r.closing,112500);
  assert.equal(v.crossing,76);assert.ok(v.path[75].difference<0&&v.path[76].difference>=0);
  assert.equal(Math.round(h.run({...start,years:10}).last.difference),42974);
  near(h.run({...start,price:v.parity}).last.difference,0);
  near(h.run({...start,growth:v.required}).last.difference,0);
});
test('An independent level-payment reference and constant principal at 0%',()=>{
  near(h.payment(100000,6,360),599.5505251527569);
  const r=h.run(clean);near(r.first.paid,800);near(r.principalPaid,9600);near(r.last.balance,86400);
  near(r.last.difference,12000);near(r.last.vsStay,10800);
  near(r.last.own,150000+2100*12);
});
test('A cash buyer gets no fictitious interest or principal',()=>{
  const r=h.run({...clean,down:100,rate:9.5});near(r.last.balance,0);near(r.first.paid,0);
  near(r.last.difference,12000);near(r.last.own,r.last.ownCash+120000);
});
test('The rent deposit is returned once, and loses its investment return',()=>{
  near(h.run({...clean,deposit:2}).last.difference,12000);
  const a=h.run({...clean,returns:8}),b=h.run({...clean,deposit:2,returns:8});
  near(a.last.rent-b.last.rent,160);
  near(a.presentDifference,a.last.difference/1.08);
});
test('Closed-form difference for a cash purchase with costs and investment returns',()=>{
  const r=h.run({...clean,down:100,returns:6,years:2,buyFees:1,sellFees:2,leaseFees:500,deposit:1});
  const k=1.06**(1/12);
  near(r.last.difference,(-121200+1500)*1.06**2+1000*(1.06**2-1)/(k-1)+117600-1000);
});
test('Delay pays current rent first and buys at the end of the wait',()=>{
  let v=h.run({...clean,preGrowth:21},6);
  near(v.price,132000);near(v.rows[5].own,v.rows[5].stay);
  near(v.rows[6].closing,26400);near(v.rows[6].payment,0);near(v.rows[7].payment,880);
  near(v.last.difference,6*100+6*1000);
  assert.deepEqual(h.compare(clean).waits.map(r=>r.delay),[0,6]);
  assert.equal(h.compare(start).waits.at(-1).last.month,60);
});
test('Sale haircut, fees and positive taxable gains are assessed once',()=>{
  let r=h.run({...clean,growth:20,resaleDiscount:10,sellFees:5,gainTax:25});
  near(r.last.sold,129600);near(r.last.saleFees,6480);near(r.last.gainTax,780);
  near(r.last.proceeds,129600-6480-780-86400);
  near(h.run({...clean,growth:-15,gainTax:30}).last.gainTax,0);
});
test('Rate resets affect the following month and the recast amortizes fully',()=>{
  let r=h.run({...clean,years:5,term:3,rate:3,reset:2,resetYear:1});
  near(r.rows[12].payment,h.payment(96000,3,36));near(r.rows[13].payment,h.payment(r.rows[12].balance,5,24));
  near(r.rows[36].balance,0);near(r.rows[37].payment,0);near(r.principalPaid,96000);
});
test('Equal principal, cash buffer and funding are different checks',()=>{
  const z=h.run(other);near(z.rows[1].principal,z.rows[80].principal);
  assert.ok(z.first.paid>z.rows[20].payment);assert.equal(z.meetsReserve,false);assert.equal(z.withinBudget,true);
  assert.equal(Math.round(z.last.difference),75784);assert.equal(z.firstDeficit,null);
  const poor=h.run({...clean,capital:5000});near(poor.shortfall,19000);assert.equal(poor.firstDeficit,0);
});
test('Expiry and caps prevent excess credits from becoming income',()=>{
  let a=h.run({...clean,rentCredit:9999,ownCredit:9999,creditMonths:4});
  near(a.rows[4].renterSpend,0);near(a.rows[4].ownerSpend,0);
  near(a.rows[5].renterSpend,1000);near(a.rows[5].ownerSpend,800);
  near(h.run({...clean,ownCredit:2000,creditMonths:4},6).creditReceived,0);
});
test('The opportunity comparison is invariant to common income and capital',()=>{
  const a=h.run(start),b=h.run({...start,budget:5000,capital:800000});
  near(a.last.difference,b.last.difference);near(a.last.vsStay,b.last.vsStay);
  assert.notEqual(a.last.own,b.last.own);
});
test('Annual cost steps start on month 13, without negative amortization',()=>{
  let r=h.run({...clean,years:2,rentGrowth:5,inflation:10,dues:100});
  near(r.rows[12].renterSpend,1000);near(r.rows[13].renterSpend,1050);near(r.rows[13].operating,110);
  for(const q of r.rows)assert.ok(q.principal>=0&&q.balance>=0);
});
test('Out-of-range values, typos, malformed data and an impossible delay fail',()=>{
  for(const x of [null,[],{price:-1},{price:'5'},{term:1.5},{rate:NaN},{down:101},{rate:1,reset:-2},{currency:'<i>'},{loan:3},{returns:Infinity},{amortization:'unknown'}])assert.throws(()=>h.validate(x));
  assert.throws(()=>h.run(clean,12));assert.throws(()=>h.run(clean,-1));
});
test('A flat, costless tie is reported without inventing a finite ceiling',()=>{
  const x=h.compare({...clean,rent:0,stayRent:0,down:100});
  near(x.result.last.difference,0);assert.equal(x.crossing,1);assert.equal(x.parity,null);
});
test('The shipped page is reproducible from the reviewed sources',()=>{
  let actual=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace(/\r\n/g,'\n');
  const preview=actual.includes('Visit the author on GitHub');
  assert.equal(actual,build(preview));
  assert.ok(!/<script[^>]*\ssrc=|<link[^>]+rel="stylesheet"|fetch\(|sendBeacon\(|localStorage/.test(actual));
  assert.ok(actual.includes("connect-src 'none'"));
});
