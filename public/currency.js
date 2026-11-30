(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const names=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const titles={MXN:'Pesos mexicanos',USD:'Dólares estadounidenses',CAD:'Dólares canadienses',GBP:'Libras esterlinas',AUD:'Dólares australianos'};
  const colors={MXN:'#009f73',USD:'#3a7bd5',CAD:'#e39b2f',GBP:'#8963c8',AUD:'#00a3b8'};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const amount=n=>n===null?'—':new Intl.NumberFormat('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(n)<.005?0:n);
  const money=n=>n===null?'—':'$'+amount(n);
  const neg=n=>n<-.005?'negative-cell':'';
  let data,month,filter='ALL',query='',showZero=false,summary;
  function render(){
    summary=root.MightyModel.treasurySummary(data.treasury,month);
    const m=summary.selected,last=data.treasury.monthly.filter(m=>m.closed).at(-1);
    $('currency-month').value=String(month);
    $('currency-status').className='badge '+(m.closed?'good':'warn');
    $('currency-status').textContent=m.closed?'Mes cerrado en ADMIN':'Captura provisional · sin cerrar';
    $('currency-cutoff').textContent=m.closed?`AL CIERRE DE ${names[month-1].toUpperCase()} ${data.year}`:`CAPTURA DE ${names[month-1].toUpperCase()} ${data.year}`;
    $('currency-last-close').disabled=!last||last.month===month;
    $('currency-period-note').textContent=m.closed?`Saldos registrados al cierre de ${names[month-1].toLowerCase()}. ${summary.closedCount} de ${summary.accounts.length} cuentas marcadas como conciliadas en ADMIN.`:`Movimientos capturados en ${names[month-1].toLowerCase()} al 29 nov 2026. El mes aún está incompleto; estos saldos pueden cambiar al terminar la conciliación.`;
    $('currency-total').innerHTML=`<span class="eyebrow">SALDO REGISTRADO · EQUIVALENTE EN MXN</span><strong class="${neg(summary.total)}">${money(summary.total)} <small>MXN</small></strong><p>${m.closed?'Al cierre de '+names[month-1].toLowerCase():'Con la captura parcial de '+names[month-1].toLowerCase()} · tipos de cambio del mes en ADMIN</p>`;
    $('currency-count').textContent=summary.accounts.filter(a=>Math.abs(a.balance)>=.005).length+' cuentas con saldo';
    $('currency-cards').innerHTML=summary.currencies.map(c=>`<button type="button" class="currency-card ${filter===c.code?'selected':''}" style="--currency:${colors[c.code]}" data-currency="${c.code}" aria-pressed="${filter===c.code}" aria-label="Ver cuentas en ${c.code}, saldo ${amount(c.balance)} ${c.code}"><div class="currency-card-top"><span class="currency-code">${c.code}</span><span class="currency-count">${c.active} con saldo</span></div><h2>${titles[c.code]}</h2><strong class="${neg(c.balance)}">${amount(c.balance)} <small>${c.code}</small></strong><p>${c.code==='MXN'?'Moneda base del estudio':'≈ '+money(c.equivalent)+' MXN'}</p><span class="currency-card-link">Ver cuentas <span aria-hidden="true">↗</span></span></button>`).join('');
    const notice=$('currency-notice');notice.hidden=false;
    if(!m.closed)notice.innerHTML='<strong>El mes sigue en captura.</strong> Aquí se muestran saldos de movimientos capturados. El balance mensual de Estudio usa proyecciones para este mes; sus cifras no son directamente comparables.';
    else if(summary.difference!==null&&Math.abs(summary.difference)>=.01)notice.innerHTML=`<strong>Diferencia por conciliar: ${money(summary.difference)} MXN.</strong> Las cuentas suman ${money(summary.total)} MXN y el balance general de ADMIN muestra ${money(m.adminBalance)} MXN. Conservamos ambos importes de origen; la causa de la diferencia está pendiente de validar.`;
    else if(summary.total===null)notice.innerHTML='<strong>Falta un tipo de cambio.</strong> Los saldos por moneda siguen visibles; el equivalente total en MXN no está disponible.';
    else notice.hidden=true;
    $('currency-negative').hidden=!summary.negative.length;
    $('currency-negative').textContent=summary.negative.length?`${summary.negative.length} ${summary.negative.length===1?'cuenta tiene saldo negativo registrado':'cuentas tienen saldo negativo registrado'}. Se conserva ese importe al sumar; revisa el detalle por cuenta.`:'';
    $('currency-rates').innerHTML=summary.currencies.filter(c=>c.code!=='MXN').map(c=>`<div><span>1 ${c.code}</span><strong>${Number.isFinite(c.rate)&&c.rate>0?money(c.rate)+' MXN':'Sin tasa'}</strong></div>`).join('');
    $('currency-source').href=data.sources.admin+'#gid='+data.treasury.sourceGid+'&range=F'+(8+7*(month-1))+':CH'+(8+7*(month-1));
    renderAccounts();
  }
  function renderAccounts(){
    const list=summary.accounts.filter(a=>(filter==='ALL'||a.currency===filter)&&(showZero||Math.abs(a.balance)>=.005)&&a.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(b.equivalent??0)-(a.equivalent??0));
    $('currency-filter').value=filter;
    $('currency-account-count').textContent=`${list.length} de ${summary.accounts.length} cuentas · ${filter==='ALL'?'todas las monedas':filter}`;
    $('currency-accounts').innerHTML=list.length?`<table><caption>Saldos registrados · ${names[month-1]} ${data.year} · incluye movimientos entre cuentas</caption><thead><tr><th scope="col">Cuenta</th><th scope="col">Moneda</th><th scope="col">Saldo en su moneda</th><th scope="col">Equivalente MXN</th><th scope="col">Cierre</th><th scope="col">Origen</th></tr></thead><tbody>${list.map(a=>`<tr><th scope="row">${esc(a.name)}${a.kind==='investment'?'<small class="account-kind">Inversión registrada</small>':''}</th><td><span class="currency-tag" style="--currency:${colors[a.currency]}">${esc(a.currency)}</span></td><td class="${neg(a.balance)}">${amount(a.balance)} ${esc(a.currency)}</td><td class="${neg(a.equivalent)}">${money(a.equivalent)}</td><td><span class="badge ${a.closed?'neutral':'warn'}">${a.closed?'Cerrado':'En captura'}</span></td><td><a href="${esc(data.sources.admin+'#gid='+data.treasury.sourceGid+'&range='+a.sourceCell)}" target="_blank" rel="noopener" aria-label="Ver ${esc(a.name)} en ADMIN">Ver ↗</a></td></tr>`).join('')}</tbody></table>`:`<div class="currency-empty">${showZero?'No hay cuentas que coincidan con estos filtros.':'No hay cuentas con saldo para estos filtros. Activa “Mostrar cuentas en cero” para verlas.'}</div>`;
  }
  function init(snapshot){
    data=snapshot;
    if(!data.treasury?.monthly?.length){$('view-currency').innerHTML='<div class="notice">Falta cargar los saldos por cuenta de ADMIN para esta lectura.</div>';return;}
    month=data.treasury.defaultMonth;
    $('currency-month').innerHTML=data.treasury.monthly.map(m=>`<option value="${m.month}">${names[m.month-1]} ${data.year} · ${m.closed?'cerrado':'captura provisional'}</option>`).join('');
    $('currency-month').addEventListener('change',e=>{month=Number(e.target.value);render();});
    $('currency-last-close').addEventListener('click',()=>{const last=data.treasury.monthly.filter(m=>m.closed).at(-1);if(last){month=last.month;render();}});
    $('currency-cards').addEventListener('click',e=>{const b=e.target.closest('[data-currency]');if(b){filter=filter===b.dataset.currency?'ALL':b.dataset.currency;render();}});
    $('currency-filter').addEventListener('change',e=>{filter=e.target.value;render();});
    $('currency-search').addEventListener('input',e=>{query=e.target.value;renderAccounts();});
    $('currency-show-zero').addEventListener('change',e=>{showZero=e.target.checked;renderAccounts();});
    render();
  }
  root.MightyCurrency={init};
})(window);
