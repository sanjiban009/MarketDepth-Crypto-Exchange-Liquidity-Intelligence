const $ = id => document.getElementById(id);
const titles = {
  simulator: ['Trade execution simulator','Compare the same order against a normal market and a volatility spike on 19 Nov 2026.'],
  overview: ['Exchange overview','Track trading activity and execution quality across three INR spot pairs.'],
  liquidity: ['Liquidity monitor','Find the hours with wider spreads and compare two-sided depth near the mid-price.'],
  incident: ['Incident replay','Follow the 19 Nov volatility spike from baseline through recovery. Each phase spans four hours.']
};
const currency = (n, digits = 0) => n.toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:digits,minimumFractionDigits:digits});
const compact = n => n >= 1e7 ? '₹'+(n/1e7).toFixed(2)+' Cr' : n >= 1e5 ? '₹'+(n/1e5).toFixed(2)+' L' : currency(n);
const bps = n => n.toFixed(1)+' bps';
const pct = n => n.toFixed(1)+'%';
const change = (a,b) => (b/a-1)*100;
const depthBand = () => Number($('band').value);
const bookSide = () => $('book-side').value;
const depthLabel = () => `${$('book-side').selectedOptions[0].textContent} within ${depthBand()} bps of mid-price`;
const depthMove = (before, after) => before > 0 ? signed(change(before,after)) : after > 0 ? `from zero to ${compact(after)}` : '0% (zero in both windows)';
const signed = n => (n >= 0 ? '+' : '−')+pct(Math.abs(n));
const average = arr => arr.reduce((a,b)=>a+b,0)/arr.length;
const pairs = [...$('pair').options].map(option=>option.value);
for(let day=0;day<7;day++) $('day').add(new Option((16+day)+' Nov 2026',day));
let page = 'simulator';

function measure(book) {
  const bid = book.levels[0][2], ask = book.levels[8][2], mid = (bid+ask)/2;
  return {...book, mid, spread:(ask-bid)/mid*10000};
}
const snapshots = window.marketData.map(measure);
let books = [];

function depthAt(book, band, side) {
  return book.levels.reduce((total,[quoteSide,,price,quantity])=>{
    const included = Math.abs(price-book.mid) <= book.mid*band/10000 + 1e-8;
    return total + (included && (side==='Both'||side===quoteSide) ? price*quantity : 0);
  },0);
}

