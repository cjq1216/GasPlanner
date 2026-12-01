# Dive info table | 潜水信息表

## 字段说明 | Field Reference

* `Total dive time` [minutes]: Total duration of the dive from descent to surfacing. For rebreather dives, the value in brackets is the total duration of the bailout profile (see [Rebreather](./rebreather.md)).
* `潜水总时间` [分钟]：从开始下潜到返回水面的总时长。对于循环呼吸器潜水，括号中显示的是应急撤离剖面的总时长（见[循环呼吸器](./rebreather.md)）。

* `Time to surface (TTS)` [minutes]: Total time to surface in an emergency from the critical point in the dive, including time to respond to the problem at depth. For rebreather dives, it is the bailout ascent on open circuit (see [Rebreather](./rebreather.md)).
* `上升至水面时间 (TTS)` [分钟]：紧急情况下从潜水关键点上升到水面的总时长，包括用于在深度处处理突发情况的时间。对于循环呼吸器潜水，这是改用开式呼吸系统后的应急上升时间（见[循环呼吸器](./rebreather.md)）。

* `Average depth` [meters]: Average depth over the entire dive profile.
* `平均深度` [米]：潜水结束时，整个潜水剖面的平均深度。

* `Rock bottom at` [minutes]: The last moment at the deepest point of the dive. The planner uses this as the start of the emergency ascent when calculating the [minimum gas reserve](./consumed.md).
* `最低安全气量计算时刻（Rock bottom at）` [分钟]：计算紧急上升所用的起始时刻，即在最大深度处的最后一个时刻。根据该上升过程估算[最低安全气量](./consumed.md)。

* `No decompression time` [minutes]: The longest time a diver can stay at the selected depth and ascend without mandatory decompression stops. A small decompression obligation may clear during ascent.
* `免减压时间` [分钟]：在目标深度停留且无需减压停留即可上升至水面的最长时间。离开目标深度时可能已有少量减压负荷，但会在上升过程中消除。

* `Maximum bottom time` [minutes]: The longest time a diver can stay at the selected depth with the available gases, even if the ascent requires decompression stops.
* `最大水底时间` [分钟]：按所提供的气体估算可在目标深度停留的最长时间，即使随后需要减压停留。

* `Highest gas density` [grams/liter]: The highest density of the gas breathed during the dive, depending on the gas and depth at the time.
* `最高气体密度` [克/升]：潜水过程中所呼吸气体密度的最高值，取决于当时使用的气体和深度。

* `Surface gradient` [percent]: Gradient factor at surfacing. It can help compare relative tissue loading after the dive or assess an emergency profile.
* `水面梯度` [百分比]：潜水员出水时的梯度因子（GF），可用于比较潜水后组织的相对状态，或评估应急剖面。

* `Off gasing start` [minutes/depth]: The time and depth at which the fifth theoretical tissue compartment starts releasing inert gas. This is an estimate of where decompression begins.
* `排气开始时刻` [分钟/深度]：第 5 个理论组织隔室开始排出惰性气体的时刻及对应深度，用于估算减压开始的位置。

> **Emergency ascent may differ from the planned ascent**, because the two ascents may start at different points in the dive.
>
> **紧急上升与计算出的常规上升可能不同**，因为它们在潜水剖面中的起始时刻可能不同。

## Oxygen toxicity

**氧气毒性**

There are usually two types of oxygen toxicity considered:

通常会考虑以下两种氧气毒性：

* Central Nervous System toxicity (CNS): manifests as symptoms such as visual changes (especially tunnel vision), ringing in the ears (tinnitus), nausea, twitching (especially of the face), behavioral changes (irritability, anxiety, confusion), and dizziness. This unit is measured in percents from exposure time limits.
* 中枢神经系统氧中毒（CNS）：可能表现为视觉变化（特别是管状视野）、耳鸣、恶心、抽搐（特别是面部）、行为变化（易怒、焦虑、意识混乱）及头晕。CNS 指标用氧暴露限值的百分比表示。

* Pulmonary oxygen toxicity (OTU): Pulmonary toxicity symptoms result from an inflammation that starts in the airways leading to the lungs and then spreads into the lungs (tracheobronchial tree). The symptoms appear in the upper chest region (substernal and carinal regions). This begins as a mild tickle on inhalation and progresses to frequent coughing. If breathing increased partial pressures of oxygen continues, patients experience a mild burning on inhalation along with uncontrollable coughing and occasional shortness of breath (dyspnea).
* 肺型氧中毒（OTU）：较长时间吸入高氧分压气体会引起气道和肺部炎症。症状通常从吸气时胸部轻微发痒开始，逐渐发展为频繁咳嗽。若持续暴露，还可能出现吸气时的灼烧感、无法控制的咳嗽及偶发的呼吸困难。

See also [Oxygen toxicity at wiki](https://en.wikipedia.org/wiki/Oxygen_toxicity#Underwater). For both units there is a NOAA recommendation which our application follows. If any of these units reaches 80 % of its limit a warning is shown.

另见维基百科的[氧中毒（水下）](https://en.wikipedia.org/wiki/Oxygen_toxicity#Underwater)。应用对两项指标均采用 NOAA 建议的限值；任一指标达到其限值的 80% 时，应用会显示警告。

## 术语表 | Glossary

| 术语 | Term | 说明 | Description |
|------|------|------|-------------|
| 中枢神经系统氧中毒 | CNS toxicity (Central Nervous System) | 高氧分压对中枢神经系统的毒性；指标以氧暴露限值的百分比表示 | Central nervous system oxygen toxicity, expressed as a percentage of the exposure limit |
| 肺型氧中毒 | Pulmonary oxygen toxicity | 长时间暴露于高氧分压可能造成的肺部损伤，以氧毒性单位（OTU）衡量 | Pulmonary oxygen toxicity, measured in oxygen toxicity units (OTU) |
| 减压 | Decompression | 控制上升过程，让组织中的惰性气体排出 | Controlled ascent allowing tissues to release inert gas |
| 免减压 | No-decompression | 上升过程中不需要进行减压停留 | Ascent without mandatory decompression stops |
| 减压潜水 | Decompression dive | 必须先完成减压停留才能出水的潜水 | Dive requiring decompression stops before surfacing |
| 梯度因子 | Gradient Factor (GF) | Bühlmann 减压模型中的保守性参数 | Conservatism parameter for the Bühlmann decompression model |
| 组织隔室 | Tissue Compartment (TC) | 模拟人体组织吸收和释放惰性气体的数学单元 | Mathematical model of inert gas uptake and release in body tissues |
| 排气 | Off-gassing | 溶解气体从组织中释放出来的过程 | Process of dissolved gas leaving the tissues |
