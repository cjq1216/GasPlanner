import { Injectable } from '@angular/core';
import { SacCalculator, DepthConverter } from 'scuba-physics';

/**
 * SAC（Surface Air Consumption，地面空气消耗量）计算器服务
 * 用于计算潜水时的呼吸量、潜水时长或已用气体量
 * 支持三种计算模式的切换：RMV（呼吸代谢量）、时长、已用气体量
 */
@Injectable()
export class SacCalculatorService {
    /** 当前深度（米），默认 15 米 */
    private _depth = 15;
    /** 气瓶大小（升），默认 15 升 */
    private _tank = 15;
    /** 已用气体量（巴），默认 150 巴 */
    private _used = 150;
    /** 潜水时长（分钟），默认 45 分钟 */
    private _duration = 45;
    /** RMV（呼吸代谢量，每分钟升数） */
    private _rmv = 0;
    /** 底层 SAC 计算器实例 */
    private sacCalculator: SacCalculator;
    /** 当前计算模式：计算 RMV、时长或已用气体量 */
    private calculate: () => void;

    constructor() {
        const depthConverter = DepthConverter.simple();
        this.sacCalculator = new SacCalculator(depthConverter);
        // 默认模式：计算 RMV
        this.calculate = this.calculateRmv;
        this.calculate();
    }

    /** 获取当前深度（米） */
    public get depth(): number {
        return this._depth;
    }

    /** 获取气瓶大小（升） */
    public get tankSize(): number {
        return this._tank;
    }

    /** 获取 RMV（呼吸代谢量，每分钟升数） */
    public get rmv(): number {
        return this._rmv;
    }

    /** 获取潜水时长（分钟） */
    public get duration(): number {
        return this._duration;
    }

    /** 获取已用气体量（巴） */
    public get used(): number {
        return this._used;
    }

    /**
     * 判断当前是否为"计算时长"模式
     * 在此模式下，输入 RMV、深度、气瓶大小和已用气体量，计算潜水时长
     */
    public get inDuration(): boolean {
        return this.calculate === this.calculateDuration;
    }

    /**
     * 判断当前是否为"计算已用气体量"模式
     * 在此模式下，输入 RMV、深度、气瓶大小和时长，计算已用气体量
     */
    public get inUsed(): boolean {
        return this.calculate === this.calculateUsed;
    }

    /**
     * 判断当前是否为"计算 RMV"模式
     * 在此模式下，输入已用气体量、深度、气瓶大小和时长，计算呼吸代谢量
     */
    public get inSac(): boolean {
        return this.calculate === this.calculateRmv;
    }

    /** 设置当前深度（米），设置后自动重新计算 */
    public set depth(newValue: number) {
        this._depth = newValue;
        this.calculate();
    }

    /** 设置气瓶大小（升），设置后自动重新计算 */
    public set tankSize(newValue: number) {
        this._tank = newValue;
        this.calculate();
    }

    /** 设置 RMV（每分钟升数），设置后自动重新计算 */
    public set rmv(newValue: number) {
        this._rmv = newValue;
        this.calculate();
    }

    /** 设置潜水时长（分钟），设置后自动重新计算 */
    public set duration(newValue: number) {
        this._duration = newValue;
        this.calculate();
    }

    /** 设置已用气体量（巴），设置后自动重新计算 */
    public set used(newValue: number) {
        this._used = newValue;
        this.calculate();
    }

    /**
     * 切换到"计算时长"模式
     * 切换后，已用气体量作为输入，计算对应的潜水时长
     */
    public toDuration(): void {
        this.calculate = this.calculateDuration;
    }

    /**
     * 切换到"计算已用气体量"模式
     * 切换后，时长作为输入，计算对应的已用气体量
     */
    public toUsed(): void {
        this.calculate = this.calculateUsed;
    }

    /**
     * 切换到"计算 RMV"模式（默认模式）
     * 切换后，时长作为输入，计算对应的呼吸代谢量
     */
    public toRmv(): void {
        this.calculate = this.calculateRmv;
    }

    /**
     * 计算 RMV（呼吸代谢量）
     * 公式：RMV = 已用气体量 / (深度转换系数 × 时长)
     * 使用深度、气瓶大小、已用气体量和时长来计算每分钟呼吸量
     */
    private calculateRmv(): void {
        this._rmv = this.sacCalculator.calculateRmv(this.depth, this.tankSize, this.used, this.duration);
    }

    /**
     * 计算潜水时长
     * 公式：时长 = 已用气体量 / (RMV × 深度转换系数)
     * 使用深度、气瓶大小、已用气体量和 RMV 来计算潜水持续时间
     */
    private calculateDuration(): void {
        this._duration = this.sacCalculator.calculateDuration(this.depth, this.tankSize, this.used, this.rmv);
    }

    /**
     * 计算已用气体量
     * 公式：已用气体量 = RMV × 深度转换系数 × 时长
     * 使用深度、气瓶大小、时长和 RMV 来计算消耗的气体量
     */
    private calculateUsed(): void {
        this._used = this.sacCalculator.calculateUsed(this.depth, this.tankSize, this.duration, this.rmv);
    }
}
