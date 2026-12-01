import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
    DefaultValues, ImperialDefaults, ImperialUnits,
    MetricDefaults, MetricUnits, Units
} from 'scuba-physics';

/**
 * 单位转换服务
 * 负责公制和英制单位之间的相互转换，支持潜水相关的各种物理量
 * 通过 BehaviorSubject 通知界面刷新，确保用户在切换单位制时能立即看到更新
 */
@Injectable()
export class UnitConversion {
    /**
     * 单位范围变更通知流
     * 用于通知 Diver 组件立即刷新，因为它们在同一视图中
     * 其他组件会在下次显示时刷新
     */
    /**
     * Only to be able immediately refresh Diver component, since in the same view.
     * Other components refresh next time their are shown.
     */
    public ranges$: BehaviorSubject<RangeConstants>;
    private _ranges: RangeConstants;
    private _imperialUnits = false;
    private _defaults: DefaultValues;

    constructor() {
        // 初始化为公制单位系统
        this._ranges = UnitConversion.createMetricRanges();
        this.ranges$ = new BehaviorSubject<RangeConstants>(this.ranges);
        this._defaults = new MetricDefaults();
    }

    /**
     * 获取当前单位系统的范围常量
     * 包含各种输入字段的有效范围和标签
     */
    public get ranges(): RangeConstants {
        return this._ranges;
    }

    /**
     * 获取当前单位系统的默认值
     * 用于初始化表单字段
     */
    public get defaults(): DefaultValues {
        return this._defaults;
    }

    /**
     * 获取当前长度单位快捷标识
     * 公制为米(m)，英制为英尺(ft)
     */
    public get length(): string {
        return this.current.lengthShortcut;
    }

    /**
     * 获取当前压力单位快捷标识
     * 公制为巴(bar)，英制为psi
     */
    public get pressure(): string {
        return this.current.pressureShortcut;
    }

    /**
     * 获取当前体积单位快捷标识
     * 公制为升(L)，英制为立方英尺(cuft)
     */
    public get volume(): string {
        return this.current.volumeShortcut;
    }

    /**
     * 获取当前重量单位快捷标识
     * 公制为千克(kg)，英制为磅(lb)
     */
    public get weight(): string {
        return this.current.weightShortcut;
    }

    /**
     * 获取当前高度/气压单位快捷标识
     * 公制为米(m)，英制为英尺(ft)
     */
    public get altitude(): string {
        return this.current.altitudeShortcut;
    }

    /**
     * 获取当前速度单位快捷标识
     * 格式为：长度单位/分钟
     */
    public get speed(): string {
        return this.length + perMinute;
    }

    /**
     * 获取当前SAC(水面空气消耗量)单位
     * 格式为：压力单位/分钟
     */
    public get sac(): string {
        return this.pressure + perMinute;
    }

    /**
     * 获取当前RMV(呼吸量)单位
     * 格式为：体积单位/分钟
     */
    public get rmv(): string {
        return this.volume + perMinute;
    }

    /**
     * 获取当前密度单位快捷标识
     * 用于呼吸气体密度计算
     */
    public get density(): string {
        return this.current.densityShortcut;
    }

    /**
     * 判断当前是否使用英制单位
     */
    public get imperialUnits(): boolean {
        return this._imperialUnits;
    }

    /**
     * 获取当前活动的 Units 对象
     * 用于执行实际的单位转换计算
     */
    private get current(): Units {
        return this.ranges.units;
    }

    /**
     * 设置单位制并更新相关状态
     * 切换单位制时重新创建范围常量和默认值
     * 并通知所有订阅者刷新
     */
    public set imperialUnits(newValue: boolean) {
        this._imperialUnits = newValue;

        if (this._imperialUnits) {
            // 切换到英制单位系统
            this._ranges = UnitConversion.createImperial();
            this._defaults = new ImperialDefaults();
        } else {
            // 切换到公制单位系统
            this._ranges = UnitConversion.createMetricRanges();
            this._defaults = new MetricDefaults();
        }

        // 通知订阅者单位范围已变更
        this.ranges$.next(this.ranges);
    }

