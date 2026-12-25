# 角色立繪

立繪由內建 image_gen 產生。主角的九組臉型與髮型、四位配角均為透明背景，分割後以 WebP 儲存。遊戲以 Canvas 替主角的青色織物染色，並依雙眼中點定位面飾。切換衣色與面飾不需要重新下載立繪。

| 檔案 | 排列與用途 | 每張像素 |
| --- | --- | --- |
| `public/art/hero-{face}-{hair}.webp` | 臉型依序為清俊、剛毅、疏狂，髮型依序為高束、披髮、冠髻。索引自 0 起算。 | 364 × 455 |
| `public/art/npc-{npc}.webp` | 依序為沈照溪、閻七、祝紅綃、裴問津。索引自 0 起算。 | 520 × 650 |

## 主角提示詞

```text
Use case: photorealistic-natural
Asset type: character portraits atlas for an original cinematic martial arts role playing game. Output one high resolution portrait-oriented PNG 2048x2560, transparent background.
Composition: a strict 3 by 3 contact sheet with NINE equal sized cells, no borders, no text. In EACH cell one isolated bust portrait centered straight-on of an ORIGINAL handsome adult Chinese swordsman aged 23 in ancient China. Chest-up portraits, include the whole head and all hair ornaments with space above, do not cut off the hair. Exact same size and pose, centered, head upright, symmetrical, eyes forward, chin slightly down, intense subtly defiant expression. Clear space between cells. No overlapping, no scenery, no margins, no frames, no letters, no UI.
Grid logic: a different face on each ROW. A different hairstyle in each COLUMN.
TOP ROW is a very striking, delicately handsome man with slender tapering jawline, pale clear skin and sharp eyes.
MIDDLE ROW is a different, manlier swordsman with sun-kissed tan skin, angular chiseled square jaw, heavier brow and broad nose.
BOTTOM ROW is a third very wild young man, rugged, high cheekbones, slightly weathered skin and several days dark stubble, faint smirk.
LEFT COLUMN: hair in a high flowing black ponytail fastened by burgundy cord, wispy untamed strands loosely framing face.
MIDDLE COLUMN: loose shoulder-length long silky flowing straight black hair, worn totally DOWN with center parting, no topknot or ties.
RIGHT COLUMN: all black hair swept tightly UP in an elegant clean traditional Chinese men's bun secured with a horizontal carved gold pin, no bangs.
Costume in every cell exactly the same: gorgeous rich dark emerald teal cross-collar hanfu robe with visible saturated teal silk brocade, charcoal inner collar and fine elegant gold cloud embroidery, aged brown leather sword strap on one shoulder with bronze clasp. No hat, no visible weapon, no jewelry, no marks on face.
Realistic live action Chinese wuxia movie production stills. Dramatic warm key light sculpting the features with a cool muted rim illuminating stray strands. Natural realistic skin texture, piercing eyes with catchlights, tactile textile details. Photorealistic not illustrated. High-end art direction. No real people or known characters.
```

## 配角提示詞

```text
Use case: photorealistic-natural
Asset type: NPC dialogue portraits atlas for an original cinematic martial arts role playing game. High resolution portrait-oriented PNG 2048x2560, transparent background.
Composition: a strict 2 by 2 contact sheet with FOUR equal sized portrait cells, no borders, no text. In EACH cell one isolated bust portrait centered facing just slightly off-camera to the viewer's right of a different ORIGINAL adult Chinese character in ancient China. Chest-up portraits, include the whole head and all hair ornaments or hats with space above. Exact same framing scale and centered heads with shoulders facing three-quarter right. Clear space between cells, do not overlap or cross the top/bottom divide. No scenery, no frames, no letters, no UI.
TOP LEFT: A 24 year old female healer with bright clever eyes and a warm knowing smile, black hair up with a simple carved wooden pin, face-framing wisps, wearing simple pale jade-green cotton cross-collar robe, a bamboo woven basket with fresh medicinal herbs on her back visible behind one shoulder.
TOP RIGHT: A weathered, brawny, darkly tanned 50 year old boatman with a wild scruffy salt-and-pepper full beard, deep wrinkles and a grin, broad conical woven bamboo hat, old frayed brown peasant jacket with a coil of thick rope slung over his shoulder.
BOTTOM LEFT: Fierce beautiful confident 27 year old female captain of an armed caravan. Long black hair pulled back into a very high ponytail with a scarlet tie, showy dangling silver earrings, bright crimson-red silk brocade martial robe with detailed black leather shoulder armor and silver trim. A taut expression, a challenging intense gaze.
BOTTOM RIGHT: A handsome 45 year old high-ranking male imperial official with impeccably combed black hair graying at the temples, neat thin black mustache and goatee, traditional tall formal black scholar's hair crown, luxurious white silk cross-collar hanfu embroidered with subtle fine gold cloud motifs. Stern dignified face, calmly calculating eyes.
Realistic live action Chinese wuxia movie production stills. Dramatic warm key light sculpting the features with a cool muted rim illuminating stray strands. Natural realistic skin texture, piercing eyes with catchlights, tactile textile details. Photorealistic not illustrated. High-end art direction. No real people or known characters.
```

## 配角構圖調整

以配角原稿為輸入圖，保留人物特徵，調整兩肩入鏡範圍。

```text
Use case: identity-preserve
Asset type: a contact sheet of FOUR portrait cutouts in a perfect two-by-two grid. Overall image should be nearly SQUARE with aspect ratio 4:5, a little taller than wide.
Input image 1 shows four NPCs. Keep the same faces, outfits, hairstyles, headwear, expressions, order, warm cinematic lighting, photorealistic Chinese wuxia film style and transparent background.
Change only framing: zoom OUT horizontally on each character, extend image sides to include the full width of both shoulders in each cell. Entire hat and shoulders must fit INSIDE each cell with air on BOTH sides. Separate the two columns with at least a small clear transparent gap. Keep all four characters as BUSTS from head to mid-chest, no waists or belts.
Top row: healer with herbal basket on her back, bearded boatman with broad straw hat and rope. Bottom row: red female martial captain with high ponytail and silver earrings, white robed official with black crown. Each in their own space. No overlapping, no cut-off head or hat or shoulders, no text, no borders.
```
