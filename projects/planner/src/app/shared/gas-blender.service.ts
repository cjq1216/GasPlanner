import { Injectable } from '@angular/core';
import {
    GasBlender, MixRequest, MixResult, Tank
} from 'scuba-physics';
import { TankBound } from './models';
import { UnitConversion } from './UnitConversion';

@Injectable()
export class GasBlenderService {
    /** 源气瓶 - 用于混合气体的主力气瓶 */
    private readonly _sourceTank: TankBound;
    /** 顶部填充气体 - 用于补充的气体混合物 */
    private readonly _topMix: TankBound;
    /** 目标气瓶 - 最终混合后的气瓶 */
    private readonly _targetTank: TankBound;
    /** 需要添加的氧气量（Bar） */
    private _addO2 = 0;
    /** 需要添加的氦气量（Bar） */
    private _addHe = 0;
    /** 需要补充的顶部气体量（Bar） */
    private _addTop = 0;
    /** 从源气瓶中移除的气体量（Bar） */
    private _removeFromSource = 0;
    /** 是否无法计算（当混合请求无效时为 true） */
    private _unableToCalculate = false;

    constructor(private units: UnitConversion) {
        // 源气瓶初始压力设为0，用于接收移除的气体
        this._sourceTank = new TankBound(Tank.createDefault(), this.units);
        this._sourceTank.startPressure = 0;
        // 默认使用 EAN32 作为顶部混合气体
        this._topMix = new TankBound(Tank.createDefault(), this.units);
        this._topMix.assignStandardGas('EAN32');
        // 默认目标气瓶也设为 EAN32
        this._targetTank = new TankBound(Tank.createDefault(), this.units);
        this._targetTank.assignStandardGas('EAN32');
        // 初始化时执行一次计算
        this.calculate();
    }

    /**
     * 获取源气瓶引用，用于绑定 UI 和外部修改
     */
    public get sourceTank(): TankBound {
        return this._sourceTank;
    }

    /**
     * 获取顶部混合气体引用
     */
    public get topMix(): TankBound {
        return this._topMix;
    }

    /**
     * 获取目标气瓶引用，用于绑定 UI 和外部修改
     */
    public get targetTank(): TankBound {
        return this._targetTank;
    }

    /**
     * 获取需要添加的氧气量（转换为用户选择的单位）
     */
    public get addO2(): number {
        return this.units.fromBar(this._addO2);
    }

    /**
     * 获取需要添加的氦气量（转换为用户选择的单位）
     */
    public get addHe(): number {
        return this.units.fromBar(this._addHe);
    }

    /**
     * 获取需要补充的顶部气体量（转换为用户选择的单位）
     */
    public get addTop(): number {
        return this.units.fromBar(this._addTop);
    }

    /**
     * 获取从源气瓶中移除的气体量（转换为用户选择的单位）
     */
    public get removeFromSource(): number {
        return this.units.fromBar(this._removeFromSource);
    }

    /**
     * 判断是否需要从源气瓶移除气体
     * 当目标气瓶初始压力大于0时可能需要移除
     */
    public get needsRemove(): boolean {
        return this.removeFromSource > 0;
    }

    /**
     * 判断混合计算是否无法完成
     * 当输入参数无效（如气体组分不合理）时为 true
     */
    public get unableToCalculate(): boolean {
        return this._unableToCalculate;
    }

    /**
     * 根据当前气瓶状态计算混合气体所需的各组分添加量
     * 当任意字段变化时都需要调用此方法重新计算
     */
    public calculate(): void {
        try {
            // 构建混合请求并执行计算
            const request: MixRequest = this.createRequest();
            const results = GasBlender.mix(request);
            this.applyResults(results);
            this._unableToCalculate = false;
        } catch {
            // 计算失败时设置所有结果为0，并标记无法计算
            const results: MixResult = { addHe: 0, addO2: 0, addTop: 0, removeFromSource: 0 };
            this.applyResults(results);
            this._unableToCalculate = true;
        }
    }

    /**
     * 创建混合请求对象，将气瓶数据转换为公制单位
     * 注意：气体组分直接使用分数形式（0-1），无需百分比转换
     */
    private createRequest(): MixRequest {
        // 将气瓶数据转换为公制单位，避免单位转换错误
        const sourceMetric = this._sourceTank.tank;
        const targetMetric = this.targetTank.tank;
        const topMetric = this.topMix.tank;

        return {
            source: {
                pressure: sourceMetric.startPressure,
                o2: sourceMetric.gas.fO2,
                he: sourceMetric.gas.fHe
            },
            target: {
                pressure: targetMetric.startPressure,
                o2: targetMetric.gas.fO2,
                he: targetMetric.gas.fHe
            },
            topMix: {
                o2: topMetric.gas.fO2,
                he: topMetric.gas.fHe
            }
        };
    }

    /**
     * 将计算结果应用到内部状态变量
     * @param results 混合计算结果，包含各组分的添加/移除量
     */
    private applyResults(results: MixResult): void {
        this._addO2 = results.addO2;
        this._addHe = results.addHe;
        this._addTop = results.addTop;
        this._removeFromSource = results.removeFromSource;
    }
}
