import { UnitConversion } from './UnitConversion';
import { Precision, Segment, GasNames } from 'scuba-physics';

/**
 * 潜水动作枚举 - 描述 WayPoint 期间的主要活动类型
 * hover: 悬停（停留在同一深度）
 * ascent: 上升
 * descent: 下潜
 * switch: 气体切换
 */
export enum SwimAction {
    hover = 0,
    ascent = 1,
    descent = 2,
    switch = 3
}

/**
 * 路径点类 - 表示潜水规划中的一个基本行程单元
 * 每个 WayPoint 代表一段时间内从起始深度到结束深度的潜水过程
 * 用于构建潜水计划的时间深度曲线和气体消耗计算
 */
export class WayPoint {
    /** 当前路径点是否被选中（用于 UI 交互） */
    public selected = false;

    /** 路径点开始时间，单位：秒 */
    /** in seconds */
    public startTime = 0;
    /** 路径点结束时间，单位：秒 */
    /** in seconds */
    public endTime = 0;
    /** 起始深度，单位：米 */
    /** in meters */
    private _startDepth = 0;
    /** 结束深度，单位：米 */
    /** in meters */
    private _endDepth = 0;
    /** 游泳速度，单位：米/秒 */
    /** meters per sec */
    private speed = 0;

    /** 路径点期间执行的潜水动作类型 */
    private action: SwimAction = SwimAction.hover;

    /** 使用的气体名称（如 "Air", "Nitrox 32" 等） */
    private _gasName = '';

    /**
     * 创建路径点
     * @param units 单位转换服务
     * @param duration 路径点持续时间，单位：秒
     * @param newDepth 路径点结束深度，单位：米
     * @param previousDepth 路径点起始深度，单位：米（默认为 0）
     */
    /**
     * @param duration in seconds
     * @param newDepth in meters
     * @param previousDepth in meters
     */
    private constructor(private units: UnitConversion, public duration: number, newDepth: number, previousDepth: number = 0) {
        this.endTime = Precision.roundTwoDecimals(duration);
        this._endDepth = newDepth;
        this._startDepth = previousDepth;
        this.updateSwimAction();
    }

    /** 获取路径点使用的气体名称 */
    public get gasName(): string {
        return this._gasName;
    }

    /** 获取起始深度（转换为用户偏好单位） */
    /** in respective units */
    public get startDepth(): number {
        return this.units.fromMeters(this._startDepth);
    }

    /** 获取起始深度（米为单位，用于内部计算） */
    /** in meters */
    public get startDepthMeters(): number {
        return this._startDepth;
    }

    /** 获取结束深度（转换为用户偏好单位） */
    /** in respective units */
    public get endDepth(): number {
        return this.units.fromMeters(this._endDepth);
    }

    /** 获取结束深度（米为单位，用于内部计算） */
    /** in meters */
    public get endDepthMeters(): number {
        return this._endDepth;
    }

    /** 获取路径点期间的潜水动作类型 */
    public get swimAction(): SwimAction {
        return this.action;
    }

    public static shiftProfile(wayPoints: WayPoint[], offset: number): WayPoint[] {
        return wayPoints.map(wayPoint => wayPoint.shift(offset));
    }

    /**
     * 从分段（Segment）创建 WayPoint
     * 用于将减压计算的分段数据转换为路径点
     * @param units 单位转换服务
     * @param segment 潜水分段数据
     * @param startOffset 起始时间偏移量，单位：秒（默认为 0）
     * @returns 新创建的 WayPoint 实例
     */
    public static fromSegment(units: UnitConversion, segment: Segment, startOffset: number = 0): WayPoint {
        const newWayPoint = new WayPoint(units, segment.duration, segment.endDepth, segment.startDepth);
        newWayPoint.startTime = startOffset;
        newWayPoint.endTime = Precision.roundTwoDecimals(startOffset + segment.duration);
        const gasName = GasNames.nameFor(segment.gas.fO2, segment.gas.fHe);
        newWayPoint._gasName = gasName;
        newWayPoint.speed = segment.speed;
        return newWayPoint;
    }

    public shift(offset: number): WayPoint {
        const copy =  new WayPoint(this.units, this.duration, this.endDepthMeters, this.startDepthMeters);
        copy.startTime = this.startTime + offset;
        copy.endTime = this.endTime + offset;
        copy._gasName = this.gasName;
        copy.speed = this.speed;
        return copy;
    }

    /**
     * 将此路径点标记为气体切换动作
     * 用于在潜水过程中指示气体变更的发生时刻
     */
    public asGasSwitch(): void {
        this.action = SwimAction.switch;
    }

    /**
     * 基于当前路径点创建下一级深度的路径点
     * 新路径点的起始时间、深度继承自当前路径点的结束值
     * @param segment 下一段潜水数据
     * @returns 基于当前路径点数据创建的新 WayPoint
     */
    public toLevel(segment: Segment): WayPoint {
        const result = WayPoint.fromSegment(this.units, segment);
        result.startTime = this.endTime;
        const end = this.endTime + segment.duration;
        result.endTime = Precision.roundTwoDecimals(end);
        result._startDepth = this._endDepth;
        result.updateSwimAction();
        return result;
    }

    /**
     * 检查给定时间戳是否在此路径点的时间范围内
     * @param timeStamp 待检查的时间戳，单位：秒
     * @returns true 如果时间戳在 [startTime, endTime) 范围内
     */
    public fits(timeStamp: number): boolean {
        return this.startTime <= timeStamp && timeStamp < this.endTime;
    }

    /**
     * 计算给定持续时间处的深度
     * 根据起始深度和速度线性插值计算中间深度
     * @param duration 从路径点开始经过的时间，单位：秒
     * @returns 计算得到的深度，单位：米
     */
    public depthAt(duration: number): number {
        return Segment.depthAt(this._startDepth, this.speed, duration);
    }

    /**
     * 根据起始和结束深度差更新潜水动作类型
     * 规则：
     * - 深度增加 -> 下潜 (descent)
     * - 深度减少 -> 上升 (ascent)
     * - 深度不变 -> 悬停 (hover)
     * 优先级：下潜 > 上升 > 悬停
     */
    private updateSwimAction(): void {
        this.action = SwimAction.hover;

        if (this._startDepth < this._endDepth) {
            this.action = SwimAction.descent;
        }

        if (this._startDepth > this._endDepth) {
            this.action = SwimAction.ascent;
        }
    }
}