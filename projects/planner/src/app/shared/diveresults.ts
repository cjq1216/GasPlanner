import {
    Ceiling, HighestDensity,
    TissueOverPressures, LoadedTissues,
    OtuCalculator, ProfileTissues
} from 'scuba-physics';
import _ from 'lodash';
import { Injectable } from '@angular/core';
import { WayPoint } from './wayPoint';
import { BoundEvent } from './models';

/**
 * 计算状态跟踪类
 * 用于管理异步计算的状态：空闲、运行中、已完成
 */
class CalculationState {
    private _calculating = false;
    private _calculated = false;

    public get calculated(): boolean {
        return this._calculated;
    }

    public get running(): boolean {
        return this._calculating;
    }

    /** 开始计算，设置计算中标志 */
    public start(): void {
        this._calculating = true;
    }

    /** 如果仍在计算中，重置已完成标志（用于显示"正在计算"的中间状态） */
    public stillRunning(): void {
        if (this._calculating) {
            this._calculated = false;
        }
    }

    /** 计算完成，重置计算中标志，设置已完成标志 */
    public Finished(): void {
        this._calculated = true;
        this._calculating = false;
    }
}

@Injectable()
export class DiveResults {
    /** 无减压极限最大值上限，超过此值认为NDL无效 */
    private static readonly maxAcceptableNdl = 1000;

    // Profile related - 潜水剖面相关
    private _wayPoints: WayPoint[] = [];
    private _finalTissues: LoadedTissues = ProfileTissues.createAtSurface(0);

    // Dive info related - 潜水信息相关
    private _noDecoTime = 0;
    private _notEnoughTime = false;
    private _planDuration = 0;
    private _averageDepth = 0;
    private _surfaceGradient = 0;
    private _offgasingStartTime = 0;
    private _offgasingStartDepth = 0;
    private _otu = 0;
    private _cns = 0;
    private _highestDensity = HighestDensity.createDefault();
    private _ceilings: Ceiling[] = [];
    private _maxCeiling?: Ceiling;
    // 16 tissues overpressure history - 16个组织隔的过压历史
    private _tissueOverPressures: TissueOverPressures[] = [];
    private _events: BoundEvent[] = [];

    // Consumption related - 气体消耗相关
    private _maxTime = 0;
    private _timeToSurface = 0;
    private _emergencyAscentStart = 0;
    private _emergencyAscent: WayPoint[]  = [];
    private _turnPressure = 0;
    private _turnTime = 0;
    private _needsReturn = false;
    private _notEnoughGas = false;

    private profileCalculation = new CalculationState();
    private consumptionCalculation = new CalculationState();
    private diveInfoCalculation = new CalculationState();
    private _calculationFailed = false;

    /** 获取潜水剖面路点列表 */
    public get wayPoints(): WayPoint[] {
        return this._wayPoints;
    }

    /** 获取紧急上升剖面路点列表 */
    public get emergencyAscent(): WayPoint[] {
        return this._emergencyAscent;
    }

    /**
     * 获取潜水结束时（返回水面后）的最终组织载荷状态
     * 用于减压计算和后续分析
     */
    public get finalTissues(): LoadedTissues {
        return this._finalTissues;
    }

    /** 获取无减压极限时间（NDL），单位：分钟 */
    public get noDecoTime(): number {
        return this._noDecoTime;
    }

    /** 获取计划时间是否不足的标志（实际潜水时间无法完成计划） */
    public get notEnoughTime(): boolean {
        return this._notEnoughTime;
    }

    /** 获取计划持续时间（不含上升时间），单位：分钟 */
    public get planDuration(): number {
        return this._planDuration;
    }

    /** 获取平均深度，单位：米 */
    public get averageDepth(): number {
        return this._averageDepth;
    }

    /** 获取水面压力梯度，用于评估上升安全阈值 */
    public get surfaceGradient(): number {
        return this._surfaceGradient;
    }

    /** 获取脱氮开始时间（减压阶段起点），单位：分钟 */
    public get offgasingStartTime(): number {
        return this._offgasingStartTime;
    }

