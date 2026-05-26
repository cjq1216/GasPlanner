import { Injectable } from '@angular/core';
import {
    BlendPricing
} from 'scuba-physics';
import { GasBlenderService } from './gas-blender.service';

/**
 * 气体混合定价服务
 *
 * 根据气体混合量（来自 GasBlenderService）和各气体单价，
 * 计算氧气（O2）、氦气（He）、顶级混合气（TopMix）的价格以及总价。
 */
@Injectable()
export class BlendPricingService {
    // ==================== 单价属性（单位价格输入）====================
    /** 氧气（O2）单价 */
    public o2UnitPrice = 0;
    /** 氦气（He）单价 */
    public heUnitPrice = 0;
    /** 顶级混合气（TopMix）单价 */
    public topMixUnitPrice = 0;

    // ==================== 计算结果属性 ====================
    /** 氧气（O2）的计算价格 */
    public o2Price = 0;
    /** 氦气（He）的计算价格 */
    public hePrice = 0;
    /** 顶级混合气（TopMix）的计算价格 */
    public topMixPrice = 0;
    /** 所有气体的总价格 */
    public totalPrice = 0;

    public constructor(private gasBlender: GasBlenderService) {
    }

    /**
     * 计算气体混合物的价格
     *
     * 从 GasBlenderService 获取各气体的混合量，结合单价调用底层定价算法，
     * 计算出各气体的分项价格和总价格，结果存储在对应的公共属性中。
     *
     * @returns void 直接更新 o2Price、hePrice、topMixPrice、totalPrice 属性
     */
    public calculate(): void {
        // 构建成本计算参数：从气体混合器获取混合量，从服务属性获取单价
        const costs = {
            addO2: this.gasBlender.addO2,           // 需要添加的氧气量
            addHe: this.gasBlender.addHe,           // 需要添加的氦气量
            addTop: this.gasBlender.addTop,          // 需要添加的顶级混合气量
            o2UnitPrice: this.o2UnitPrice,          // 氧气单价
            heUnitPrice: this.heUnitPrice,          // 氦气单价
            topMixUnitPrice: this.topMixUnitPrice   // 顶级混合气单价
        };

        // 调用 scuba-physics 库的定价算法计算各项价格
        const result = BlendPricing.price(costs);

        // 将计算结果赋值到对应的公共属性
        this.o2Price = result.o2Price;
        this.hePrice = result.hePrice;
        this.topMixPrice = result.topMixPrice;
        this.totalPrice = result.totalPrice;
    }
}
