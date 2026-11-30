# 塔界 · 后续美术替换规范
当前第一版用纯 UI 图形即可完整运行。以下提示词供后续替换资源，未调用生图服务，不需要联网加载图片。
## 统一视觉
东方奇幻水墨，墨青背景，低饱和灰绿剪影，古金强调，朱红危险点缀。安静、疏朗、克制。保留轮廓与负空间，在手机横屏的小尺寸下也能辨认。卡牌效果、名称与数字由界面叠加，图片中不生成文字。
参考色：背景 #142323，灰绿 #97BDA9，古金 #D1AE70，朱红 #E79080。颜色可随画面明暗微调。
## 玩家立绘
尺寸 1024×1536 PNG，透明背景，主体占画面约 75%，脚部完整，人物居中稍偏左，面向右。不要裁切武器。
English prompt:
A full-body nameless wandering swordsman for an Eastern fantasy deckbuilding game, restrained Chinese ink wash aesthetic, worn charcoal robes, muted jade-gray cloth, a small antique gold talisman, calm upright stance facing slightly right, distinct readable silhouette at mobile scale, delicate dry-brush edges and sparse details, grounded human proportions, isolated subject, transparent background, complete feet and sword, no text, no frame.
## 普通敌人
尺寸 1024×1024 PNG，透明背景，主体在中心 70% 范围，脚下轻微墨晕，不要场景大背景。四种剪影必须不同。
English template:
A single [ENEMY] for an Eastern fantasy card roguelike, isolated full-body creature or figure, facing slightly left toward the player, ink wash and layered charcoal silhouette, muted jade-gray highlights, limited antique gold details, one strong readable shape, restrained supernatural atmosphere, mobile game enemy sprite, transparent background, no typography, no UI, no crop.
替换 ENEMY：
- 训练傀儡：a weathered wooden training puppet with simple jointed limbs and defensive arm plates
- 影鸦：a dark spectral crow with angular folded wings and a pale watchful eye
- 石卫：an ancient stone sentinel with a broad squared shield and heavy grounded stance
- 祭司：a slender hooded shrine priest holding a small golden ember, rising incense
## 两个 Boss
尺寸 1536×1536 PNG，透明背景，主体占 75%，比普通敌人更高大，避免依赖大量特效遮住轮廓。
镇塔者：
A towering ancient guardian of a sealed pagoda gate, Eastern fantasy ink wash boss sprite, layered stone armor, symmetrical solemn silhouette, a monumental rectangular blade held downward, charcoal stone with restrained aged gold seal marks, one muted vermilion knot, complete full-body figure, isolated on transparent background, powerful and quiet, no text, no interface.
界主残影：
A spectral sovereign emerging from an incomplete ink circle, final boss of an Eastern fantasy tower, fractured ceremonial crown, flowing charcoal robes dissolving into sparse ink wisps, two small pale jade eye lights, restrained antique gold edges, a distinct crown-and-robe silhouette readable at thumbnail size, isolated complete figure, transparent background, no lettering, no UI.
## 卡牌插画
尺寸 768×1024 PNG，背景不透明，中央上部 60% 为主要内容；下方 30% 保留安静的深色区域方便界面叠加说明。无边框，无费用数字，无卡名。UI 框和交互由代码生成。
English template:
Vertical card illustration for an Eastern fantasy deckbuilding game, [ACTION OR SYMBOL], restrained Chinese ink wash with crisp focal silhouette, charcoal and muted jade-gray palette, a small [ACCENT] accent, dramatic but simple diagonal composition, the focal action concentrated in the upper two-thirds, quiet dark lower third reserved for overlaid interface text, no text, no numbers, no border, no UI, no photorealism.
示例：斩击用 single diagonal sword arc，强调少量朱红；守势用 a shield-shaped ink seal，强调灰绿；战意用 rising golden talisman，强调古金。每张插画仅表现一个动作或符号。
## 场景背景
尺寸 2560×1440 JPG，16:9。中间区域保持低对比，不能影响敌人、意图和手牌可读性。
English prompt:
Wide 16:9 interior of an ancient Eastern fantasy pagoda at night, sparse ink wash architecture, distant layered stone pillars, worn floor and a thin line of moonlight, desaturated charcoal and deep jade-green, tiny antique gold lantern glow at the edge, central and lower areas quiet and low contrast for game UI overlays, restrained atmospheric depth, no characters, no text, no interface, no bright busy details.
开始页可用远景塔楼与残月；战斗页用塔内石廊；休息页用一盏温暖的小灯。每张图仍遵守安静中央区域。
## 共用负面提示词
text, watermark, signature, logo, UI, card frame, numbers, English letters, Chinese characters, neon colors, glossy plastic, photorealistic render, anime face close-up, excessive particles, intricate unreadable details, cropped feet, cropped weapons, multiple subjects, busy central background, bright white canvas
## 接入方式
把后续图片存到 app/src/main/assets/game/art/，用稳定的卡牌或敌人 id 对应文件名，仍随 APK 打包。只修改呈现层引用，不改规则、数值或存档 id。透明素材输出 PNG，背景输出 JPG；保留工作源文件在 D 盘。

