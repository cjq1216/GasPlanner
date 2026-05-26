import { Injectable } from '@angular/core';
import { OptionDefaults } from 'scuba-physics';

/**
 * 梯度因子数据类
 * 用于存储减压计算中的高低梯度因子值
 * - gfLow: 低梯度因子（控制减压站深度）
 * - gfHeigh: 高梯度因子（控制减压安全系数）
 */
export class Gradients {
    constructor(public gfLow: number, public gfHeigh: number) {}
}

/**
 * 标准梯度因子服务
 * 管理潜水减压计算中常用的梯度因子预设值
 * 提供预设查询和标签映射功能
 */
@Injectable()
export class StandardGradientsService {
    /** 低梯度预设名称：45/95（较深停留，较高安全性） */
    public readonly lowName = 'Low (45/95)';
    /** 中等梯度预设名称：40/85（平衡模式） */
    public readonly mediumName = 'Medium (40/85)';
    /** 高梯度预设名称：30/70（较浅停留，较长减压时间） */
    public readonly highName = 'High (30/70)';

    /** 默认返回值：当未找到匹配预设时返回此实例（1.0/1.0） */
    private empty = new Gradients(1, 1);

    /** 存储预设标签到梯度因子的映射关系 */
    private gfMap = new Map<string, Gradients>();

    constructor() {
        // 初始化三个标准预设梯度因子
        this.gfMap.set(this.lowName, new Gradients(0.45, 0.95));
        // 中等预设使用库默认值（0.65/0.85）
        this.gfMap.set(this.mediumName, new Gradients(OptionDefaults.gfLow, OptionDefaults.gfHigh));
        this.gfMap.set(this.highName, new Gradients(0.30, 0.70));
    }

    /**
     * 根据梯度因子值查找对应的预设名称
     * @param gfLow 低梯度因子值
     * @param gfHigh 高梯度因子值
     * @returns 匹配的预设名称，若无匹配则返回空字符串
     */
    public labelFor(gfLow: number, gfHigh: number): string {
        // 遍历所有预设，查找完全匹配的低高梯度因子组合
        for (const key of this.gfMap.keys()) {
            const entry = this.gfMap.get(key) || this.empty;
            if(entry.gfLow === gfLow && entry.gfHeigh === gfHigh) {
                return key;
            }
        }

        // 无匹配预设时返回空字符串
        return '';
    }

    /**
     * 根据预设标签获取对应的梯度因子对象
     * @param label 预设标签名称（如 'Low (45/95)'）
     * @returns 对应的 Gradients 对象，若标签不存在则返回默认的 (1,1)
     */
    public get(label: string): Gradients {
        return this.gfMap.get(label) || this.empty;
    }
}
