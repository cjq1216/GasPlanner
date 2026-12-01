import { computed, Injectable, signal } from '@angular/core';
import {
    DefaultOptions, Diver, OptionDefaults,
    Options, SafetyStop, Salinity, GasToxicity,
    AirBreakOptions, CircuitType
} from 'scuba-physics';
import { StandardGradientsService } from './standard-gradients.service';
import { UnitConversion } from './UnitConversion';
import { DiverOptions } from './models';
import { ReloadDispatcher } from './reloadDispatcher';

/** All options stored in metric units */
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
    /** Allows set lower speed as 0.1 m/min. for last 6 m on hard deco */
    private static readonly minimumSpeed = 0.1;
    /** 安全停留关闭选项的翻译键 */
    public readonly safetyOffName = 'options.safetyOff';
    /** 安全停留开启选项的翻译键 */
    public readonly safetyOnName = 'options.safetyOn';
    public readonly safetyAutoName = 'options.safetyAuto';
    /** 标准梯度服务，用于匹配预设的 GF 组合 */
    private standardGradients = new StandardGradientsService();
    /** 核心选项对象，存储所有潜水规划参数 */
    private options = new Options();
    /** 潜水员对象，存储个体化的生理参数 */
    private _diver: Diver = new Diver();
    /** 气体毒性计算服务 */
    // new instance after options changed, so views showing gas properties derived from it are refreshed
    private readonly _toxicity = computed(() => new GasToxicity(this.tracked));
    // Options are edited in place, each change increases it and each getter reads it to track the change.
    private readonly _version = signal(0);

    /**
     * 构造函数
     * @param units 单位转换服务（公制/英制）
     * @param dispatcher 重新加载调度器，用于通知选项变更
     */
    constructor(private units: UnitConversion, private dispatcher: ReloadDispatcher) {
        this.options.salinity = Salinity.fresh;
        this.options.safetyStop = SafetyStop.auto;
        // units rounded default values aren't provided,
        // because there is no real use case where this service
        // is created with imperial units by default
    }

    /**
     * 获取气体毒性计算实例
     * 用于计算氧分压、氮麻醉等气体相关安全指标
     */
    public get toxicity(): GasToxicity {
        return this._toxicity();
    }

    /**
     * 获取潜水员选项的组合视图
     * 包含潜水员生理参数和规划选项的完整配置
     */
    public get diverOptions(): DiverOptions {
        return new DiverOptions(this.tracked, this._diver, () => this.changed());
    }

    /**
     * 获取最大 END（等效空气深度）值
     * END 用于控制氮麻醉效应，通常设置为 30m 或更低
     */
    public get maxEND(): number {
        const source = this.tracked.maxEND;
        return this.units.fromMeters(source);
    }

    /**
     * 获取最后减压停留的深度
     * 通常是 3m 或 6m，低于此深度进入减压模式
     */
    public get lastStopDepth(): number {
        const source = this.tracked.lastStopDepth;
        return this.units.fromMeters(source);
    }

    /**
     * 获取下降速度（入水速度）
     * 潜水员下潜时的速度，过快可能影响耳膜安全
     */
    public get descentSpeed(): number {
        const source = this.tracked.descentSpeed;
        return this.units.fromMeters(source);
    }

    /**
     * 获取 6 米以内上升速度
     * 这是最关键的减速区，需要更缓慢的上升以避免减压病
     */
    public get ascentSpeed6m(): number {
        const source = this.tracked.ascentSpeed6m;
        return this.units.fromMeters(source);
    }

    /**
     * 获取 50% 深度到 6 米之间的上升速度
     * 从一半深度上升到 6 米区域的速度
     */
    public get ascentSpeed50percTo6m(): number {
        const source = this.tracked.ascentSpeed50percTo6m;
        return this.units.fromMeters(source);
    }

    /**
     * 获取 50% 深度处的上升速度
     * 从水面的50%深度位置开始上升的速度
     */
    public get ascentSpeed50perc(): number {
        const source = this.tracked.ascentSpeed50perc;
        return this.units.fromMeters(source);
    }

    /**
     * 获取海拔高度
     * 高海拔地区大气压力降低，需要调整减压计算
     */
    public get altitude(): number {
        const source = this.tracked.altitude;
        return this.units.fromMeters(source);
    }

    /**
     * 获取气体切换持续时间
     * 切换高氧气体后需要等待的分钟数，以确保组织平衡
     */
    public get gasSwitchDuration(): number {
        return this.tracked.gasSwitchDuration;
    }

    /**
     * 获取低 gf（梯度因子）值
     * GF 控制减压的保守程度，低值更保守
     */
    public get gfLow(): number {
        return this.tracked.gfLow;
    }

    /**
     * 获取高 gf（梯度因子）值
     * 高值在浅水区使用，允许更快的减压
     */
    public get gfHigh(): number {
        return this.tracked.gfHigh;
    }

    /**
     * 获取减压阶段的最大氧分压限制
     * 减压停留时可以使用更高的 PpO2，通常设为 1.6 atm
     */
    public get maxDecoPpO2(): number {
        return this.tracked.maxDecoPpO2;
    }

    /**
     * 获取整个潜水过程中的最大氧分压限制
     * 通常设为 1.4 atm（休闲潜水）或 1.6 atm（技术潜水）
     */
    public get maxPpO2(): number {
        return this.tracked.maxPpO2;
    }

    /**
     * 获取氧气的麻醉系数设置
     * true 表示氧气具有麻醉效果（使用 WELEX 公式）
     * false 表示氧气不具麻醉效果
     */
    public get oxygenNarcotic(): boolean {
        return this.tracked.oxygenNarcotic;
    }

    /**
     * 获取问题解决持续时间（分钟）
     * 用于计算在水下遇到问题时的额外气体消耗和减压风险
     */
    public get problemSolvingDuration(): number {
        return this.tracked.problemSolvingDuration;
    }

    /**
     * 获取是否将停留时间四舍五入到整分钟
     * true 表示所有减压停留时间都会四舍五入到分钟
     */
    public get roundStopsToMinutes(): boolean {
        return this.tracked.roundStopsToMinutes;
    }

    /**
     * 获取当前盐度设置
     * 淡水与海水密度不同，影响浮力和呼吸气体的计算
     */
    public get salinity(): Salinity {
        return this.tracked.salinity;
    }

    /** 自动安全停留的触发深度，使用当前显示单位 */
    public get safetyAutoLevel(): number {
        return this.units.defaults.autoStopLevel;
    }

    /** 当前安全停留选项的翻译键 */
    public get safetyStopKey(): string {
        switch (this.tracked.safetyStop) {
            case SafetyStop.never:
                return this.safetyOffName;
            case SafetyStop.always:
                return this.safetyOnName;
            default:
                return this.safetyAutoName;
        }
    }

    public get safetyAutoParams(): Record<string, unknown> {
        return { level: this.safetyAutoLevel, unit: this.units.length };
    }

    /**
     * 获取空气休息（Air Break）选项配置
     * 用于技术潜水中的空气休息时段设置
     */
    public get airBreaks(): AirBreakOptions {
        return this.tracked.airBreaks;
    }

    public get circuit(): CircuitType {
        return this.tracked.rebreather.circuit;
    }

    public get isRebreather(): boolean {
        return this.circuit !== CircuitType.oc;
    }

    public get isPscr(): boolean {
        return this.circuit === CircuitType.pscr;
    }

    public get isMccr(): boolean {
        return this.circuit === CircuitType.mccr;
    }

    public get isEccr(): boolean {
        return this.circuit === CircuitType.eccr;
    }

    /** Rebreather with diluent and oxygen tanks holding a setpoint (mCCR or eCCR) */
    public get isClosedCircuit(): boolean {
        return this.isMccr || this.isEccr;
    }

    public get injectionRatio(): number {
        return this.tracked.rebreather.injectionRatio;
    }

    /** mCCR target ppO2 in bars */
    public get setpoint(): number {
        return this.tracked.rebreather.setpoint;
    }

    /** eCCR setpoint in bars shallower than the switch depth */
    public get descentSetpoint(): number {
        return this.tracked.rebreather.descentSetpoint;
    }

    /** eCCR setpoint in bars deeper than the switch depth */
    public get bottomSetpoint(): number {
        return this.tracked.rebreather.bottomSetpoint;
    }

    /** eCCR setpoint in bars from the deepest point */
    public get decoSetpoint(): number {
        return this.tracked.rebreather.decoSetpoint;
    }

    /** eCCR setpoint switch depth in current length units */
    public get setpointSwitchDepth(): number {
        const source = this.tracked.rebreather.setpointSwitchDepth;
        return this.units.fromMeters(source);
    }

    /** In current volume units per minute */
    public get o2Flow(): number {
        const source = this.tracked.rebreather.o2Flow;
        return this.units.fromLiter(source);
    }

    /** In current volume units */
    public get loopVolume(): number {
        const source = this.tracked.rebreather.loopVolume;
        return this.units.fromLiter(source);
    }

    /** In current volume units per minute */
    public get metabolicO2(): number {
        const source = this.tracked.rebreather.metabolicO2;
        return this.units.fromLiter(source);
    }

    /**
     * 获取减压停留间距
     * 控制减压停留点之间的间隔距离
     */
    public get decoStopDistance(): number {
        const source = this.tracked.decoStopDistance;
        return this.units.fromMeters(source);
    }

    private get tracked(): Options {
        this._version();
        return this.options;
    }

    /** 设置最大 END 值，会转换为公制单位存储 */
    public set maxEND(newValue: number) {
        this.options.maxEND = this.units.toMeters(newValue);
        this.changed();
    }

    /** 设置最后停留深度，会转换为公制单位存储 */
    public set lastStopDepth(newValue: number) {
        this.options.lastStopDepth = this.units.toMeters(newValue);
        this.changed();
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
        this.changed();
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
        this.changed();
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
        this.changed();
    }

    /**
     * 设置 50% 深度处的上升速度
     * @param newValue 新的上升速度值
     * @note 复制/粘贴 0 到速度字段时会导致 UI 冻结，所以需要检查最小值
     */
    public set ascentSpeed50perc(newValue: number) {
        const converted = this.units.toMeters(newValue);

        // somehow noticed frozen UI in case copy/paste 0 into the asc/desc fields
        // not need to be converted by units since for our use case need at least some finite value
        if (converted < OptionsService.minimumSpeed) {
            return;
        }

        this.options.ascentSpeed50perc = converted;
        this.changed();
    }

    /** 设置海拔高度，会转换为公制单位存储 */
    public set altitude(newValue: number) {
        this.options.altitude = this.units.toMeters(newValue);
        this.changed();
    }

    /** 设置气体切换持续时间（分钟） */
    public set gasSwitchDuration(newValue: number) {
        this.options.gasSwitchDuration = newValue;
        this.changed();
    }

    /** 设置低梯度因子值 */
    public set gfLow(newValue: number) {
        this.options.gfLow = newValue;
        this.changed();
    }

    /** 设置高梯度因子值 */
    public set gfHigh(newValue: number ){
        this.options.gfHigh = newValue;
        this.changed();
    }

    /** 设置减压阶段的最大氧分压 */
    public set maxDecoPpO2(newValue: number) {
        this.options.maxDecoPpO2 = newValue;
        this.changed();
    }

    /** 设置最大氧分压 */
    public set maxPpO2(newValue: number) {
        this.options.maxPpO2 = newValue;
        this.changed();
    }

    /** 设置氧气是否具有麻醉效果 */
    public set oxygenNarcotic(newValue: boolean) {
        this.options.oxygenNarcotic = newValue;
        this.changed();
    }

    /** 设置问题解决持续时间 */
    public set problemSolvingDuration(newValue: number) {
        this.options.problemSolvingDuration = newValue;
        this.changed();
    }

    /** 设置是否将停留时间四舍五入到整分钟 */
    public set roundStopsToMinutes(newValue: boolean) {
        this.options.roundStopsToMinutes = newValue;
        this.changed();
    }

    /** 设置盐度（淡水/海水） */
    public set salinity(newValue: Salinity) {
        this.options.salinity = newValue;
        this.changed();
    }

    /** 设置减压停留间距，会转换为公制单位存储 */
    public set decoStopDistance(newValue: number) {
        this.options.decoStopDistance = this.units.toMeters(newValue);
        this.changed();
    }

    /** in minutes */
    public set airBreakOxygenDuration(newValue: number) {
        this.options.airBreaks.oxygenDuration = newValue;
        this.changed();
    }

    /** in minutes */
    public set airBreakBottomGasDuration(newValue: number) {
        this.options.airBreaks.bottomGasDuration = newValue;
        this.changed();
    }

    public set circuit(newValue: CircuitType) {
        this.options.rebreather.circuit = newValue;
        this.changed();
    }

    public set injectionRatio(newValue: number) {
        this.options.rebreather.injectionRatio = newValue;
        this.changed();
    }

    public set metabolicO2(newValue: number) {
        this.options.rebreather.metabolicO2 = this.units.toLiter(newValue);
        this.changed();
    }

    public set setpoint(newValue: number) {
        this.options.rebreather.setpoint = newValue;
        this.changed();
    }

    public set descentSetpoint(newValue: number) {
        this.options.rebreather.descentSetpoint = newValue;
        this.changed();
    }

    public set bottomSetpoint(newValue: number) {
        this.options.rebreather.bottomSetpoint = newValue;
        this.changed();
    }

    public set decoSetpoint(newValue: number) {
        this.options.rebreather.decoSetpoint = newValue;
        this.changed();
    }

    public set setpointSwitchDepth(newValue: number) {
        this.options.rebreather.setpointSwitchDepth = this.units.toMeters(newValue);
        this.changed();
    }

    public set o2Flow(newValue: number) {
        this.options.rebreather.o2Flow = this.units.toLiter(newValue);
        this.changed();
    }

    public set loopVolume(newValue: number) {
        this.options.rebreather.loopVolume = this.units.toLiter(newValue);
        this.changed();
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
        this.changed();
    }

    /**
     * 启用自动安全停留
     * 根据深度和条件自动决定是否添加安全停留
     */
    public useSafetyAuto(): void {
        this.options.safetyStop = SafetyStop.auto;
        this.changed();
    }

    /**
     * 强制开启安全停留
     * 无论条件如何都添加安全停留
     */
    public useSafetyOn(): void {
        this.options.safetyStop = SafetyStop.always;
        this.changed();
    }

    /**
     * 从外部选项加载完整配置
     * 用于导入保存的潜水计划或配置
     * @param newOptions 要加载的选项对象
     * @param diver 要加载的潜水员对象
     */
    public loadFrom(newOptions: Options, diver: Diver): void {
        this.options.loadFrom(newOptions);
        this.changed();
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
        this.changed();
    }

    /**
     * 重置为简单模式
     * 如果当前 GF 值不匹配任何标准预设，则设置为中等保守度
     * 用于确保用户界面显示清晰的配置状态
     */
    public resetToSimple(): void {
        // rebreathers are available only in complex mode
        this.options.rebreather.circuit = CircuitType.oc;
        this.changed();
        const foundGfLabel = this.standardGradients.labelFor(this.gfLow, this.gfHigh);
        if(foundGfLabel === '') {
            OptionDefaults.setMediumConservatism(this.options);
            this.changed();
        }
    }

    /**
     * 获取底层选项对象
     * @returns 完整的 Options 对象，用于直接访问底层计算参数
     * @note 未使用继承以允许覆盖某些属性，后续可考虑重构
     */
    // didn't use inheritance to be able override some properties
    // can be considered later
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
        this.changed();
    }

    private changed(): void {
        this._version.update(v => v + 1);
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
        this.options.maxEND =this.units.toMeters(newValues.maxEND);
        // 应用其他通用推荐设置
        OptionDefaults.useGeneralRecommended(this.options);
        this.changed();
    }
}
