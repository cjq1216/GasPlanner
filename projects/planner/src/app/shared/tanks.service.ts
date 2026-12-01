import { Injectable, signal } from '@angular/core';
import {
    CircuitType, DefaultValues, Precision, GasNames, RebreatherTanks, StandardGases, Tank, Tanks
} from 'scuba-physics';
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
    // tanks are added and removed by other components than the ones showing them
    private readonly _tanks = signal<TankBound[]>([]);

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
        return this._tanks().slice();
    }

    /**
     * 获取第一个气瓶
     * 仅用于休闲潜水场景，假设第一个气瓶是主要使用的气瓶
     */
    /** only for recreational diver use case */
    public get firstTank(): TankBound {
        return this._tanks()[0];
    }

    /** Closed circuit rebreather diluent */
    public get diluentTank(): TankBound | undefined {
        return this._tanks()[0];
    }

    /** Closed circuit rebreather oxygen */
    public get oxygenTank(): TankBound | undefined {
        return this._tanks()[RebreatherTanks.oxygenIndex];
    }

    /**
     * 判断是否只有一个气瓶
     * 用于区分单气瓶和多气瓶潜水场景
     */
    public get singleTank(): boolean {
        return this._tanks().length === 1;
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
        return _(this._tanks()).map(bt => bt.algorithmTank)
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
        this._tanks.set(this._tanks().filter(g => g !== tank));
        this.renumberIds();
        this.dispatcher.sendTanksRemoved(tank.algorithmTank);
    }

    /** Closed circuit rebreathers need the diluent and oxygen tanks, they can't be removed */
    public canRemove(tank: TankBound, circuit: CircuitType): boolean {
        if (circuit !== CircuitType.mccr && circuit !== CircuitType.eccr) {
            return true;
        }

        return this._tanks().indexOf(tank) > RebreatherTanks.oxygenIndex;
    }

    /**
     * Ensures the second tank is oxygen without overwriting any existing tank.
     * Existing oxygen tank is moved to the second position, otherwise new oxygen tank is inserted.
     */
    public prepareForClosedCircuit(): void {
        const tanks = this._tanks().slice();
        const oxygenIndex = RebreatherTanks.oxygenIndex;

        if (!this.isOxygen(tanks[oxygenIndex])) {
            const foundIndex = tanks.findIndex(t => this.isOxygen(t));
            const oxygen = foundIndex >= 0 ? tanks.splice(foundIndex, 1)[0] : this.createOxygen();

            if (tanks.length === 0) {
                tanks.push(this.createDiluent());
            }

            tanks.splice(oxygenIndex, 0, oxygen);
        }

        this._tanks.set(tanks);
        this.renumberIds();
        this.dispatcher.sendTanksReloaded(this);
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

            this._tanks.set(newTanks);
        }

        this.dispatcher.sendTanksReloaded(this);
    }

    /**
     * 复制气瓶消耗数据
     * 用于将 DTO 中的消耗数据同步到当前气瓶状态
     * @param tanks 包含消耗数据的 DTO 数组
     */
    public copyTanksConsumption(tanks: ConsumedDto[]) {
        this._tanks().forEach(target => {
            const source = tanks.find(t => t.id === target.id);

            if (source) {
                target.assignConsumption(source.consumedVolume, source.reserveVolume);
            }
        });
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
     * 重置为简单模式（单气瓶潜水）
     * 保留第一个气瓶；如果含氦，将气体重置为标准空气
     * 用于切换回休闲潜水场景
     */
    public resetToSimple(): void {
        this._tanks.set(this._tanks().slice(0, 1));

        if (this.firstTank.he > 0) {
            this.firstTank.assignStandardGas(GasNames.airName);
        }
    }

    /**
     * 根据 Tank 对象查找对应的 TankBound
     * @param tank 底层的 Tank 对象
     * @returns 匹配的 TankBound 或 undefined
     */
    public firstBy(tank: Tank): TankBound | undefined {
        return _(this._tanks()).find(t => t.tank === tank);
    }

    private isOxygen(bound: TankBound | undefined): boolean {
        return !!bound && bound.tank.gas.compositionEquals(StandardGases.oxygen);
    }

    /** Small rebreather oxygen cylinder 3 L/200 bar */
    /** Rebreather oxygen cylinder from the template in current units, filled to its working pressure if defined */
    private createOxygen(): TankBound {
        const template = this.units.defaults.tanks.rebreatherOxygen;
        const bound = new TankBound(Tank.createDefault(), this.units);
        bound.workingPressure = template.workingPressure;
        bound.size = template.size;
        bound.o2 = 100;

        if (template.workingPressure > 0) {
            bound.startPressure = template.workingPressure;
        }

        return bound;
    }

    private createDiluent(): TankBound {
        const defaultTanks = this.units.defaults.tanks;
        const bound = new TankBound(Tank.createDefault(), this.units);
        bound.workingPressure = defaultTanks.primary.workingPressure;
        bound.size = defaultTanks.primary.size;
        return bound;
    }

    /**
     * 按尺寸和工作压力添加气瓶
     * 创建一个默认气瓶并设置指定的物理参数
     * @param size 气瓶尺寸（单位由 units 服务决定）
     * @param workingPressure 工作压力（单位由 units 服务决定）
     */
    /** both arguments in respective units */
    private addTankBy(size: number, workingPressure: number): void {
        const tank = Tank.createDefault();
        const tanks = this._tanks().slice();
        const bound = this.addTankFor(tanks, tank);
        bound.workingPressure = workingPressure;
        bound.size = size;
        this._tanks.set(tanks);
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
        for (let index = 0; index < this._tanks().length; index++) {
            const current = this._tanks()[index];
            current.id = index + 1;
        }
    }
}