    /**
     * 创建公制单位系统的范围常量
     * 用于初始化或重置为公制
     */
    public static createMetricRanges(): RangeConstants {
        return new MetricRanges();
    }

    /**
     * 创建英制单位系统的范围常量
     * 用于切换到英制单位
     */
    public static createImperial(): RangeConstants {
        return new ImperialRanges();
    }

    /**
     * 将任意单位的体积转换为升
     * @param volume 要转换的体积值
     * @returns 升为单位的体积
     */
    public toLiter(volume: number): number {
        return this.current.toLiter(volume);
    }

    /**
     * 将升转换为当前单位的体积
     * @param liters 升为单位的体积值
     * @returns 当前单位系统的体积值
     */
    public fromLiter(liters: number): number {
        return this.current.fromLiter(liters);
    }

    /**
     * 将任意单位的长度转换为米
     * @param length 要转换的长度值
     * @returns 米为单位的的长度
     */
    public toMeters(length: number): number {
        return this.current.toMeters(length);
    }

    /**
     * 将米转换为当前单位的长度
     * @param meters 米为单位的的长度值
     * @returns 当前单位系统的长度值
     */
    public fromMeters(meters: number): number {
        return this.current.fromMeters(meters);
    }

    /**
     * 将任意单位的压力转换为巴
     * @param length 要转换的压力值
     * @returns 巴为单位的压力
     */
    public toBar(length: number): number {
        return this.current.toBar(length);
    }

    /**
     * 将巴转换为当前单位的压力
     * @param meters 巴为单位的压力值
     * @returns 当前单位系统的压力值
     */
    public fromBar(meters: number): number {
        return this.current.fromBar(meters);
    }

    /**
     * 将气瓶容量(升)转换为当前单位系统的气瓶容量
     * @param liters 气瓶容量(升)
     * @param workingPressure 工作压力(巴)
     * @returns 当前单位系统的气瓶容量值
     */
    /** working pressure in bars */
    public fromTankLiters(liters: number, workingPressure: number): number {
        return this.current.fromTankLiters(liters, workingPressure);
    }

    /**
     * 将当前单位系统的气瓶容量转换为升
     * @param cuftVolume 当前单位的气瓶容量
     * @param workingPressure 工作压力(巴)
     * @returns 升为单位的容量
     */
    /** working pressure in bars */
    public toTankLiters(cuftVolume: number, workingPressure: number): number {
        return this.current.toTankLiters(cuftVolume, workingPressure);
    }

    /**
     * 将克每升密度转换为当前单位系统的密度
     * @param density 克每升为单位的密度值
     * @returns 当前单位系统的密度值
     */
    public fromGramPerLiter(density: number): number {
        return this.current.fromGramPerLiter(density);
    }

    /**
     * 将当前单位系统的密度转换为克每升
     * @param density 当前单位系统的密度值
     * @returns 克每升为单位的密度值
     */
    public toGramPerLiter(density: number): number {
        return this.current.toGramPerLiter(density);
    }

    /**
     * 将千克重量转换为当前单位系统的重量
     * @param weight 千克为单位的重量值
     * @returns 当前单位系统的重量值
     */
    public fromKilogram(weight: number): number {
        return this.current.fromKilogram(weight);
    }

    /**
     * 将当前单位系统的重量转换为千克
     * @param weight 当前单位系统的重量值
     * @returns 千克为单位的重量值
     */
    public toKilogram(weight: number): number {
        return this.current.toKilogram(weight);
    }
}


/**
 * 单位范围常量接口
 * 定义潜水规划应用中所有数值输入的范围和标签
 * 所有数值均使用当前单位系统的单位，非公制归一化值
 */
