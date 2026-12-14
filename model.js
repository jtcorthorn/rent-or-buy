/* Rent or Buy | Deterministic, currency-agnostic monthly cash flows.
 * All quoted annual rates are percentages. Mortgage rates are nominal.
 * Other annual rates are effective. Period zero is today, cash flows end each month.
 */
'use strict';
const Housing = (() => {
  const defaults = Object.freeze({
    currency:'USD', price:480000, rent:2320, stayRent:2060, years:5,
    down:20, rate:5.75, term:30, capital:156000, reserve:24000, budget:3850,
    growth:3.25, preGrowth:1, returns:4.75, rentGrowth:3.25, inflation:2.5,
    buyFees:2.5, initialWorks:4500, sellFees:5.5, gainTax:0, resaleDiscount:0,
    propertyTax:0.95, repairs:0.8, insurance:115, dues:85, renterInsurance:20,
    deposit:1, leaseFees:300, rentCredit:0, ownCredit:0, creditMonths:0,
    reset:0, resetYear:5, amortization:'level'
  });
  const currencies = ['USD','EUR','GBP','CAD','AUD','NZD','CHF','SGD','CNY','HKD','JPY','KRW','INR','AED','BRL','CLP','MXN','ZAR','SEK','NOK','DKK','PLN','TWD','THB','ILS','CZK','COP','IDR','PHP','MYR','VND','TRY','SAR','Other'];
  const ranges = {
    price:[1,1e12],rent:[0,1e10],stayRent:[0,1e10],years:[1,30,1],down:[0,100],rate:[0,40],term:[1,50,1],
    capital:[0,1e12],reserve:[0,1e12],budget:[0,1e10],growth:[-30,40],preGrowth:[-50,50],returns:[-20,40],
    rentGrowth:[-25,40],inflation:[-20,40],buyFees:[0,50],initialWorks:[0,1e11],sellFees:[0,50],gainTax:[0,100],
    resaleDiscount:[0,90],propertyTax:[0,20],repairs:[0,20],insurance:[0,1e9],dues:[0,1e9],renterInsurance:[0,1e9],
    deposit:[0,24],leaseFees:[0,1e10],rentCredit:[0,1e10],ownCredit:[0,1e10],creditMonths:[0,360,1],
    reset:[-40,40],resetYear:[1,49,1]
  };
  const choices={currency:currencies,amortization:['level','equal']};
  function validate(input={}){
    if(input===null||Array.isArray(input)||typeof input!=='object')throw Error('Provide one JSON object.');
    const data={...defaults};
    for(const [key,value] of Object.entries(input)){
      if(!Object.hasOwn(defaults,key))throw Error('Unknown input: '+key);
      if(Object.hasOwn(choices,key)){
        if(!choices[key].includes(value))throw Error('Unsupported '+key+'.');
      }else{
        let [min,max,integer]=ranges[key];
        if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))
          throw Error(key+' must be '+(integer?'a whole number ':'')+'between '+min+' and '+max+'.');
      }
      data[key]=value;
    }
    if(data.rate+data.reset<0||data.rate+data.reset>60)throw Error('After the rate change, the mortgage rate must be between 0 and 60%.');
    if(data.reset!==0&&data.resetYear>=data.term)throw Error('Set the rate change before the final year of the loan or use a zero change.');
    return data;
  }
  function payment(principal,rate,months){
    if(principal===0||months===0)return 0;
    const i=rate/1200;
    return i===0?principal/months:principal*i/(-Math.expm1(-months*Math.log1p(i)));
  }
  function loan(data,amount){
    const n=data.term*12;
    let balance=amount,rate=data.rate,instalment=payment(balance,rate,n);
    return function next(j){
      if(j>n||amount<=0)return {paid:0,interest:0,principal:0,balance:0};
      if(j===data.resetYear*12+1&&data.reset!==0){
        rate+=data.reset;instalment=payment(balance,rate,n-j+1);
      }
      let interest=balance*rate/1200;
      let principal=j===n?balance:Math.min(balance,data.amortization==='equal'?amount/n:instalment-interest);
      balance=Math.max(0,balance-principal);
      return {paid:principal+interest,interest,principal,balance};
    };
  }
  function liquidation(s,price,months,balance){
    let sold=price*(1+s.growth/100)**(months/12)*(1-s.resaleDiscount/100);
    const saleFees=sold*s.sellFees/100;
    const gainTax=Math.max(0,sold-saleFees-price)*s.gainTax/100;
    return {sold,saleFees,gainTax,proceeds:sold-saleFees-gainTax-balance};
  }
  /* Waiters stay at today's address, then buy at the end of the selected month.
   * The same-home rental moves today. No path changes the common exit date. */
  function project(s,delay=0,length=s.years*12,trace=false){
    if(!Number.isInteger(delay)||delay<0||delay>=length)throw Error('Buy before the comparison ends.');
    const price=s.price*(1+s.preGrowth/100)**(delay/12);
    const down=price*s.down/100,fees=price*s.buyFees/100;
    const closing=down+fees+s.initialWorks,borrowed=price-down,step=loan(s,borrowed);
    const deposit=s.rent*s.deposit,k=(1+s.returns/100)**(1/12);
    let own=s.capital,rent=s.capital-deposit-s.leaseFees,stay=s.capital;
    let interestPaid=0,principalPaid=0,operatingPaid=0,creditReceived=0;
    let freeAtClose=0,minOwn=Infinity,minRent=rent,minStay=stay,firstDeficit=null;
    let first=null,peak=0,last=null,rows=[];
    let balance=borrowed,firstRental=0;
    for(let t=0;t<=length;t++){
      let j=t-delay;
      let pay={paid:0,interest:0,principal:0,balance:0},op=0,ownerSpend=0,renterSpend=0,staySpend=0;
      let ownerCredit=0,renterCredit=0;
      if(t>0){
        const growth=(1+s.rentGrowth/100)**Math.floor((t-1)/12),infl=(1+s.inflation/100)**Math.floor((t-1)/12);
        const active=t<=s.creditMonths;
        renterCredit=active?Math.min(s.rent*growth,s.rentCredit):0;
        renterSpend=s.rent*growth+s.renterInsurance*infl-renterCredit;
        staySpend=s.stayRent*growth+s.renterInsurance*infl-(active?Math.min(s.stayRent*growth,s.rentCredit):0);
        if(t===1)firstRental=renterSpend;
        if(j>0){
          pay=step(j);balance=pay.balance;
          op=(price*(s.propertyTax+s.repairs)/1200+s.insurance+s.dues)*infl;
          ownerCredit=active?Math.min(s.ownCredit,pay.paid+op):0;
          ownerSpend=pay.paid+op-ownerCredit;
          if(j===1)first={...pay,operating:op,total:ownerSpend,credit:ownerCredit,gross:pay.paid+op};
          peak=Math.max(peak,ownerSpend);
          interestPaid+=pay.interest;principalPaid+=pay.principal;operatingPaid+=op;creditReceived+=ownerCredit;
        }else ownerSpend=staySpend;
        own=own*k+s.budget-ownerSpend;
        rent=rent*k+s.budget-renterSpend;
        stay=stay*k+s.budget-staySpend;
      }
      if(j===0){own-=closing;freeAtClose=own}
      minOwn=Math.min(minOwn,own);minRent=Math.min(minRent,rent);minStay=Math.min(minStay,stay);
      if(firstDeficit===null&&own<-.005)firstDeficit=t;
      if(!trace&&t!==length)continue;
      const exit=j>=0?liquidation(s,price,j,balance):{sold:0,saleFees:0,gainTax:0,proceeds:0};
      const ownEnd=own+exit.proceeds,rentEnd=rent+deposit;
      last={month:t,ownerSpend,renterSpend,staySpend,ownCash:own,rentCash:rent,stayCash:stay,
        payment:pay.paid,interest:pay.interest,principal:pay.principal,balance:j>=0?balance:0,operating:op,
        ownerCredit,renterCredit,closing:j===0?closing:0,rentEntry:t===0?deposit+s.leaseFees:0,
        ...exit,own:ownEnd,rent:rentEnd,stay,difference:ownEnd-rentEnd,vsStay:ownEnd-stay};
      if(trace)rows.push(last);
    }
    return {delay,length,price,down,fees,closing,borrowed,deposit,first,firstRental,freeAtClose,peak,firstDeficit,
      minOwn,minRent,minStay,reserveGap:Math.max(0,s.reserve-freeAtClose),shortfall:Math.max(0,-freeAtClose),
      meetsReserve:minOwn>=s.reserve-.005,withinBudget:peak<=s.budget+.005,creditReceived,
      interestPaid,principalPaid,operatingPaid,last,presentDifference:last.difference/k**length,rows};
  }
  function run(input,delay=0){
    const s=validate(input);return project(s,delay,s.years*12,true);
  }
  function solve(s){
    /* Only quote a price ceiling when a lower price helps throughout the bracket.
       Change the price but keep the exact rental alternative and all other inputs. */
    const diff=(key,x)=>project({...s,[key]:x}).last.difference;
    let top=Math.min(1e12,s.price*2),low=1;
    let parity=null,priceStatus='below',required=null,growthStatus='above';
    const flat=[low,s.price,top,1e12].every(p=>Math.abs(diff('price',p))<.005);
    if(flat)priceStatus='flat';
    else if(diff('price',low)>=0){
      while(top<1e12&&diff('price',top)>0)top=Math.min(1e12,top*2);
      if(diff('price',top)<=0){
        for(let i=0;i<60;i++){let mid=(low+top)/2;if(diff('price',mid)>=0)low=mid;else top=mid}
        parity=low;priceStatus='inside';
      }else priceStatus='above';
    }else if(diff('price',s.price)>=0||diff('price',1e12)>=0)priceStatus='reverse';
    low=-30;top=40;
    if(diff('growth',low)>=0)growthStatus='below';
    else if(diff('growth',top)>=0){
      for(let i=0;i<40;i++){let mid=(low+top)/2;if(diff('growth',mid)>=0)top=mid;else low=mid}
      required=top;growthStatus='inside';
    }
    return {parity,priceStatus,required,growthStatus};
  }
  function compare(input={}){
    const s=validate(input),result=project(s,0,s.years*12,true);
    const path=project(s,0,360,true).rows;
    const crossing=path.find(x=>x.month>0&&x.difference>=-.005)?.month??null;
    const reversal=crossing==null?null:path.find(x=>x.month>crossing&&x.difference<-.005)?.month??null;
    const waits=[0,6,12,18,24].filter(t=>t<s.years*12).map(t=>project(s,t));
    const shocks=[
      ['No price growth',{growth:0}],['Sale price 10% lower',{resaleDiscount:100*(1-(1-s.resaleDiscount/100)*.9)}],
      ['Fixed rate +1.5 points',{rate:Math.min(40,s.rate+1.5),reset:0}],['Higher repair costs',{repairs:Math.min(20,s.repairs+1)}],
      ['Move in two years',{years:2}],['No housing credits',{rentCredit:0,ownCredit:0}]];
    const tests=shocks.map(([title,patch])=>({title,patch,result:project({...s,...patch})}));
    return {s,result,path,crossing,reversal,waits,tests,...solve(s)};
  }
  return Object.freeze({defaults,validate,choices,ranges,payment,compare,run});
})();
if(typeof module!=='undefined'&&module.exports){
  module.exports=Housing;
  if(require.main===module){
    try{
      const input=process.argv[2]?JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')):{};
      const {s,result:r,crossing,parity,required}=Housing.compare(input);
      const money=v=>Math.round(v).toLocaleString('en-US');
      console.log('Rent or Buy | '+s.currency+' | '+s.years+' years');
      console.log('Cash at closing: '+money(r.closing)+' | First month owning: '+money(r.first.total));
      console.log('Rent: '+money(r.last.rent)+' | Buy: '+money(r.last.own)+' | Stay: '+money(r.last.stay));
      console.log('Buy minus rent: '+money(r.last.difference));
      console.log('First month at or above rent: '+(crossing??'none within 30 years'));
      console.log('Break-even price: '+(parity===null?'outside range':money(parity))+' | Annual price growth needed: '+(required===null?'outside range':required.toFixed(2)+'%'));
      if(!r.meetsReserve||!r.withinBudget)console.log('Check liquidity and monthly costs before relying on this comparison.');
    }catch(error){console.error('Input error: '+error.message);process.exitCode=1}
  }
}
