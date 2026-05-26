import {
    Time, Segment, Tank,
    Precision, TankTemplate, Options,
    Diver, GasDensity, Consumption,
    Event, EventType, GasNames
} from 'scuba-physics';
import { UnitConversion } from './UnitConversion';

/**
 * 潜水计划策略枚举
 * ALL = 1 - 使用所有气瓶
 * HALF = 2 - 使用一半气瓶
 * THIRD = 3 - 使用三分之一气瓶
 */
export enum Strategies {
    ALL = 1,
    HALF = 2,
    THIRD = 3
}

/**
 * 潜水设置接口，包含气瓶、潜水段、潜水员配置和选项
 */
export interface DiveSetup {
    tanks: Tank[];
    segments: Segment[];
    diver: Diver;
    options: Options;
}

/**
 * Level 类 - 潜水段的包装类，提供便捷的属性访问
 * 将潜水段(Segment)与单位转换和气瓶绑定结合起来
 */
export class Level {
    constructor(
        private units: UnitConversion,
        public segment: Segment,
        private tankBound: TankBound
    ) {
    }

    /**
     * 获取潜水段时长（分钟）
     */
    public get duration(): number {
        return Time.toMinutes(this.segment.duration);
    }

    /**
     * 获取潜水段起始深度（转换为主单位）
     */
    public get startDepth(): number {
        const depth = this.segment.startDepth;
        return this.units.fromMeters(depth);
    }

    /**
     * 获取潜水段结束深度（转换为主单位）
     */
    public get endDepth(): number {
        const depth = this.segment.endDepth;
        return this.units.fromMeters(depth);
    }

    /**
     * 获取关联的气瓶绑定对象
     */
    public get tank(): TankBound {
        return this.tankBound;
    }

    /**
     * 获取气瓶标签文本
     */
    public get tankLabel(): string {
        return this.tank.label;
    }

    /** 设置潜水段时长（分钟）*/
    public set duration(newValue: number) {
        this.segment.duration = Time.toSeconds(newValue);
    }

    /**
     * 设置潜水段结束深度（自动转换为单位）
     */
    public set endDepth(newValue: number) {
        const meters = this.units.toMeters(newValue);
        this.segment.endDepth = meters;
    }

    /**
     * 设置关联的气瓶绑定，同时更新潜水段的气瓶引用
     */
    public set tank(newValue: TankBound) {
        this.segment.tank = newValue.tank;
        this.tankBound = newValue;
    }
}

/**
 * 应用设置类 - 不添加到URL，用于应用级别的配置
 * 包含气体密度、储备气量、各种检查选项等设置
 */
export class AppSettings {
    public maxGasDensity = GasDensity.recommendedMaximum;
    public primaryTankReserve = Consumption.defaultPrimaryReserve;
    public stageTankReserve = Consumption.defaultStageReserve;
    public icdIgnored = false;
    public noDecoIgnored = false;
    public densityIgnored = false;
    public missingAirBreakIgnored = false;
}

/**
 * 潜水员选项类 - 包装 Diver 和 Options 对象
 * 提供统一的getter/setter接口访问潜水员相关参数
 */
export class DiverOptions {
    constructor(private options: Options = new Options(), private diver: Diver = new Diver()) { }

    /**
     * 获取最大氧分压上限
     */
    public get maxPpO2(): number {
        return this.options.maxPpO2;
    }

    /**
     * 获取减压阶段最大氧分压上限
     */
    public get maxDecoPpO2(): number {
        return this.options.maxDecoPpO2;
    }

    /**
     * 获取正常呼吸率（RMV）
     */
    public get rmv(): number {
        return this.diver.rmv;
    }

    /**
     * 获取压力状态下的呼吸率（RMV）
     */
    public get stressRmv(): number {
        return this.diver.stressRmv;
    }

    /**
     * 设置最大氧分压上限
     */
    public set maxPpO2(newValue: number) {
        this.options.maxPpO2 = newValue;
    }

    /**
     * 设置减压阶段最大氧分压上限
     */
    public set maxDecoPpO2(newValue: number) {
        this.options.maxDecoPpO2 = newValue;
    }

    /**
     * 设置正常呼吸率
     */
    public set rmv(newValue: number) {
        this.diver.rmv = newValue;
    }

    /**
     * 设置压力状态下的呼吸率
     */
    public set stressRmv(newValue: number) {
        this.diver.stressRmv = newValue;
    }

    /**
     * 从另一个 DiverOptions 对象加载配置
     * 用于配置复制或同步
     */
    public loadFrom(other: DiverOptions): void {
        this.rmv = other.rmv;
        this.stressRmv = other.stressRmv;
        this.maxPpO2 = other.maxPpO2;
        this.maxDecoPpO2 = other.maxDecoPpO2;
    }

    /**
     * 计算指定气瓶的气体SAC（Surface Air Consumption）值
     * @param tank 气瓶对象
     * @returns SAC值
     */
    public gasSac(tank: Tank): number {
        return this.diver.gasSac(tank);
    }
}

