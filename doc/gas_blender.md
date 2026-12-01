# 气体混合器 / Gas Blender

This calculator helps to create gas mixes using the partial pressures method for a source tank (even with remaining gas in it) using top mix, oxygen and helium.

此计算器使用分压法配气。即使气瓶中仍有余气，也可以计算要加入的补充气、氧气和氦气。

Results are shown in a separate table. The calculator accounts for real gas compressibility, so the results differ slightly from the simplified ideal gas examples below.

结果显示在单独的表格中。计算器考虑了真实气体的可压缩性，因此结果与下方简化的理想气体示例略有差异。

The expected procedure is to empty, release or start with remaining gas.

根据计算结果，可从空瓶开始、放掉部分余气，或保留全部余气。

Then add helium and oxygen and finally top with top mix up to the required pressure.

然后加入氦气和氧气，最后用补充气充至所需压力。

```text
Simplified example (ideal gas) / 简化示例（理想气体）:
Use air and oxygen only to mix 200 b of Ean32 to tank with 50 b of air.
使用空气和氧气在含有 50 bar 空气的气瓶制备 200 bar 的 Ean32 混合气。
Nitrogen in Ean32 = 1 - 0.32 = 0.68
Ean32 中的氮气 = 1 - 0.32 = 0.68
Required nitrogen content = 200 * 0.68 = 136 b nitrogen
所需氮气含量 = 200 * 0.68 = 136 bar 氮气
Nitrogen in Air = 1 - 0.21 = 0.79
空气中的氮气 = 1 - 0.21 = 0.79
Current nitrogen content = 50 * 0.79 = 39.5 b nitrogen
当前氮气含量 = 50 * 0.79 = 39.5 bar 氮气
We need to add = 136 - 39.5 = 96.5 b nitrogen
需要添加 = 136 - 39.5 = 96.5 bar 氮气
i.e. We need to add = 96.5 / 0.79 = 122 b air
即需要添加 = 96.5 / 0.79 = 122 bar 空气
But first we add = 200 - 50 - 122 = 28 b oxygen
但首先我们添加 = 200 - 50 - 122 = 28 bar 氧气
```

## 识别混合气 / Identify mix

Use the `Identify mix` toggle in the calculator header to switch from `Blend` mode to identify mode.
This mode answers the opposite question: what mix will I get, when I only top up the remaining gas in the tank with top mix (without adding oxygen or helium)?

在计算器顶部将 `Blend` 切换到 `Identify mix`（识别混合气）。该模式用于计算仅用补充气给有余气的气瓶加压、不另外加入氧气或氦气时，最终会得到什么混合气。

* Enter the source tank mix and its current pressure
* Enter the top mix
* Enter the `Final pressure` you will fill the tank to. It needs to be higher or equal to the source pressure.

* 输入气瓶内余气的组成及当前压力。
* 输入补充气的组成。
* 输入充气后的最终压力（`Final pressure`）。该值不得低于气瓶当前压力。

The target O2 and He fields become read-only and show the resulting mix.
Results table shows the resulting O2, He and N2 content and the pressure added by the top mix.

目标气体的氧气（O₂）和氦气（He）字段会变为只读，显示计算出的混合气。结果表还会显示氮气（N₂）含量和补充气增加的压力。

```text
Simplified example (ideal gas) / 简化示例（理想气体）:
Tank contains 50 bar of air, topped with Ean32 to 200 bar.
气瓶内有 50 bar 空气，用 Ean32 充至 200 bar。
Added top mix / 补充气增加的压力 = 200 - 50 = 150 bar
O₂ / 氧气比例 = (50 × 0.21 + 150 × 0.32) / 200 = 0.2925 ≈ 29%
Real gas calculation in this case results in 29.1% oxygen.
考虑真实气体的可压缩性后，算得氧气比例为 29.1%。
```
