import { Injectable, signal } from '@angular/core';
import { Level, TankBound } from './models';
import { Plan } from './plan.service';
import { UnitConversion } from './UnitConversion';
import { TanksService } from './tanks.service';
import { Streamed } from './streamed';
import { takeUntil } from 'rxjs';
import { OptionsService } from './options.service';
import {
    Tank, Segment, GasNames, Precision, GasToxicity, Time
} from 'scuba-physics';
import { DiveResults } from './diveresults';
import { ReloadDispatcher } from './reloadDispatcher';

/**
 * 深度服务 - 管理和维护潜水计划的深度层级
 * 负责处理潜水段、深度计算、气体分配以及与 UI 的数据同步
 */
@Injectable()
export class DepthsService extends Streamed {
    /** in seconds */
    private static readonly extendDuration = Time.toSeconds(5);
    /** 当前潜水计划的层级列表 */
    private _levels: Level[] = [];
    private readonly _version = signal(0);
    /** 潜水计划核心对象 */
    private plan = new Plan();

    constructor(
        private units: UnitConversion,
        private tanksService: TanksService,
        private dive: DiveResults,
        private optionsService: OptionsService,
        private dispatcher: ReloadDispatcher) {
        super();

        // this enforces to initialize the levels, needs to be called after subscribe to plan
        // 确保层级被初始化，需要在订阅 plan 后调用
        // 如果计划深度为 0，初始化为默认最小深度（30m 或 100ft）
        if(this.plan.maxDepth === 0) {
            let requiredDepth = this.units.defaults.stopsDistance * 10; // 30 m or 100 ft
            requiredDepth = this.units.toMeters(requiredDepth);
            const options = this.optionsService.getOptions();
            this.plan.setSimple(requiredDepth, 12,  this.firstTank, options);
        }

        // 监听气瓶移除事件，当气瓶被删除时重置相关段
        this.dispatcher.tankRemoved$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((removed: Tank) => this.tankRemoved(removed));

        this.updateLevels();
    }

    /**
     * 获取当前潜水计划的层级列表
     * 每个 Level 包含深度、气瓶、段时间等详细信息
     */
    public get levels(): Level[] {
        this._version();
        return this._levels;
    }

    /**
     * 获取原始计划段列表
     * 用于底层计划操作和外部数据交换
     */
    public get segments(): Segment[] {
        return this.trackedPlan.segments;
    }

    /**
     * 计算当前最大深度下的最佳高氧混合气
     * 基于氧分压限制自动计算最安全且氧含量最高的混合气
     * @returns 高氧混合气名称（如 "Air", "EAN32", "EAN36" 等）
     */
    public get bestNitroxMix(): string {
        const o2 = this.toxicity.bestNitroxMix(this.trackedPlan.maxDepth) / 100;
        return GasNames.nameFor(o2);
    }

    /**
     * 获取计划深度（转换为用户首选单位）
     * @returns 用户单位下的深度值
     */
    public get plannedDepth(): number {
        return this.units.fromMeters(this.plannedDepthMeters);
    }

    /**
     * 获取计划深度（米为单位）
     * 内部计算使用的标准单位
     */
    public get plannedDepthMeters(): number {
        return this.trackedPlan.maxDepth;
    }

    /** 获取计划总时长（分钟）*/
    /** in minutes */
    public get planDuration(): number {
        return this.trackedPlan.duration;
    }

    /**
     * 判断是否有足够时间完成减压停留
     * 当免减压时间不足时为 true
     */
    public get notEnoughTime(): boolean {
        return this.trackedPlan.notEnoughTime;
    }

    /**
     * 获取开始上升的时间点（分钟）
     * 指示从水面下潜到开始上升的总时间
     */
    public get startAscentTime(): number {
        return this.trackedPlan.startAscentTime;
    }

    /**
     * 判断是否需要返回（超出计划范围）
     * 当潜水计划超出安全限制时为 true
     */
    public get needsReturn(): boolean {
        return this.trackedPlan.needsReturn;
    }

    /**
     * 获取开始上升的段索引
     * 用于确定减压计算从哪个段开始
     */
    public get startAscentIndex(): number {
        return this.trackedPlan.startAscentIndex;
    }

    /**
     * 判断计划是否包含最小段数
     * 用于验证计划是否有效
     */
    public get minimumSegments(): boolean {
        return this.trackedPlan.minimumSegments;
    }

    /** Read each time, plan is edited in place, the version tracks that */
    private get trackedPlan(): Plan {
        this._version();
        return this.plan;
    }

    /**
     * 获取第一个气瓶
     * 主要用于单气瓶潜水或计划初始化
     */
    private get firstTank(): Tank {
        return this.tanksService.firstTank.algorithmTank;
    }

    /** Read from the options each time to track their changes */
    private get toxicity(): GasToxicity {
        return this.optionsService.toxicity;
    }

    /** in meters */
    private get extendDepthMeters(): number {
        return this.units.toMeters(this.units.defaults.extendDepth);
    }

    /**
     * 设置计划深度（用户输入值，会转换为米）
     * 同时更新所有相关段并通知 UI 更新
     * @param newValue 用户单位下的新深度值
     */
    public set plannedDepth(newValue: number) {
        const depth = this.units.toMeters(newValue);
        this.assignDepth(depth);
        this.levelChanged();
    }

    /**
     * 设置计划时长（分钟）
     * 根据新的时长重新计算气体消耗和减压分布
     * @param newValue 计划总时长（分钟）
     */
    public set planDuration(newValue: number) {
        this.plan.assignDuration(newValue, this.firstTank, this.optionsService.getOptions());
        this.updateLevels();
        this.apply();
    }

