# 高氧 / Nitrox

Use the Nitrox calculator to select a gas for the planned dive. It uses a simplified depth conversion that assumes a sea-level pressure of 1 bar. Depth, oxygen fraction and oxygen partial pressure are related as follows:

使用高氧计算器为计划中的潜水选择混合气。计算器采用简化的深度换算，将海平面气压视为 1 巴。深度、氧气比例和氧分压之间的关系如下：

```text
partial pressure O2 = absolute pressure at depth × O2 fraction in mix
氧分压 = 深度处的绝对压力 × 混合气中的氧气比例

Example: What is the oxygen partial pressure for Ean50 at 22 meters?
O2 fraction in Ean50 => 50% O2 => fraction of 0.5
Absolute pressure at 22 meters = 22 / 10 + 1 = 3.2 bar
ppO2 = 3.2 × 0.5 = 1.6 bar

示例：在 22 米深度处，Ean50 的氧分压是多少？
Ean50 的氧气含量为 50%，即氧气比例为 0.5
22 米处的绝对压力 = 22 / 10 + 1 = 3.2 巴
ppO2 = 3.2 × 0.5 = 1.6 巴
```

You can calculate one of these values by providing the remaining two to answer the following questions:

给出这三个值中的任意两个，即可算出第三个，回答下列问题：

* `MOD`: What is the maximum operational depth for a given gas? This calculation considers only oxygen toxicity, not the narcotic effect of nitrogen. Exceeding the MOD increases the risk of oxygen toxicity.
* `MOD`：该气体的最大操作深度（MOD）是多少？此计算只考虑氧中毒风险，不考虑氮气的麻醉作用。超过 MOD 会增加氧中毒风险。

* `Best mix`: What is the highest oxygen fraction that stays within the specified ppO2 limit at the planned depth? A higher oxygen fraction reduces the narcotic effect of nitrogen. In simple view, this calculation applies only to nitrox mixtures.
* `最佳混合气（Best mix）`：在计划深度处，哪种混合气可以在不超过指定氧分压上限的前提下尽可能提高氧气比例，从而降低氮气的麻醉作用？简单视图中的此项计算仅适用于高氧混合气。

* `ppO2`: What is the current partial pressure when breathing the gas at a given depth? Check the partial pressure to understand the limits of the gas. Agencies such as GUE, UTD and ISE use standard gases with defined depth ranges and ppO2 limits.
* `ppO2`：在给定深度呼吸该气体时，氧分压是多少？应核对氧分压，以了解该混合气的使用限制。GUE、UTD 和 ISE 等培训机构使用的标准气体均有规定的深度范围和氧分压限值。

* `EAD`: The [equivalent air depth](https://en.wikipedia.org/wiki/Equivalent_air_depth) is the depth at which breathing air would yield the same nitrogen partial pressure as breathing nitrox at your actual depth. This applies only to nitrox mixtures. For helium-enriched gases (trimix), see [Gas properties](./gas_properties.md).
* `EAD`：[等效空气深度](https://en.wikipedia.org/wiki/Equivalent_air_depth)是指呼吸空气时，氮分压与在实际深度呼吸高氧混合气时相同的深度。此项计算仅适用于高氧混合气。如需了解含氦混合气（Trimix），请参阅[气体特性](./gas_properties.md)。

> Nitrogen narcosis generally increases with depth when breathing air and can be significant beyond 30 meters (100 ft). Replacing some nitrogen with helium, as in trimix, can reduce nitrogen narcosis.
>
> 呼吸空气时，氮麻醉效应通常随深度增加，在超过 30 米（100 英尺）的深度可能较为明显。Trimix 等混合气用氦气部分替代氮气，可降低氮麻醉效应。
