import {openShop} from './shop.mjs';
import {parsePlan,comparePlans,csv,examples,LIMIT} from './model.mjs';
const $=s=>document.querySelector(s);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=v=>v==null?'Not reported':Array.isArray(v)?v.join(', ')||'None':typeof v==='number'?v.toLocaleString():String(v);
let plans=null,side='before',diff=[],illustrative=false;
function status(text,error=false){$('#status').textContent=text;$('#status').classList.toggle('error',error);}
function jump(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'start'});
}
function reportVisibility() {
  $('#results').hidden = $('#inspect-plan').hidden = !plans;
  $('#compare-plans').hidden = $('#to-diff').hidden = $('#comparison').hidden = !plans?.after;
  $('#inspect-plan').textContent = illustrative ? 'Inspect example' : 'Inspect results';
}
$('#inspect-plan').onclick = () => jump($('#results'));
$('#to-flags').onclick = () => jump($('#flags'));
$('#compare-plans').onclick = $('#to-diff').onclick = () => jump($('#comparison'));
function invalidate() {
  plans=null; diff=[]; illustrative=false;
  reportVisibility();
  $('#inspector').replaceChildren();
  $('#tree').replaceChildren();
  $('#warnings').replaceChildren();
  $('#diff').replaceChildren();
  status('Input changed. Visualize the plans to update your report.');
}
function action(text, fn, cls='secondary') {
  const button=el('button',text,cls);
  button.type='button';
  button.addEventListener('click',fn);
  return button;
}

let selectedId;
function openNode(node, target=side) {
  if (side !== target) {
    side=target;
    render(node.id);
  } else inspect(node.id);
  jump($('#inspector'));
}

function inspect(id) {
  selectedId=id;
  const node=plans[side].nodes[id], panel=$('#inspector');
  const row=diff.find(r=>r[side]===node);
  const other=side==='before'?'after':'before';
  panel.replaceChildren(el('p',side+' / '+(node.kind==='table'?'Table access':'Operation'),'eyebrow'),el('h3',row?.label??node.label));
  const tools=el('div',null,'inspect-actions');
  tools.append(action('Back to tree',()=>jump($('#tree .node[aria-pressed=true]'))));
  if (row?.[other]) {
    tools.append(action('View '+other,()=>openNode(row[other],other),'switch'));
  }
  if (row) tools.append(action('Comparison',()=>jump($('#comparison')),'text-button'));
  panel.append(tools);
  const dl=el('dl');
  for(const [key,value] of [
    ['Access type',node.access],['Chosen index',node.key],['Possible indexes',node.possibleKeys],
    ['Estimated rows / scan',node.rows],['Estimated filtered %',node.filtered],
    ['Estimated rows / join',node.produced],['Actual r_rows',node.actualRows],
    ['Actual r_loops',node.actualLoops],['Reported optimizer cost',node.cost]
  ]) dl.append(el('dt',key),el('dd',fmt(value)));
  panel.append(dl);
  const detail=el('details');
  detail.append(el('summary','Original JSON for this node'),el('pre',JSON.stringify(node.raw,null,2)));
  panel.append(detail);
  document.querySelectorAll('.node').forEach(n=>n.setAttribute('aria-pressed',String(Number(n.dataset.id)===id)));
}