/**
 * 气体成分接口 - 定义气体的氧和氦含量
 */
export interface IGasContent {
    /** 氧气含量（百分比）*/
    o2: number;
    /** 氦气含量（百分比）*/
    he: number;
    /**
     * 根据标准气体名称设置气体成分
     * @param gasName 标准气体名称（如 "Air", "EAN32", "Trimix 21/35" 等）
     */
    assignStandardGas(gasName: string): void;
}

/**
 * 气瓶尺寸接口 - 定义气瓶的容量和压力参数
 */
export interface ITankSize {
    /** 气瓶容量（相应体积单位）*/
    size: number;
    /** 工作压力（相应压力单位）*/
    workingPressure: number;
    /** 起始压力（相应压力单位）*/
    startPressure: number;
    /**
     * 根据气瓶模板设置气瓶尺寸
     * @param template 气瓶模板对象
     */
    assignTemplate(template: TankTemplate): void;
}

/**
 * 气瓶绑定类 - 实现 IGasContent 和 ITankSize 接口
 * 将气瓶(Tank)与单位转换绑定，提供UI友好的属性访问
 * 处理气瓶的各种属性（容量、压力、气体成分等）的单位转换
 */
export class TankBound implements IGasContent, ITankSize {
    private _workingPressureBars: number;

    constructor(public tank: Tank, private units: UnitConversion) {
        const defaultTanks = this.units.defaults.tanks;
        const newWorkPressure = defaultTanks.primary.workingPressure;
        this._workingPressureBars = this.units.toBar(newWorkPressure);
    }

    /**
     * 获取气瓶唯一标识符
     */
    public get id(): number {
        return this.tank.id;
    }

    /**
     * 获取气瓶容量（转换为UI显示单位）
     * 容量会根据工作压力进行调整
     */
    public get size(): number {
        return this.units.fromTankLiters(this.tank.size, this._workingPressureBars);
    }

    /**
     * 获取起始压力（转换为UI显示单位）
     */
    public get startPressure(): number {
        return this.units.fromBar(this.tank.startPressure);
    }

    /**
     * 获取工作压力（转换为UI显示单位）
     */
    public get workingPressure(): number {
        return this.units.fromBar(this._workingPressureBars);
    }

    /**
     * 获取工作压力（巴为单位，用于内部计算）
     */
    public get workingPressureBars(): number {
        return this._workingPressureBars;
    }

    /**
     * 获取氧气含量（百分比）
     */
    public get o2(): number {
        return this.tank.o2;
    }

    /**
     * 获取氦气含量（百分比）
     */
    public get he(): number {
        return this.tank.he;
    }

    /**
     * 获取氮气含量（百分比）
     * 氮气含量由 100 - o2 - he 计算得出
     */
    public get n2(): number {
        return this.tank.n2;
    }

    /**
     * 获取气瓶标签文本，格式为 "ID. 气名/容量/压力"
     * 例如："1. Air/12.0/200.0"
     */
    public get label(): string {
        const volume = Precision.round(this.size, 1);
        let startPressure = this.units.fromBar(this.tank.startPressure);
        startPressure = Precision.round(startPressure, 1);
        return `${this.tank.id}. ${this.tank.name}/${volume}/${startPressure}`;
    }

    /**
     * 设置气瓶唯一标识符
     */
    public set id(newValue: number) {
        this.tank.id = newValue;
    }

    /**
     * 设置气瓶容量（自动转换为内部单位）
     */
    public set size(newValue: number) {
        this.tank.size = this.units.toTankLiters(newValue, this._workingPressureBars);
    }

    /**
     * 设置起始压力（自动转换为内部巴单位）
     */
    public set startPressure(newValue: number) {
        this.tank.startPressure = this.units.toBar(newValue);
    }

    /**
     * 设置工作压力（自动转换为内部巴单位）
     * 注意：设置工作压力会影响气瓶容量的计算
     */
    public set workingPressure(newValue: number) {
        if (Number.isNaN(newValue)) {
            return;
        }

        const sizeBackup = this.size;
        this._workingPressureBars = this.units.toBar(newValue);
        this.size = sizeBackup;
    }

    /**
     * 直接设置工作压力（巴为单位）
     * 不进行单位转换，仅用于序列化或单位切换
     * 注意：UI单位会丢失
     */
    public set workingPressureBars(newValue: number) {
        if (Number.isNaN(newValue)) {
            return;
        }

        this._workingPressureBars = newValue;
    }

    /**
     * 设置氧气含量（百分比）
     */
    public set o2(newValue: number) {
        this.tank.o2 = newValue;
    }

    /**
     * 设置氦气含量（百分比）
     */
    public set he(newValue: number) {
        this.tank.he = newValue;
    }

    /**
     * 根据气瓶模板设置气瓶尺寸
     * 同时设置工作压力和容量
     * @param template 气瓶模板对象
     */
    public assignTemplate(template: TankTemplate): void {
        this.workingPressure = template.workingPressure;
        this.size = template.size;
    }

