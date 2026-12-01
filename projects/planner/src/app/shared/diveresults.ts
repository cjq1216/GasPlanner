import {
    Ceiling, HighestDensity,
    TissueOverPressures, LoadedTissues,
    OtuCalculator, ProfileTissues, CnsExposure,
    CnsCalculator, CnsDailyCalculator, ConsumedGas, ConsumptionByGas,
    Event, Segment
} from 'scuba-physics';
import _ from 'lodash';
import { Injectable, signal } from '@angular/core';
import { WayPoint } from './wayPoint';
import { BoundEvent } from './models';

/**
 * 计算状态跟踪类
 * 用于管理异步计算的状态：空闲、运行中、已完成
 */
class CalculationState {
    private readonly _calculating = signal(false);
    private readonly _calculated = signal(false);

    public get calculated(): boolean {
        return this._calculated();
    }

    public get running(): boolean {
        return this._calculating();
    }

    /** 开始计算，设置计算中标志 */
    public start(): void {
        this._calculating.set(true);
    }

    /** 如果仍在计算中，重置已完成标志（用于显示"正在计算"的中间状态） */
    public stillRunning(): void {
        if (this._calculating()) {
            this._calculated.set(false);
        }
    }

    public finished(): void {
        this._calculated.set(true);
        this._calculating.set(false);
    }
}

interface ProfileState {
    wayPoints: WayPoint[];
    finalTissues: LoadedTissues;
    profile: Segment[];
}

interface DiveInfoState {
    noDecoTime: number;
    notEnoughTime: boolean;
    planDuration: number;
    averageDepth: number;
    surfaceGradient: number;
    offgasingStartTime: number;
    offgasingStartDepth: number;
    otu: number;
    cns: number;
    dailyCns: number;
    cnsExposures: CnsExposure[];
    highestDensity: HighestDensity;
    ceilings: Ceiling[];
    maxCeiling?: Ceiling;
    // 16 tissues overpressure history
    tissueOverPressures: TissueOverPressures[];
    events: BoundEvent[];
    algorithmEvents: Event[];
    // tissues history sampled every second at the same times as the ceilings, kept as received from the worker
    tissues: Float64Array;
}

interface ConsumptionState {
    maxTime: number;
    timeToSurface: number;
    emergencyAscentStart: number;
    emergencyAscent: WayPoint[];
    turnPressure: number;
    turnTime: number;
    needsReturn: boolean;
    notEnoughGas: boolean;
    consumedGases: ConsumedGas[];
}

const emptyProfile = (): ProfileState => ({
    wayPoints: [],
    finalTissues: ProfileTissues.createAtSurface(0),
    profile: []
});

const emptyDiveInfo = (): DiveInfoState => ({
    noDecoTime: 0,
    notEnoughTime: false,
    planDuration: 0,
    averageDepth: 0,
    surfaceGradient: 0,
    offgasingStartTime: 0,
    offgasingStartDepth: 0,
    otu: 0,
    cns: 0,
    dailyCns: 0,
    cnsExposures: [],
    highestDensity: HighestDensity.createDefault(),
    ceilings: [],
    tissueOverPressures: [],
    events: [],
    algorithmEvents: [],
    tissues: new Float64Array(0)
});

const emptyConsumption = (): ConsumptionState => ({
    maxTime: 0,
    timeToSurface: 0,
    emergencyAscentStart: 0,
    emergencyAscent: [],
    turnPressure: 0,
    turnTime: 0,
    needsReturn: false,
    notEnoughGas: false,
    consumedGases: []
});

/** Results of one dive. Kept in signals, because they are updated by web workers and timers outside Angular events. */
@Injectable()
export class DiveResults {
    /** 无减压极限最大值上限，超过此值认为NDL无效 */
    private static readonly maxAcceptableNdl = 1000;

    private readonly _profileState = signal(emptyProfile());
    private readonly _diveInfoState = signal(emptyDiveInfo());
    private readonly _consumptionState = signal(emptyConsumption());