    /** 获取脱氮开始深度，单位：米 */
    public get offgasingStartDepth(): number {
        return this._offgasingStartDepth;
    }

    /** 获取氧气毒性单位（OTU）累计值 */
    public get otu(): number {
        return this._otu;
    }

    /** 获取中枢神经系统毒性百分比（ CNS %） */
    public get cns(): number {
        return this._cns;
    }

    /** 获取最大密度信息（用于高密度气体评估） */
    public get highestDensity(): HighestDensity {
        return this._highestDensity;
    }

    /** 获取各停留深度对应的减压 ceilings 列表 */
    public get ceilings(): Ceiling[] {
        return this._ceilings;
    }

    /** 获取最大 ceiling（最深层减压停留深度） */
    public get maxCeiling(): Ceiling | undefined {
        return this._maxCeiling;
    }

    /** 获取16个组织隔的过压历史记录列表 */
    public get tissueOverPressures(): TissueOverPressures[] {
        return this._tissueOverPressures;
    }

    /** 获取潜水过程中发生的事件列表（如报警、警告等） */
    public get events(): BoundEvent[] {
        return this._events;
    }

    /** 获取最大允许时间（基于气体消耗计算的最长时间） */
    public get maxTime(): number {
        return this._maxTime;
    }

    /** 获取到达水面所需时间（紧急上升情况下） */
    public get timeToSurface(): number {
        return this._timeToSurface;
    }

    /** 获取紧急上升开始时间点 */
    public get emergencyAscentStart(): number {
        return this._emergencyAscentStart;
    }

    /** 获取转向点气瓶压力 */
    public get turnPressure(): number {
        return this._turnPressure;
    }

    /** 获取转向点时间 */
    public get turnTime(): number {
        return this._turnTime;
    }

    /** 获取是否需要返航的标志 */
    public get needsReturn(): boolean {
        return this._needsReturn;
    }

    /** 获取气体是否不足的标志 */
    public get notEnoughGas(): boolean {
        return this._notEnoughGas;
    }

    /**
     * 获取整体计算是否完成
     * 只有在气体消耗计算和潜水信息计算都完成时才返回true
     * 注意：不检查后台计算是否仍在运行，只显示最后已知状态
     */
    public get calculated(): boolean {
        return this.consumptionCalculated && this.diveInfoCalculated;
    }

    /** 获取剖面计算是否完成 */
    public get profileCalculated(): boolean {
        return this.profileCalculation.calculated;
    }

    /** 获取潜水信息计算是否完成 */
    public get diveInfoCalculated(): boolean {
        return this.diveInfoCalculation.calculated;
    }

    /** 获取气体消耗计算是否完成 */
    public get consumptionCalculated(): boolean {
        return this.consumptionCalculation.calculated;
    }

    /** 获取是否有任何计算正在运行 */
    public get running(): boolean {
        return !this.calculated || this.consumptionCalculation.running || this.diveInfoCalculation.running;
    }

    /** 获取计算是否失败的标志 */
    public get failed(): boolean {
        return this._calculationFailed;
    }

    /** 获取总持续时间（含上升时间），不同于planDuration（不含上升） */
    public get totalDuration(): number {
        if (this._wayPoints.length === 0) {
            return 0;
        }

        // 返回最后一个路点的结束时间作为总时长
        return this._wayPoints[this._wayPoints.length - 1].endTime;
    }

    /** 获取NDL是否有效（潜水信息已计算且NDL在可接受范围内） */
    public get ndlValid(): boolean {
        return this.diveInfoCalculated && this._noDecoTime < DiveResults.maxAcceptableNdl;
    }

    /** 获取是否存在错误（阻止图表绘制的错误） */
    public get hasErrors(): boolean {
        return this.calculated && (this.failed || this._notEnoughTime);
    }

    /** 获取是否显示结果（在计算完成且无错误时显示） */
    public get showResults(): boolean {
        return this.consumptionCalculated && !this.hasErrors;
    }

    /** 获取OTU是否超过日常限制的80%（安全阈值） */
    public get otuExceeded(): boolean {
        return this._otu > (.8 * OtuCalculator.dailyLimit);
    }