function renderComparison() {
  $('#export-csv').disabled=!plans.after;
  $('#diff').replaceChildren();
  const headings=Array.from(document.querySelectorAll('#comparison th'),n=>n.textContent);
  for(const row of diff) {
    const tr=el('tr'), title=el('td',row.label), actions=el('div',null,'inspect-actions');
    for(const target of ['before','after']) {
      const node=row[target];
      if(!node)continue;
      const button=action(target==='before'?'Before':'After',()=>openNode(node,target),'text-button');
      button.setAttribute('aria-label',target+' · '+row.label);
      actions.append(button);
    }
    title.append(actions);
    const access=el('td',fmt(row.before?.access)+' → '+fmt(row.after?.access));
    access.append(el('small',fmt(row.before?.key)+' → '+fmt(row.after?.key)));
    const changes=row.changes.filter(f=>!['access','key','rows'].includes(f))
      .map(f=>f+': '+fmt(row.before?.[f])+' → '+fmt(row.after?.[f])).join('; ');
    tr.append(title,el('td',row.status),access,
      el('td',fmt(row.before?.rows)+' → '+fmt(row.after?.rows)),el('td',changes||'None'));
    tr.setAttribute('role','row');
    Array.from(tr.cells).forEach((cell,index)=>{
      cell.setAttribute('role','cell');
      const label=el('span',headings[index],'mobile-label');
      label.setAttribute('aria-hidden','true');
      cell.prepend(label);
    });
    $('#diff').append(tr);
  }
}
function render(id) {
  const plan=plans[side];
  $('#show-before').setAttribute('aria-pressed',String(side==='before'));
  $('#show-after').setAttribute('aria-pressed',String(side==='after'));
  $('#show-after').disabled=!plans.after;
  $('#stats').replaceChildren();
  for(const [value,label] of [[plan.tableCount,'table access nodes'],[plan.warnings.length,'nodes to investigate'],[fmt(plan.cost),'root optimizer cost · not time']]) {
    const box=el('div',null,'stat');
    box.append(el('strong',String(value)),el('span',label));
    $('#stats').append(box);
  }
  $('#tree').replaceChildren();
  for(const node of plan.nodes) {
    const button=action(null,()=>openNode(node),'node');
    button.dataset.id=node.id;
    let depth=0,parent=node.parent;
    while(parent!=null){depth++;parent=plan.nodes[parent].parent;}
    button.style.setProperty('--indent',Math.min(depth,5));
    button.append(el('strong',node.label),el('small',node.kind==='table'?
      (node.access??'Access not reported')+' · '+(node.key??'no chosen index')+' · '+fmt(node.rows)+' estimated rows / scan':'Plan operation'));
    node.flags.forEach(flag=>button.append(el('span',flag,'badge')));
    $('#tree').append(button);
  }
  $('#warnings').replaceChildren();
  if(!plan.warnings.length)$('#warnings').append(el('p','No scan, filesort or temporary-table flags found in the supported fields. This is not a performance guarantee.'));
  for(const node of plan.warnings) {
    $('#warnings').append(action(node.label+': '+node.flags.join(', '),()=>openNode(node)));
  }
  inspect(id??plan.nodes.find(n=>n.kind==='table')?.id??0);
}
function analyze(){try{const before=parsePlan($('#before').value),after=$('#after').value.trim()?parsePlan($('#after').value):null;plans={before,after};side='before';diff=after?comparePlans(before,after):[];render();renderComparison();reportVisibility();status(`${illustrative?'Illustrative example — not measured results. ':''}${after?'Two plans parsed. Inspect the tree and table comparison below.':'Plan parsed. Inspect its tree below.'}`);}catch(error){invalidate();status(error.message,true);}}
function showResults(){
  analyze();
  if(plans)jump($('#results'));
}
$('#analyze').addEventListener('click',showResults);
$('#sample').addEventListener('click',()=>{$('#before').value=JSON.stringify(examples.before,null,2);$('#after').value=JSON.stringify(examples.after,null,2);illustrative=true;showResults();});
$('#clear').addEventListener('click',()=>{for(const name of ['before','after']){$('#'+name).value='';$('#file-'+name).value='';}invalidate();status('Plans cleared. Nothing was saved.');$('#before').focus();});
for(const name of ['before','after']){$('#'+name).addEventListener('input',invalidate);$('#show-'+name).addEventListener('click',()=>{if(plans?.[name] && name!==side){
  const pair=diff.find(row=>row[side]?.id===selectedId);
  side=name;
  render(pair?.[side]?.id);
}});$('#file-'+name).addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;invalidate();try{if(file.size>LIMIT)throw new Error('Use a JSON file smaller than 2 MB.');$('#'+name).value=await file.text();status('Local file loaded. Visualize the plan to inspect it.');}catch(e){status(e.message,true);}});}
function save(name,type,content){const url=URL.createObjectURL(new Blob([content],{type}));const link=el('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#export-json').addEventListener('click',()=>{if(plans)save('query-plan-report.json','application/json',JSON.stringify({generatedAt:new Date().toISOString(),illustrative,method:'Table name + occurrence; optimizer estimates are not measured runtime.',before:plans.before.raw,after:plans.after?.raw??null,comparison:diff.map(r=>({label:r.label,status:r.status,changes:r.changes}))},null,2));});
$('#export-csv').addEventListener('click',()=>{if(plans?.after)save('query-plan-comparison.csv','text/csv;charset=utf-8',csv([['Data kind','Table','Status','Before access','After access','Before index','After index','Before rows / scan','After rows / scan','Changed fields'],...diff.map(r=>[illustrative?'Illustrative example':'User-provided plans',r.label,r.status,r.before?.access,r.after?.access,r.before?.key,r.after?.key,r.before?.rows,r.after?.rows,r.changes.join('; ')])]));});

// Only start the published illustration while both inputs still match their initial values.
const shopComparison=openShop();
if (shopComparison || ['before','after'].every(id=>$('#'+id).value && $('#'+id).value===$('#'+id).defaultValue)) {
  illustrative=true; analyze();
}

if (shopComparison) {
  document.querySelector('.quick-start').hidden=true;
  status('Shop simulation · Estimates for this selection. No query ran.');
  jump($('#comparison'));
}
