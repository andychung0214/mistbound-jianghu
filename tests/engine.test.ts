import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Battle, arts, chestSites, cost, current, equip, finish, health, itemName, level,
  loot, need, newGame, power, qi, randomize, rank, recruit, target, train, unlocked, validSave,
} from '../src/app/engine';
import { Tactics } from '../src/app/tactics';
import { endings, names, regions } from '../src/app/story';
import { Meridian } from '../src/app/training';

const hero = () => newGame(recruit());
const steady = () => 0.5;

test('建立俠客時保留姓名，空白姓名有預設值，隨機配點總數固定', () => {
  assert.equal(hero().name, '江無名');
  assert.equal(newGame({ ...recruit(), name: '  葉知秋 ' }).name, '葉知秋');
  for (let sample = 0; sample < 100; sample++) {
    const values = randomize();
    assert.equal(values.length, 6);
    assert.equal(values.reduce((a, b) => a + b), 60);
    assert.ok(values.every(v => Number.isInteger(v) && v >= 4 && v <= 18));
  }
});

test('存檔可往返 JSON，擋下不存在的地區、未習得武學和越界數值', () => {
  const p = hero();
  assert.ok(validSave(JSON.parse(JSON.stringify(p))));
  for (const patch of [
    { v: 2 }, { name: '' }, { chapter: 97 }, { region: 12 }, { site: 6 }, { branches: [8, 0, -1] }, { visits: [2] },
    { position: { x: 0, z: NaN, region: 0 } }, { decisions: [1] },
    { active: [0, 2] }, { mastery: [] }, { pills: -1 }, { exp: NaN },
    { face: 3 }, { hair: -1 }, { gear: 3 }, { robe: 4 }, { choices: [0] },
    { forged: [0, 13] }, { attributes: [10, 10, 10, 10, 10, 19] },
  ]) assert.equal(validSave({ ...p, ...patch }), false, JSON.stringify(patch));
  assert.equal(validSave(null), false);
  assert.ok(validSave({ ...p, region: 11, branches: [0, 7, -1], visits:Array(72).fill(0) }));
});

test('寶箱各限開一次，補品與裝備分開取得，舊裝備可換回', () => {
  const p = hero();
  const [weapon, armor, supplies] = chestSites(0);
  const start = { attack: power(p), hp: health(p), pills: p.pills, elixirs: p.elixirs, silver: p.silver };
  equip(p, 0, 0);
  assert.equal(p.weapon, -1);
  assert.equal(loot(p, 0), '');
  assert.ok(loot(p, weapon));
  assert.equal(itemName(p, 0), regions[0].weapon);
  assert.ok(power(p) > start.attack);
  assert.ok(loot(p, armor));
  assert.equal(itemName(p, 1), regions[0].armor);
  assert.ok(health(p) > start.hp);
  assert.ok(loot(p, supplies));
  assert.equal(loot(p, supplies), '');
  assert.equal(p.chests.length, 3);
  assert.equal(p.pills, start.pills + 3);
  assert.equal(p.elixirs, start.elixirs + 2);
  assert.equal(p.silver, start.silver + 100);
  p.chapter = 8;
  p.region = current(p);
  loot(p, chestSites(p.region)[0]);
  assert.equal(p.weapon, 1);
  equip(p, 0, 0);
  assert.equal(p.weapon, 0);
  assert.equal(loot(p, chestSites(p.region)[0]), '');
});

test('主角與所有武學皆能達到 99 級，資質影響熟練速度', () => {
  const p = hero();
  assert.equal(level(p), 1);
  assert.equal(unlocked(p), 2);
  p.attributes[0] = 4;
  train(p, 0, 100);
  p.attributes[0] = 18;
  train(p, 1, 100);
  assert.ok(p.mastery[1] > p.mastery[0]);
  p.attributes[0] = 10;
  for (let id = 0; id < arts.length; id++) {
    train(p, id, 10000);
    train(p, id, 10000);
    assert.equal(rank(p, id), 99);
    assert.equal(p.mastery[id], 9800);
  }
  p.exp = 97999;
  assert.equal(level(p), 98);
  const battle = new Battle(p, true);
  battle.act(0, steady);
  assert.ok(battle.victory);
  battle.reward();
  assert.equal(p.exp, 98000);
  assert.equal(level(p), 99);
  assert.ok(validSave(p));
});