    /** 获取CNS是否超过80%（危险阈值） */
    public get cnsExceeded(): boolean {
        return this._cns > 80;
    }

    /** 获取是否显示最大持续时间 */
    public get showMaxDuration(): boolean {
        return this.consumptionCalculated && this.showMaxBottomTime;
    }

    /** 获取是否显示最大底部时间 */
    public get showMaxBottomTime(): boolean {
        return this._maxTime > 0;
    }

    /** 获取是否存在错误事件（计算错误、气体不足、或任何事件为错误级别） */
    public get hasErrorEvent(): boolean {
        return this.hasErrors || this.notEnoughGas ||
            this._events.some(e => e.isError);
    }

    /** 获取是否存在警告事件（OTU/CNS超标、或任何事件为警告级别） */
    public get hasWarningEvent(): boolean {
        // TODO move csn and otu to events
        return this.otuExceeded || this.cnsExceeded ||
            this._events.some(e => e.isWarning);
    }

    /** 获取潜水是否以水面结束（最后一个路点深度为0） */
    public get endsOnSurface(): boolean {
        const count = this._wayPoints.length;
        return count > 0 && this._wayPoints[count - 1].endDepthMeters === 0;
    }

    /** 标记潜水计算开始，初始化所有计算状态 */
    public start(): void {
        this.profileCalculation.start();
        this.consumptionCalculation.start();
        this.diveInfoCalculation.start();
        this._calculationFailed = false;

        // 延迟500ms后显示"仍在运行"状态，避免闪烁
        setTimeout(() => {
            this.showStillRunning();
        }, 500);
    }

    /**
     * 如果对应计算仍在运行，清空其数据并标记为"仍在计算中"
     * 用于在计算过程中显示中间状态
     */
    private showStillRunning(): void {
        if(this.profileCalculation.running) {
            this.emptyProfile();
        }

        if(this.diveInfoCalculation.running) {
            this.emptyDiveInfo();
        }

        if(this.consumptionCalculation.running) {
            this.emptyConsumption();
        }

        this.profileCalculation.stillRunning();
        this.consumptionCalculation.stillRunning();
        this.diveInfoCalculation.stillRunning();
    }

    /** 标记计算失败，清空所有数据，设置失败标志 */
    public endFailed(): void {
        this.profileCalculation.Finished();
        this.consumptionCalculation.Finished();
        this.diveInfoCalculation.Finished();
        this.emptyProfile();
        this.emptyDiveInfo();
        this.emptyConsumption();
        this._calculationFailed = true;
    }

    /**
     * 更新潜水剖面数据
     * @param wayPoints 潜水路点列表
     * @param finalTissues 潜水结束时的组织载荷状态
     */
    public updateProfile(wayPoints: WayPoint[], finalTissues: LoadedTissues): void {
        this.updateProfileInternal(wayPoints, finalTissues);
        this.profileCalculation.Finished();
    }

    /**
     * 更新潜水信息数据
     * @param noDecoTime 无减压极限时间
     * @param notEnoughTime 计划时间是否不足
     * @param planDuration 计划持续时间
     * @param averageDepth 平均深度
     * @param surfaceGradient 水面压力梯度
     * @param offgasingStartTime 脱氮开始时间
     * @param offgasingStartDepth 脱氮开始深度
     * @param otu 氧气毒性单位
     * @param cns 中枢神经系统毒性百分比
     * @param highestDensity 最大密度信息
     * @param ceilings 各停留深度ceiling列表
     * @param tissueOverPressures 组织过压历史
     * @param events 事件列表
     */
    public updateDiveInfo(
        noDecoTime: number,
        notEnoughTime: boolean,
        planDuration: number,
        averageDepth: number,
        surfaceGradient: number,
        offgasingStartTime: number,
        offgasingStartDepth: number,
        otu: number,
        cns: number,
        highestDensity: HighestDensity,
        ceilings: Ceiling[],
        tissueOverPressures: TissueOverPressures[],
        events: BoundEvent[]): void {
        this.updateDiveInfoInternal(noDecoTime, notEnoughTime, planDuration, averageDepth, surfaceGradient,
            offgasingStartTime, offgasingStartDepth, otu, cns, highestDensity, ceilings, tissueOverPressures, events);
        this.diveInfoCalculation.Finished();
    }

