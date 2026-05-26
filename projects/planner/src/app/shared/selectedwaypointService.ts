import { EventEmitter, Injectable, Input, Output } from '@angular/core';
import { DiveSchedules } from './dive.schedules';
import { DateFormats } from './formaters';
import { WayPoint } from './wayPoint';

/**
 * 选中路点服务 - 负责管理潜水计划中当前选中的路点(waypoint)
 *
 * 该服务维护一个选中路点的状态，并通过 EventEmitter 向上层组件通知选中状态的变化。
 * 支持两种设置方式：通过时间戳自动查找对应路点，或直接传入路点对象。
 */
@Injectable()
export class SelectedWaypoint {
    // 选中路点变化时向外发射的事件，接收方可订阅此事件获取最新的选中状态
    @Output() public selectedChanged = new EventEmitter<WayPoint | undefined>();

    // 记录上一次选中的路点，用于取消之前路点的选中状态
    private lastSelected: WayPoint | undefined;

    constructor(private schedules: DiveSchedules) {}

    /**
     * 通过时间戳设置选中的路点
     *
     * @param newValue - ISO 格式的时间戳字符串
     *
     * 该 setter 会根据传入的时间戳，在当前潜水的所有路点中查找
     * 第一个满足条件(时间点落在路点时间段内)的路点作为选中项。
     * 如果 newValue 为空或找不到对应的路点，则清除选中状态。
     */
    @Input()
    public set selectedTimeStamp(newValue: string) {
        let found: WayPoint | undefined;
        if (newValue) {
            // 将 ISO 时间戳转换为秒数，便于与路点时间进行比较
            const newTimeStamp = DateFormats.secondsFromDate(newValue);
            const dive = this.schedules.selected.diveResult;
            // 在当前潜水计划的路点列表中查找匹配时间戳的路点
            found = dive.wayPoints.find(p => p.fits(newTimeStamp));
        }

        // 将找到的路点设置为选中状态(内部会触发 selectedChanged 事件)
        this.selected = found;
    }

    /**
     * 直接设置选中的路点对象
     *
     * @param point - 要选中的路点对象，undefined 表示清除选中状态
     *
     * 该 setter 负责：
     * 1. 取消上一次选中路点的选中状态(视觉反馈)
     * 2. 更新当前选中路点的选中状态
     * 3. 发射 selectedChanged 事件通知订阅者
     */
    @Input()
    public set selected(point: WayPoint | undefined) {
        // 如果存在上一次选中的路点，取消其选中状态
        if (this.lastSelected) {
            this.lastSelected.selected = false;
        }

        // 更新 lastSelected 为新的路点
        this.lastSelected = point;

        // 如果新的路点存在，设置其为选中状态(用于视觉高亮等)
        if (point) {
            if (this.lastSelected) {
                this.lastSelected.selected = true;
            }
        }

        // 通知订阅者选中状态已变更
        this.selectedChanged.emit(this.lastSelected);
    }
}
