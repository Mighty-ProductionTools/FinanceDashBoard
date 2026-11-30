(function(root){
  'use strict';
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  function summarize(p,delay=0){
    const closed=p.monthly.filter(m=>m.closed);
    const collected=sum(closed.map(m=>m.income)),paid=sum(closed.map(m=>m.outgo));
    const eac=p.spentClosed+p.remaining,headroom=p.budget-eac;
    const ratio=p.budget>0?eac/p.budget:null;
    const hasAdjustment=Math.abs(p.manualSpent)>.01||Math.abs(p.manualDifference)>.01;
    let status=hasAdjustment?{cls:'neutral',label:'Por validar'}:eac===0?{cls:'muted',label:'Sin actividad'}:headroom<-.01?{cls:'bad',label:'Sobrecosto previsto'}:headroom/p.budget<=.05?{cls:'warn',label:'Ajustado'}:{cls:'good',label:'Dentro del presupuesto'};
    const months=p.monthly.map(m=>({...m,income:m.closed?m.income:0}));
    let shiftedOut=0;
    p.monthly.forEach((m,i)=>{if(!m.closed){const dest=i+delay;if(dest<months.length)months[dest].income+=m.income;else shiftedOut+=m.income;}});
    let accumulated=0;months.forEach(m=>{m.net=m.income-m.outgo;accumulated+=m.net;m.accumulated=accumulated;});
    const currentCash=collected-paid;
    const minFuture=Math.min(currentCash,...months.filter(m=>!m.closed).map(m=>m.accumulated));
    const coverage=paid>0?collected/paid:null;
    const cashStatus=paid===0?{cls:'muted',label:collected===0?'Sin actividad de caja':'Sin pagos registrados'}:currentCash>=-.01?{cls:'good',label:'Cubre sus pagos'}:{cls:'bad',label:'Requiere financiamiento'};
    return {collected,paid,eac,headroom,ratio,hasAdjustment,status,months,shiftedOut,currentCash,coverage,cashStatus,funding:Math.max(0,-minFuture)};
  }
  function monthWindow(summary,index){
    if(!Number.isInteger(index)||index<0||index>=summary.months.length)throw new RangeError('Invalid month');
    const selected=summary.months[index],following=summary.months.slice(index);
    return {selected,opening:index===0?0:summary.months[index-1].accumulated,following,yearEnd:summary.months.at(-1).accumulated};
  }
  function studioSummary(studio,index){
    const months=studio.monthly;
    if(!Number.isInteger(index)||index<0||index>=months.length)throw new RangeError('Invalid month');
    const closed=months.filter(m=>m.closed),future=months.filter(m=>!m.closed);
    const selected=months[index],net=selected.incomeReal-selected.outgoReal;
    return {selected,net,reconciliation:selected.closing-selected.opening-net,following:months.slice(index),lastClosed:closed.at(-1)||null,yearEnd:months.at(-1).closing,minFuture:future.length?Math.min(...future.map(m=>m.closing)):null};
  }
  function treasurySummary(treasury,month){
    const selected=treasury.monthly.find(m=>m.month===month);
    if(!selected)throw new RangeError('Month has no recorded account balances');
    const order=['MXN','USD','CAD','GBP','AUD'];
    const accounts=selected.accounts.filter(a=>a.kind!=='projection'&&a.name!=='BANCO PROYECCION').map(a=>{
      const rate=selected.fx[a.currency],valid=Number.isFinite(rate)&&rate>0&&Number.isFinite(a.balance);
      return {...a,equivalent:valid?a.balance*rate:null};
    });
    const currencies=order.map(code=>{
      const list=accounts.filter(a=>a.currency===code),balance=sum(list.map(a=>a.balance));
      return {code,balance,count:list.length,active:list.filter(a=>Math.abs(a.balance)>=.005).length,rate:selected.fx[code],equivalent:list.some(a=>a.equivalent===null)?null:sum(list.map(a=>a.equivalent))};
    });
    const total=accounts.some(a=>a.equivalent===null)?null:sum(accounts.map(a=>a.equivalent));
    return {selected,accounts,currencies,total,difference:total===null?null:total-selected.adminBalance,negative:accounts.filter(a=>a.balance<-.005),closedCount:accounts.filter(a=>a.closed).length};
  }
  root.MightyModel={summarize,monthWindow,studioSummary,treasurySummary};
  if(typeof module!=='undefined')module.exports={summarize,monthWindow,studioSummary,treasurySummary};
})(typeof window==='undefined'?globalThis:window);
