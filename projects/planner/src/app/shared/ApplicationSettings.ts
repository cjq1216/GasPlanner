import { Injectable } from '@angular/core';
import { UnitConversion } from './UnitConversion';
import { AppSettings } from './models';
import { Consumption, GasDensity } from 'scuba-physics';
import { AppOptionsDto } from './serialization.model';

@Injectable()
export class ApplicationSettingsService {
    /** 应用设置对象，存储所有用户配置 */
    public appSettings = new AppSettings();

    constructor(private units: UnitConversion) {
    }

    /**
     * 获取应用设置（公制单位）
     * 用于内部计算和存储，始终以公制单位为基准
     */
    public get settings(): AppSettings {
        return this.appSettings;
    }

    /**
     * 获取最大气体密度（当前显示单位）
     * 用于潜水计划中的密度检查限制
     */
    public get maxGasDensity(): number {
        return this.units.fromGramPerLiter(this.appSettings.maxGasDensity);
    }

    /**
     * 获取主气瓶最低储备量（当前显示单位）
     * 潜水员必须保留的最小气量，以确保安全返回水面
     */
    public get primaryTankReserve(): number {
        return this.units.fromBar(this.appSettings.primaryTankReserve);
    }

    /**
     * 获取阶段气瓶最低储备量（当前显示单位）
     * 多气瓶配置时每个阶段气瓶必须保留的最小气量
     */
    public get stageTankReserve(): number {
        return this.units.fromBar(this.appSettings.stageTankReserve);
    }

    /**
     * 获取推荐的最大气体密度默认值
     * 基于 scuba-physics 库的建议值，用于恢复默认设置
     */
    public get defaultMaxGasDensity(): number {
        return this.units.fromGramPerLiter(GasDensity.recommendedMaximum);
    }

    /**
     * 获取推荐的主气瓶储备默认值
     * 基于标准休闲潜水规则的建议值
     */
    public get defaultPrimaryTankReserve(): number {
        return this.units.fromBar(Consumption.defaultPrimaryReserve);
    }

    /**
     * 获取推荐的阶段气瓶储备默认值
     * 用于多气瓶潜水的阶段气瓶最低储备建议
     */
    public get defaultStageTankReserve(): number {
        return this.units.fromBar(Consumption.defaultStageReserve);
    }

    /** 获取是否忽略腹腔氧中毒（ICD）检查 */
    public get icdIgnored(): boolean {
        return this.appSettings.icdIgnored;
    }

    /** 获取是否忽略气体密度检查 */
    public get densityIgnored(): boolean {
        return this.appSettings.densityIgnored;
    }

    /** 获取是否忽略无减压极限检查 */
    public get noDecoIgnored(): boolean {
        return this.appSettings.noDecoIgnored;
    }

    /** 获取是否忽略缺失空气间隔（Air Break）检查 */
    public get missingAirBreakIgnored(): boolean {
        return this.appSettings.missingAirBreakIgnored;
    }

    /**
     * 设置最大气体密度（接受当前显示单位的值）
     * 会自动转换为公制单位（克/升）进行存储
     */
    public set maxGasDensity(value: number) {
        this.appSettings.maxGasDensity = this.units.toGramPerLiter(value);
    }

    /**
     * 设置主气瓶最低储备量（接受当前显示单位的值）
     * 潜水员返回水面时必须保留的气量
     */
    public set primaryTankReserve(newValue: number) {
        this.appSettings.primaryTankReserve = this.units.toBar(newValue);
    }

    /**
     * 设置阶段气瓶最低储备量（接受当前显示单位的值）
     * 多气瓶配置中每个阶段气瓶的最低储备要求
     */
    public set stageTankReserve(newValue: number) {
        this.appSettings.stageTankReserve = this.units.toBar(newValue);
    }

    /** 设置是否忽略腹腔氧中毒检查（高级功能，正常潜水应启用） */
    public set icdIgnored(newValue: boolean) {
        this.appSettings.icdIgnored = newValue;
    }

    /** 设置是否忽略气体密度检查（高级功能，正常潜水应启用） */
    public set densityIgnored(newValue: boolean) {
        this.appSettings.densityIgnored = newValue;
    }

    /** 设置是否忽略无减压极限检查（高级功能，正常潜水应启用） */
    public set noDecoIgnored(newValue: boolean) {
        this.appSettings.noDecoIgnored = newValue;
    }

    /** 设置是否忽略缺失空气间隔检查（高级功能，正常潜水应启用） */
    public set missingAirBreakIgnored(newValue: boolean) {
        this.appSettings.missingAirBreakIgnored = newValue;
    }

    /**
     * 从 DTO 对象加载应用设置
     * 用于从持久化存储（localStorage/JSON）恢复用户配置
     * @param source 包含配置数据的 DTO 对象，如果属性缺失则使用默认值
     */
    public loadFrom(source: AppOptionsDto): void {
        // 气体密度：缺失时使用库推荐值（6克/升）
        this.settings.maxGasDensity = source.maxDensity || GasDensity.recommendedMaximum;
        // 主气瓶储备：缺失时使用默认值（50 bar/约720 psi）
        this.settings.primaryTankReserve = source.primaryTankReserve || Consumption.defaultPrimaryReserve;
        // 阶段气瓶储备：缺失时使用默认值（20 bar/约290 psi）
        this.settings.stageTankReserve = source.stageTankReserve || Consumption.defaultStageReserve;
        // 各检查项默认为不忽略（false）
        this.settings.icdIgnored = source.icdIgnored || false;
        this.settings.densityIgnored = source.densityIgnored || false;
        this.settings.noDecoIgnored = source.noDecoIgnored || false;
        this.settings.missingAirBreakIgnored = source.missingAirBreakIgnored || false;
    }
}