    /**
     * 根据标准气体名称设置气体成分
     * @param gasName 标准气体名称（如 "Air", "EAN32", "Trimix 21/35" 等）
     */
    public assignStandardGas(gasName: string): void {
        this.tank.assignStandardGas(gasName);
    }
}

/**
 * 事件严重程度枚举
 * None = 0 - 无严重程度
 * Warning = 1 - 警告级别
 * Error = 2 - 错误级别
 */
export enum EventSeverity {
    None = 0,
    Warning = 1,
    Error = 2
}

/**
 * 事件绑定类 - 将事件(Event)与单位转换绑定
 * 提供事件类型的便捷判断和属性访问
 */
export class BoundEvent {
    constructor(private units: UnitConversion, private event: Event) {
    }

    /**
     * 判断是否为无减压限制事件
     */
    public get isNoDeco(): boolean {
        return this.event.type === EventType.noDecoEnd;
    }

    /**
     * 判断是否为低氧分压事件
     */
    public get isLowPpO2(): boolean {
        return this.event.type === EventType.lowPpO2;
    }

    /**
     * 判断是否为高氧分压事件
     */
    public get isHighPpO2(): boolean {
        return this.event.type === EventType.highPpO2;
    }

    /**
     * 判断是否为快速上升速度事件
     */
    public get isHighAscentSpeed(): boolean {
        return this.event.type === EventType.highAscentSpeed;
    }

    /**
     * 判断是否为快速下潜速度事件
     */
    public get isHighDescentSpeed(): boolean {
        return this.event.type === EventType.highDescentSpeed;
    }

    /**
     * 判断是否为突破减压上限事件
     */
    public get isBrokenCeiling(): boolean {
        return this.event.type === EventType.brokenCeiling;
    }

    /**
     * 判断是否为等压逆向扩散（ICD）事件
     */
    public get isHighN2Switch(): boolean {
        return this.event.type === EventType.isobaricCounterDiffusion;
    }

    /**
     * 判断是否为最大端分压超限事件
     */
    public get isMndExceeded(): boolean {
        return this.event.type === EventType.maxEndExceeded;
    }

    /**
     * 判断是否为高气体密度事件
     */
    public get isHighDensity(): boolean {
        return this.event.type === EventType.highGasDensity;
    }

    /**
     * 判断是否为最小深度事件
     */
    public get isMinDepth(): boolean {
        return this.event.type === EventType.minDepth;
    }

    /**
     * 判断是否为最大深度事件
     */
    public get isMaxDepth(): boolean {
        return this.event.type === EventType.maxDepth;
    }

    /**
     * 判断是否为缺失空气间歇事件
     */
    public get isMissingAirbreak(): boolean {
        return this.event.type === EventType.missingAirBreak;
    }

    /**
     * 获取事件时间戳
     */
    public get timeStamp(): number {
        return this.event.timeStamp;
    }

    /**
     * 获取事件发生深度（转换为主单位）
     */
    public get depth(): number {
        return this.units.fromMeters(this.event.depth);
    }

    /**
     * 判断事件是否应在剖面图中显示
     * 气体切换、无减压末端、安全停留会显示
     */
    public get showInProfileChart(): boolean {
        switch (this.event.type) {
            case EventType.gasSwitch:
            case EventType.noDecoEnd:
            case EventType.safetyStop:
                return true;
            default: return false;
        }
    }

    /**
     * 获取事件严重程度
     * brokenCeiling、lowPpO2、error 为 Error 级别
     * 其他警告类事件为 Warning 级别
     */
    public get severity(): EventSeverity {
        switch (this.event.type) {
            case EventType.error:
            case EventType.brokenCeiling:
            case EventType.lowPpO2:
                return EventSeverity.Error;

            case EventType.highPpO2:
            case EventType.highAscentSpeed:
            case EventType.highDescentSpeed:
            case EventType.maxEndExceeded:
            case EventType.isobaricCounterDiffusion:
            case EventType.highGasDensity:
            case EventType.minDepth:
            case EventType.maxDepth:
            case EventType.missingAirBreak:
                return EventSeverity.Warning;
            default:
                return EventSeverity.None;
        }
    }

    /**
     * 判断是否为警告级别事件
     */
    public get isWarning(): boolean {
        return this.severity === EventSeverity.Warning;
    }

    /**
     * 判断是否为错误级别事件
     */
    public get isError(): boolean {
        return this.severity === EventSeverity.Error;
    }

    /**
     * 获取图表中显示的事件文本
     * 气体切换显示气体名称，无减压末端显示 "Deco"，安全停留显示 "Safety stop"
     */
    public get chartEventText(): string {
        switch (this.event.type) {
            case EventType.gasSwitch: {
                const gas = this.event.gas;
                if (gas) {
                    const gasName = GasNames.nameFor(gas.fO2, gas.fHe);
                    return gasName;
                }

                return '';
            }
            case EventType.noDecoEnd:
                return 'Deco';
            case EventType.safetyStop:
                return 'Safety stop';
            default: return '';
        }
    }
}
