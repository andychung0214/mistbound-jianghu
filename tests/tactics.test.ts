import assert from 'node:assert/strict';
import test from 'node:test';
import { Battle, newGame, recruit } from '../src/app/engine';
import { Tactics, reach, separation } from '../src/app/tactics';

// 第一種地形的起點是 29，敵人位於 19。固定亂數以排除會心、閃避與傷害浮動。
const steady = () => 0.5;
function field(site = 0, agility = 10) {
  const hero = newGame(recruit());
  hero.site = site;
  hero.attributes[5] = agility;
  hero.attributes[0] = 20 - agility;
  return new Tactics(new Battle(hero, true));
}

test('身法 15 起多走一格。分段走位按最短路徑扣步，復位退回本回合起點', () => {
  const t = field(0, 14);
  assert.equal(t.stride, 3);
  assert.ok(t.step(23));
  assert.equal(t.remaining, 1);
  assert.equal(t.spent, 2);
  assert.ok(!t.step(25));
  assert.ok(t.step(24));
  assert.equal(t.remaining, 0);
  assert.deepEqual(t.board().reachable, []);
  assert.ok(!t.step(23));
  t.undo();
  assert.equal(t.hero, 29);
  assert.equal(t.spent, 0);
  assert.equal(t.remaining, 3);
  const swift = field(0, 15);
  assert.equal(swift.stride, 4);
  assert.ok(swift.step(25));
  assert.equal(swift.remaining, 0);
});

test('棋盤邊界不能繞行，障礙和敵人格不能穿越或停留', () => {
  const t = field();
  assert.equal(separation(6, 7), 7);
  t.hero = 6;
  assert.ok(!t.movement.has(7));
  t.hero = 8;
  t.enemy = 1;
  for (const n of [-1, 49, 8, 1, 9, 15]) assert.ok(!t.step(n));
  assert.equal(t.spent, 0);
  // 從 8 到 10 雖然直線只差兩格，9 被擋住，三步走不到。
  assert.equal(separation(8, 10), 2);
  assert.ok(!t.movement.has(10));
  assert.equal(t.hero, 8);
});

test('自動接敵採用剩餘步數，預覽不會移動或扣內力，鎖定時不顯示可選格', () => {
  const t = field();
  const hp = t.b.foe;
  const mp = t.b.mp;
  const dest = t.plan(0);
  assert.equal(t.movement.get(dest), 3);
  assert.ok(t.board(0).focus.includes(t.enemy));
  assert.equal(t.plan(-1), t.hero);
  assert.equal(t.plan(1), -1);
  assert.throws(() => t.strike(0, steady), /超出招式範圍/);
  assert.equal(t.b.foe, hp);
  assert.equal(t.b.mp, mp);
  assert.equal(t.b.p.mastery[0], 0);
  assert.equal(t.hero, 29);
  assert.ok(t.step(dest));
  assert.equal(t.plan(0), t.hero);
  assert.ok(t.strike(0, steady).hp > 0);
  const locked = t.board(0, true);
  assert.deepEqual(locked.reachable, []);
  assert.deepEqual(locked.danger, []);
  assert.deepEqual(locked.focus, []);
});

test('劍氣和火勁受阻擋，雷勁可越障，攻距仍以上下左右的總格數計算', () => {
  assert.deepEqual([-1, 0, 1, 4, 5, 8, 12].map(reach), [0, 3, 1, 5, 4, 2, 2]);
  const t = field();
  t.hero = 8;
  t.enemy = 11;
  t.b.p.active = [0, 1, 4, 5];
  assert.equal(t.proximity, 3);
  // 9 是障礙，繞路需五格，火勁只有四格。
  assert.throws(() => t.strike(0, steady), /超出招式範圍/);
  assert.throws(() => t.strike(5, steady), /超出招式範圍/);
  assert.ok(t.strike(4, steady).hp > 0);
  t.enemy = 13;
  assert.equal(t.proximity, 5);
  assert.ok(t.strike(4, steady).hp > 0);
  t.enemy = 20;
  assert.equal(t.proximity, 6);
  assert.throws(() => t.strike(4, steady), /超出招式範圍/);
});

test('敵人在掩體受遠攻減傷，貼身無掩護，近身掌法增傷 34%', () => {
  const hit = (hero: number, enemy: number, id: number) => {
    const t = field();
    t.hero = hero;
    t.enemy = enemy;
    return t.strike(id, steady);
  };
  const open = hit(22, 24, 0);
  const covered = hit(21, 23, 0);
  assert.match(covered.label, /掩護/);
  assert.ok(Math.abs(covered.hp - open.hp * 0.72) <= 1);
  assert.equal(hit(22, 23, 0).hp, open.hp);
  const fist = hit(22, 23, 1);
  const base = field().b.act(1, steady);
  assert.match(fist.label, /貼身/);
  assert.doesNotMatch(fist.label, /掩護/);
  assert.ok(Math.abs(fist.hp - base.hp * 1.34) <= 1);
});

