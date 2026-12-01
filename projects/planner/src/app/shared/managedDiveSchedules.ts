import { Injectable } from '@angular/core';
import { PreferencesStore } from './preferencesStore';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { DelayedScheduleService } from './delayedSchedule.service';
import { SubViewStorage } from './subViewStorage';

@Injectable()
export class ManagedDiveSchedules {
    constructor(
        private schedules: DiveSchedules,
        private preferences: PreferencesStore,
        private schedule: DelayedScheduleService,
        private viewStore: SubViewStorage
    ) {
        this.preferences.ensureDefault();
        // consider speedup start by storing calculated final tissues to prevent calculation of all dives
        // 考虑通过存储计算后的最终组织腔室来加速启动，避免计算所有潜水
        this.loadAll();
    }

    /** 返回当前管理的潜水日程数量 */
    public get length(): number {
        return this.schedules.length;
    }

    /** 判断是否没有任何潜水日程 */
    public get empty(): boolean {
        return this.schedules.empty;
    }

    /** 返回所有潜水日程的数组 */
    public get dives(): DiveSchedule[] {
        return this.schedules.dives;
    }

    /** 返回当前选中潜水日程的索引 */
    public get selectedIndex(): number {
        return this.schedules.selected.index;
    }

    /** 返回当前选中的潜水日程对象 */
    public get selected(): DiveSchedule {
        return this.schedules.selected;
    }

    /**
     * 克隆当前选中的潜水日程，创建一个新的副本并设为选中状态
     * 从选中日程复制偏好设置到新日程，并保存偏好
     */
    public cloneSelected(): void {
        this.cloneSelectedAndModify(() => {});
    }

    public cloneSelectedDeeper(): void {
        this.cloneSelectedAndModify(added => added.depths.extendDeepestDepth());
    }

    public cloneSelectedLonger(): void {
        this.cloneSelectedAndModify(added => added.depths.extendDeepestDuration());
    }

    public cloneSelectedDeeperAndLonger(): void {
        this.cloneSelectedAndModify(added => added.depths.extendDeepestDepthAndDuration());
    }

    /**
     * 添加一个新的潜水日程，并将其设为当前选中
     * 新日程会加载默认设置
     */
    public add(): void {
        const added = this.schedules.add();
        this.loadDefaultTo(added);
    }

    /**
     * 删除指定的潜水日程，并保存偏好设置
     * @param dive 要删除的潜水日程
     */
    public remove(dive: DiveSchedule): void {
        this.schedules.remove(dive);
        this.preferences.save();
    }

    /**
     * 重新加载默认设置到当前选中的潜水日程
     */
    public loadDefaults(): void {
        const current = this.schedules.selected;
        this.loadDefaultTo(current);
    }

    /**
     * 将当前潜水日程的设置保存为新的默认设置
     */
    public saveDefaults(): void {
        this.preferences.saveDefault();
    }

    /**
     * 加载所有数据：偏好设置和所有潜水日程
     * 启动延迟调度服务
     */
    public loadAll(){
        this.preferences.load();
        // we dont need to load the selected dive, since it is loaded by preferences
        // 不需要显式加载选中的潜水，因为它已经在偏好加载时完成了
        this.schedule.startScheduling();
    }

    /**
     * 切换到指定索引的潜水日程
     * @param newIndex 新的日程索引
     */
    public select(newIndex: number): void {
        // order matters, since first update main view and second enforces save preferences
        // 顺序很重要：先更新主视图，再保存偏好设置
        this.viewStore.setSelectedDive(newIndex);
        this.schedules.setSelectedIndex(newIndex);
    }

    /** Creates new dive as copy of the selected one and applies the modification only to the new dive. */
    private cloneSelectedAndModify(modify: (added: DiveSchedule) => void): void {
        const toLoadFrom = this.schedules.selected;
        const added = this.schedules.add();
        this.preferences.loadFrom(toLoadFrom, added);
        modify(added);
        this.preferences.save();
    }

    /**
     * 加载默认设置到指定的潜水日程，并保存偏好
     * @param dive 目标潜水日程
     */
    private loadDefaultTo(dive: DiveSchedule) {
        this.preferences.loadDefault(dive);
        this.preferences.save();
    }
}