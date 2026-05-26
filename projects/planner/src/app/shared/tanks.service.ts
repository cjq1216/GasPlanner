import { Injectable } from '@angular/core';
import { DefaultValues, Precision, GasNames, Tank, Tanks } from 'scuba-physics';
import { TankBound } from './models';
import { ConsumedDto } from './serialization.model';
import { UnitConversion } from './UnitConversion';
import _ from 'lodash';
import { ReloadDispatcher } from './reloadDispatcher';

/**
 * 气瓶管理服务
 * 负责气瓶的创建、加载、保存以及消耗计算等业务逻辑
 */
@Injectable()
export class TanksService {
    /** 气瓶列表 */
    private _tanks: TankBound[] = [];

    constructor(private units: UnitConversion, private dispatcher: ReloadDispatcher) {
        const defaultTanks = this.units.defaults.tanks;
        // 初始化时添加主气瓶，使用配置中的默认尺寸和工作压力
        this.addTankBy(defaultTanks.primary.size, defaultTanks.primary.workingPressure);
    }

    /**
     * 获取系统默认配置值
     * 包含气瓶、温度、深度等默认参数
     */
    public get defaults(): DefaultValues {
        return this.units.defaults;
    }

    /**
     * 获取气瓶列表副本
     * 返回副本以防止外部直接修改内部状态
     */
    public get tanks(): TankBound[] {
        return this._tanks.slice();
    }

    /**
     * 获取第一个气瓶
     * 仅用于休闲潜水场景，假设第一个气瓶是主要使用的气瓶
     */
    public get firstTank(): TankBound {
        return this._tanks[0];
    }

    /**
     * 判断是否只有一个气瓶
     * 用于区分单气瓶和多气瓶潜水场景
     */
    public get singleTank(): boolean {
        return this._tanks.length === 1;
    }

    /**
     * 判断是否有足够的气体储备
     * 根据 Tanks.haveReserve 检查所有气瓶是否有最小储备气体
     */
    public get enoughGas(): boolean {
        return Tanks.haveReserve(this.tankData);
    }

    /**
     * 获取底层 Tank 数据数组
     * 用于与 scuba-physics 库进行数据交互
     */
    public get tankData(): Tank[] {
        return _(this._tanks).map(bt => bt.tank)
            .value();
    }

    /**
     * 添加一个新的阶段气瓶
     * 阶段气瓶用于多级潜水或应急备气，使用配置中的默认值
     */
    public addTank(): void {
        const defaultTanks = this.units.defaults.tanks;
        this.addTankBy(defaultTanks.stage.size, defaultTanks.stage.workingPressure);
        this.dispatcher.sendTankChanged();
    }

    /**
     * 移除指定的气瓶
     * 移除后会重新编号剩余气瓶的 ID，并通知调度器
     * @param tank 要移除的气瓶绑定对象
     */
    public removeTank(tank: TankBound): void {
        this._tanks = this._tanks.filter(g => g !== tank);
        this.renumberIds();
        this.dispatcher.sendTanksRemoved(tank.tank);
    }

    /**
     * 从外部数据加载气瓶配置
     * 用于潜水计划导入或重新加载已保存的配置
     * @param tanks 气瓶配置数组
     */
    public loadFrom(tanks: Tank[]): void {
        if (tanks.length > 0) {
            const newTanks: TankBound[] = [];
            for (let index = 0; index < tanks.length; index++) {
                const tank = tanks[index];
                this.addTankFor(newTanks, tank);
            }

            this._tanks = newTanks;
        }

        this.dispatcher.sendTanksReloaded(this);
    }

    /**
     * 复制气瓶消耗数据
     * 用于将 DTO 中的消耗数据同步到当前气瓶状态
     * @param tanks 包含消耗数据的 DTO 数组
     */
    public copyTanksConsumption(tanks: ConsumedDto[]) {
        for (let index = 0; index < this.tanks.length; index++) {
            const source = tanks[index];
            const target = this.tanks[index];
            target.tank.consumed = source.consumed;
            target.tank.reserve = source.reserve;
        }
    }

    /**
     * 计算转向压力（Turn Pressure）
     * 即使使用三分之一规则，最后三分之一也是储备量，因此始终除以 2
     * 转向压力 = 起始压力 - 已消耗量的一半（向下取整）
     * 用于确定何时应该开始返回或转向
     */
    public calculateTurnPressure(): number {
        const consumed = this.firstTank.tank.consumed / 2;
        return this.firstTank.startPressure - Precision.floor(consumed);
    }

    /**
     * 重置为简单模式（单气瓶空气潜水）
     * 保留第一个气瓶，并将高氧气体重置为标准空气
     * 用于切换回休闲潜水场景
     */
    public resetToSimple(): void {
        this._tanks = this._tanks.slice(0, 1);

        if (this.firstTank.he > 0) {
            this.firstTank.tank.assignStandardGas(GasNames.airName);
        }
    }

    /**
     * 根据 Tank 对象查找对应的 TankBound
     * @param tank 底层的 Tank 对象
     * @returns 匹配的 TankBound 或 undefined
     */
    public firstBy(tank: Tank): TankBound | undefined {
        return _(this._tanks).find(t => t.tank === tank);
    }

    /**
     * 按尺寸和工作压力添加气瓶
     * 创建一个默认气瓶并设置指定的物理参数
     * @param size 气瓶尺寸（单位由 units 服务决定）
     * @param workingPressure 工作压力（单位由 units 服务决定）
     */
    private addTankBy(size: number, workingPressure: number): void {
        const tank = Tank.createDefault();
        const bound = this.addTankFor(this._tanks, tank);
        bound.workingPressure = workingPressure;
        bound.size = size;
    }

    /**
     * 将气瓶添加到目标数组
     * 创建 TankBound 绑定对象并分配 ID
     * @param target 目标数组
     * @param source 源 Tank 对象
     * @returns 创建的 TankBound 绑定对象
     */
    private addTankFor(target: TankBound[], source: Tank): TankBound {
        const bound = new TankBound(source, this.units);
        target.push(bound);
        bound.id = target.length; // ID 从 1 开始
        return bound;
    }

    /**
     * 重新编号所有气瓶的 ID
     * 确保 ID 连续且从 1 开始，用于移除气瓶后保持编号连续
     */
    private renumberIds(): void {
        for (let index = 0; index < this._tanks.length; index++) {
            const current = this._tanks[index];
            current.id = index + 1;
        }
    }
}