/** All numeric values are in current units of the provider, e.g. not normalized to metrics only. */
export interface RangeConstants {
    /** 当前单位系统的 Units 对象，提供单位转换方法 */
    units: Units;
    /** 气瓶容量范围 [最小值, 最大值] */
    tankSize: [number, number];
    /** 气瓶容量标签，格式如 "1 - 50 L" */
    tankSizeLabel: string;
    /** 气瓶压力范围 [最小值, 最大值] */
    tankPressure: [number, number];
    /** 气瓶压力标签 */
    tankPressureLabel: string;
    /** 气体消耗量范围 [最小值, 最大值] */
    consumed: [number, number];
    /** 气体消耗量标签 */
    consumedLabel: string;
    /** 高氧氧气含量范围 [最小值, 最大值] */
    nitroxOxygen: [number, number];
    /** 高氧氧气含量标签 */
    nitroxOxygenLabel: string;
    /** 混合气氧气含量范围 [最小值, 最大值] */
    trimixOxygen: [number, number];
    /** 混合气氧气含量标签 */
    trimixOxygenLabel: string;
    /** 混合气氦气含量范围 [最小值, 最大值] */
    tankHe: [number, number];
    /** 混合气氦气含量标签 */
    tankHeLabel: string;
    /** 潜水员呼吸率范围 [最小值, 最大值] */
    diverRmv: [number, number];
    /** 潜水员呼吸率标签 */
    diverRmvLabel: string;
    /** pSCR ratio of breathed to dumped volume, without units */
    injectionRatio: [number, number];
    injectionRatioLabel: string;
    /** Rebreather diver oxygen consumption in volume per minute */
    metabolicO2: [number, number];
    metabolicO2Label: string;
    /** mCCR oxygen partial pressure held by the diver in bars */
    setpoint: [number, number];
    setpointLabel: string;
    /** mCCR needle valve oxygen flow in volume per minute */
    o2Flow: [number, number];
    o2FlowLabel: string;
    /** Rebreather breathing loop volume */
    loopVolume: [number, number];
    loopVolumeLabel: string;
    /** eCCR depth to switch from descent to bottom setpoint */
    setpointSwitchDepth: [number, number];
    setpointSwitchDepthLabel: string;
    /** 氧分压范围 [最小值, 最大值] */
    ppO2: [number, number];
    /** RMV 值保留的小数位数 */
    /** Number of decimal places to round rmv values */
    rmvRounding: number;
    /** 深度范围 [最小值, 最大值] */
    depth: [number, number];
    /** 深度标签 */
    depthLabel: string;
    /** 最大密度范围 [最小值, 最大值] */
    maxDensity: [number, number];
    /** 最大密度标签 */
    maxDensityLabel: string;
    /** 密度值保留的小数位数 */
    densityRounding: number;
    /** 麻醉深度范围 [最小值, 最大值] */
    narcoticDepth: [number, number];
    /** 麻醉深度标签 */
    narcoticDepthLabel: string;
    /** 最后一个减压站深度范围 [最小值, 最大值] */
    lastStopDepth: [number, number];
    /** 最后一个减压站深度标签 */
    lastStopDepthLabel: string;
    /** 潜水时长范围 [最小值, 最大值]，仅指潜水时长，不包含气体切换等其他时长 */
    /** Dive duration only, the other durations like gas switch, solve problem are defined directly in the UI */
    duration: [number, number];
    /** 潜水时长标签 */
    durationLabel: string;
    /** 海拔高度范围 [最小值, 最大值] */
    altitude: [number, number];
    /** 海拔高度等级阈值 [等级1上限, 等级2上限, 等级3上限, 等级4上限] */
    altitudeLevels: [number, number, number, number];
    /** 海拔高度标签 */
    altitudeLabel: string;
    /** 海拔气压范围 [最小值, 最大值] */
    altitudePressure: [number, number];
    /** 上升/下降速度范围 [最小值, 最大值] */
    speed: [number, number];
    /** 速度标签 */
    speedLabel: string;
    /** 费用范围 [最小值, 最大值] */
    money: [number, number];
    /** 费用标签 */
    moneyLabel: string;
    /** 减压站间距范围 [最小值, 最大值] */
    decoStopDistance: [number, number];
    /** 减压站间距标签 */
    decoStopDistanceLabel: string;

}

/** 每分钟单位的分隔符 */
const perMinute = '/min';
/**
 * 生成范围标签字符串
 * @param range 数值范围 [最小值, 最大值]
 * @param unit 单位字符串
 * @returns 格式化标签，如 "1 - 50 L"
 */
