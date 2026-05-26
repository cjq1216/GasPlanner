import { Injectable } from '@angular/core';
import { DiveResults } from './diveresults';
import { DiveSchedules } from './dive.schedules';
import { WayPoint, SwimAction } from './wayPoint';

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

    constructor(private schedules: DiveSchedules) { }

    /**
     * 获取当前过滤模式
     * @returns true=仅停留点模式，false=完整模式
     */
    public get stopsOnly(): boolean {
        return this._stopsOnly;
    }

    /**
     * 获取当前潜水的总时长
     * 委托调用 DiveResults.totalDuration
     */
    public get totalDuration(): number {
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
     * 获取航点列表
     *
     * 根据当前过滤模式返回不同的航点子集：
     * - 完整模式：返回所有航点
     * - 仅停留点模式：返回用户定义的起点、上升至水面终点，
     *   以及所有悬停(switch)航点和切换(switch)航点（即减压停留点）
     *
     * 过滤逻辑：
     * 1. index < startAscentIndex：用户定义的所有航点（下潜阶段）
     * 2. index === length - 1：上升至水面终点
     * 3. swimAction 为悬停或切换动作：所有减压停留点
     */
    public get wayPoints(): WayPoint[] {
        const allWayPoints = this.dive.wayPoints;

        // 非过滤模式，直接返回全部航点
        if(!this.stopsOnly) {
            return allWayPoints;
        }

        const depths = this.schedules.selectedDepths;
        return allWayPoints.filter((item, index) =>
            index < depths.startAscentIndex ||     // 所有用户定义的航点
            index === allWayPoints.length - 1 ||   // 上升至水面终点
            (item.swimAction === SwimAction.hover || item.swimAction === SwimAction.switch)  // 悬停或切换动作的停留点
        );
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
}
