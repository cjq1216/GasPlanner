# Conservatism - Gradient Factors (Dive options)

These are the key options that shape the generated dive profile. For more detail, see Dive Rite's [Gradient Factors article](https://www.diverite.com/articles/gradient-factors/) or its [Chinese–English bilingual translation](./gradient_factors_bilingual.md).

You can choose a preset or set each factor between 10% and 100%. Setting both factors to 100% gives the unmodified Bühlmann model, without an additional safety margin. A lower factor reduces the allowed tissue supersaturation where it applies. How that affects the ascent depends on which factor you change.

* `Gradient factor Low` (GF Low): Is applied on depths range. It defines moment at which we first time reach the maximum supersaturation level. I.e. it defines depth of first stop. Low value means the first stop will be at higher depth. More about deep stops in [this article](https://thetheoreticaldiver.org/wordpress/index.php/2019/06/16/short-comment-on-doolettes-gradient-factors-in-a-post-deep-stops-world/).

* `Gradient factor High` (GF High): Is applied on tissue supersaturation level. The higher value you define, the higher allowed pressure in body tissues you allow when surfacing. The moment at which you surface is defined by duration of last stop, which this value controls. The higher value you define, the shorter will be the last stop duration.

The following chart shows how different gradient factors apply to ascent profile. The legend shows gradients as GFLow/GFHigh. As you can see, GF Low 20% starts stops deeper than GF Low 40%. Similarly, GF High 70% means longer stop at 3 meters (10 ft) than GF High 90%, in which case you reach the surface faster. 100/100 means pure Bühlmann with no additional safety margin.

![Gradient factors comparison chart](./gf_profile_comparison.png)

Which values to apply? Here are recommended values explained:

| Gradient factors | Recommendation |
|------------------| --- |
| Low (50/95)      | Shallow dive, good conditions, fit and healthy diver |
| Medium (50/85)   | Repetitive dive, average conditions |
| High (30/70)     | Deep dives, decompression dives, hard conditions |
