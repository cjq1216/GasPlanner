import {
    GasProperties, Tank, GasDensity, GasMixtures
} from 'scuba-physics';
import { UnitConversion } from './UnitConversion';

/**
 * 气体属性绑定类
 * 包装 scuba-physics 库中的 GasProperties，将内部计算（米、克/升）
 * 与用户界面单位进行转换，支持公制/英制单位系统的无缝切换。
 */
export class BoundGasProperties {
    // 内部气体属性计算器，基于 Bühlmann ZHL-16C 算法
    private readonly calc = new GasProperties();

    /**
     * 构造函数
     * @param units 单位转换服务，用于在内部单位（米、克/升）和界面单位之间转换
     */
    constructor(private units: UnitConversion) {
    }

    /**
     * 获取气瓶配置信息（容积、工作压力等）
     */
    public get tank(): Tank {
        return this.calc.tank;
    }

    /**
     * 获取当前氧分压（Partial Pressure of Oxygen）
     * 根据深度和氧气含量计算的实际氧分压值
     */
    public get ppO2(): number {
        return this.calc.ppO2;
    }

    /**
     * 获取当前氦分压（Partial Pressure of Helium）
     * 根据深度和氦气含量计算的实际氦分压值
     */
    public get ppHe(): number {
        return this.calc.ppHe;
    }

    /**
     * 获取当前氮分压（Partial Pressure of Nitrogen）
     * 根据深度和氮气含量计算的实际氮分压值
     */
    public get ppN2(): number {
        return this.calc.ppN2;
    }

    /**
     * 获取总分压（氧分压 + 氦分压 + 氮分压）
     * 理论上应等于当前深度的水压
     */
    public get totalPp(): number {
        return this.calc.totalPp;
    }

    /**
     * 获取最小安全深度
     * 基于最小氧分压要求计算，防止氧分压过低导致缺氧
     */
    public get minDepth(): number {
        return this.units.fromMeters(this.calc.minDepth);
    }

    /**
     * 获取最大安全深度
     * 基于最大氧分压限制计算，防止氧中毒
     */
    public get maxDepth(): number {
        return this.units.fromMeters(this.calc.maxDepth);
    }

    /**
     * 获取等效空气密度深度（Equivalent Air Depth）
     * 将当前高氧混合气转换为等效空气深度的概念，用于简化减压计算
     */
    public get ead(): number {
        return this.units.fromMeters(this.calc.ead);
    }

    /**
     * 获取等效氮气深度（Equivalent Nitrogen Depth）
     * 用于评估混合气中氮气（和氧气）的麻醉效应
     */
    public get end(): number {
        return this.units.fromMeters(this.calc.end);
    }

    /**
     * 获取最大氮气深度（Maximum Nitrogen Depth）
     * 基于氮气麻醉阈值计算的安全深度限制
     */
    public get mnd(): number {
        return this.units.fromMeters(this.calc.mnd);
    }

    /**
     * 获取当前气体密度（克/升）
     * 高密度气体会增加呼吸阻力，影响潜水员表现
     */
    public get density(): number {
        return this.units.fromGramPerLiter(this.calc.density);
    }

    /**
     * 获取当前潜水深度（用户单位）
     */
    public get depth(): number {
        return this.units.fromMeters(this.calc.depth);
    }

    /**
     * 获取最小氧分压常量
     * 潜水安全标准规定的最低氧分压阈值（通常为 0.16 atm）
     */
    public get minPpO2(): number {
        return GasMixtures.minPpO2;
    }

    /**
     * 获取最大氧分压限制
     * 潜水安全标准规定的最高氧分压阈值（通常为 1.4-1.6 atm）
     */
    public get maxPpO2(): number {
        return this.calc.maxPpO2;
    }

    /**
     * 获取氧气是否具有麻醉性的判定
     * 高氧分压下氧气会产生麻醉效应，影响潜水员判断力
     */
    public get oxygenNarcotic(): boolean {
        return this.calc.oxygenNarcotic;
    }

    /**
     * 获取是否超过最小氧分压
     * 当氧分压低于安全阈值时触发，表示存在缺氧风险
     */
    public get minPpO2Exceeded(): boolean {
        return this.calc.minPpO2Exceeded;
    }

    /**
     * 获取是否超过最大氧分压
     * 当氧分压高于安全阈值时触发，表示存在氧中毒风险
     */
    public get maxPpO2Exceeded(): boolean {
        return this.calc.maxPpO2Exceeded;
    }

    /**
     * 获取是否超过最大氮气深度
     * 当深度超过氮气麻醉阈值时触发
     */
    public get mndExceeded(): boolean {
        return this.calc.mndExceeded;
    }

    /**
     * 获取是否超过密度限制
     * 当气体密度超过安全阈值时触发，表示呼吸阻力可能过大
     */
    public get densityExceeded(): boolean {
        return this.calc.densityExceeded;
    }

    /**
     * 获取最大允许气体密度
     * 根据呼吸舒适性设定的安全密度上限（克/升）
     */
    public get maxDensity(): number {
        return this.units.fromGramPerLiter(this.calc.maxDensity);
    }

    /**
     * 获取氮气深度限制
     * 用于麻醉计算的最大氮气深度阈值
     */
    public get mndLimit(): number {
        return this.units.fromMeters(this.calc.narcoticDepthLimit);
    }

    /**
     * 设置当前潜水深度（用户单位会自动转换为米）
     * @param newValue 新的深度值（按用户选择的单位）
     */
    public set depth(newValue: number) {
        this.calc.depth = this.units.toMeters(newValue);
    }

    /**
     * 设置最大氧分压限制
     * @param newValue 最大氧分压值（atm），用于计算最大安全深度
     */
    public set maxPpO2(newValue: number) {
        this.calc.maxPpO2 = newValue;
    }

    /**
     * 设置氮气深度限制（麻醉阈值）
     * @param newValue 深度限制值（按用户选择的单位），影响 END 计算
     */
    public set mndLimit(newValue: number) {
        this.calc.narcoticDepthLimit = this.units.toMeters(newValue);
    }

    /**
     * 设置最大允许气体密度
     * @param newValue 密度上限（克/升），超过此值会触发 densityExceeded 警告
     */
    public set maxDensity(newValue: number) {
        this.calc.maxDensity = this.units.toGramPerLiter(newValue);
    }

    /**
     * 切换氧气麻醉性计算模式
     * 用于在是否考虑氧气麻醉效应之间切换（氧气 narcotic coefficient = 1.6 或 0）
     */
    public switchOxygenNarcotic(): void {
        this.calc.oxygenNarcotic = !this.calc.oxygenNarcotic;
    }
}
