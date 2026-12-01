import { UnitConversion } from './UnitConversion';
import { OptionsService } from './options.service';
import { TanksService } from './tanks.service';
import { Injectable, signal, WritableSignal } from '@angular/core';
import { DiveResults } from './diveresults';
import { DepthsService } from './depths.service';
import { ReloadDispatcher } from './reloadDispatcher';
import {
    CircuitType, GasToxicity, LoadedTissues, Precision,
    ProfileTissues, RebreatherTanks, Time
} from 'scuba-physics';
import { TankBound } from './models';
import { CircuitNames } from './circuit-names.service';
import _ from 'lodash';
import { DateFormats } from './formaters';

/**
 * 表示一次潜水活动的完整计划，包含该次潜水的所有相关配置和计算结果。
 * 包括气瓶配置、深度规划、减压选项以及计算得出的潜水结果。
 */
export class DiveSchedule {
    // changes without selecting other dive, when a previous dive is removed
    private readonly _id = signal(0);
    private _surfaceInterval = Number.POSITIVE_INFINITY;
    private readonly _diveResult = new DiveResults();
    private readonly _optionsService: OptionsService;
    private readonly _tanks: TanksService;
    private readonly _depths: DepthsService;

    constructor(private _index: number, private units: UnitConversion, private dispatcher: ReloadDispatcher,
        private circuitNames: CircuitNames) {
        this.assignIndex(_index);
        this._tanks = new TanksService(units, dispatcher);
        this._optionsService = new OptionsService(this.units, this.dispatcher);
        this._depths = new DepthsService(this.units, this.tanksService, this._diveResult, this._optionsService, this.dispatcher);
    }

    /**
     * 获取潜水在集合中的索引位置（从0开始）。
     * 用于内部排序和访问。
     */
    public get index(): number {
        return this._index;
    }

    /**
     * 获取潜水计划的唯一标识符（从1开始）。
     * 与 index 不同，id 是对外展示的主要标识。
     */
    public get id(): number {
        return this._id();
    }

    /**
     * 判断是否是系列中的第一次潜水。
     * 用于与 isRepetitive 属性区分。
     */
    /**
     * In meaning first in collection of dives.
     * Distinguish from primary property.
     */
    public get isFirst(): boolean {
        return this.id === 1;
    }

    /**
     * 获取与前一次潜水之间在水面的休息时间（秒）。
     * 第一次潜水此值为正无穷大。
     */
    public get surfaceInterval(): number {
        return this._surfaceInterval;
    }

    /**
     * 获取水面休息时间的格式化文本表示。
     * 仅对重复潜水返回格式化时间，否则返回 null。
     */
    public get surfaceIntervalText(): string | null {
        if(!this.isRepetitive) {
            return null;
        }

        return DateFormats.formatShortTime(this.surfaceInterval);
    }

    /**
     * 判断是否是重复潜水（不是当天的第一次潜水）。
     * 通过水面间隔是否为无穷大来区分。
     * 与 isFirst 属性的区别在于：isFirst 基于 id，isRepetitive 基于水面间隔。
     */
    /**
     * It is not the first dive of the day, e.g. it is repetitive dive.
     * Distinguish from isFirst property.
     */
    public get isRepetitive(): boolean {
        return this.surfaceInterval !== Number.POSITIVE_INFINITY;
    }

    /**
     * 获取该潜水计划的气瓶服务实例。
     */
    public get tanksService(): TanksService {
        return this._tanks;
    }

    /**
     * 获取该潜水计划的计算结果存储对象。
     * 包含组织过饱和、减压停留等计算结果。
     */
    public get diveResult(): DiveResults {
        return this._diveResult;
    }

    /**
     * 获取该潜水计划的深度管理服务。
     */
    public get depths(): DepthsService {
        return this._depths;
    }

    /**
     * 获取该潜水计划的选项服务。
     * 包含气体类型、氧分压限制等配置。
     */
    public get optionsService(): OptionsService {
        return this._optionsService;
    }

    /** Templates reading it (e.g. title) are refreshed, because options track their own changes */
    public get circuit(): CircuitType {
        return this.optionsService.circuit;
    }

    /** Localized short name of the breathing circuit, e.g. "mCCR" */
    public get circuitName(): string {
        return this.circuitNames.name(this.circuit);
    }

