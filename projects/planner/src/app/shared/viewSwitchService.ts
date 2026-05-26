import { Injectable } from '@angular/core';
import { DiveSchedules } from './dive.schedules';

/**
 * 视图切换服务
 * 负责管理潜水规划的显示模式，支持简单模式和复杂模式切换
 * 简单模式用于入门用户，复杂模式显示更多技术细节和高级选项
 */
@Injectable()
export class ViewSwitchService {
    // 标记当前是否为复杂视图模式，默认为简单模式（false）
    private _isComplex = false;

    /**
     * 构造函数
     * @param schedules DiveSchedules服务实例，用于在切换到简单模式时重置潜水计划
     */
    constructor(private schedules: DiveSchedules) {
    }

    /**
     * 获取当前视图模式
     * @returns true表示复杂视图模式，false表示简单视图模式
     */
    public get isComplex(): boolean {
        return this._isComplex;
    }

    /**
     * 设置视图模式
     * 当切换到简单模式时，会自动重置潜水计划为简单模式
     * 注意：允许重复设置，以避免阻止设置的重新加载
     * @param newValue true切换到复杂视图，false切换到简单视图
     */
    public set isComplex(newValue: boolean) {
        // 允许重复更新，因为阻止更新会导致设置无法重新加载
        this._isComplex = newValue;
        // 当切换到简单模式时，重置潜水计划为简单模式
        if (!newValue) {
            this.schedules.setSimple();
        }
    }
}