test('未習得或內力不足無法出招，藥品不能空耗，內力與氣血不超上限', () => {
  const p = hero();
  const b = new Battle(p, true);
  assert.deepEqual(p.active, [0, 1]);
  for (const id of [-2, -3, 2]) assert.throws(() => b.act(id, steady));
  finish(p);
  finish(p);
  const fight = new Battle(p, true);
  fight.mp = cost(2) - 1;
  assert.throws(() => fight.act(2, steady));
  const elixirs = p.elixirs;
  fight.act(-3);
  assert.equal(fight.mp, qi(p));
  assert.equal(p.elixirs, elixirs - 1);
  fight.respond(steady);
  const pills = p.pills;
  fight.act(-2);
  assert.equal(fight.hp, health(p));
  assert.equal(p.pills, pills - 1);
  fight.hp = 0;
  assert.ok(fight.lost);
  assert.throws(() => fight.act(0));
});

test('守勢可解毒、減輕重擊並反擊，碎石掌可破架招', () => {
  const p = hero();
  const defended = new Battle(p, true);
  const exposed = new Battle(hero(), true);
  defended.turn = exposed.turn = 3;
  assert.equal(defended.intent, 2);
  defended.poison = 2;
  defended.act(-1);
  assert.equal(defended.poison, 0);
  exposed.act(0, steady);
  assert.ok(defended.respond(steady).hp < exposed.respond(steady).hp);
  assert.equal(defended.intent, 3);
  const hit = defended.act(1, steady);
  assert.match(hit.label, /破防/);
  assert.ok(hit.hp > exposed.act(0, steady).hp);
  assert.equal(defended.riposte, false);
});

test('經脈修行每局可解，提示能在額外操作後引導玩家完成', () => {
  for (let sample = 0; sample < 30; sample++) {
    const puzzle = new Meridian();
    assert.equal(puzzle.moves, 0);
    assert.ok(puzzle.lit.size > 0);
    puzzle.toggle(sample % 16);
    while (puzzle.lit.size > 0 && puzzle.moves < 18) {
      puzzle.assist();
      assert.ok(puzzle.slots.includes(puzzle.hint));
      puzzle.toggle(puzzle.hint);
      assert.equal(puzzle.hint, -1);
    }
    assert.equal(puzzle.lit.size, 0);
  }
});

test('各地抉擇在最後一回結算，三種結局的分界正確', () => {
  assert.equal(endings.length, 3);
  for (const [rescue, expected] of [[4, 2], [5, 1], [7, 1], [8, 0]]) {
    const p = hero();
    p.chapter = 94;
    p.choices = regions.map((_, i) => i < rescue ? 0 : 1);
    finish(p);
    assert.equal(p.ending, -1);
    finish(p);
    assert.equal(p.ending, expected);
    assert.ok(endings[p.ending].length > 0);
  }
});

test('最終首領戰落敗後主線與結局不變，可重新挑戰', () => {
  const p = hero();
  p.chapter = 95;
  p.region = current(p);
  p.site = target(p).site;
  const boss = new Battle(p, true);
  assert.ok(boss.boss);
  while (!boss.lost && boss.turn < 100) {
    boss.act(-1);
    boss.respond(steady);
  }
  assert.ok(boss.lost && !boss.victory);
  assert.equal(p.chapter, 95);
  assert.equal(p.ending, -1);
  assert.equal(p.victories, 0);
  const retry = new Battle(p, true);
  assert.equal(retry.name, boss.name);
  assert.equal(retry.hp, health(p));
});