    /**
     * Tanks breathed from the rebreather loop: diluent and oxygen for closed circuit,
     * supply tanks assigned to depth levels for pSCR. Empty for open circuit.
     */
    public get rebreatherTanks(): TankBound[] {
        const tanks = this.tanksService.tanks;

        switch (this.circuit) {
            case CircuitType.mccr:
            case CircuitType.eccr:
                return tanks.slice(0, RebreatherTanks.oxygenIndex + 1);
            case CircuitType.pscr: {
                const supply = this.depths.levels.map(l => l.tank.tank);
                return tanks.filter(t => supply.includes(t.tank));
            }
            default:
                return [];
        }
    }

    /** Rebreather tanks not used by the loop, used only during the bailout ascent. Empty for open circuit. */
    public get bailoutTanks(): TankBound[] {
        if (this.circuit === CircuitType.oc) {
            return [];
        }

        const loop = this.rebreatherTanks;
        return this.tanksService.tanks.filter(t => !loop.includes(t));
    }

    /**
     * 生成该潜水计划的显示标题。
     * 包含本地化序号、呼吸回路、深度和时长。每次读取时翻译，以反映语言或回路切换。
     */
    public get title(): string {
        const depth = Precision.round(this.depths.plannedDepth, 1);
        const depthUnits = this.units.length;
        const duration = Precision.round(this.depths.planDuration, 1);
        const number = this.circuitNames.diveNumber(this.id);
        return `${number} ${this.circuitName} ${depth} ${depthUnits}, ${duration} min`;
    }

    /**
     * 设置与前一次潜水之间的水面休息时间（秒）。
     * 第一次潜水无法设置水面间隔，会被忽略。
     * 负值输入会被忽略。
     * @param newValue 水面休息时间（秒）
     */
    /**
     * Gets or sets number of seconds diver rested at surface from previous dive.
     * For first dive it is always POSITIVE_INFINITY.
     */
    public set surfaceInterval(newValue: number) {
        if(this.isFirst || newValue < 0) {
            return;
        }

        this._surfaceInterval = newValue;
        this.dispatcher.sendDepthChanged();
    }

    /**
     * 为潜水计划分配索引和ID。
     * index 用于内部排序（从0开始），id 用于对外展示（从1开始）。
     * @param index 内部索引值
     */
    public assignIndex(index: number): void {
        this._index = index;
        this._id.set(index + 1);
    }

    /**
     * 应用 Nitrox（高氧）气体配置。
     * 设置气瓶的氧分率和最大允许氧分压。
     * @param fO2 氧分率（0-1 之间的小数，如 0.32 表示 32% 氧）
     * @param pO2 最大允许氧分压（通常为 1.4 或 1.6 ATA）
     */
    public applyNitrox(fO2: number, pO2: number): void {
        this.tanksService.firstTank.o2 = fO2;
        this.optionsService.diverOptions.maxPpO2 = pO2;
    }

    /**
     * 将该潜水计划重置为简单模式。
     * 简单模式使用默认配置，不启用高级功能如多气瓶切换。
     */
    public setSimple(): void {
        this.optionsService.resetToSimple();
        this.tanksService.resetToSimple();
        this.depths.setSimple();
    }

    /**
     * 应用主要（首次）潜水的水面间隔设置。
     * 将水面间隔设为正无穷大，表示这是一天中的第一次潜水。
     */
    public applyPrimarySurfaceInterval(): void {
        this.surfaceInterval = Number.POSITIVE_INFINITY;
    }

    /**
     * 应用一小时水面间隔。
     * 通常用于重复潜水前的标准休息时间。
     */
    public applyOneHourSurfaceInterval(): void {
        this.surfaceInterval = Time.oneHour;
    }

    /**
     * 应用30分钟水面间隔。
     * 适用于较短的休息间隔。
     */
    public apply30MinutesSurfaceInterval(): void {
        this.surfaceInterval = Time.oneMinute * 30;
    }

    /**
     * 应用两小时水面间隔。
     * 适用于较长的休息间隔。
     */
    public apply2HourSurfaceInterval(): void {
        this.surfaceInterval = Time.oneHour * 2;
    }
}

/**
 * 管理多个潜水计划的集合，提供添加、删除、选择等操作。
 * 维护当前选中的潜水计划，并处理潜水计划之间的状态同步。
 */
