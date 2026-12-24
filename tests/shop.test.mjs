import {test} from 'node:test';
import assert from 'node:assert/strict';
import {customers,ordersEach,presets,readScenario,scenario,shopPlans} from '../web/shop-model.mjs';
import {parsePlan,comparePlans} from '../web/model.mjs';

test('both paths yield the same paid orders at different work estimates',()=>{
  const s=scenario(2,3);
  assert.deepEqual([s.local,s.result,s.before.total,s.after.total,s.saved],[1000,3000,62000,4000,58000]);
  assert.equal(scenario(100,12).saved,0);
  assert.equal(scenario(23,0).result,0);
  assert.equal(scenario(100,0).after.total,customers);
});
test('inspectable estimates keep the loop multiplier out of the per-scan field',()=>{
  for(const [,bc,paid] of [...presets,['Other',37,7],['No payments',25,0]]){
    const s=scenario(bc,paid),plans=shopPlans(s);
    const [c,o]=comparePlans(...[plans.before,plans.after].map(p=>parsePlan(JSON.stringify(p))));
    for(const side of ['before','after']){
      assert.equal(c[side].rows+c[side].produced*o[side].rows,s[side].total);
      assert.equal(o[side].produced,s.result);
      assert.equal(c[side].cost,null);
    }
    assert.equal(o.before.rows,ordersEach);
    assert.equal(o.after.rows,paid);
  }
});
test('only bounded integer settings can open an example',()=>{
  for(const x of ['','?bc=2','?bc=3&paid=-1','?bc=x&paid=0','?bc=0&paid=2','?bc=90&paid=13','?bc=101&paid=1'])
    assert.equal(readScenario(x),null);
  assert.deepEqual(readScenario('?bc=47&paid=0'),scenario(47,0));
  assert.throws(()=>scenario(NaN,0),RangeError);
});
