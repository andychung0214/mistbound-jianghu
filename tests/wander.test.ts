import assert from 'node:assert/strict';
import test from 'node:test';
import { regions, type Line } from '../src/app/story';
import { resident, paths } from '../src/app/wander';

function checkLines(lines: Line[], npc: number) {
  assert.ok(lines.length > 0);
  for (const [speaker, phrase] of lines) {
    assert.ok([-2, -1, npc].includes(speaker), '交談立繪應與駐點居民相符');
    assert.ok(phrase.trim().length > 0);
  }
}

test('十二地七十二名居民都有姓名、立繪和兩段閒聊，重訪時切換台詞', () => {
  const names = new Set<string>();
  const dialogue = new Set<string>();
  for (const [region, place] of regions.entries()) {
    assert.equal(place.sites.length, 6);
    for (const site of place.sites.keys()) {
      const first = resident(region, site);
      assert.ok(first.name.trim());
      assert.ok(Number.isInteger(first.npc) && first.npc >= 0 && first.npc <= 3);
      names.add(first.name);
      for (const visit of [0, 1]) {
        const contact = resident(region, site, 0, visit);
        assert.equal(contact.name, first.name);
        assert.equal(contact.npc, first.npc);
        checkLines(contact.lines, first.npc);
        dialogue.add(contact.lines[0][1]);
      }
      assert.deepEqual(resident(region, site, 96, 2), first);
    }
  }
  assert.equal(names.size, 72);
  assert.equal(dialogue.size, 144);
});

test('三條奇遇皆可獨立接取，所有分歧都有有效地點、非空台詞和結局', () => {
  assert.equal(paths.length, 3);
  const starts = new Set<number>();
  for (const path of paths) {
    assert.ok(path.title.trim());
    const seen = new Set<number>();
    const endings = new Set<number>();
    starts.add(path.steps[0].region);
    function walk(index: number, ancestors: number[]) {
      assert.ok(!ancestors.includes(index), path.title + ' 出現循環');
      const step = path.steps[index];
      assert.ok(step, path.title + ' 的任務指向不存在的節點 ' + index);
      seen.add(index);
      assert.ok(step.title.trim());
      assert.ok(regions[step.region]?.sites[step.site]);
      const npc = resident(step.region, step.site).npc;
      checkLines(step.before, npc);
      assert.ok(step.choices.length > 0);
      for (const option of step.choices) {
        assert.ok(option.label.trim());
        if (option.enemy !== undefined) assert.ok(option.enemy.trim());
        checkLines(option.after, npc);
        if (option.next === -1) {
          endings.add(index);
          assert.equal(ancestors.length + 1, 5);
        } else {
          walk(option.next, [...ancestors, index]);
        }
      }
    }
    walk(0, []);
    assert.equal(seen.size, path.steps.length);
    assert.ok(endings.size >= 2);
  }
  assert.equal(starts.size, 3);
});
