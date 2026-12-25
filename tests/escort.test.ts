import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Escort} from '../src/app/escort';

test('護鏢的下一步預告、點穴與碰撞',()=>{
  const t=new Escort(()=>0);
  const before=t.positions;
  t.frozen=true;t.move(t.player);
  assert.equal(t.freeze,2);
  assert.deepEqual(t.positions,before);
  const danger=t.forecast;
  t.player=danger[0];t.move(t.player);
  assert.equal(t.life,3);
  assert.deepEqual(t.positions,danger);
  assert.ok(!t.canGo(100));
});

test('三站均須收齊貨物且到站才可交鏢，不能重複領取',()=>{
  const t=new Escort(()=>.2);
  for(let stage=1;stage<=3;stage++){
    t.patrols.length=0;
    t.player=5;t.move(6);
    assert.equal(t.stage,stage);
    for(const pos of [...t.parcels]){
      t.player=pos;t.move(pos);
    }
    assert.equal(t.parcels.size,0);
    t.player=5;t.move(6);
    assert.equal(t.stage,stage+1);
  }
  assert.equal(t.won,true);
  assert.equal(t.canGo(6),false);
});

test('山石不會隔斷鏢路',()=>{
  for(let n=0;n<120;n++){
    const t=new Escort();
    const seen=new Set<number>([t.player]);
    for(const pos of seen){
      t.player=pos;
      for(const target of t.grid)if(t.canGo(target))seen.add(target);
    }
    for(const goal of [6,...t.parcels])assert.ok(seen.has(goal));
  }
});