@Injectable()
export class DiveSchedules {
    // dives are added, removed and selected by other components than the ones showing them
    private readonly _dives: WritableSignal<DiveSchedule[]>;
    private readonly _selected: WritableSignal<DiveSchedule>;

    constructor(private units: UnitConversion, private dispatcher: ReloadDispatcher, private circuitNames: CircuitNames) {
        const first = new DiveSchedule(0, this.units, this.dispatcher, this.circuitNames);
        this._dives = signal([first]);
        this._selected = signal(first);
    }

    /**
     * 获取所有潜水计划的副本。
     * 返回新数组以防止外部直接修改内部集合。
     */
    public get dives(): DiveSchedule[] {
        return this._dives().slice();
    }

    /**
     * 获取当前选中的潜水计划。
     */
    public get selected(): DiveSchedule {
        return this._selected();
    }

    /**
     * 获取潜水计划的数量。
     */
    public get length(): number {
        return this._dives().length;
    }

    /**
     * 判断是否没有有效的潜水计划（只有空的第一潜水）。
     * 用于判断是否可以清空或删除。
     */
    public get empty(): boolean {
        return this.length <= 1;
    }

    /**
     * 获取当前选中潜水的气瓶服务。
     */
    public get selectedTanks(): TanksService {
        return this.selected.tanksService;
    }

    /**
     * 获取当前选中潜水的计算结果。
     */
    public get selectedResult(): DiveResults {
        return this.selected.diveResult;
    }

    /**
     * 获取当前选中潜水的深度服务。
     */
    public get selectedDepths(): DepthsService {
        return this.selected.depths;
    }

    /**
     * 获取当前选中潜水的选项服务。
     */
    public get selectedOptions(): OptionsService {
        return this.selected.optionsService;
    }

    /**
     * 获取当前选中潜水的气体毒性信息。
     */
    public get selectedToxicity(): GasToxicity {
        return this.selected.optionsService.toxicity;
    }

    /**
     * 设置当前选中的潜水计划。
     * 会触发选择变更事件通知。
     * @param newValue 要选中的潜水计划
     */
    public set selected(newValue: DiveSchedule) {
        if (this._dives().includes(newValue)) {
            this._selected.set(newValue);
            this.dispatcher.sendSelectedChanged(newValue.id);
        }
    }

    /**
     * 根据索引设置选中的潜水计划。
     * 索引超出范围时操作被忽略。
     * 注意：这里使用 index（从0开始），但内部转换时考虑使用 id。
     * @param newIndex 新的选中索引（从0开始）
     */
    // consider unify usage by id or by diveId
    public setSelectedIndex(newIndex: number): void {
        if(newIndex >= 0 && newIndex < this.length) {
            this.selected = this._dives()[newIndex];
        }
    }

    /**
     * 添加一个新的潜水计划。
     * 新潜水被设为当前选中的潜水。
     * @returns 新创建的潜水计划实例
     */
    public add(): DiveSchedule {
        const newDive = this.createDiveSchedule();
        this._dives.set([...this._dives(), newDive]);
        this._selected.set(newDive);
        return newDive;
    }

    /**
     * 从集合中移除指定的潜水计划。
     * 移除后会重新编号剩余潜水，并选择前一个潜水。
     * 如果只剩一个潜水则无法移除。
     * @param dive 要移除的潜水计划
     */
    public remove(dive: DiveSchedule): void {
        if (!this.empty) {
            this._dives.set(this._dives().filter(g => g !== dive));
            this.renumber();
            this.selectPreviousDive(dive);
            this.dispatcher.sendDepthChanged();
        }
    }

    /**
     * 清空所有潜水计划，仅保留第一个（空潜水）。
     * 确保集合中始终至少有一个潜水计划。
     */
    public clear(): void {
        // there should always be at least one dive
        this._dives.set(this._dives().slice(0, 1));
    }

    /**
     * 将所有潜水计划设置为简单模式。
     * 由于视图切换是全局的，需要同时切换所有潜水。
     */
    /**
     * Since the View switch is global, we need to switch all dives.
     */
    public setSimple(): void {
        this._dives().forEach((dive) => {
            dive.setSimple();
        });

        this.dispatcher.sendSetSimple();
    }