    private profileCalculation = new CalculationState();
    private consumptionCalculation = new CalculationState();
    private diveInfoCalculation = new CalculationState();
    private readonly _calculationFailed = signal(false);

    /** 获取潜水剖面路点列表 */
    public get wayPoints(): WayPoint[] {
        return this._profileState().wayPoints;
    }

    /** Calculated profile in meters: user defined segments followed by the calculated ascent */
    public get profile(): Segment[] {
        return this._profileState().profile;
    }

    /** 获取紧急上升剖面路点列表 */
    public get emergencyAscent(): WayPoint[] {
        return this._consumptionState().emergencyAscent;
    }

    /**
     * 获取潜水结束时（返回水面后）的最终组织载荷状态
     * 用于减压计算和后续分析
     */
    /** In meaning of at end of the dive */
    public get finalTissues(): LoadedTissues {
        return this._profileState().finalTissues;
    }

    /** 获取无减压极限时间（NDL），单位：分钟 */
    public get noDecoTime(): number {
        return this._diveInfoState().noDecoTime;
    }

    /** 获取计划时间是否不足的标志（实际潜水时间无法完成计划） */
    public get notEnoughTime(): boolean {
        return this._diveInfoState().notEnoughTime;
    }

    /** 获取计划持续时间（不含上升时间），单位：分钟 */
    public get planDuration(): number {
        return this._diveInfoState().planDuration;
    }

    /** 获取平均深度，单位：米 */
    public get averageDepth(): number {
        return this._diveInfoState().averageDepth;
    }

    /** 获取水面压力梯度，用于评估上升安全阈值 */
    public get surfaceGradient(): number {
        return this._diveInfoState().surfaceGradient;
    }

    /** 获取脱氮开始时间（减压阶段起点），单位：分钟 */
    public get offgasingStartTime(): number {
        return this._diveInfoState().offgasingStartTime;
    }

    /** 获取脱氮开始深度，单位：米 */
    public get offgasingStartDepth(): number {
        return this._diveInfoState().offgasingStartDepth;
    }

    /** 获取氧气毒性单位（OTU）累计值 */
    public get otu(): number {
        return this._diveInfoState().otu;
    }

    /** 获取中枢神经系统毒性百分比（ CNS %） */
    /** CNS % at end of the dive including residual CNS from previous dive */
    public get cns(): number {
        return this._diveInfoState().cns;
    }

    /** CNS % of the daily limit consumed by all dives within last 24 hours */
    public get dailyCns(): number {
        return this._diveInfoState().dailyCns;
    }

    /** Daily CNS exposures within last 24 hours at end of the dive */
    public get cnsExposures(): CnsExposure[] {
        return this._diveInfoState().cnsExposures;
    }

    /** 获取最大密度信息（用于高密度气体评估） */
    public get highestDensity(): HighestDensity {
        return this._diveInfoState().highestDensity;
    }

    /** 获取各停留深度对应的减压 ceilings 列表 */
    public get ceilings(): Ceiling[] {
        return this._diveInfoState().ceilings;
    }

    /**
     * Tissues history of the dive, sampled every second at the same times as the ceilings.
     * Packed and kept as received from the worker, see DtoSerialization.packTissuesHistory.
     */
    public get tissues(): Float64Array {
        return this._diveInfoState().tissues;
    }

    /** 获取最大 ceiling（最深层减压停留深度） */
    public get maxCeiling(): Ceiling | undefined {
        return this._diveInfoState().maxCeiling;
    }

    /** 获取16个组织隔的过压历史记录列表 */
    public get tissueOverPressures(): TissueOverPressures[] {
        return this._diveInfoState().tissueOverPressures;
    }

    /** 获取潜水过程中发生的事件列表（如报警、警告等） */
    public get events(): BoundEvent[] {
        return this._diveInfoState().events;
    }