const toLabel = (range: [number, number], unit: string): string => `${range[0]} - ${range[1]} ${unit}`;

/**
 * 公制单位系统范围常量实现
 * 定义公制单位下各种潜水参数的有效输入范围
 * 单位: 米、升、巴、千克等
 */
class MetricRanges implements RangeConstants {
    /** 公制单位系统对象 */
    public readonly units = new MetricUnits();
    /** 海拔高度范围: 0-5000米 */
    public readonly altitude: [number, number] = [0, 5000];
    /** 海拔高度等级: 0-300米(低)、300-800米(中)、800-1500米(高)、1500米以上(极高) */
    public readonly altitudeLevels: [number, number, number, number] = [0, 300, 800, 1500];
    /** 海拔高度标签 */
    public readonly altitudeLabel: string = toLabel(this.altitude, this.units.altitudeShortcut);
    /** 海拔气压范围: 0.7-1.2巴 */
    public readonly altitudePressure: [number, number] = [0.7, 1.2];
    /** 气体消耗量范围: 0-350巴 */
    public readonly consumed: [number, number] = [0, 350];
    /** 气体消耗量标签 */
    public readonly consumedLabel: string = toLabel(this.consumed, this.units.pressureShortcut);
    /** 深度范围: 0-350米 */
    public readonly depth: [number, number] = [0, 350];
    /** 深度标签 */
    public readonly depthLabel: string = toLabel(this.depth, this.units.lengthShortcut);
    /** 潜水员呼吸率范围: 5-90升/分钟 */
    public readonly diverRmv: [number, number] = [5, 90];
    /** 潜水员呼吸率标签 */
    public readonly diverRmvLabel: string = toLabel(this.diverRmv, this.units.volumeShortcut + perMinute);
    public readonly injectionRatio: [number, number] = [4, 20];
    public readonly injectionRatioLabel: string = toLabel(this.injectionRatio, '');
    public readonly metabolicO2: [number, number] = [0.5, 4];
    public readonly metabolicO2Label: string = toLabel(this.metabolicO2, this.units.volumeShortcut + perMinute);
    public readonly setpoint: [number, number] = [0.4, 1.6];
    public readonly setpointLabel: string = toLabel(this.setpoint, 'bar');
    public readonly o2Flow: [number, number] = [0.3, 3];
    public readonly o2FlowLabel: string = toLabel(this.o2Flow, this.units.volumeShortcut + perMinute);
    public readonly loopVolume: [number, number] = [2, 10];
    public readonly loopVolumeLabel: string = toLabel(this.loopVolume, this.units.volumeShortcut);
    public readonly setpointSwitchDepth: [number, number] = [3, 30];
    public readonly setpointSwitchDepthLabel: string = toLabel(this.setpointSwitchDepth, this.units.lengthShortcut);
    /** 潜水时长范围: 1-1440分钟(24小时) */
    public readonly duration: [number, number] = [1, 1440];
    /** 潜水时长标签 */
    public readonly durationLabel: string = toLabel(this.duration, 'min');
    /** 最大密度范围: 1-10克/升 */
    public readonly maxDensity: [number, number] = [1, 10];
    /** 最大密度标签 */
    public readonly maxDensityLabel: string = toLabel(this.maxDensity, this.units.densityShortcut);
    /** 密度值保留1位小数 */
    public readonly densityRounding: number = 1;
    /** 麻醉深度范围: 1-100米 */
    public readonly narcoticDepth: [number, number] = [1, 100];
    /** 麻醉深度标签 */
    public readonly narcoticDepthLabel: string = toLabel(this.narcoticDepth, this.units.lengthShortcut);
    /** 高氧氧气含量范围: 21-100% */
    public readonly nitroxOxygen: [number, number] = [21, 100];
    /** 高氧氧气含量标签 */
    public readonly nitroxOxygenLabel: string = toLabel(this.nitroxOxygen, '%');
    /** 最后一个减压站深度范围: 3-6米 */
    public readonly lastStopDepth: [number, number] = [3, 6];
    /** 最后一个减压站深度标签 */
    public readonly lastStopDepthLabel: string = toLabel(this.lastStopDepth, this.units.lengthShortcut);
    /** 减压站间距范围: 1-10米 */
    public readonly decoStopDistance: [number, number] = [1, 10];
    /** 减压站间距标签 */
    public readonly decoStopDistanceLabel: string = toLabel(this.decoStopDistance, this.units.lengthShortcut);
    /** 氧分压范围: 0.21-3巴 */
    public readonly ppO2: [number, number] = [0.21, 3];
    /** RMV值保留2位小数 */
    public readonly rmvRounding = 2;
    /** 混合气氦气含量范围: 0-99% */
    public readonly tankHe: [number, number] = [0, 99];
    /** 混合气氦气含量标签 */
    public readonly tankHeLabel: string = toLabel(this.tankHe, '%');
    /** 气瓶压力范围: 1-350巴 */
    public readonly tankPressure: [number, number] = [1, 350];
    /** 气瓶压力标签 */
    public readonly tankPressureLabel: string = toLabel(this.tankPressure, this.units.pressureShortcut);
    /** 气瓶容量范围: 1-50升 */
    public readonly tankSize: [number, number] = [1, 50];
    /** 气瓶容量标签 */
    public readonly tankSizeLabel: string = toLabel(this.tankSize, this.units.volumeShortcut);
    /** 混合气氧气含量范围: 1-100% */
    public readonly trimixOxygen: [number, number] = [1, 100];
    /** 混合气氧气含量标签 */
    public readonly trimixOxygenLabel: string = toLabel(this.trimixOxygen, '%');
    /** 速度范围: 0.1-100米/分钟 */
    public readonly speed: [number, number] = [0.1, 100];
    /** 速度标签 */
    public readonly speedLabel: string = toLabel(this.speed, this.units.lengthShortcut + perMinute);
    /** 费用范围: 0-1000000，允许0(免费潜水) */
    public readonly money: [number, number] = [0, 1000000];
    /** 费用标签 */
    public readonly moneyLabel: string = toLabel(this.money, '');