    /**
     * 验证给定的潜水ID是否有效。
     * 潜水ID总是按顺序排列的。
     * @param diveId 要验证的潜水ID
     * @returns 如果ID有效返回true，否则返回false
     */
    public validId(diveId: number): boolean {
        // the dives are always ordered by Id
        const maxDiveId = this._dives()[this.length - 1].id;
        return maxDiveId >= diveId && diveId > 0;
    }

    /**
     * 根据潜水ID查找对应的潜水计划。
     * @param diveId 潜水ID（从1开始）
     * @returns 找到的潜水计划，如果未找到则返回 undefined
     */
    public byId(diveId: number): DiveSchedule | undefined {
        return _(this.dives)
            .filter(d => d.id === diveId)
            .first();
    }

    /** Results of the previous dive, only if the dive is repetitive, otherwise undefined. */
    public previousDiveResult(diveId: number): DiveResults | undefined {
        const previousDive = this.byId(diveId - 1);
        const dive = this.byId(diveId);

        if(previousDive && dive && dive.isRepetitive) {
            return previousDive.diveResult;
        }

        return undefined;
    }

    /**
     * 获取指定潜水的前一次潜水的组织过饱和状态。
     * 用于计算重复潜水的减压需求。
     * - 如果是重复潜水，返回前一次潜水的最终组织状态
     * - 如果是新潜水，根据当前潜水高度创建新的表面组织状态
     * - 异常情况下返回海平面高度的默认组织状态
     * @param diveId 目标潜水的ID
     * @returns 前一次潜水的组织过饱和数据
     */
    public previousDiveTissues(diveId: number): LoadedTissues {
        const previousResult = this.previousDiveResult(diveId);

        if(previousResult) {
            return previousResult.finalTissues;
        }

        const dive = this.byId(diveId);

        if(dive) {
            // not the UI units, the tissues need altitude in meters
            const altitude = dive.optionsService.getOptions().altitude;
            return ProfileTissues.createAtSurface(altitude);
        }

        // Should never happen, but let us recover at sea level.
        return ProfileTissues.createAtSurface(0);
    }

    /**
     * 标记指定潜水及其后续所有重复潜水已开始。
     * 通知各潜水计划的 diveResult 开始计时和计算。
     * @param diveId 起始潜水ID
     */
    /** Marks all following repetitive dives as started */
    public markStart(diveId: number): void {
        this.processOnFollowingRepetitiveDives(diveId, (dive) => dive.diveResult.start());
    }

    /**
     * 对指定潜水及其后续所有重复潜水执行指定操作。
     * 遍历从给定潜水开始的所有连续重复潜水，对每个潜水执行 action。
     * 如果给定的潜水ID无效，则不执行任何操作。
     * @param diveId 起始潜水ID
     * @param action 要对每个潜水执行的操作函数
     */
    private processOnFollowingRepetitiveDives(diveId: number, action: (dive: DiveSchedule) => void): void {
        const dive = this.byId(diveId);

        if(!dive) {
            return;
        }

        action(dive);

        for (let index = dive.index + 1; index < this.length; index++) {
            const currentDive = this._dives()[index];
            if(!currentDive.isRepetitive) {
                return;
            }

            action(currentDive);
        }
    }

    /**
     * 创建新的潜水计划实例。
     * 使用当前集合的长度作为新潜水的索引。
     * @returns 新创建的 DiveSchedule 实例
     */
    private createDiveSchedule(): DiveSchedule {
        return new DiveSchedule(this.length, this.units, this.dispatcher, this.circuitNames);
    }

    /**
     * 重新为所有潜水计划分配索引和ID。
     * 在删除潜水后调用，确保索引连续。
     */
    private renumber(): void {
        this._dives().forEach((dive, index) => {
            dive.assignIndex(index);
        });
    }

    /**
     * 在删除潜水后选择前一个潜水作为当前选中项。
     * 如果删除的是第一个潜水，选择第一个；否则选择前一个。
     * @param dive 被删除的潜水（此时已从集合中移除）
     */
    private selectPreviousDive(dive: DiveSchedule): void {
        // to be independent on the collection, dive already removed
        const currentIndex = dive.id - 1;
        const newIndex = currentIndex > 0 ? currentIndex - 1 : 0;
        this._selected.set(this._dives()[newIndex]);
    }
}