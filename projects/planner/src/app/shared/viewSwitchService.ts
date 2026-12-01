import { Injectable, signal } from '@angular/core';
import { DiveSchedules } from './dive.schedules';

/** Switches are kept in signals, because components not hosting the switch show different content based on them */
@Injectable()
/**
 * 视图切换服务
 * 负责管理潜水规划的显示模式，支持简单模式和复杂模式切换
 * 简单模式用于入门用户，复杂模式显示更多技术细节和高级选项
 */
export class ViewSwitchService {
    private readonly _consumptionInLiters = signal(false);
    // 标记当前是否为复杂视图模式，默认为简单模式（false）
    private readonly _isComplex = signal(false);
    private readonly _showBailoutProfile = signal(false);

    /**
     * 构造函数
     * @param schedules DiveSchedules服务实例，用于在切换到简单模式时重置潜水计划
     */
    constructor(private schedules: DiveSchedules) {
    }

    /** Consumed gas is shown grouped by gas in liters instead of per tank in bars */
    public get consumptionInLiters(): boolean {
        return this._consumptionInLiters();
    }

    /**
     * 获取当前视图模式
     * @returns true表示复杂视图模式，false表示简单视图模式
     */
    public get isComplex(): boolean {
        return this._isComplex();
    }

    /** Rebreather dives show the bailout profile (emergency ascent) instead of the dive profile */
    public get showBailoutProfile(): boolean {
        return this._showBailoutProfile();
    }

    public set showBailoutProfile(newValue: boolean) {
        this._showBailoutProfile.set(newValue);
    }

    public set consumptionInLiters(newValue: boolean) {
        this._consumptionInLiters.set(newValue);
    }

    /**
     * 设置视图模式
     * 当切换到简单模式时，会自动重置潜水计划为简单模式
     * 注意：允许重复设置，以避免阻止设置的重新加载
     * @param newValue true切换到复杂视图，false切换到简单视图
     */
    public set isComplex(newValue: boolean) {
        // not preventing repetitive updates, because it would block settings reload
        this._isComplex.set(newValue);
        // 当切换到简单模式时，重置潜水计划为简单模式
        if (!newValue) {
            this.schedules.setSimple();
        }
    }

    public switchConsumption(): void {
        this.consumptionInLiters = !this.consumptionInLiters;
    }
}
