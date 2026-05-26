import { Injectable } from '@angular/core';
import { ITankSize, TankBound } from './models';
import { Tank, GasBlender } from 'scuba-physics';
import { UnitConversion } from './UnitConversion';

@Injectable()
export class RedundanciesService {
    // 主气瓶（第一个气瓶）的绑定了单位转换的容器
    private readonly _firstTank: TankBound;
    // 备用气瓶（第二个气瓶）的绑定了单位转换的容器
    private readonly _secondTank: TankBound;

    /**
     * 构造函数 - 初始化两个气瓶的默认值
     * @param units 单位转换服务，用于在内部计算时统一使用 bar 单位
     */
    constructor(private units: UnitConversion) {
        this._firstTank = new TankBound(Tank.createDefault(), this.units);
        this._secondTank = new TankBound(Tank.createDefault(), this.units);
    }

    /**
     * 获取主气瓶（第一个气瓶）的数据接口
     * @returns ITankSize 包含气瓶尺寸信息的接口
     */
    public get firstTank(): ITankSize {
        return this._firstTank;
    }

    /**
     * 获取备用气瓶（第二个气瓶）的数据接口
     * @returns ITankSize 包含气瓶尺寸信息的接口
     */
    public get secondTank(): ITankSize {
        return this._secondTank;
    }

    /**
     * 计算冗余气瓶系统的最终压力
     * 使用 GasBlender.redundancies 方法计算两个气瓶合并后的剩余气体量
     * @returns 最终压力值，已转换为用户配置的单位（如 bar 或 psi）
     */
    public get finalPressure(): number {
        const tankA= this._firstTank.tank;
        const tankB= this._secondTank.tank;
        // 调用 scuba-physics 库的冗余气瓶计算方法，计算两个气瓶的总剩余气体
        let result = GasBlender.redundancies(tankA, tankB);
        // 将计算结果从 bar 转换为用户配置的单位
        result = this.units.fromBar(result);
        return result;
    }
}
