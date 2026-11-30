import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const context={window:{}};
vm.runInNewContext(readFileSync('public/model.js','utf8'),context);
const {summarize,studioSummary,treasurySummary}=context.window.MightyModel;

test('studio preserves an opening balance and treats overhead as already included',()=>{
  let opening=200;
  const monthly=Array.from({length:12},(_,i)=>{const m={month:i+1,closed:i<9,opening,income:100,outgo:120,incomeReal:80,outgoReal:90,overhead:30,closing:opening-20};opening=m.closing;return m;});
  const view=studioSummary({monthly},9);
  assert.equal(view.selected.opening,20);
  assert.equal(view.selected.closing,0);
  assert.equal(view.lastClosed.month,9);
  assert.equal(view.following.length,3);
  assert.equal(view.yearEnd,-40);
  assert.equal(view.minFuture,-40);
  assert.equal(monthly[9].outgo,120);
  assert.equal(view.net,-10);
  assert.equal(view.reconciliation,-10);
  assert.equal(view.selected.opening+view.net+view.reconciliation,view.selected.closing);
});

function treasuryFixture(){return {monthly:[{month:10,closed:true,adminBalance:350,fx:{MXN:1,USD:20,CAD:13},accounts:[
  {id:'peso',name:'Cuenta pesos',currency:'MXN',kind:'account',balance:100,closed:true},
  {id:'usd',name:'Cuenta dólares',currency:'USD',kind:'account',balance:10,closed:true},
  {id:'cad',name:'Cuenta canadiense',currency:'CAD',kind:'investment',balance:5,closed:true},
  {id:'plan',name:'BANCO PROYECCION',currency:'MXN',kind:'projection',balance:100000,closed:false}
]}]};}
test('currency balances preserve native units and exclude projected accounts',()=>{
  const data=treasuryFixture(),view=treasurySummary(data,10);
  assert.equal(view.accounts.length,3);
  assert.equal(view.total,365);
  assert.equal(view.difference,15);
  assert.equal(view.currencies.find(c=>c.code==='USD').balance,10);
  assert.equal(view.currencies.find(c=>c.code==='CAD').equivalent,65);
  assert.equal(view.closedCount,3);
  data.monthly[0].accounts[0].balance-=80;
  data.monthly[0].accounts[1].balance+=4;
  assert.equal(treasurySummary(data,10).total,365);
  assert.throws(()=>treasurySummary(data,12),/no recorded account balances/);
});
test('currency totals retain negative balances and refuse incomplete conversion',()=>{
  const data=treasuryFixture();
  data.monthly[0].accounts[0].balance=-50;
  const view=treasurySummary(data,10);
  assert.equal(view.total,215);
  assert.equal(view.negative.length,1);
  delete data.monthly[0].fx.CAD;
  assert.equal(treasurySummary(data,10).total,null);
});
test('studio handles fully open and fully closed years',()=>{
  const monthly=Array.from({length:12},(_,i)=>({month:i+1,closed:false,closing:1}));
  assert.equal(studioSummary({monthly},0).lastClosed,null);
  monthly.forEach(m=>m.closed=true);
  assert.equal(studioSummary({monthly},11).minFuture,null);
  assert.equal(studioSummary({monthly},11).following.length,1);
  assert.throws(()=>studioSummary({monthly},12),/Invalid month/);
});
test('delaying planned collections preserves closed months and tracks money outside the year',()=>{
  const p={budget:1000,spentClosed:200,remaining:400,manualSpent:0,manualDifference:0,monthly:Array.from({length:12},(_,i)=>({closed:i<10,income:100,outgo:50}))};
  const a=summarize(p),b=summarize(p,2);
  assert.equal(b.collected,a.collected);assert.equal(b.paid,a.paid);assert.equal(b.eac,a.eac);
  assert.equal(b.shiftedOut,200);
  assert.equal(b.months.reduce((s,m)=>s+m.income,0)+b.shiftedOut,1200);
  assert.equal(b.months[9].accumulated,a.months[9].accumulated);
});