    /**
     * 添加一个新的下潜段
     * 使用最后一个段的气瓶继续添加，用于扩展潜水计划
     */
    public addSegment(): void {
        this.addSegmentToPlan();
        this.updateLevels();
        this.levelChanged();
    }

    /**
     * 移除指定的层级及其对应的段
     * 从计划中删除该深度段并更新显示
     * @param level 要移除的层级对象
     */
    public removeSegment(level: Level): void {
        this.plan.removeSegment(level.segment);
        this.updateLevels();
        this.levelChanged();
    }

    /**
     * 应用最大允许时长
     * 将计划时长设置为潜水员允许的最长时间
     */
    public applyMaxDuration(): void {
        this.planDuration = this.dive.maxTime;
    }

    /**
     * 应用免减压时长
     * 将计划时长设置为当前深度下的免减压极限时间
     */
    public applyNdlDuration(): void {
        this.planDuration = this.dive.noDecoTime;
    }

    /**
     * 应用最大安全深度
     * 基于当前气瓶的氧分压限制，计算并设置最大允许深度
     * 深度值会四舍五入到最接近的 0.1 单位
     */
    public applyMaxDepth(): void {
        let maxDepth = this.toxicity.maxDepth(this.firstTank);
        let maxUnit = this.units.fromMeters(maxDepth);
        maxUnit = Precision.floor(maxUnit, 1);
        maxDepth = this.units.toMeters(maxUnit);
        this.assignDepth(maxDepth);
        this.levelChanged();
    }

    /** Adds 5 m (15 ft) to the deepest segment */
    public extendDeepestDepth(): void {
        this.extendDeepest(this.extendDepthMeters, 0);
    }

    /** Adds 5 minutes to the deepest segment */
    public extendDeepestDuration(): void {
        this.extendDeepest(0, DepthsService.extendDuration);
    }

    /** Adds 5 m (15 ft) and 5 minutes to the deepest segment */
    public extendDeepestDepthAndDuration(): void {
        this.extendDeepest(this.extendDepthMeters, DepthsService.extendDuration);
    }

    /**
     * 层级变更后的回调处理
     * 修复深度顺序并通知系统应用已变更
     */
    public levelChanged(): void {
        this.plan.fixDepths();
        this.apply();
    }

    /**
     * 为指定层级分配气瓶
     * 允许用户切换不同气瓶用于不同的深度段
     * @param level 目标层级
     * @param tank 分配的气瓶
     */
    public assignTank(level: Level, tank: TankBound): void {
        level.tank = tank;
        this.apply();
    }

    /**
     * 从外部加载段数据
     * 用于导入或复制其他潜水计划
     * @param other 要加载的段数组
     */
    public loadFrom(other: Segment[]): void {
        this.plan.loadFrom(other);
        this.depthsReloaded();
    }

    /**
     * 设置简单计划模式
     * 不发送事件，因为需要统一处理所有潜水的变化
     * 用于初始化或重置计划为标准配置
     */
    /** does not send any vent since it needs to be handled for all dives at once */
    public setSimple(): void {
        this.plan.setSimple(this.plan.maxDepth, this.plan.duration, this.firstTank, this.optionsService.getOptions());
        this.updateLevels();
    }

    /**
     * 修复计划中的深度问题
     * 确保深度顺序正确，处理可能的深度冲突
     */
    public fixDepths(): void {
        this.plan.fixDepths();
        this.changed();
    }

    /**
     * 分配新深度并更新计划
     * 将深度变更应用到所有相关计算
     * @param newDepth 新的深度值（米）
     */
    private assignDepth(newDepth: number): void {
        const options = this.optionsService.getOptions();
        this.plan.assignDepth(newDepth, this.firstTank, options);
        this.updateLevels();
    }

    private extendDeepest(depthDelta: number, durationDelta: number): void {
        this.plan.extendDeepest(depthDelta, durationDelta);
        this.depthsReloaded();
    }

    /**
     * 向计划添加新段
     * 使用上一个段的气瓶继续，保持气体连续性
     */
    private addSegmentToPlan(): void {
        const segments = this.plan.segments;
        const lastUsedTank = segments[segments.length - 1].tank;
        const tank = lastUsedTank as Tank;
        this.plan.addSegment(tank);
    }

    /**
     * 应用变更并通知系统
     * 发送深度变更事件，触发 UI 更新
     */
    private apply(): void {
        this.changed();
        this.dispatcher.sendDepthChanged();
    }

    /**
     * 处理气瓶移除事件
     * 当气瓶被删除时，重置使用该气瓶的所有段
     * @param removed 被移除的气瓶
     */
    private tankRemoved(removed: Tank): void {
        this.changed();
        this.plan.resetSegments(removed, this.firstTank);
        this.dispatcher.sendDepthChanged();
    }

    /**
     * 更新层级列表
     * 将计划的段数据转换为 UI 使用的 Level 对象
     * 包含单位转换和气瓶绑定
     */
    private updateLevels(): void {
        const segments: Segment[] = this.plan.segments;
        const converted: Level[] = [];
        segments.forEach(segment => {
            const tank = segment.tank as Tank;
            const boundTank = this.tanksService.firstBy(tank) as TankBound;
            const level = new Level(this.units, segment, boundTank);
            converted.push(level);
        });

        this._levels = converted;
        this.changed();
    }

    private changed(): void {
        this._version.update(v => v + 1);
    }

    /**
     * 深度数据重新加载完成
     * 更新层级并通知系统重新加载完成
     */
    private depthsReloaded(): void {
        this.updateLevels();
        this.dispatcher.sendDepthsReloaded(this);
    }
}