    /**
     * 更新气体消耗数据
     * @param maxTime 最大允许时间
     * @param timeToSurface 到达水面所需时间
     * @param emergencyAscentStart 紧急上升开始时间
     * @param turnPressure 转向点气瓶压力
     * @param turnTime 转向点时间
     * @param needsReturn 是否需要返航
     * @param notEnoughGas 气体是否不足
     * @param emergencyAscent 紧急上升剖面路点列表
     */
    public updateConsumption(
        maxTime: number,
        timeToSurface: number,
        emergencyAscentStart: number,
        turnPressure: number,
        turnTime: number,
        needsReturn: boolean,
        notEnoughGas: boolean,
        emergencyAscent: WayPoint[]): void {
        this.updateConsumptionInternal(maxTime, timeToSurface, emergencyAscentStart,
            turnPressure, turnTime, needsReturn, notEnoughGas);
        this.consumptionCalculation.Finished();
        this._emergencyAscent = emergencyAscent;
    }

    /** 清空剖面数据，重置为水面起始状态 */
    private emptyProfile(): void {
        this.updateProfileInternal([], ProfileTissues.createAtSurface(0));
    }

    /** 清空潜水信息，重置为默认值 */
    private emptyDiveInfo(): void {
        this.updateDiveInfoInternal(0, false, 0, 0, 0, 0, 0, 0, 0, HighestDensity.createDefault(), [], [], []);
    }

    /** 清空气体消耗数据，重置为默认值 */
    private emptyConsumption(): void {
        this.updateConsumptionInternal(0, 0, 0, 0, 0, false, false);
    }

    /** 内部方法：更新剖面数据（不改变计算状态） */
    private updateProfileInternal(wayPoints: WayPoint[], finalTissues: LoadedTissues): void {
        this._wayPoints = wayPoints;
        this._finalTissues = finalTissues;
    }

    /**
     * 内部方法：更新潜水信息数据（不改变计算状态）
     * 同时计算最大ceiling（最深层减压停留深度）
     */
    private updateDiveInfoInternal(
        noDecoTime: number,
        notEnoughTime: boolean,
        planDuration: number,
        averageDepth: number,
        surfaceGradient: number,
        offgasingStartTime: number,
        offgasingStartDepth: number,
        otu: number,
        cns: number,
        highestDensity: HighestDensity,
        ceilings: Ceiling[],
        tissueOverPressures: TissueOverPressures[],
        events: BoundEvent[]): void {
        this._noDecoTime = noDecoTime;
        this._notEnoughTime = notEnoughTime;
        this._planDuration = planDuration;
        this._averageDepth = averageDepth;
        this._surfaceGradient = surfaceGradient;
        this._offgasingStartTime = offgasingStartTime;
        this._offgasingStartDepth = offgasingStartDepth;
        this._otu = otu;
        this._cns = cns;
        this._highestDensity = highestDensity;
        this._ceilings = ceilings;
        this._tissueOverPressures = tissueOverPressures;
        this._events = events;
        // 计算最大ceiling：找到所有ceiling中深度最大的那个
        this._maxCeiling = _(this._ceilings).maxBy(c => c.depth);
    }

    /** 内部方法：更新气体消耗数据（不改变计算状态） */
    private updateConsumptionInternal(
        maxTime: number,
        timeToSurface: number,
        emergencyAscentStart: number,
        turnPressure: number,
        turnTime: number,
        needsReturn: boolean,
        notEnoughGas: boolean): void {
        this._maxTime = maxTime;
        this._timeToSurface = timeToSurface;
        this._emergencyAscentStart = emergencyAscentStart;
        this._turnPressure = turnPressure;
        this._turnTime = turnTime;
        this._needsReturn = needsReturn;
        this._notEnoughGas = notEnoughGas;
    }
}