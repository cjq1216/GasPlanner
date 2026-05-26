import { Injectable } from '@angular/core';
import {
    DefaultOptions, Diver, OptionDefaults,
    Options, SafetyStop, Salinity, GasToxicity,
    AirBreakOptions
} from 'scuba-physics';
import { StandardGradientsService } from './standard-gradients.service';
import { UnitConversion } from './UnitConversion';
import { DiverOptions } from './models';
import {ReloadDispatcher} from './reloadDispatcher';

/**
 * 潜水规划选项服务
 * 统一管理所有潜水规划相关的配置选项，包括：
 * - 潜水员参数（GF 低/高值、最大 END 等）
 * - 运动参数（上升/下降速度、安全停留设置等）
 * - 气体参数（最大 PpO2、盐度等）
 *
 * 所有内部计算使用公制单位，对外提供单位转换支持
 */
@Injectable()
export class OptionsService {
    /** 允许设置的最低速度值（米/分钟），用于最后 6 米的困难减压情况 */
    private static readonly minimumSpeed = 0.1;
    /** 安全停留关闭时的显示名称 */
    public readonly safetyOffName = 'Never';
    /** 安全停留开启时的显示名称 */
    public readonly safetyOnName = 'Always';
    /** 标准梯度服务，用于匹配预设的 GF 组合 */
    private standardGradients = new StandardGradientsService();
    /** 核心选项对象，存储所有潜水规划参数 */
    private options = new Options();
    /** 潜水员对象，存储个体化的生理参数 */
    private _diver: Diver = new Diver();
    /** 气体毒性计算服务 */
    private _toxicity = new GasToxicity(this.options);

    /**
     * 构造函数
     * @param units 单位转换服务（公制/英制）
     * @param dispatcher 重新加载调度器，用于通知选项变更
     */
    constructor(private units: UnitConversion, private dispatcher: ReloadDispatcher) {
        this.options.salinity = Salinity.fresh;
        this.options.safetyStop = SafetyStop.auto;
        // 默认使用公制单位，因为没有实际用例需要默认创建英制单位的服务
    }

    /**
     * 获取气体毒性计算实例
     * 用于计算氧分压、氮麻醉等气体相关安全指标
     */
    public get toxicity(): GasToxicity {
        return this._toxicity;
    }

    /**
     * 获取潜水员选项的组合视图
     * 包含潜水员生理参数和规划选项的完整配置
     */
    public get diverOptions(): DiverOptions {
        return new DiverOptions(this.options, this._diver);
    }

    /**
     * 获取最大 END（等效空气深度）值
     * END 用于控制氮麻醉效应，通常设置为 30m 或更低
     */
    public get maxEND(): number {
        const source = this.options.maxEND;
        return this.units.fromMeters(source);
    }

    /** 设置最大 END 值，会转换为公制单位存储 */
    public set maxEND(newValue: number) {
        this.options.maxEND = this.units.toMeters(newValue);
    }

    /**
     * 获取最后减压停留的深度
     * 通常是 3m 或 6m，低于此深度进入减压模式
     */
    public get lastStopDepth(): number {
        const source = this.options.lastStopDepth;
        return this.units.fromMeters(source);
    }

    /** 设置最后停留深度，会转换为公制单位存储 */
    public set lastStopDepth(newValue: number) {
        this.options.lastStopDepth = this.units.toMeters(newValue);
    }

    /**
     * 获取下降速度（入水速度）
     * 潜水员下潜时的速度，过快可能影响耳膜安全
     */
    public get descentSpeed(): number {
        const source = this.options.descentSpeed;
        return this.units.fromMeters(source);
    }

    /**
     * 设置下降速度
     * @param newValue 新的下降速度值
     * @note 速度值不能低于最小值 0.1 m/min，防止 UI 在复制粘贴时卡顿
     */
    public set descentSpeed(newValue: number) {
        const converted = this.units.toMeters(newValue);
        if (converted < OptionsService.minimumSpeed) {
            return;
        }

        this.options.descentSpeed = converted;
    }

    /**
     * 获取 6 米以内上升速度
     * 这是最关键的减速区，需要更缓慢的上升以避免减压病
     */
    public get ascentSpeed6m(): number {
        const source = this.options.ascentSpeed6m;
        return this.units.fromMeters(source);
    }

    /**
     * 设置 6 米以内的上升速度
     * @param newValue 新的上升速度值
     * @note 速度值不能低于最小值，防止 UI 卡顿
     */
    public set ascentSpeed6m(newValue: number) {
        const converted = this.units.toMeters(newValue);
        if (converted < OptionsService.minimumSpeed) {
            return;
        }

        this.options.ascentSpeed6m = converted;
    }

    /**
     * 获取 50% 深度到 6 米之间的上升速度
     * 从一半深度上升到 6 米区域的速度
     */
    public get ascentSpeed50percTo6m(): number {
        const source = this.options.ascentSpeed50percTo6m;
        return this.units.fromMeters(source);
    }