test('我方掩體僅減少兩格以外的傷害，躲過破氣不會失去內力', () => {
  function blast(hero: number, enemy: number) {
    const t = field();
    t.b.pattern = [5];
    t.hero = hero;
    t.enemy = enemy;
    const mp = t.b.mp;
    return { hit: t.counter(steady), drained: mp - t.b.mp };
  }
  const bare = blast(22, 24);
  const safe = blast(23, 25);
  assert.equal(bare.drained, 20);
  assert.match(safe.hit.label, /掩護/);
  assert.ok(Math.abs(safe.hit.hp - bare.hit.hp * 0.6) <= 1);
  assert.equal(blast(23, 24).hit.hp, bare.hit.hp);
  const miss = blast(29, 19);
  assert.ok(miss.hit.miss);
  assert.equal(miss.hit.hp, 0);
  assert.equal(miss.drained, 0);
});

test('敵人移動後兌現威脅預告。四種棋盤的平擊、架招、連擊和破氣皆遵守障礙與攻距', () => {
  for (let site = 0; site < 4; site++) {
    const t = field(site);
    const valid = Array.from({ length: 49 }, (_, i) => i).filter(i => !t.blocked.includes(i));
    for (const intent of [0, 3, 4, 5]) {
      t.b.pattern = [intent];
      for (const enemy of valid) {
        t.enemy = enemy;
        const danger = new Set(t.danger);
        for (const hero of valid) {
          if (hero === enemy) continue;
          t.hero = hero;
          t.enemy = enemy;
          t.advanceEnemy();
          assert.notEqual(t.enemy, hero);
          assert.ok(!t.blocked.includes(t.enemy));
          assert.ok(separation(enemy, t.enemy) <= t.enemyStep);
          assert.equal(t.inDanger, danger.has(hero), '地形 ' + site + '，意圖 ' + intent + '，起點 ' + enemy + '，目標 ' + hero);
        }
      }
    }
  }
});

test('首領平擊多追一格，回春原地療傷', () => {
  const t = field();
  t.hero = 29;
  t.enemy = 11;
  assert.equal(t.proximity, 6);
  assert.equal(t.enemyStep, 2);
  t.b.boss = true;
  assert.equal(t.enemyStep, 3);
  t.advanceEnemy();
  assert.equal(t.proximity, 3);
  t.b.pattern = [6];
  t.b.foe -= 30;
  const enemy = t.enemy;
  const before = t.b.foe;
  assert.deepEqual(t.danger, []);
  t.advanceEnemy();
  assert.equal(t.enemy, enemy);
  const response = t.counter(steady);
  assert.equal(response.hp, 0);
  assert.ok(!response.miss);
  assert.ok(t.b.foe > before);
});

test('蓄力後重擊鎖定原位置十字區域，復位回到新起點，移出紅格能完全閃避', () => {
  function prepare() {
    const t = field();
    t.b.pattern = [1, 2, 0];
    assert.ok(t.step(22));
    assert.deepEqual(t.danger, []);
    t.advanceEnemy();
    assert.equal(t.counter(steady).hp, 0);
    assert.equal(t.b.intent, 2);
    assert.equal(t.remaining, t.stride);
    // 15 為牆，不能落入威脅範圍。
    assert.deepEqual(t.danger, [21, 22, 23, 29]);
    return t;
  }
  const t = prepare();
  const enemy = t.enemy;
  assert.ok(t.step(23));
  assert.ok(t.inDanger);
  t.undo();
  assert.equal(t.hero, 22);
  assert.ok(t.step(24));
  assert.deepEqual(t.danger, [21, 22, 23, 29]);
  t.advanceEnemy();
  assert.equal(t.enemy, enemy);
  assert.ok(!t.inDanger);
  const miss = t.counter(steady);
  assert.ok(miss.miss);
  assert.equal(miss.hp, 0);
  assert.equal(t.b.turn, 3);
  assert.equal(t.remaining, t.stride);
  assert.ok(prepare().counter(steady).hp > 0);
});

test('各回主線敵人的特性不會拆散蓄力與重擊', () => {
  const p = newGame(recruit());
  for (let chapter = 0; chapter < 96; chapter++) {
    p.chapter = chapter;
    p.region = Math.floor(chapter / 8);
    const b = new Battle(p, true);
    // 四輪輪替足以覆蓋每三回合與每四回合觸發的個別特性。
    for (let turn = 1; turn <= b.pattern.length * 4; turn++) {
      b.turn = turn;
      const charging = b.intent === 1;
      b.turn++;
      assert.equal(charging, b.intent === 2, '第 ' + (chapter + 1) + ' 回，第 ' + turn + ' 回合');
    }
  }
});
