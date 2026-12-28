import test from 'node:test';
import assert from 'node:assert/strict';
import {Streets,distance} from '../src/app/roads';
import {newGame,recruit,validSave} from '../src/app/engine';
import {canalStart,canalEnd,bridgeCenters,bridgeWidth} from '../src/app/town-layout';
test('十二地的行人和寶箱皆有實際通路，只能從橋上跨河',()=>{
  for(let region=0;region<12;region++){
    const p=newGame(recruit());p.region=region;
    const streets=new Streets(p);
    assert.equal(streets.places.length,9);
    for(const dest of streets.places){
      assert.ok(streets.go(dest,dest));
      let met;
      for(let i=0;i<300&&!met;i++){
        met=streets.update(.08,0,0,true);
        const {x,z}=streets.pos;
        assert.ok(streets.walkable(streets.pos));
        if(z>canalStart&&z<canalEnd)assert.ok(bridgeCenters.some(b=>Math.abs(x-b)<bridgeWidth/2));
      }
      assert.equal(met,dest,'地區 '+region+' 地點 '+dest.site);
      assert.ok(streets.near(dest));
      assert.ok(validSave(p));
      assert.ok(distance(streets.pos,new Streets(p).pos)<.01);
    }
  }
});
test('手動移動取消導航，無法穿過牆壁',()=>{
  const s=new Streets(newGame(recruit()));
  s.go(s.places[3],s.places[3]);
  for(let i=0;i<180;i++)s.update(.12,1,-1,true);
  assert.ok(s.walkable(s.pos));assert.equal(s.route.length,0);assert.equal(s.target,undefined);
});