    constructor() { }
}

/**
 * 英制单位系统范围常量实现
 * 定义英制单位下各种潜水参数的有效输入范围
 * 单位: 英尺、立方英尺、psi、磅等
 */
class ImperialRanges implements RangeConstants {
    /** 英制单位系统对象 */
    public readonly units = new ImperialUnits();
    /** 海拔高度范围: 0-16500英尺 */
    public readonly altitude: [number, number] = [0, 16500];
    /** 海拔高度等级: 0-1000英尺(低)、1000-2600英尺(中)、2600-5000英尺(高)、5000英尺以上(极高) */
    public readonly altitudeLevels: [number, number, number, number] = [0, 1000, 2600, 5000];
    /** 海拔高度标签 */
    public readonly altitudeLabel: string = toLabel(this.altitude, this.units.altitudeShortcut);
    /** 海拔气压范围: 10-18psi */
    public readonly altitudePressure: [number, number] = [10, 18];
    /** 气体消耗量范围: 0-5100psi */
    public readonly consumed: [number, number] = [0, 5100];
    /** 气体消耗量标签 */
    public readonly consumedLabel: string = toLabel(this.consumed, this.units.pressureShortcut);
    /** 深度范围: 0-1150英尺 */
    public readonly depth: [number, number] = [0, 1150];
    /** 深度标签 */
    public readonly depthLabel: string = toLabel(this.depth, this.units.lengthShortcut);
    /** 潜水员呼吸率范围: 0.17-3.178立方英尺/分钟 */
    public readonly diverRmv: [number, number] = [0.17, 3.178];
    /** 潜水员呼吸率标签 */
    public readonly diverRmvLabel: string = toLabel(this.diverRmv, this.units.volumeShortcut + perMinute);
    public readonly injectionRatio: [number, number] = [4, 20];
    public readonly injectionRatioLabel: string = toLabel(this.injectionRatio, '');
    public readonly metabolicO2: [number, number] = [0.017, 0.142];
    public readonly metabolicO2Label: string = toLabel(this.metabolicO2, this.units.volumeShortcut + perMinute);
    public readonly setpoint: [number, number] = [0.4, 1.6];
    public readonly setpointLabel: string = toLabel(this.setpoint, 'bar');
    // rounded outwards, so the metric limits converted to imperial still fit
    public readonly o2Flow: [number, number] = [0.01, 0.106];
    public readonly o2FlowLabel: string = toLabel(this.o2Flow, this.units.volumeShortcut + perMinute);
    public readonly loopVolume: [number, number] = [0.07, 0.354];
    public readonly loopVolumeLabel: string = toLabel(this.loopVolume, this.units.volumeShortcut);
    public readonly setpointSwitchDepth: [number, number] = [10, 100];
    public readonly setpointSwitchDepthLabel: string = toLabel(this.setpointSwitchDepth, this.units.lengthShortcut);
    /** 潜水时长范围: 1-1440分钟(24小时) */
    public readonly duration: [number, number] = [1, 1440];
    /** 潜水时长标签 */
    public readonly durationLabel: string = toLabel(this.duration, 'min');
    /** 最大密度范围: 0.0624-0.624磅/立方英尺 */
    public readonly maxDensity: [number, number] = [0.0624, 0.624];
    /** 最大密度标签 */
    public readonly maxDensityLabel: string = toLabel(this.maxDensity, this.units.densityShortcut);
    /** 密度值保留4位小数 */
    public readonly densityRounding: number = 4;
    /** 麻醉深度范围: 1-300英尺 */
    public readonly narcoticDepth: [number, number] = [1, 300];
    /** 麻醉深度标签 */
    public readonly narcoticDepthLabel: string = toLabel(this.narcoticDepth, this.units.lengthShortcut);
    /** 高氧氧气含量范围: 21-100% */
    public readonly nitroxOxygen: [number, number] = [21, 100];
    /** 高氧氧气含量标签 */
    public readonly nitroxOxygenLabel: string = toLabel(this.nitroxOxygen, '%');
    /** 最后一个减压站深度范围: 10-20英尺 */
    public readonly lastStopDepth: [number, number] = [10, 20];
    /** 最后一个减压站深度标签 */
    public readonly lastStopDepthLabel: string = toLabel(this.lastStopDepth, this.units.lengthShortcut);
    /** 减压站间距范围: 3-30英尺 */
    public readonly decoStopDistance: [number, number] = [3, 30];
    /** 减压站间距标签 */
    public readonly decoStopDistanceLabel: string = toLabel(this.decoStopDistance, this.units.lengthShortcut);
    /** 氧分压范围: 0.21-3巴 */
    public readonly ppO2: [number, number] = [0.21, 3];
    /** RMV值保留4位小数 */
    public readonly rmvRounding = 4;
    /** 混合气氦气含量范围: 0-99% */
    public readonly tankHe: [number, number] = [0, 99];
    /** 混合气氦气含量标签 */
    public readonly tankHeLabel: string = toLabel(this.tankHe, '%');
    /** 气瓶压力范围: 15-5100psi(最小1巴以覆盖大气压) */
    public readonly tankPressure: [number, number] = [15, 5100];
    /** 气瓶压力标签 */
    public readonly tankPressureLabel: string = toLabel(this.tankPressure, this.units.pressureShortcut);
    /** 气瓶容量范围: 1-300立方英尺 */
    public readonly tankSize: [number, number] = [1, 300];
    /** 气瓶容量标签 */
    public readonly tankSizeLabel: string = toLabel(this.tankSize, this.units.volumeShortcut);
    /** 混合气氧气含量范围: 1-100% */
    public readonly trimixOxygen: [number, number] = [1, 100];
    /** 混合气氧气含量标签 */
    public readonly trimixOxygenLabel: string = toLabel(this.trimixOxygen, '%');
    /** 速度范围: 1-300英尺/分钟 */
    public readonly speed: [number, number] = [1, 300];
    /** 速度标签 */
    public readonly speedLabel: string = toLabel(this.speed, this.units.lengthShortcut + perMinute);
    /** 费用范围: 0-1000000 */
    public readonly money: [number, number] = [0, 1000000];
    /** 费用标签 */
    public readonly moneyLabel: string = toLabel(this.money, '');

    constructor() { }
}
