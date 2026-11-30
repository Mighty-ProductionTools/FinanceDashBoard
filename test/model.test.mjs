import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const context={window:{}};
vm.runInNewContext(readFileSync('public/model.js','utf8'),context);
const {summarize,studioSummary}=context.window.MightyModel;

test('studio preserves an opening balance and treats overhead as already included',()=>{
  let opening=200;
  const monthly=Array.from({length:12},(_,i)=>{const m={month:i+1,closed:i<9,opening,income:100,outgo:120,overhead:30,closing:opening-20};opening=m.closing;return m;});
  const view=studioSummary({monthly},9);
  assert.equal(view.selected.opening,20);
  assert.equal(view.selected.closing,0);
  assert.equal(view.lastClosed.month,9);
  assert.equal(view.following.length,3);
  assert.equal(view.yearEnd,-40);
  assert.equal(view.minFuture,-40);
  assert.equal(monthly[9].outgo,120);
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
