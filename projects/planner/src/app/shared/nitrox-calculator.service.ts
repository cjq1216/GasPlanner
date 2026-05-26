import { Injectable } from '@angular/core';
import { NitroxCalculator, DepthConverter } from 'scuba-physics';

@Injectable()
export class NitroxCalculatorService {
    // 氧分压，单位 ATA（大气压），默认1.4是休闲潜水的推荐最大氧分压
    private _pO2 = 1.4;
    // 氧气分数 (Fraction of O2)，单位 %，默认21%是空气中的氧含量
    private _fO2 = 21;
    // 最大作业深度 (Maximum Operating Depth)，单位米
    private _mod = 30;
    // 当前深度，单位米
    private _depth = 30;
    // 策略模式函数：根据当前计算模式执行对应的计算逻辑
    private calculate: () => void;
    // 底层氮氧计算器，封装了核心潜水物理计算逻辑
    private nitroxCalculator: NitroxCalculator;

    constructor() {
        // 创建简单的深度转换器，用于米和英尺之间的单位转换
        const depthConverter = DepthConverter.simple();
        // 提供空气中氧气的四舍五入值(21%)以与UI对齐
        this.nitroxCalculator = new NitroxCalculator(depthConverter, .21);
        // 默认使用 MOD 计算模式
        this.calculate = this.calculateCurrentMod;
    }

    // 判断当前是否为 MOD 计算模式
    public get inMod(): boolean {
        return this.calculate === this.calculateCurrentMod;
    }

    // 判断当前是否为最佳混合气 (Best Mix) 计算模式
    public get inBestMix(): boolean {
        return this.calculate === this.calculateBestMix;
    }

    // 判断当前是否为氧分压 (PO2) 计算模式
    public get inPO2(): boolean {
        return this.calculate === this.calculatePartial;
    }

    // 判断当前是否为等效空气深度 (EAD) 计算模式
    public get inEad(): boolean {
        return this.calculate === this.calculateEadAtDepth;
    }

    // 获取当前氧分压值
    public get pO2(): number {
        return this._pO2;
    }

    // 获取当前氧气分数值
    public get fO2(): number {
        return this._fO2;
    }

    /**
     * 获取当前氧分压和氧含量对应的等效空气深度 (EAD)
     * EAD 是指在空气环境下达到相同氮分压的深度
     * 用于比较不同氧含量气体在相同氧分压下的安全程度
     * @returns 等效空气深度，单位米
     */
    public get ead(): number {
        return this.nitroxCalculator.ead(this._fO2, this._mod);
    }

    /**
     * 获取在指定深度下使用当前氧分压和氧含量时的等效空气深度
     * @returns 等效空气深度，单位米
     */
    public get eadAtDepth(): number {
        return this.nitroxCalculator.ead(this._fO2, this.depth);
    }

    // 获取当前最大作业深度
    public get mod(): number {
        return this._mod;
    }

    // 获取当前深度
    public get depth(): number {
        return this._depth;
    }

    // 设置氧分压，触发计算更新
    public set pO2(newValue: number) {
        this._pO2 = newValue;
        this.calculate();
    }

    // 设置氧气分数，触发计算更新
    public set fO2(newValue: number) {
        this._fO2 = newValue;
        this.calculate();
    }

    // 设置最大作业深度，触发计算更新
    public set mod(newValue: number) {
        this._mod = newValue;
        this.calculate();
    }

    // 设置当前深度，触发计算更新
    public set depth(newValue: number) {
        this._depth = newValue;
        this.calculate();
    }

    // 切换到 MOD 计算模式：已知氧分压和氧含量，计算最大作业深度
    public toMod(): void {
        this.calculate = this.calculateCurrentMod;
    }

    // 切换到最佳混合气模式：已知氧分压和深度，计算最佳氧气分数
    public toBestMix(): void {
        this.calculate = this.calculateBestMix;
    }

    // 切换到氧分压计算模式：已知氧含量和深度，计算氧分压
    public toPO2(): void {
        this.calculate = this.calculatePartial;
    }

    // 切换到等效空气深度模式（当前为预留实现）
    public toEad(): void {
        this.calculate = this.calculateEadAtDepth;
    }

    /**
     * MOD 计算模式：根据氧分压和氧含量计算最大作业深度
     * 公式: MOD = (PO2 / FO2 - 1) * 10（米）
     * 用于确定在给定氧分压限制下，能使用的最大深度
     */
    private calculateCurrentMod = () => {
        this._mod = this.nitroxCalculator.mod(this._pO2, this._fO2);
    };

    /**
     * 最佳混合气计算模式：根据氧分压和深度计算最佳氧气分数
     * 用于确定在给定深度和氧分压限制下，应使用的最高氧含量
     * 以获得最佳免停留时间
     */
    private calculateBestMix = () => {
        this._fO2 = this.nitroxCalculator.bestMix(this._pO2, this._mod);
    };

    /**
     * 氧分压计算模式：根据氧含量和深度计算当前氧分压
     * 公式: PO2 = FO2 * (深度 / 10 + 1)
     * 用于检查当前气体组合在实际潜水中是否会超过氧分压限制
     */
    private calculatePartial = () => {
        this._pO2 = this.nitroxCalculator.partialPressure(this._fO2, this._mod);
    };

    // 等效空气深度计算（预留方法，当前为空实现）
    private calculateEadAtDepth = () => { };
}