    /** All events calculated by the algorithm, not filtered by the ignored issues. Used by the dive computer. */
    public get algorithmEvents(): Event[] {
        return this._diveInfoState().algorithmEvents;
    }

    /** 获取最大允许时间（基于气体消耗计算的最长时间） */
    public get maxTime(): number {
        return this._consumptionState().maxTime;
    }

    /** 获取到达水面所需时间（紧急上升情况下） */
    public get timeToSurface(): number {
        return this._consumptionState().timeToSurface;
    }

    /** Runtime in seconds at end of the emergency ascent, i.e. the bailout runtime. 0, if not calculated. */
    public get emergencyAscentEnd(): number {
        const ascent = this.emergencyAscent;
        return ascent.length > 0 ? ascent[ascent.length - 1].endTime : 0;
    }

    /** 获取紧急上升开始时间点 */
    public get emergencyAscentStart(): number {
        return this._consumptionState().emergencyAscentStart;
    }

    /** 获取转向点气瓶压力 */
    public get turnPressure(): number {
        return this._consumptionState().turnPressure;
    }

    /** 获取转向点时间 */
    public get turnTime(): number {
        return this._consumptionState().turnTime;
    }

    /** 获取是否需要返航的标志 */
    public get needsReturn(): boolean {
        return this._consumptionState().needsReturn;
    }

    /** 获取气体是否不足的标志 */
    public get notEnoughGas(): boolean {
        return this._consumptionState().notEnoughGas;
    }

    /** Consumption grouped by gas in liters, ignoring tanks */
    public get consumedGases(): ConsumedGas[] {
        return this._consumptionState().consumedGases;
    }

    /** Not enough gas evaluated from consumption grouped by gas */
    public get notEnoughGasByGas(): boolean {
        return !ConsumptionByGas.haveReserve(this.consumedGases);
    }

