import {customers,ordersEach,presets,readScenario,scenario,shopPlans} from './shop-model.mjs';

const byId=id=>document.getElementById(id);
const n=v=>v.toLocaleString('en-CA');
export function openShop() {
  if(document.body.dataset.example) return;
  const panel=byId('shop');
  const bc=byId('shop-bc'),paid=byId('shop-paid'),start=readScenario(location.search);
  const initial=start ?? scenario(...presets[0].slice(1));
  bc.value=initial.bc;
  paid.max=ordersEach;
  paid.value=initial.paid;
  const picks=presets.map(([label,p,c])=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.addEventListener('click',()=>{bc.value=p;paid.value=c;draw();});
    byId('shop-picks').append(button);
    return button;
  });
  function draw() {
    const s=scenario(Number(bc.value),Number(paid.value));
    picks.forEach((b,i)=>b.setAttribute('aria-pressed',s.bc===presets[i][1] && s.paid===presets[i][2]));
    byId('bc-value').textContent=s.bc+'%';
    byId('paid-value').textContent=s.paid+' of '+ordersEach;
    bc.setAttribute('aria-valuetext',s.bc+' percent, '+n(s.local)+' customers');
    paid.setAttribute('aria-valuetext',s.paid+' of '+ordersEach+' orders');
    byId('shop-result').textContent='Both searches find '+n(s.result)+' paid '+(s.result===1?'order.':'orders.');
    for(const path of ['before','after']) {
      const v=s[path];
      byId(path+'-total').textContent=n(v.total);
      byId(path+'-counts').textContent=n(v.customers)+' customer rows + '+n(v.orders)+' order rows';
      for(const type of ['customers','orders'])
        byId(path+'-'+type).style.width=(100*v[type]/s.before.total)+'%';
    }
    byId('shop-reading').textContent=s.saved===0
      ? 'Every row qualifies. Both searches check the same number of rows, and an index takes space and work to maintain.'
      : n(s.saved)+' fewer row checks. '+(s.bc===100 ?
        'Every customer qualifies, so all the savings come from skipping unpaid orders.' :
        s.paid===ordersEach ? 'Every order qualifies for a B.C. customer, so only the province lookup saves work.' :
        'The second search skips other provinces and unpaid orders.');
    byId('shop-arithmetic').textContent='Both search paths reach '+n(s.local)+' B.C. customers ('+n(customers)+' × '+s.bc+'%). For each, the first looks at '+ordersEach+' orders, or '+n(s.before.orders)+' in all. The second looks at '+s.paid+' per customer, or '+n(s.after.orders)+' in all.';
    const url='?bc='+s.bc+'&paid='+s.paid;
    byId('shop-link').href=url+'#shop';
    byId('shop-inspect').href=url+'#comparison';
  }
  bc.oninput=paid.oninput=draw;
  panel.hidden=false;
  draw();
  if(location.hash==='#shop')panel.scrollIntoView();
  // A fresh tab can open a matching pair of plans without overwriting work.
  if(start && location.hash==='#comparison' && ['before','after'].every(id=>byId(id).value===byId(id).defaultValue)) {
    const plans=shopPlans(start);
    for (const id of ['before','after']) byId(id).value=JSON.stringify(plans[id],null,2);
    return true;
  }
}