    /**
     * 设置 50% 深度到 6 米之间的上升速度
     * @param newValue 新的上升速度值
     */
    public set ascentSpeed50percTo6m(newValue: number) {
        const converted = this.units.toMeters(newValue);
        if (converted < OptionsService.minimumSpeed) {
            return;
        }

        this.options.ascentSpeed50percTo6m = converted;
    }

    /**
     * 获取 50% 深度处的上升速度
     * 从水面的50%深度位置开始上升的速度
     */
    public get ascentSpeed50perc(): number {
        const source = this.options.ascentSpeed50perc;
        return this.units.fromMeters(source);
    }

    /**
     * 设置 50% 深度处的上升速度
     * @param newValue 新的上升速度值
     * @note 复制/粘贴 0 到速度字段时会导致 UI 冻结，所以需要检查最小值
     */
    public set ascentSpeed50perc(newValue: number) {
        const converted = this.units.toMeters(newValue);

        // 复制/粘贴 0 到上升/下降速度字段时会导致 UI 冻结
        // 不需要单位转换，因为对于此用例需要至少一些有限值
        if (converted < OptionsService.minimumSpeed) {
            return;
        }

        this.options.ascentSpeed50perc = converted;
    }

    /**
     * 获取海拔高度
     * 高海拔地区大气压力降低，需要调整减压计算
     */
    public get altitude(): number {
        const source = this.options.altitude;
        return this.units.fromMeters(source);
    }

    /** 设置海拔高度，会转换为公制单位存储 */
    public set altitude(newValue: number) {
        this.options.altitude = this.units.toMeters(newValue);
    }

    /**
     * 获取气体切换持续时间
     * 切换高氧气体后需要等待的分钟数，以确保组织平衡
     */
    public get gasSwitchDuration(): number {
        return this.options.gasSwitchDuration;
    }

    /** 设置气体切换持续时间（分钟） */
    public set gasSwitchDuration(newValue: number) {
        this.options.gasSwitchDuration = newValue;
    }

    /**
     * 获取低 gf（梯度因子）值
     * GF 控制减压的保守程度，低值更保守
     */
    public get gfLow(): number {
        return this.options.gfLow;
    }

    /** 设置低梯度因子值 */
    public set gfLow(newValue: number) {
        this.options.gfLow = newValue;
    }

    /**
     * 获取高 gf（梯度因子）值
     * 高值在浅水区使用，允许更快的减压
     */
    public get gfHigh(): number {
        return this.options.gfHigh;
    }

    /** 设置高梯度因子值 */
    public set gfHigh(newValue: number ){
        this.options.gfHigh = newValue;
    }

    /**
     * 获取减压阶段的最大氧分压限制
     * 减压停留时可以使用更高的 PpO2，通常设为 1.6 atm
     */
    public get maxDecoPpO2(): number {
        return this.options.maxDecoPpO2;
    }

    /** 设置减压阶段的最大氧分压 */
    public set maxDecoPpO2(newValue: number) {
        this.options.maxDecoPpO2 = newValue;
    }

    /**
     * 获取整个潜水过程中的最大氧分压限制
     * 通常设为 1.4 atm（休闲潜水）或 1.6 atm（技术潜水）
     */
    public get maxPpO2(): number {
        return this.options.maxPpO2;
    }

    /** 设置最大氧分压 */
    public set maxPpO2(newValue: number) {
        this.options.maxPpO2 = newValue;
    }

    /**
     * 获取氧气的麻醉系数设置
     * true 表示氧气具有麻醉效果（使用 WELEX 公式）
     * false 表示氧气不具麻醉效果
     */
    public get oxygenNarcotic(): boolean {
        return this.options.oxygenNarcotic;
    }

    /** 设置氧气是否具有麻醉效果 */
    public set oxygenNarcotic(newValue: boolean) {
        this.options.oxygenNarcotic = newValue;
    }

    /**
     * 获取问题解决持续时间（分钟）
     * 用于计算在水下遇到问题时的额外气体消耗和减压风险
     */
    public get problemSolvingDuration(): number {
        return this.options.problemSolvingDuration;
    }

    /** 设置问题解决持续时间 */
    public set problemSolvingDuration(newValue: number) {
        this.options.problemSolvingDuration = newValue;
    }

    /**
     * 获取是否将停留时间四舍五入到整分钟
     * true 表示所有减压停留时间都会四舍五入到分钟
     */
    public get roundStopsToMinutes(): boolean {
        return this.options.roundStopsToMinutes;
    }

    /** 设置是否将停留时间四舍五入到整分钟 */
    public set roundStopsToMinutes(newValue: boolean) {
        this.options.roundStopsToMinutes = newValue;
    }

    /**
     * 获取当前盐度设置
     * 淡水与海水密度不同，影响浮力和呼吸气体的计算
     */
    public get salinity(): Salinity {
        return this.options.salinity;
    }

    /** 设置盐度（淡水/海水） */
    public set salinity(newValue: Salinity) {
        this.options.salinity = newValue;
    }

