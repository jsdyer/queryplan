// A deliberately uniform example. Neither the search nor the work estimates
// depend on the contents of the visitor's plan editors.
export const customers = 50000;
export const ordersEach = 12;
export const presets = [
  ['A national shop',2,3], ['Everyone in B.C.',100,3],
  ['Every order paid',2,12], ['Everyone matches both',100,12]
];

export function scenario(bc,paid) {
  if (!Number.isInteger(bc) || bc<1 || bc>100 || !Number.isInteger(paid) || paid<0 || paid>ordersEach)
    throw new RangeError('Invalid shop settings');
  const local=customers*bc/100, result=local*paid;
  const before={customers,orders:local*ordersEach};
  const after={customers:local,orders:result};
  for(const path of [before,after]) path.total=path.customers+path.orders;
  return {bc,paid,local,result,before,after,saved:before.total-after.total};
}

export function readScenario(search) {
  const p=new URLSearchParams(search);
  if(!/^\d{1,3}$/.test(p.get('bc')) || !/^\d{1,2}$/.test(p.get('paid'))) return null;
  const bc=Number(p.get('bc')),paid=Number(p.get('paid'));
  return bc>=1 && bc<=100 && paid<=ordersEach ? scenario(bc,paid) : null;
}

// Hand-written EXPLAIN-shaped fragments. Preserve per-scan and cumulative
// estimates separately. Omit cost fields because there is no cost model.
export function shopPlans(s) {
  function plan(indexed) {
    const first={table_name:'customers',access_type:indexed?'ref':'ALL',
      rows_examined_per_scan:indexed?s.local:customers,filtered:indexed?100:s.bc,
      rows_produced_per_join:s.local,attached_condition:"customers.region = 'BC'"};
    if(indexed) first.key='region';
    const second={table_name:'orders',access_type:'ref',key:indexed?'customer_status':'customer_id',
      used_key_parts:indexed?['customer_id','status']:['customer_id'],
      rows_examined_per_scan:indexed?s.paid:ordersEach,filtered:indexed?100:+(100*s.paid/ordersEach).toFixed(2),
      rows_produced_per_join:s.result,attached_condition:"orders.status = 'paid'"};
    return {query_block:{select_id:1,nested_loop:[{table:first},{table:second}]}};
  }
  return {before:plan(false),after:plan(true)};
}
