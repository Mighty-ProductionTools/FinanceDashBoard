(function(){
  'use strict';
  const data=window.MIGHTY_DATA,model=window.MightyModel,$=id=>document.getElementById(id);
  const money=n=>n===null||n===undefined?'—':new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(n)<.005?0:n);
  const pct=n=>n===null?'—':new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(n*100)+'%';
  const compact=n=>{const a=Math.abs(n),v=a>=1e6?n/1e6:a>=1e3?n/1e3:n;return new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(v)+(a>=1e6?' M':a>=1e3?' mil':'');};
  const months=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const fullMonths=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const referenceMonth=Number(data.readDate.slice(5,7))-1;
  const state={code:data.projects[0].code,view:'studio',delay:0,month:referenceMonth};
  try{const old=JSON.parse(localStorage.getItem('mighty-finance-view')||'null');if(old&&data.projects.some(p=>p.code===old.code))state.code=old.code;}catch(e){}
  let activeSummary=null;
  const save=()=>{try{localStorage.setItem('mighty-finance-view',JSON.stringify({code:state.code}));}catch(e){}};
  const project=()=>data.projects.find(p=>p.code===state.code);
  function badge(s){return `<span class="badge ${s.cls}">${s.label}</span>`;}
  function gauge(id,label,value,colors,sub,status){
    const fraction=value===null?0:Math.min(1,Math.max(0,value)),length=251.327;
    const number=value===null?'—':new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(value*100);
    return `<article class="gauge-card" style="--stripe:linear-gradient(135deg,${colors[0]},${colors[1]})"><h2 class="gauge-label">${label}</h2><div class="gauge-svg-wrap"><svg class="gauge-svg" viewBox="0 0 180 104" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs><path d="M10,90 A80,80 0 0,1 170,90" fill="none" stroke="#e2e5ea" stroke-width="13" stroke-linecap="round"/>${fraction?`<path d="M10,90 A80,80 0 0,1 170,90" fill="none" stroke="url(#${id})" stroke-width="13" stroke-linecap="round" stroke-dasharray="${length}" stroke-dashoffset="${length*(1-fraction)}"/>`:''}</svg><div class="gauge-center"><span class="gauge-number" style="color:${colors[0]}">${number}${value===null?'':'<small>%</small>'}</span></div></div><p class="gauge-sub">${sub}</p>${badge(status)}</article>`;
  }
  function showView(name){
    state.view=name;document.querySelectorAll('[data-view]').forEach(b=>{const on=b.dataset.view===name;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
    ['studio','currency','project','portfolio','method'].forEach(v=>{$('view-'+v).hidden=v!==name;});
    if(name==='studio'){document.title='Estudio · MIGHTY Salud financiera';requestAnimationFrame(window.MightyStudio.draw);}
    if(name==='currency')document.title='Monedas · MIGHTY Salud financiera';
    if(name==='project')requestAnimationFrame(drawChart);
    if(name==='portfolio')renderPortfolio();
  }
  function selectProject(code){state.code=code;state.delay=0;$('delay').value='0';$('project-select').value=code;save();renderProject();showView('project');}
  function renderProject(){
    const p=project(),s=model.summarize(p,state.delay);activeSummary=s;
    $('project-title').textContent=p.code;document.title=p.code+' · MIGHTY Salud financiera';
    const warn=[];
    if(Math.abs(p.manualSpent)>.01)warn.push(`El “Total Spent” de origen contiene un ajuste de ${money(p.manualSpent)} cuyo periodo no está confirmado.`);
    if(Math.abs(p.manualDifference)>.01)warn.push(`La diferencia de presupuesto de origen contiene un ajuste adicional de ${money(p.manualDifference)} por clasificar.`);
    $('project-warning').hidden=!warn.length;
    $('project-warning').textContent=warn.join(' ')+' Estos ajustes no se incorporan al cálculo base del prototipo; el diagnóstico de presupuesto queda “Por validar”.';
    const palette=s.status.cls==='bad'?['#d12b45','#f58220']:s.status.cls==='warn'?['#d48500','#f58220']:s.hasAdjustment?['#3a7bd5','#00b8d4']:['#009b61','#00b8d4'];
    $('gauges').innerHTML=gauge('g1','PRESUPUESTO COMPROMETIDO',s.ratio,palette,'Gastado al cierre + pendiente',s.status)+gauge('g2','CONSUMIDO AL CIERRE',p.budget>0?p.spentClosed/p.budget:null,['#3a7bd5','#00b8d4'],'Del presupuesto de producción',{cls:'neutral',label:'Hasta octubre · meses cerrados'})+gauge('g3','COBERTURA DE PRODUCCIÓN',s.coverage,s.currentCash<0?['#d12b45','#f58220']:['#009b61','#00b8d4'],'Cobrado ÷ producción pagada · ene–oct',s.cashStatus);
    $('budget-values').innerHTML=[['Presupuesto',p.budget,''],['Gastado al cierre',p.spentClosed,''],['Pendiente de gastar',p.remaining,''],[s.headroom<0?'Sobrecosto previsto':'Holgura al terminar',Math.abs(s.headroom),s.headroom<0?'over':'emphasis']].map(([l,v,c])=>`<dl><dt>${l}</dt><dd class="${c}">${money(v)}</dd></dl>`).join('');
    const scale=Math.max(p.budget,s.eac,1),spent=p.spentClosed/scale*100,planned=p.remaining/scale*100,available=Math.max(0,s.headroom)/scale*100;
    $('budget-track').innerHTML=`<span class="spent" style="width:${Math.max(0,spent)}%"></span><span class="planned" style="width:${Math.max(0,planned)}%"></span><span class="available" style="width:${available}%"></span>${s.headroom<0?`<span class="limit" style="left:${p.budget/scale*100}%" title="Límite de presupuesto"></span>`:''}`;
    $('budget-track').setAttribute('aria-label',`Presupuesto ${money(p.budget)}; gastado ${money(p.spentClosed)}; pendiente ${money(p.remaining)}; holgura ${money(s.headroom)}`);
    $('budget-percent').textContent=p.budget>0?pct(s.ratio)+' comprometido':'Sin presupuesto';
    $('cash-summary').innerHTML=[['Cobrado · ene–oct',s.collected],['Producción pagada · ene–oct',s.paid],['Flujo de producción acumulado',s.currentCash]].map(([l,v])=>`<dl><dt>${l}</dt><dd class="${v<0?'negative':''}">${money(v)}</dd></dl>`).join('');
    $('overhead-explainer').innerHTML=`<strong>Overhead presupuestado: ${money(p.overheadBudget)}</strong> · ${pct(p.overheadRate)} del desglose de este proyecto. Esta vista sigue el flujo de producción del proyecto. El overhead pagado y proyectado del estudio ya está incluido en la pestaña Estudio; no se reparte entre proyectos sin una regla acordada.`;
    $('delay-label').textContent=state.delay===0?'Sin retraso':state.delay+' '+(state.delay===1?'mes':'meses');
    $('funding-result').textContent=money(s.funding);
    $('funding-result').style.color=s.funding>0?'#c22039':'#007a48';
    $('funding-note').textContent=s.funding>0?'Aporte para cubrir el flujo de producción entre octubre y diciembre. El flujo completo, con overhead, se consulta en Estudio.':'Sin déficit previsto en este flujo de producción entre octubre y diciembre. Consulta Estudio para ver los egresos completos, incluido el overhead.';
    $('shifted-note').textContent=s.shiftedOut>0?`${money(s.shiftedOut)} de cobros se desplazan a 2027. No se modelan gastos de 2027.`:'El escenario mantiene todos los cobros dentro de 2026.';
    $('insights').innerHTML=`<article class="insight"><h3>${s.hasAdjustment?'Presupuesto por validar':s.headroom<0?'Anticipar el sobrecosto':s.status.cls==='muted'?'Validar la planeación':'Proteger la holgura'}</h3><p>${s.hasAdjustment?'Hay ajustes de origen sin periodo o clasificación confirmados. Valídalos antes de usar el semáforo.':s.headroom<0?`El costo base previsto supera el presupuesto en ${money(-s.headroom)}. Revisar lo que falta producir y gastar.`:s.status.cls==='muted'?'No hay gasto cerrado ni futuro registrado. Esto no confirma que el proyecto esté terminado.':`La holgura estimada de producción es ${money(s.headroom)}. No equivale a utilidad del contrato.`}</p></article><article class="insight"><h3>Captura abierta separada</h3><p>${money(p.openCaptured)} registrados en meses abiertos quedan fuera de “Gastado al cierre”. Esos meses conservan la planeación de los productores.</p></article><article class="insight"><h3>Completar la lectura</h3><p>Sumar avance producido, cobros vencidos y moneda pendiente permitirá distinguir desviaciones de costo, calendario y tipo de cambio.</p></article>`;
    $('source-budget').href=data.sources.production+'#gid='+p.productionGid+'&range=A6:E7';
    $('source-cash').href=data.sources.admin+'#gid=1105454517&range=A'+p.flowRow+':CH'+p.flowRow;
    renderTable();renderMonth();requestAnimationFrame(drawChart);
  }
  function renderMonth(){
    const w=model.monthWindow(activeSummary,state.month),m=w.selected;
    $('flow-month').value=String(state.month);
    $('flow-month-status').className='badge '+(m.closed?'neutral':'warn');
    $('flow-month-status').textContent=m.closed?'Mes cerrado · datos reales':state.delay?'Mes abierto · escenario':'Mes abierto · proyección';
    $('month-rail').innerHTML=activeSummary.months.map((row,i)=>`<button type="button" class="month-chip ${row.closed?'closed':'projected'} ${i===state.month?'selected':''}" data-flow-month="${i}" aria-pressed="${i===state.month}" aria-label="Ver ${fullMonths[i]}, ${row.closed?'real':'proyectado'}"><strong>${months[i]}</strong><span>${i===referenceMonth?'Mes de lectura':row.closed?'Real':'Proy.'}</span></button>`).join('');
    $('month-detail').innerHTML=`<div class="month-detail-title"><strong>${fullMonths[state.month]} ${data.year}</strong><span>${m.closed?'Cobros y producción reales':'Cobros y producción proyectados'}${!m.closed&&state.delay?' · Escenario':''}</span></div><div class="month-numbers">${[['Disponible inicial · antes de overhead',w.opening],['Cobros del mes',m.income],['Producción',m.production??m.outgo],['Flujo del mes · antes de overhead',m.net],['Disponible final · antes de overhead',m.accumulated]].map(([l,v])=>`<dl><dt>${l}</dt><dd class="${v<0?'negative-cell':''}">${money(v)}</dd></dl>`).join('')}</div>`;
    $('forward-title').textContent=`De ${fullMonths[state.month].toLowerCase()} a diciembre`;
    $('forward-note').textContent='Meses cerrados con datos reales; meses abiertos con la proyección de esta lectura.';
    $('year-end-value').textContent=money(w.yearEnd);$('year-end-value').className=w.yearEnd<0?'negative-cell':'';
    $('forward-months').innerHTML=w.following.map((row,j)=>{const i=state.month+j;return `<article class="forward-card ${row.closed?'':'is-projected'}"><div class="forward-card-top"><h4>${fullMonths[i]}</h4><span class="badge ${row.closed?'neutral':'warn'}">${row.closed?'Real':state.delay?'Escenario':'Proyectado'}</span></div><dl><dt>Cobros</dt><dd>${money(row.income)}</dd><dt>Producción</dt><dd>${money(row.production??row.outgo)}</dd><dt>Flujo antes de overhead</dt><dd class="${row.net<0?'negative-cell':''}">${money(row.net)}</dd></dl><div class="forward-closing"><span>Acumulado antes de overhead</span><strong class="${row.accumulated<0?'negative-cell':''}">${money(row.accumulated)}</strong></div></article>`;}).join('');
  }
  function renderTable(){
    $('months-table').innerHTML=`<table><caption>Flujo mensual de ${project().code} · MXN · lectura al 29 nov 2026</caption><thead><tr><th>Mes</th><th>Estado</th><th>Cobros</th><th>Producción</th><th>Flujo de producción</th><th>Acumulado antes de overhead</th></tr></thead><tbody>${activeSummary.months.map((m,i)=>`<tr class="${m.closed?'':'future-row'}"><td>${fullMonths[i]}</td><td>${m.closed?'Cerrado':state.delay?'Escenario':'Proyectado'}</td><td>${money(m.income)}</td><td>${money(m.production??m.outgo)}</td><td class="${m.net<0?'negative-cell':''}">${money(m.net)}</td><td class="${m.accumulated<0?'negative-cell':''}">${money(m.accumulated)}</td></tr>`).join('')}</tbody></table>`;
  }
  function drawChart(){
    if(state.view!=='project'||!activeSummary)return;
    const node=$('flow-chart'),w=node.clientWidth;if(w<100)return;
    const h=w<600?240:250,left=w<600?40:54,right=12,top=24,bottom=32,plotW=w-left-right,plotH=h-top-bottom,step=plotW/12;
    const rows=activeSummary.months,all=rows.flatMap(m=>[m.income,m.outgo,m.accumulated]);
    let min=Math.min(0,...all),max=Math.max(1,...all);const span=max-min;max+=span*.12;if(min<0)min-=span*.08;
    const y=v=>top+(max-v)/(max-min)*plotH,x=i=>left+(i+.5)*step,zero=y(0);
    let svg=`<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="Flujo mensual en MXN. Selecciona un mes para ver importes; también disponibles en Ver importes."><defs><pattern id="future-shade" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#d8dfe8" stroke-width="1" opacity=".5"/></pattern></defs><rect x="${left+10*step}" y="${top}" width="${step*2}" height="${plotH}" fill="url(#future-shade)"/><rect x="${left+state.month*step}" y="${top}" width="${step}" height="${plotH}" fill="#3a7bd50c"/><text x="${left}" y="11">MXN</text><text x="${left+11*step}" y="11" text-anchor="middle">PROY.</text>`;
    for(let t=0;t<=4;t++){const v=min+(max-min)*t/4,yy=y(v);svg+=`<line x1="${left}" x2="${w-right}" y1="${yy}" y2="${yy}" stroke="#e1e6ec" stroke-width="1"/><text x="${left-8}" y="${yy+3}" text-anchor="end">${compact(v)}</text>`;}
    svg+=`<line x1="${left}" x2="${w-right}" y1="${zero}" y2="${zero}" stroke="#b7c0ce" stroke-width="1"/>`;
    const bw=Math.min(16,step*.23);
    rows.forEach((m,i)=>{const xx=x(i),production=m.production??m.outgo;svg+=`<rect x="${xx-bw-2}" y="${Math.min(y(m.income),zero)}" width="${bw}" height="${Math.abs(y(m.income)-zero)}" rx="2" fill="#00b77b" opacity="${m.closed?1:.6}"/><rect x="${xx+2}" y="${Math.min(y(production),zero)}" width="${bw}" height="${Math.abs(y(production)-zero)}" rx="2" fill="#f58220" opacity="${m.closed?1:.6}"/><rect x="${xx+2}" y="${Math.min(y(m.outgo),y(production))}" width="${bw}" height="${Math.abs(y(m.outgo)-y(production))}" rx="2" fill="#8963c8" opacity="${m.closed?1:.7}"/>`;if(w>=500||i%2===0||i===11)svg+=`<text x="${xx}" y="${h-10}" text-anchor="middle">${months[i]}</text>`;});
    const path=(start,end)=>rows.slice(start,end).map((m,j)=>(j?'L':'M')+x(start+j)+','+y(m.accumulated)).join(' ');
    svg+=`<path d="${path(0,10)}" fill="none" stroke="#3a7bd5" stroke-width="2.4"/><path d="${path(9,12)}" fill="none" stroke="#3a7bd5" stroke-width="2.4" stroke-dasharray="5 4"/>`;
    rows.forEach((m,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(m.accumulated)}" r="${i===state.month?4:2.5}" fill="#3a7bd5"/><g class="month-mark" data-month="${i}" role="button" tabindex="0" aria-label="${fullMonths[i]}, ${m.closed?'cerrado':'proyectado'}; cobros ${money(m.income)}, producción ${money(m.production??m.outgo)}, disponible ${money(m.accumulated)}"><title>${fullMonths[i]}: cobros ${money(m.income)} · producción ${money(m.production??m.outgo)} · disponible ${money(m.accumulated)}</title><rect class="hit" x="${left+i*step}" y="${top}" width="${step}" height="${plotH}" fill="transparent"/></g>`;});
    svg+='</svg>';node.innerHTML=svg;
  }
  function renderPortfolio(){
    const list=data.projects.map(p=>({p,s:model.summarize(p)}));
    const counts=[['Con sobrecosto',list.filter(x=>x.s.status.cls==='bad').length],['Presupuesto ajustado',list.filter(x=>x.s.status.cls==='warn').length],['Ajustes por validar',list.filter(x=>x.s.hasAdjustment).length],['Con déficit de flujo',list.filter(x=>x.s.currentCash<-.01).length]];
    $('portfolio-counts').innerHTML=counts.map(([l,n])=>`<div><strong>${n}</strong><span>${l}</span></div>`).join('');
    const order={bad:0,neutral:1,warn:2,good:3,muted:4};list.sort((a,b)=>order[a.s.status.cls]-order[b.s.status.cls]);
    $('project-cards').innerHTML=list.map(({p,s})=>{const scale=Math.max(p.budget,s.eac,1);return `<button type="button" class="project-card" data-project="${esc(p.code)}" aria-label="Ver detalle de ${esc(p.code)}"><div class="card-top"><h3>${esc(p.code)}</h3>${badge(s.status)}</div><dl><dt>Presupuesto</dt><dd>${money(p.budget)}</dd><dt>Costo base previsto</dt><dd>${money(s.eac)}</dd><dt>${s.headroom<0?'Sobrecosto':'Holgura'}</dt><dd style="color:${s.headroom<0?'#c22039':'#007a48'}">${money(Math.abs(s.headroom))}</dd></dl><div class="mini-track"><span class="spent" style="width:${Math.max(0,p.spentClosed/scale*100)}%"></span><span class="planned" style="width:${Math.max(0,p.remaining/scale*100)}%"></span></div><div class="card-cash">Antes de overhead · ene–oct <b>${money(s.currentCash)}</b></div><div class="card-bottom"><span>Producción · overhead en Estudio</span><span aria-hidden="true">Ver proyecto ↗</span></div></button>`;}).join('');
  }
  $('project-select').innerHTML=data.projects.map(p=>`<option value="${esc(p.code)}">${esc(p.code)} · Ver proyecto</option>`).join('');$('project-select').value=state.code;
  $('project-select').addEventListener('change',e=>selectProject(e.target.value));
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
  $('project-cards').addEventListener('click',e=>{const b=e.target.closest('[data-project]');if(b){selectProject(b.dataset.project);window.scrollTo({top:0,behavior:'auto'});}});
  $('delay').addEventListener('input',e=>{state.delay=Number(e.target.value);renderProject();});
  $('reset-scenario').addEventListener('click',()=>{state.delay=0;$('delay').value='0';renderProject();});
  $('show-months').addEventListener('click',()=>{const show=$('months-table').hidden;$('months-table').hidden=!show;$('show-months').setAttribute('aria-expanded',String(show));$('show-months').textContent=show?'Ocultar importes':'Ver todos los importes';});
  function setMonth(index){state.month=index;renderMonth();requestAnimationFrame(drawChart);}
  $('flow-month').innerHTML=fullMonths.map((name,i)=>`<option value="${i}">${name} 2026${i===referenceMonth?' · mes de lectura':''}</option>`).join('');
  $('flow-month').addEventListener('change',e=>setMonth(Number(e.target.value)));
  $('current-month').addEventListener('click',()=>setMonth(referenceMonth));
  $('month-rail').addEventListener('click',e=>{const b=e.target.closest('[data-flow-month]');if(b)setMonth(Number(b.dataset.flowMonth));});
  function chooseMonth(e){const mark=e.target.closest('[data-month]');if(!mark)return;if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;if(e.type==='keydown')e.preventDefault();setMonth(Number(mark.dataset.month));}
  $('flow-chart').addEventListener('click',chooseMonth);$('flow-chart').addEventListener('keydown',chooseMonth);
  $('admin-source').href=data.sources.admin;$('production-source').href=data.sources.production;
  let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(drawChart,70);}).observe($('flow-chart'));
  $('snapshot-date').textContent='Lectura: '+data.readDate+' · Sin actualización automática';
  window.MightyStudio.init(data);window.MightyCurrency.init(data);renderProject();renderPortfolio();showView('studio');
})();