test('十二地皆有六處地點、八回主線、兩個支線選項和對應的角色對白', () => {
  assert.equal(regions.length, 12);
  assert.equal(arts.length, 14);
  for (const r of regions) {
    assert.equal(r.sites.length, 6, r.name);
    assert.equal(r.chapters.length, 8, r.name);
    assert.equal(r.side.choices.length, 2, r.name);
    assert.ok(r.side.title.trim());
    const sections = [r.side.before, ...r.side.choices.map(choice => choice.after)];
    for (const chapter of r.chapters) {
      assert.ok(r.sites[chapter.site] && chapter.title.trim() && chapter.enemy.trim(), r.name);
      sections.push(chapter.before, chapter.after);
    }
    for (const lines of sections) {
      assert.ok(lines.length > 0, r.name);
      for (const [speaker, line] of lines) {
        assert.ok(Number.isInteger(speaker) && speaker >= -2 && speaker < names.length, r.name);
        assert.ok(line.trim(), r.name);
      }
    }
  }
});

// 只依可見的意圖、氣血與武學選擇出招，不預知亂數結果。
function move(b: Battle): number {
  if (b.intent === 2 || b.intent === 4) return -1;
  if (b.hp < health(b.p) * 0.44 && b.can(-2) && b.foe > power(b.p) * 1.25) return -2;
  const latest = b.p.active.at(-1)!;
  if (b.intent === 3) {
    if (b.can(latest) && (['fist', 'fire'].includes(arts[latest].kind) || [3, 11].includes(latest))) return latest;
    return b.can(2) ? 2 : 1;
  }
  if (latest > 1 && b.can(latest)) return latest;
  if (b.can(2)) return 2;
  return b.last === 'sword' ? 1 : b.last === 'fist' ? 0 : b.weak;
}

for (const long of [false, true]) {
  test(`${long ? '長篇' : '精簡'}從初始配點依序打完九十六回與十二名首領`, t => {
    const p = newGame({ ...recruit(), long });
    let seed = 42;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    let turns = 0;
    let bosses = 0;
    const used = new Set<number>();
    function duel(main: boolean) {
      const b = new Battle(p, main);
      const tactics = new Tactics(b);
      const label = `第 ${p.chapter + 1} 回，${b.name}`;
      if (main) assert.equal(b.boss, p.chapter % 8 === 7, label);
      while (!b.victory && !b.lost && b.turn < 120) {
        let id = move(b);
        if (tactics.plan(id) === -1) id = tactics.plan(0) < 0 ? -1 : 0;
        tactics.step(tactics.plan(id));
        used.add(id);
        tactics.strike(id, rng);
        if (!b.victory) {
          tactics.advanceEnemy();
          tactics.counter(rng);
        }
        turns++;
      }
      assert.ok(b.victory && !b.lost, `${label}，剩餘敵方氣血 ${b.foe}`);
      if (b.boss) bosses++;
      assert.throws(() => b.act(0), /無法出招/);
      const reward = b.reward();
      assert.ok(reward.experience > 0 && reward.silver > 0, label);
      if (!main) assert.ok(reward.points > 0, label);
    }
    for (let chapter = 0; chapter < 96; chapter++) {
      assert.equal(p.chapter, chapter);
      assert.equal(p.ending, -1);
      assert.equal(p.renown, 0);
      assert.equal(need(p), long && chapter > 0 ? 72 : 0);
      if (chapter % 8 === 0) {
        for (const site of chestSites(p.region)) assert.ok(loot(p, site));
        assert.equal(p.weapon, p.region);
        assert.equal(p.armor, p.region);
        p.choices[p.region] = p.region % 2;
      }
      while (p.renown < need(p)) {
        p.site = chapter % 6;
        duel(false);
      }
      p.site = target(p).site;
      duel(true);
      assert.equal(p.ending, -1);
      finish(p);
      if (p.chapter % 8 === 2) assert.ok(p.active.includes(unlocked(p) - 1));
      assert.ok(validSave(p), `第 ${chapter + 1} 回存檔`);
    }
    assert.equal(need(p), 0);
    assert.equal(p.chapter, 96);
    assert.equal(p.ending, 1);
    assert.equal(p.chests.length, 36);
    assert.equal(unlocked(p), arts.length);
    assert.equal(bosses, 12);
    assert.equal(p.victories, p.wins + 96);
    assert.equal(p.wins, long ? 95 * 54 : 0);
    assert.ok(used.has(0) && used.has(1) && used.has(-1) && used.has(arts.length - 1));
    t.diagnostic(`完成 ${p.victories} 場戰鬥、${turns} 回合，角色 ${level(p)} 級。`);
  });
}