    /**
     * 获取整体计算是否完成
     * 只有在气体消耗计算和潜水信息计算都完成时才返回true
     * 注意：不检查后台计算是否仍在运行，只显示最后已知状态
     */
    /**
     * Only if both consumption and dive info finished already, since they are running in parallel.
     * Not checking if background calculation is still running, so this only shows last known state.
     * */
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
        return this._calculationFailed();
    }

    /** 获取总持续时间（含上升时间），不同于planDuration（不含上升） */
    public get totalDuration(): number {
        const wayPoints = this.wayPoints;
        if (wayPoints.length === 0) {
            return 0;
        }

        return wayPoints[wayPoints.length - 1].endTime;
    }

    /** 获取NDL是否有效（潜水信息已计算且NDL在可接受范围内） */
    public get ndlValid(): boolean {
        return this.diveInfoCalculated && this.noDecoTime < DiveResults.maxAcceptableNdl;
    }

    /** 获取是否存在错误（阻止图表绘制的错误） */
    /** the only errors preventing draw chart */
    public get hasErrors(): boolean {
        return this.calculated && (this.failed || this.notEnoughTime);
    }

    /** 获取是否显示结果（在计算完成且无错误时显示） */
    public get showResults(): boolean {
        return this.consumptionCalculated && !this.hasErrors;
    }

    /** 获取OTU是否超过日常限制的80%（安全阈值） */
    public get otuExceeded(): boolean {
        return this.otu > (.8 * OtuCalculator.dailyLimit);
    }

    /** 获取CNS是否超过80%（危险阈值） */
    public get cnsExceeded(): boolean {
        return this.cns > (.8 * CnsCalculator.limit) ||
            this.dailyCns > (.8 * CnsDailyCalculator.dailyLimit);
    }

    /** The higher of the dive CNS and daily CNS in % */
    public get cnsWarningLevel(): number {
        return Math.max(this.cns, this.dailyCns);
    }

    /** 获取是否显示最大持续时间 */
    public get showMaxDuration(): boolean {
        return this.consumptionCalculated && this.showMaxBottomTime;
    }

    /** 获取是否显示最大底部时间 */
    public get showMaxBottomTime(): boolean {
        return this.maxTime > 0;
    }

    /** 获取是否存在错误事件（计算错误、气体不足、或任何事件为错误级别） */
    public get hasErrorEvent(): boolean {
        return this.hasErrors || this.notEnoughGas ||
            this.events.some(e => e.isError);
    }

    /** 获取是否存在警告事件（OTU/CNS超标、或任何事件为警告级别） */
    public get hasWarningEvent(): boolean {
        // TODO move csn and otu to events
        return this.otuExceeded || this.cnsExceeded ||
            this.events.some(e => e.isWarning);
    }

    /** 获取潜水是否以水面结束（最后一个路点深度为0） */
    public get endsOnSurface(): boolean {
        const wayPoints = this.wayPoints;
        const count = wayPoints.length;
        return count > 0 && wayPoints[count - 1].endDepthMeters === 0;
    }

    /** 标记潜水计算开始，初始化所有计算状态 */
    /** Marks dive calculation in progress, after 500 ms the not yet calculated parts are emptied */
    public start(): void {
        this.profileCalculation.start();
        this.consumptionCalculation.start();
        this.diveInfoCalculation.start();
        this._calculationFailed.set(false);

        // 延迟500ms后显示"仍在运行"状态，避免闪烁
        setTimeout(() => {
            this.showStillRunning();
        }, 500);
    }

    /** 标记计算失败，清空所有数据，设置失败标志 */
    public endFailed(): void {
        this.profileCalculation.finished();
        this.consumptionCalculation.finished();
        this.diveInfoCalculation.finished();
        this._profileState.set(emptyProfile());
        this._diveInfoState.set(emptyDiveInfo());
        this._consumptionState.set(emptyConsumption());
        this._calculationFailed.set(true);
    }

    /**
     * 更新潜水剖面数据
     * @param wayPoints 潜水路点列表
     * @param finalTissues 潜水结束时的组织载荷状态
     */
    public updateProfile(wayPoints: WayPoint[], finalTissues: LoadedTissues, profile: Segment[]): void {
        this._profileState.set({ wayPoints, finalTissues, profile });
        this.profileCalculation.finished();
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
        events: BoundEvent[],
        dailyCns: number,
        cnsExposures: CnsExposure[],
        algorithmEvents: Event[],
        tissues: Float64Array = new Float64Array(0)): void {
        this._diveInfoState.set({
            noDecoTime,
            notEnoughTime,
            planDuration,
            averageDepth,
            surfaceGradient,
            offgasingStartTime,
            offgasingStartDepth,
            otu,
            cns,
            dailyCns,
            cnsExposures,
            highestDensity,
            ceilings,
            maxCeiling: _(ceilings).maxBy(c => c.depth),
            tissueOverPressures,
            events,
            algorithmEvents,
            tissues
        });
        this.diveInfoCalculation.finished();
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
        emergencyAscent: WayPoint[],
        consumedGases: ConsumedGas[] = []): void {
        this._consumptionState.set({
            maxTime,
            timeToSurface,
            emergencyAscentStart,
            emergencyAscent,
            turnPressure,
            turnTime,
            needsReturn,
            notEnoughGas,
            consumedGases
        });
        this.consumptionCalculation.finished();
    }

    /**
     * 如果对应计算仍在运行，清空其数据并标记为"仍在计算中"
     * 用于在计算过程中显示中间状态
     */
    private showStillRunning(): void {
        if(this.profileCalculation.running) {
            this._profileState.set(emptyProfile());
        }

        if(this.diveInfoCalculation.running) {
            this._diveInfoState.set(emptyDiveInfo());
        }

        if(this.consumptionCalculation.running) {
            this._consumptionState.set(emptyConsumption());
        }

        this.profileCalculation.stillRunning();
        this.consumptionCalculation.stillRunning();
        this.diveInfoCalculation.stillRunning();
    }
}