function fill(book, amount, side) {
  const target = amount/book.mid;
  let remaining = target;
  const levels = [];
  for(const [bookSide,level,price,available] of book.levels) {
    if(bookSide !== (side==='Buy'?'Ask':'Bid') || remaining<=1e-12) continue;
    const qty = Math.min(remaining,available);
    remaining -= qty;
    levels.push({level, price, qty, amount:price*qty});
  }
  const qty = levels.reduce((sum,row)=>sum+row.qty,0);
  const value = levels.reduce((sum,row)=>sum+row.amount,0);
  const averagePrice = value/qty;
  const direction = side==='Buy'?1:-1;
  return {levels, qty, averagePrice, coverage:Math.min(100,qty/target*100),
    complete:remaining<=1e-10, slip:direction*(averagePrice/book.mid-1)*10000,
    cost:direction*(value-book.mid*qty)};
}
function stats(rows) {
  const fills = rows.map(book=>fill(book,200000,'Buy'));
  return {volume:rows.reduce((sum,r)=>sum+r.volume,0),depth:average(rows.map(r=>r.depth)),
    spread:average(rows.map(r=>r.spread)),slip:average(fills.map(r=>r.slip))};
}
const kpi = (label,value,note,tone='') => `<article class="kpi"><div class="sub">${label}</div><strong class="${tone}">${value}</strong><div class="sub">${note}</div></article>`;
const panel = (title,sub,contents) => `<article class="panel"><h2>${title}</h2><p class="sub">${sub}</p>${contents}</article>`;
const table = (headers,rows) => `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const insight = (finding,action) => `<article class="panel callout"><div><strong>Dynamic insight</strong><p>${finding}</p></div><div><strong>Next action</strong><p>${action}</p></div></article>`;
const plot = (rows,format) => {
  const max = Math.max(1,...rows.map(row=>row[1]));
  return `<div class="plot">${rows.map(([name,value,tone])=>`<div class="plotrow"><span>${name}</span><div class="track" aria-hidden="true"><div class="bar ${tone||''}" style="--width:${value/max*100}%"></div></div><b>${format(value)}</b></div>`).join('')}</div>`;
};

function simulator(pair) {
  const side = $('side').value, amount = +$('size').value, hour = +$('hour').value;
  const snapshots = [6,10].map(start=>books.find(b=>b.pair===pair&&b.day===3&&b.hour===start+hour));
  const [baseline, spike] = snapshots.map(b=>fill(b,amount,side));
  const bothFilled = baseline.complete&&spike.complete;
  const cost = spike.cost-baseline.cost;
  const comparison = table(['Measure','Normal market','Volatility spike'],[
    ['Snapshot (IST)',...snapshots.map(b=>b.time.slice(11))],
    ['Mid-price',...snapshots.map(b=>currency(b.mid,2))],
    ['Average fill',currency(baseline.averagePrice,2),currency(spike.averagePrice,2)],
    ['Slippage cost',currency(baseline.cost,2),currency(spike.cost,2)],
    ['Order filled',pct(baseline.coverage),pct(spike.coverage)]
  ]);
  const ladder = table(['Level','Fill price','Quantity','Fill value'],spike.levels.map(row=>[
    row.level,currency(row.price,2),row.qty.toFixed(6),currency(row.amount,2)
  ]));
  return `<div class="grid cards">${kpi('Normal market slippage',bps(baseline.slip),'Against normal mid-price','accent')}
    ${kpi('Spike slippage',bps(spike.slip),'Against spike mid-price','stress')}
    ${kpi('Extra slippage cost',bothFilled?currency(cost,2):'—',bothFilled?'Spike versus normal market':'Requires two complete fills')}
    ${kpi('Spike fill rate',pct(spike.coverage),'Across eight displayed levels')}</div>
    <div class="grid two">${panel('Execution comparison',`${pair} · ${side} · ${currency(amount)} mid-price notional`,comparison)}
    ${panel('Volatility spike fill ladder',`${side==='Buy'?'Ask':'Bid'} levels consumed in price priority`,ladder)}</div>
    ${insight(bothFilled?`Spike slippage reached ${bps(spike.slip)} versus ${bps(baseline.slip)} in the normal market.`:`The spike filled ${pct(spike.coverage)} of the order across the displayed book.`,
      bothFilled?'Test a smaller order to see which price levels you can avoid.':'Reduce the order size and check the fill rate again.')}
    ${panel('Available depth by scenario',depthLabel()+' · depth filters leave execution across all displayed levels',
        plot([['Normal market',snapshots[0].depth],['Volatility spike',snapshots[1].depth,'stressbar']],compact))}`;
}

function overview(pair,rows,periodRows) {
  const selected = stats(rows);
  const comparisons = pairs.map(p=>[p,stats(periodRows.filter(b=>b.pair===p))]);
  const widest = comparisons.reduce((a,b)=>b[1].spread>a[1].spread?b:a);
  return `<div class="grid cards">${kpi('Trading volume',compact(selected.volume),'Sum of simulated trade value','accent')}
    ${kpi('Mean quoted spread',bps(selected.spread),'Average of hourly snapshots')}
    ${kpi('Mean selected depth',compact(selected.depth),depthLabel())}
    ${kpi('Mean buy slippage',bps(selected.slip),'₹2 lakh mid-price notional')}</div>
    <div class="grid two">${panel('Trading volume by pair','Executed notional over the selected period',plot(comparisons.map(([p,s])=>[p,s.volume,p===pair?'':'bluebar']),compact))}
    ${panel('Market quality by pair','Hourly snapshot averages',table(['Pair','Spread','Depth','Buy slippage'],comparisons.map(([p,s])=>[p,bps(s.spread),compact(s.depth),bps(s.slip)])))}</div>
    ${insight(`${widest[0]} had the widest average spread at ${bps(widest[1].spread)}.`,
      `Check the widest hours in Liquidity Monitor for ${widest[0]}.`)}`;
}

function liquidity(pair,rows,periodRows) {
  const metric = $('metric').value, showDepth = metric==='depth';
  const days = [...new Set(rows.map(b=>b.day))];
  const hours = [...new Set(rows.map(b=>b.hour))].sort((a,b)=>a-b);
  const focused = rows.reduce((a,b)=>(showDepth ? b.depth<a.depth : b.spread>a.spread)?b:a);
  const max = Math.max(1,...rows.map(b=>b[metric]));
  const heat = `<div class="table-wrap"><table class="heat"><thead><tr><th scope="col">Nov / IST</th>${hours.map(h=>`<th scope="col">${String(h).padStart(2,'0')}</th>`).join('')}</tr></thead><tbody>
  ${days.map(d=>`<tr><th scope="row">${d+16} Nov</th>${rows.filter(b=>b.day===d).map(b=>{
    const value = b[metric], intensity = showDepth ? 1-value/max : value/max;
    const label = showDepth ? compact(value) : bps(value);
    return `<td><span title="${label}" style="--cell:hsl(${220-195*intensity} 54% ${29+6*intensity}%)">${showDepth?(value/100000).toFixed(1):value.toFixed(0)}</span></td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const selected = stats(rows);
  return `<div class="grid cards">${kpi('Mean selected depth',compact(selected.depth),depthLabel(),'accent')}
  ${kpi('Mean bid depth',compact(average(rows.map(b=>depthAt(b,depthBand(),'Bid')))),'Liquidity available to sellers')}
  ${kpi('Mean ask depth',compact(average(rows.map(b=>depthAt(b,depthBand(),'Ask')))),'Liquidity available to buyers')}
  ${kpi('Mean spread',bps(selected.spread),'Average over selected hours')}</div>
  <div class="grid">${panel(showDepth?'Available depth by day and hour':'Quoted spread by day and hour',
    showDepth?`${pair} · ₹ lakh · warmer cells show less depth`:`${pair} · basis points · warmer cells show wider spreads`,heat)}
  ${panel('Mean depth by pair',depthLabel(),plot(pairs.map(p=>[p,stats(periodRows.filter(b=>b.pair===p)).depth,p===pair?'':'bluebar']),compact))}
  ${panel('Cumulative depth by price band',`${pair} · ${bookSide()==='Both'?'bids + asks':bookSide()+' quotes'} · mean across selected hours`,
    plot([10,25,50,100].map(band=>[`Within ${band} bps`,average(rows.map(b=>depthAt(b,band,bookSide()))),band===depthBand()?'':'bluebar']),compact))}</div>
  ${insight(`${pair} had its ${showDepth?'lowest depth':'widest spread'} at ${focused.time.slice(11)} IST on ${focused.day+16} Nov (${showDepth?compact(focused.depth):bps(focused.spread)}).`,
    showDepth?'Widen the price band to see whether more liquidity sat farther from mid-price.':'Switch to the depth heatmap to see if liquidity also thinned at that hour.')}`;
}

function incident(pair) {
  const phases = ['Baseline','Volatility spike','Recovery'];
  const phasesFor = p=>phases.map(phase=>stats(books.filter(b=>b.pair===p&&b.phase===phase)));
  const [base,spike,recovery] = phasesFor(pair);
  const comparison = [base,spike,recovery];
  const recoveryRanks = pairs.map(p=>{
    const [normal,,after] = phasesFor(p);
    return [p,normal.depth>0?after.depth/normal.depth*100:null];
  }).filter(([,value])=>value!==null).sort((a,b)=>b[1]-a[1]);
  return `<div class="grid cards">${kpi('Spike volume vs baseline',signed(change(base.volume,spike.volume)),compact(spike.volume)+' traded','accent')}
  ${kpi('Spike depth vs baseline',depthMove(base.depth,spike.depth),compact(spike.depth)+' average depth','stress')}
  ${kpi('Spike buy slippage',bps(spike.slip),bps(base.slip)+' baseline','stress')}
  ${kpi('Recovered depth',base.depth>0?pct(recovery.depth/base.depth*100):'—','Recovery depth as % of baseline')}</div>
  <div class="grid two">${panel('Liquidity across incident phases',`${pair} · ${depthLabel()}`,plot(phases.map((p,i)=>[p,comparison[i].depth,['','stressbar','bluebar'][i]]),compact))}
  ${panel('Phase comparison','Equal four-hour windows on 19 Nov · IST',table(['Phase','Volume','Spread','Slippage'],comparison.map((s,i)=>[
    phases[i]+' · '+['06–10','10–14','14–18'][i],compact(s.volume),bps(s.spread),bps(s.slip)])))}</div>
  ${insight(`${pair} spike volume changed ${signed(change(base.volume,spike.volume))} and depth changed ${depthMove(base.depth,spike.depth)}.`,
    'Check quote coverage where depth remains furthest below baseline.')}
  ${panel('Depth recovery by pair','Recovery-window average relative to the baseline average',recoveryRanks.length?plot(recoveryRanks,pct):'<p>No baseline depth in this band.</p>')}`;
}

function render() {
  const pair = $('pair').value, day = $('day').value;
  const session = $('session').value;
  books = snapshots.map(book=>({...book,depth:depthAt(book,depthBand(),bookSide())}));
  const periodRows = books.filter(b=>(day==='all'||b.day===+day)&&
    (session==='all'||(b.hour>=+session&&b.hour<+session+6)));
  const rows = periodRows.filter(b=>b.pair===pair);
  $('heading').innerHTML = `<h1>${titles[page][0]}</h1><p>${titles[page][1]}</p>`;
  document.querySelectorAll('nav button').forEach(button=>{
    if(button.dataset.page===page) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  for(const control of ['side','size','hour']) $(control+'-control').hidden = page!=='simulator';
  for(const control of ['day','session']) $(control+'-control').hidden = !['overview','liquidity'].includes(page);
  $('metric-control').hidden = page!=='liquidity';
  const views = {simulator,overview,liquidity,incident};
  $('content').innerHTML = views[page](pair,rows,periodRows);
}
document.querySelectorAll('nav button').forEach(button=>button.addEventListener('click',()=>{
  page = button.dataset.page;
  render();
}));
document.querySelectorAll('select').forEach(select=>select.addEventListener('change',render));
$('reset').addEventListener('click',()=>{
  for(const [id,value] of Object.entries({pair:'SOL/INR',side:'Buy',size:200000,hour:0,day:'all',session:'all',band:50,'book-side':'Both',metric:'spread'})) $(id).value=value;
  render();
});
render();
