# 气体混合器 / Gas Blender

This calculator helps to create gas mixes using partial pressures method for source tank (even with remaining gas in it) using top mix, oxygen and helium.

此计算器使用分压法帮助创建气体混合物，适用于有剩余气体的源气瓶，可使用顶配气、氧气和氦气。

Results are show in separate table. This calculator uses ideal gas law.

结果在单独的表格中显示。此计算器使用理想气体定律。

The expected procedure is to empty, release or start with remaining gas.

预期流程是排空、释放或从剩余气体开始。

Then add helium and oxygen and finally top with top mix up to the required pressure.

然后添加氦气和氧气，最后用顶配气加压至所需压力。

```text
Simplified Example:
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
