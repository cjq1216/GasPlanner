import { Injectable } from '@angular/core';
import { UnitConversion } from './UnitConversion';
import { Segment } from 'scuba-physics';
import { WayPoint } from './wayPoint';

@Injectable()
export class WayPointsService {
    constructor(private units: UnitConversion){}

    /**
     * 从潜水段(segments)计算路径点数组
     * @param profile 潜水段数组，包含下潜、上升、停留等所有阶段
     * @param startOffset 起始偏移时间(秒)，用于处理开始前的等待时间
     * @returns 路径点数组，包含深度、时间、气体等信息
     */
    public calculateWayPoints(profile: Segment[], startOffset: number = 0): WayPoint[] {
        const wayPoints = [];

        // 空数组直接返回空结果
        if(profile.length === 0) {
            return [];
        }

        // 第一个段是下潜阶段，作为起始路径点
        const descent = profile[0];
        let lastWayPoint = WayPoint.fromSegment(this.units, descent, startOffset);
        let lastSegment = descent;
        wayPoints.push(lastWayPoint);

        // 跳过下潜阶段，遍历其余各段并逐个计算路径点
        const exceptDescend = profile.slice(1);

        exceptDescend.forEach((segment) => {
            // 将每个段转换为路径点，继承上一个点的层级并计算新的位置
            const waypoint = this.toWayPoint(segment, lastWayPoint, lastSegment);
            lastWayPoint = waypoint;
            lastSegment = segment;
            wayPoints.push(waypoint);
        });

        return wayPoints;
    }

    /**
     * 将单个潜水段转换为路径点
     * 基于上一个路径点计算当前段的层级变化，并检测气体切换
     * @param segment 当前潜水段
     * @param lastWayPoint 上一个路径点，用于计算层级变化
     * @param lastSegment 上一个潜水段，用于比较气体成分
     * @returns 计算后的路径点
     */
    private toWayPoint(segment: Segment, lastWayPoint: WayPoint, lastSegment: Segment): WayPoint {
        // 基于上一路径点计算当前段的目标层级
        const waypoint = lastWayPoint.toLevel(segment);

        // 比较当前段与上一段的气体成分是否发生变化
        const hasSwitch = !segment.gas.compositionEquals(lastSegment.gas);

        // 如果气体成分发生变化，标记该路径点为气体切换点
        if (hasSwitch) {
            waypoint.asGasSwitch();
        }

        return waypoint;
    }
}