    /**
     * 获取自动安全停留的显示名称
     * 根据用户单位系统返回本地化的显示文本
     */
    public get safetyAutoName(): string {
        const level = this.units.defaults.autoStopLevel;
        return `Auto (> ${level} ${this.units.length})`;
    }

    /**
     * 获取当前安全停留选项的显示名称
     * 根据设置返回 "Never"、"Always" 或 "Auto (> Xm)"
     */
    public get safetyStopOption(): string {
        switch (this.options.safetyStop) {
            case SafetyStop.never:
                return this.safetyOffName;
            case SafetyStop.always:
                return this.safetyOnName;
            default:
                return this.safetyAutoName;
        }
    }

    /**
     * 获取空气休息（Air Break）选项配置
     * 用于技术潜水中的空气休息时段设置
     */
    public get airBreaks(): AirBreakOptions {
        return this.options.airBreaks;
    }

    /**
     * 获取减压停留间距
     * 控制减压停留点之间的间隔距离
     */
    public get decoStopDistance(): number {
        const source = this.options.decoStopDistance;
        return this.units.fromMeters(source);
    }

    /** 设置减压停留间距，会转换为公制单位存储 */
    public set decoStopDistance(newValue: number) {
        this.options.decoStopDistance = this.units.toMeters(newValue);
    }

    /**
     * 应用休闲潜水预设配置
     * 使用最保守的设置，适合休闲潜水场景
     */
    public useRecreational(): void {
        const newValues = this.units.defaults.recreationalOptions;
        this.applyValues(newValues);
    }

    /**
     * 应用推荐预设配置
     * 使用平衡保守性和效率的设置
     */
    public useRecommended(): void {
        const newValues = this.units.defaults.recommendedOptions;
        this.applyValues(newValues);
    }

    /**
     * 关闭安全停留
     * 减压计划中不包含任何安全停留
     */
    public useSafetyOff(): void {
        this.options.safetyStop = SafetyStop.never;
    }

    /**
     * 启用自动安全停留
     * 根据深度和条件自动决定是否添加安全停留
     */
    public useSafetyAuto(): void {
        this.options.safetyStop = SafetyStop.auto;
    }

    /**
     * 强制开启安全停留
     * 无论条件如何都添加安全停留
     */
    public useSafetyOn(): void {
        this.options.safetyStop = SafetyStop.always;
    }

    /**
     * 从外部选项加载完整配置
     * 用于导入保存的潜水计划或配置
     * @param newOptions 要加载的选项对象
     * @param diver 要加载的潜水员对象
     */
    public loadFrom(newOptions: Options, diver: Diver): void {
        this.options.loadFrom(newOptions);
        const newDiver = new DiverOptions(newOptions, diver);
        this.applyDiver(newDiver);
        // 通知所有监听器选项已重新加载
        this.dispatcher.sendOptionsReloaded(this);
    }

    /**
     * 应用潜水员选项配置
     * 更新当前潜水员的生理参数设置
     * @param diver 新的潜水员选项
     */
    public applyDiver(diver: DiverOptions): void {
        this.diverOptions.loadFrom(diver);
    }

    /**
     * 重置为简单模式
     * 如果当前 GF 值不匹配任何标准预设，则设置为中等保守度
     * 用于确保用户界面显示清晰的配置状态
     */
    public resetToSimple(): void {
        const foundGfLabel = this.standardGradients.labelFor(this.gfLow, this.gfHigh);
        if(foundGfLabel === '') {
            OptionDefaults.setMediumConservatism(this.options);
        }
    }

    /**
     * 获取底层选项对象
     * @returns 完整的 Options 对象，用于直接访问底层计算参数
     * @note 未使用继承以允许覆盖某些属性，后续可考虑重构
     */
    public getOptions(): Options {
        return this.options;
    }

    /**
     * 获取潜水员对象
     * @returns 完整的 Diver 对象，包含个体化生理参数
     */
    public getDiver(): Diver {
        return this._diver;
    }

    /**
     * 切换空气休息功能的启用/禁用状态
     * 用于技术潜水中控制空气休息时段
     */
    public switchAirBreaks(): void {
        this.airBreaks.enabled = !this.airBreaks.enabled;
    }

    /**
     * 应用新的默认选项值
     * 将外部传入的默认选项应用到当前实例，包括单位转换
     * @param newValues 包含新默认值的对象
     */
    private applyValues(newValues: DefaultOptions): void {
        // 将所有速度相关值转换为公制单位
        this.options.ascentSpeed50perc = this.units.toMeters(newValues.ascentSpeed50perc);
        this.options.ascentSpeed50percTo6m = this.units.toMeters(newValues.ascentSpeed50percTo6m);
        this.options.ascentSpeed6m = this.units.toMeters(newValues.ascentSpeed6m);
        this.options.descentSpeed = this.units.toMeters(newValues.descentSpeed);
        this.options.lastStopDepth = this.units.toMeters(newValues.lastStopDepth);
        this.options.maxEND = this.units.toMeters(newValues.maxEND);
        // 应用其他通用推荐设置
        OptionDefaults.useGeneralRecommended(this.options);
    }
}
