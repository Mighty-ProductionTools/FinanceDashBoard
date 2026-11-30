(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const names=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const short=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const money=n=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(n)<.005?0:n);
  const compact=n=>new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(n/1e6)+' M';
  const neg=n=>n<-.005?'negative-cell':'';
  let data,index,reference;
  function choose(i){index=i;render();draw();}
  function render(){
    const s=root.MightyModel.studioSummary(data.studio,index),m=s.selected,last=s.lastClosed;
    $('studio-kpis').innerHTML=[
      [last?'Balance ADMIN al último cierre':'Balance inicial',last?last.closing:data.studio.monthly[0].opening,last?names[last.month-1]+' · cerrado':'Sin meses cerrados'],
      ['Flujo de '+names[index].toLowerCase(),m.incomeReal-m.outgoReal,m.closed?'Flujo externo · cerrado':'Flujo externo · proyectado'],
      ['Balance a diciembre',s.yearEnd,data.studio.monthly.at(-1).closed?'Cierre registrado en ADMIN':'Cierre previsto según ADMIN']
    ].map(([label,value,note],i)=>`<article class="studio-kpi ${i===2?'featured':''}"><span class="eyebrow">${label}</span><strong class="${neg(value)}">${money(value)}</strong><p>${note}</p></article>`).join('');
    $('studio-month').value=String(index);
    $('studio-month-status').className='badge '+(m.closed?'neutral':'warn');
    $('studio-month-status').textContent=m.closed?'Mes cerrado':'Mes abierto · proyección';
    $('studio-month-rail').innerHTML=data.studio.monthly.map((row,i)=>`<button type="button" class="month-chip ${row.closed?'closed':'projected'} ${i===index?'selected':''}" data-studio-month="${i}" aria-pressed="${i===index}" aria-label="Ver ${names[i]} del estudio, ${row.closed?'cerrado':'proyectado'}"><strong>${short[i]}</strong><span>${i===reference?'Mes de lectura':row.closed?'Cerrado':'Proy.'}</span></button>`).join('');
    $('studio-detail').innerHTML=`<div class="studio-detail-top"><h3>${names[index]} ${data.year}</h3><span>${m.closed?'Mes conciliado en ADMIN':'Proyección del mes abierto'}</span></div><div class="studio-equation">${[[m.closed?'Ingresos reales':'Ingresos previstos',m.incomeReal],[m.closed?'Egresos reales':'Egresos previstos',m.outgoReal],['Flujo neto externo',s.net],['Balance de ADMIN',m.closing]].map(([l,n],i)=>`<dl class="${i===3?'result':''}"><dt>${l}</dt><dd class="${neg(n)}">${money(n)}</dd></dl>`).join('')}</div><div class="studio-detail-bottom"><span><i class="dot purple"></i> Overhead incluido en egresos <b>${money(m.overhead)}</b></span><span>Balance anterior <b>${money(m.opening)}</b></span></div>${Math.abs(s.reconciliation)>=.01?`<details class="balance-reconciliation"><summary>Diferencia entre el flujo y el balance: ${money(s.reconciliation)} MXN</summary><p>Balance anterior ${money(m.opening)} + flujo neto externo ${money(s.net)} + diferencia ${money(s.reconciliation)} = balance de ADMIN ${money(m.closing)}. Esta diferencia agrupa el efecto neto de los renglones excluidos, incluidos saldos iniciales y movimientos internos; su composición está pendiente de conciliar.</p></details>`:''}`;

    $('studio-forward-title').textContent='De '+names[index].toLowerCase()+' a diciembre';
    $('studio-forward').innerHTML=s.following.map(m=>`<article class="forward-card ${m.closed?'':'is-projected'}"><div class="forward-card-top"><h4>${names[m.month-1]}</h4><span class="badge ${m.closed?'neutral':'warn'}">${m.closed?'Cerrado':'Proyectado'}</span></div><dl><dt>Balance anterior</dt><dd>${money(m.opening)}</dd><dt>${m.closed?'Ingresos reales':'Ingresos previstos'}</dt><dd>${money(m.incomeReal)}</dd><dt>${m.closed?'Egresos reales':'Egresos previstos'}</dt><dd>${money(m.outgoReal)}</dd><dt class="overhead-included">De ellos, overhead</dt><dd class="overhead-included">${money(m.overhead)}</dd><dt>Flujo del mes</dt><dd class="${neg(m.incomeReal-m.outgoReal)}">${money(m.incomeReal-m.outgoReal)}</dd></dl><div class="forward-closing"><span>Balance de ADMIN</span><strong class="${neg(m.closing)}">${money(m.closing)}</strong></div></article>`).join('');
  }
  function draw(){
    if(!data||$('view-studio').hidden)return;
    const node=$('studio-chart'),w=node.clientWidth;if(w<100)return;
    const h=w<600?240:270,left=46,right=10,top=22,bottom=32,step=(w-left-right)/12,ph=h-top-bottom,rows=data.studio.monthly;
    const values=rows.flatMap(m=>[m.incomeReal,m.outgoReal,m.closing]);let min=Math.min(0,...values),max=Math.max(1,...values);const span=max-min;max+=span*.12;if(min<0)min-=span*.08;
    const y=n=>top+(max-n)/(max-min)*ph,x=i=>left+(i+.5)*step,z=y(0),bw=Math.min(17,step*.24);
    let svg=`<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="Flujo mensual total del estudio en MXN. Selecciona un mes para consultar sus importes."><defs><pattern id="studio-future" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#d8dfe8" stroke-width="1" opacity=".6"/></pattern></defs>`;
    rows.forEach((m,i)=>{if(!m.closed)svg+=`<rect x="${left+i*step}" y="${top}" width="${step}" height="${ph}" fill="url(#studio-future)"/>`;});
    svg+=`<rect x="${left+index*step}" y="${top}" width="${step}" height="${ph}" fill="#3a7bd50c"/><text x="${left}" y="12">MXN</text>`;
    for(let t=0;t<=4;t++){const n=min+(max-min)*t/4,yy=y(n);svg+=`<line x1="${left}" x2="${w-right}" y1="${yy}" y2="${yy}" stroke="#e1e6ec"/><text x="${left-7}" y="${yy+3}" text-anchor="end">${compact(n)}</text>`;}
    svg+=`<line x1="${left}" x2="${w-right}" y1="${z}" y2="${z}" stroke="#b7c0ce"/>`;
    rows.forEach((m,i)=>{[[m.incomeReal,-bw-2,'#00b77b'],[m.outgoReal,2,'#f58220']].forEach(([n,dx,color])=>{svg+=`<rect x="${x(i)+dx}" y="${Math.min(y(n),z)}" width="${bw}" height="${Math.abs(y(n)-z)}" rx="2" fill="${color}" opacity="${m.closed?1:.55}"/>`;});if(w>=500||i%2===0||i===11)svg+=`<text x="${x(i)}" y="${h-10}" text-anchor="middle">${short[i]}</text>`;if(i>0)svg+=`<path d="M${x(i-1)} ${y(rows[i-1].closing)} L${x(i)} ${y(m.closing)}" fill="none" stroke="#3a7bd5" stroke-width="2.5" ${m.closed?'':'stroke-dasharray="5 4"'}/>`;});
    rows.forEach((m,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(m.closing)}" r="${i===index?4.5:2.5}" fill="#3a7bd5"/><g class="month-mark" data-studio-month="${i}" role="button" tabindex="0" aria-label="${names[i]}, ${m.closed?'cerrado':'proyectado'}; ingresos ${money(m.incomeReal)}, egresos ${money(m.outgoReal)}, balance total ${money(m.closing)}"><title>${names[i]} · Balance total ${money(m.closing)}</title><rect class="hit" x="${left+i*step}" y="${top}" width="${step}" height="${ph}" fill="transparent"/></g>`;});
    node.innerHTML=svg+'</svg>';
  }
  function init(snapshot){
    data=snapshot;reference=Math.max(0,Math.min(11,Number(data.readDate.slice(5,7))-1));index=reference;
    if(!data.studio?.monthly?.length){$('view-studio').textContent='Falta cargar el balance del estudio desde ADMIN.';return;}
    const last=data.studio.monthly.filter(m=>m.closed).at(-1);
    $('studio-cutoff').textContent=last?'ÚLTIMO CIERRE: '+names[last.month-1].toUpperCase()+' '+data.year:'SIN MESES CERRADOS';
    $('studio-month').innerHTML=names.map((name,i)=>`<option value="${i}">${name} ${data.year}${i===reference?' · mes de lectura':''}</option>`).join('');
    $('studio-month').addEventListener('change',e=>choose(Number(e.target.value)));
    $('studio-current').addEventListener('click',()=>choose(reference));
    function interact(e){const b=e.target.closest('[data-studio-month]');if(!b)return;if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;if(e.type==='keydown')e.preventDefault();choose(Number(b.dataset.studioMonth));}
    $('studio-month-rail').addEventListener('click',interact);$('studio-chart').addEventListener('click',interact);$('studio-chart').addEventListener('keydown',interact);
    const labels=[['Balance anterior','opening'],['Ingresos reales','incomeReal'],['Egresos reales','outgoReal'],['Balance de ADMIN','closing']];
    $('studio-table').innerHTML=`<table class="studio-balance-table"><caption>Balance mensual · MXN · movimientos externos</caption><thead><tr><th>Concepto</th>${data.studio.monthly.map(m=>`<th scope="col">${names[m.month-1]}<small>${m.closed?'Cerrado':'Proyectado'}</small></th>`).join('')}</tr></thead><tbody>${labels.map(([label,key])=>`<tr class="${key==='closing'?'total-row':''}"><th scope="row">${label}</th>${data.studio.monthly.map(m=>`<td class="${neg(m[key])} ${m.closed?'':'future-row'}">${money(m[key])}</td>`).join('')}</tr>`).join('')}<tr class="overhead-row"><th scope="row">Overhead incluido</th>${data.studio.monthly.map(m=>`<td>${money(m.overhead)}</td>`).join('')}</tr></tbody></table><p class="chart-footnote">Desglose de egresos; ya está incluido en el total. Fuente: TOTAL FLUJOS, renglón OVERHEAD.</p>`;
    $('studio-source').href=data.sources.admin+'#gid='+data.studio.sourceGid+'&range=B1:C85';
    $('studio-overhead-source').href=data.sources.admin+'#gid=1105454517&range=A51:CH51';
    let timer;new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(draw,70);}).observe($('studio-chart'));
    render();requestAnimationFrame(draw);
  }
  root.MightyStudio={init,render,draw};
})(window);
