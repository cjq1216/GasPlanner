import { Injectable } from '@angular/core';
import {
    BreathingModelFactory, CircuitType, ClosedCircuitBreathing, DepthConverterFactory
} from 'scuba-physics';
import { DiveResults } from './diveresults';
import { DiveSchedules } from './dive.schedules';
import { WayPoint, SwimAction } from './wayPoint';
import { ViewSwitchService } from './viewSwitchService';

/**
 * StopsFilter - 潜水停留点过滤器服务
 *
 * 用于在潜水规划界面中切换显示模式：
 * - 完整模式：显示所有航点（包括下潜、巡航、上升等）
 * - 仅停留点模式：仅显示减压停留点和关键航点
 */
@Injectable()
export class StopsFilter {
    // 是否仅显示停留点模式，默认false（显示全部航点）
    public _stopsOnly = false;

    constructor(private schedules: DiveSchedules, private viewSwitch: ViewSwitchService) { }

    /**
     * 获取当前过滤模式
     * @returns true=仅停留点模式，false=完整模式
     */
    public get stopsOnly(): boolean {
        return this._stopsOnly;
    }

    /** Only rebreather dives have the bailout profile */
    public get isRebreather(): boolean {
        return this.schedules.selected.circuit !== CircuitType.oc;
    }

    public get showBailout(): boolean {
        return this.isRebreather && this.viewSwitch.showBailoutProfile;
    }

    /**
     * 获取当前显示的潜水或应急剖面的总时长
     */
    public get totalDuration(): number {
        if (this.showBailout) {
            const bailout = this.bailoutWayPoints;
            return bailout.length > 0 ? bailout[bailout.length - 1].endTime : 0;
        }

        return this.dive.totalDuration;
    }

    /**
     * 检查潜水剖面图是否已计算完成
     * 用于判断数据是否就绪可显示
     */
    public get profileCalculated(): boolean {
        return this.dive.profileCalculated;
    }

    /**
     * 获取当前显示的潜水或应急剖面的航点列表
     *
     * 根据当前过滤模式返回不同的航点子集：
     * - 完整模式：返回所有航点
     * - 仅停留点模式：返回用户定义的起点、上升至水面终点，
     *   以及所有悬停(hover)航点和切换(switch)航点（即减压停留点）
     *
     * 过滤逻辑：
     * 1. index < startAscentIndex：用户定义的所有航点（下潜阶段）
     * 2. index === length - 1：上升至水面终点
     * 3. swimAction 为悬停或切换动作：所有减压停留点
     */
    public get wayPoints(): WayPoint[] {
        const allWayPoints = this.showBailout ? this.bailoutWayPoints : this.dive.wayPoints;

        // 非过滤模式，直接返回全部航点
        if(!this.stopsOnly) {
            return allWayPoints;
        }

        const depths = this.schedules.selectedDepths;
        return allWayPoints.filter((item, index) =>
            index < depths.startAscentIndex || // 所有用户定义的航点
            index === allWayPoints.length - 1 || // 上升至水面终点
            (item.swimAction === SwimAction.hover || item.swimAction === SwimAction.switch) // 悬停或切换动作的停留点
        );
    }

    private get breathing(): ClosedCircuitBreathing | undefined {
        const options = this.schedules.selectedOptions;
        const depthConverter = new DepthConverterFactory(options.getOptions()).create();
        const breathing = BreathingModelFactory.create(options.getOptions(), options.getDiver().rmv, [], depthConverter);
        return breathing instanceof ClosedCircuitBreathing ? breathing : undefined;
    }

    /** Dive profile till the ascent start continued by the emergency ascent breathed from bailout tanks */
    private get bailoutWayPoints(): WayPoint[] {
        const ascentStart = this.dive.emergencyAscentStart;
        const planned = this.dive.wayPoints.filter(w => w.endTime <= ascentStart);
        return planned.concat(this.dive.emergencyAscent);
    }

    /**
     * 获取当前选中的潜水结果
     * 从 DiveSchedules 服务中获取用户当前选择的潜水计划结果
     */
    private get dive(): DiveResults {
        return this.schedules.selectedResult;
    }

    /**
     * 切换过滤模式
     * 在完整模式和仅停留点模式之间切换
     */
    public switchFilter(): void {
        this._stopsOnly = !this._stopsOnly;
    }

    /**
     * Setpoint held by closed circuit rebreathers at end of the waypoint.
     * Undefined for other circuits and for the bailout ascent breathed as open circuit.
     */
    public setpoint(point: WayPoint): number | undefined {
        const breathing = this.breathing;
        if (!breathing) {
            return undefined;
        }

        if (this.showBailout && point.startTime >= this.dive.emergencyAscentStart) {
            return undefined;
        }

        const isAscent = point.startTime >= this.schedules.selectedDepths.startAscentTime;
        return breathing.setpoint(point.endDepthMeters, isAscent);
    }
}
