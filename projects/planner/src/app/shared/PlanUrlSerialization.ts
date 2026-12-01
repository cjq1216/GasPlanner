import { Injectable } from '@angular/core';
import _ from 'lodash';
import {
    AirBreakOptions, OptionDefaults,
    Diver, Options, SafetyStop, Salinity, Segment,
    CircuitType, RebreatherDefaults, RebreatherOptions
} from 'scuba-physics';
import { PlanValidation } from './PlanValidation';
import { Preferences } from './preferences';
import {
    AirBreaksDto,
    AppOptionsDto, AppPreferencesDto, DiverDto,
    OptionsDto, RebreatherDto, SegmentDto, TankDto
} from './serialization.model';
import { ViewSwitchService } from './viewSwitchService';
import { TankBound } from './models';
import { UnitConversion } from './UnitConversion';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { Logger } from './Logger';
import { SettingsNormalizationService } from './settings-normalization.service';
import { ApplicationSettingsService } from './ApplicationSettings';

/**
 * URL参数解析上下文
 *
 * 负责将字符串形式的URL参数按指定分隔符切割为数组，
 * 并提供类型转换方法（数字、布尔、枚举、空值等）
 * 用于序列化/反序列化过程中解析URL参数字符串
 */
class ParseContext {
    private static readonly trueValue = '1';
    public readonly paramValues: string[];

    /**
     * 构造函数
     * @param source 参数字符串
     * @param separator 分隔符
     */
    constructor(source: string, separator: string) {
        this.paramValues = source.split(separator);
    }

    /**
     * 将布尔值序列化为字符串
     * true → '1'，false → '0'
     * @param value 布尔值
     * @returns 序列化后的字符串
     */
    public static serializeBoolean(value: boolean): string {
        return value ? ParseContext.trueValue : '0';
    }

    /**
     * 将字符串反序列化为布尔值
     * '1' → true，其他值 → false
     * @param value 参数字符串
     * @returns 布尔值
     */
    public static deserializeBoolean(value: string): boolean {
        return (value === ParseContext.trueValue);
    }

    /**
     * 解析可选数字值
     * 空字符串返回 undefined，数字字符串返回对应数值
     * @param index 参数数组中的索引
     * @returns 数字或 undefined（空值时）
     */
    public parseNullableNumber(index: number): number | undefined {
        const toParse = this.paramValues[index];

        if(toParse === '') {
            return undefined;
        }

        return Number(toParse);
    }

    /**
     * 解析数字值
     * @param index 参数数组中的索引
     * @returns 数字值
     */
    public parseNumber(index: number): number {
        const toParse = this.paramValues[index];
        return Number(toParse);
    }

    /** Used for optional values, which may be missing in older urls */
    public parseNumberOrDefault(index: number, defaultValue: number): number {
        return this.paramValues.length > index ? this.parseNumber(index) : defaultValue;
    }

    /**
     * 解析枚举值
     * 将字符串转换为对应枚举类型
     * @param index 参数数组中的索引
     * @returns 枚举类型的值
     */
    public parseEnum<TType>(index: number): TType {
        const toParse = this.paramValues[index];
        return <TType>(<unknown>Number(toParse));
    }

    /**
     * 解析布尔值
     * 将参数字符串转换为布尔值
     * @param index 参数数组中的索引
     * @returns 布尔值
     */
    public parseBoolean(index: number): boolean {
        const toParse = this.paramValues[index];
        return ParseContext.deserializeBoolean(toParse);
    }

    /**
     * 处理以特定分隔符分割的多个值
     * 对每个子值创建新的解析上下文并执行指定操作
     * @param valueSeparator 子值的分隔符
     * @param action 对每个子值执行的回调函数
     */
    public processValues(valueSeparator: string, action: (c: ParseContext) => void): void {
        for (let index = 0; index < this.paramValues.length; index++) {
            const partContext = this.toPartContext(index, valueSeparator);
            action(partContext);
        }
    }

    /**
     * 将指定索引处的值用新分隔符解析为子上下文
     * 用于处理嵌套的参数结构
     * @param index 参数数组中的索引
     * @param separator 新的分隔符
     * @returns 新的解析上下文
     */
    public toPartContext(index: number, separator: string): ParseContext {
        const part = this.paramValues[index];
        return new ParseContext(part, separator);
    }
}

/**
 * URL参数编解码工具类
 *
 * 功能说明：
 * 1. 将潜水计划对象序列化为URL参数字符串
 * 2. 从URL参数反序列化还原潜水计划
 *
 * 通过紧凑的分隔符格式编码计划、气瓶和呼吸回路设置。
 */
@Injectable()
export class PlanUrlSerialization {
    /**
     * 构造函数
     * @param viewSwitch 视图切换服务（区分简单/复杂模式）
     * @param units 单位转换服务（公制/英制）
     * @param normalization 设置标准化服务
     * @param schedules 潜水计划日程服务
     * @param appSettings 应用设置服务
     * @param preferences 用户偏好设置
     */
    constructor(
        private viewSwitch: ViewSwitchService,
        private units: UnitConversion,
        private normalization: SettingsNormalizationService,
        private schedules: DiveSchedules,
        private appSettings: ApplicationSettingsService,
        private preferences: Preferences
    ) { }

    /**
     * 从URL参数反序列化潜水选项
     * 从给定字符串中按顺序解析各项数值和枚举值
     * @param optionsParam 选项参数字符串
     * @returns 选项DTO对象
     */
    private static fromOptionsParam(optionsParam: string): OptionsDto {
        const context = new ParseContext(optionsParam, ',');
        const result: OptionsDto = {
            altitude: context.parseNumber(0),
            ascentSpeed50perc: context.parseNumber(1),
            ascentSpeed50percTo6m: context.parseNumber(2),
            ascentSpeed6m: context.parseNumber(3),
            decoStopDistance: context.parseNumber(4),
            descentSpeed: context.parseNumber(5),
            gasSwitchDuration: context.parseNumber(6),
            gfHigh: context.parseNumber(7),
            gfLow: context.parseNumber(8),
            lastStopDepth: context.parseNumber(9),
            maxDecoPpO2: context.parseNumber(10),
            maxEND: context.parseNumber(11),
            maxPpO2: context.parseNumber(12),
            minimumAutoStopDepth: context.parseNumber(13),
            oxygenNarcotic: context.parseBoolean(14),
            problemSolvingDuration: context.parseNumber(15),
            roundStopsToMinutes: context.parseBoolean(16),
            safetyStop: context.parseEnum<SafetyStop>(17),
            salinity: context.parseEnum<Salinity>(18),
            airBreaks: PlanUrlSerialization.fromAirBreakParam(context)
        };
        return result;
    }

    /**
     * 将潜水选项序列化为URL参数字符串
     * 包含所有算法相关参数（梯度因子、上升速度、深度限制等）
     * 布尔值使用1/0编码以节省空间
     * @param o 潜水选项对象
     * @returns 选项参数字符串
     */
    private static toOptionsParam(o: Options): string {
        const oxygenNarcotic = ParseContext.serializeBoolean(o.oxygenNarcotic);
        const roundStopsToMinutes = ParseContext.serializeBoolean(o.roundStopsToMinutes);
        const airBreaks = PlanUrlSerialization.toAirBreakParams(o.airBreaks);

        const optionsParam = `${o.altitude},` +
            `${o.ascentSpeed50perc},${o.ascentSpeed50percTo6m},${o.ascentSpeed6m},` +
            `${o.decoStopDistance},${o.descentSpeed},${o.gasSwitchDuration},` +
            `${o.gfHigh},${o.gfLow},${o.lastStopDepth},${o.maxDecoPpO2},${o.maxEND},` +
            `${o.maxPpO2},${o.minimumAutoStopDepth},${oxygenNarcotic},${o.problemSolvingDuration},` +
            `${roundStopsToMinutes},${o.safetyStop},${o.salinity},` +
            `${airBreaks}`;
        return optionsParam;
    }

    /**
     * 将空气休息选项序列化为参数字符串
     * 格式：是否启用,氧休息时长,底部气体休息时长
     * @param airBreaks 空气休息选项
     * @returns 空气休息参数字符串
     */
    private static toAirBreakParams(airBreaks: AirBreakOptions): string {
        const enabled = ParseContext.serializeBoolean(airBreaks.enabled);
        const airBreaksParam = `${enabled},${airBreaks.oxygenDuration},${airBreaks.bottomGasDuration}`;
        return airBreaksParam;
    }
    /**
     * 从URL参数反序列化空气休息选项
     * 兼容旧版本格式：仅当参数长度>21时才解析空气休息设置
     * 否则使用默认值（启用空气休息，默认时长）
     * @param context 包含所有选项参数的解析上下文
     * @returns 空气休息选项DTO对象
     */
    private static fromAirBreakParam(context: ParseContext): AirBreaksDto {
        if(context.paramValues.length > 21) {
            return {
                enabled: context.parseBoolean(19),
                oxygenDuration: context.parseNumber(20),
                bottomGasDuration: context.parseNumber(21)
            };
        }

        return {
            enabled: true,
            oxygenDuration: OptionDefaults.airBreakOxygenDuration,
            bottomGasDuration: OptionDefaults.airBreakBottomGasDuration
        };
    }

    /**
     * Optional rebreather group: index 0 = circuit type, the rest are indexed rebreather options:
     * pSCR injection ratio, metabolic O2, mCCR oxygen flow, loop volume, setpoint,
     * eCCR descent, bottom and deco setpoints, setpoint switch depth in meters.
     * Missing values use defaults, missing group means open circuit.
     */
    private static fromRebreatherParam(rebreatherParam: string): RebreatherDto | undefined {
        if (!rebreatherParam) {
            return undefined;
        }

        // redundant values are ignored, as in other url parameters
        const context = new ParseContext(rebreatherParam, ',');

        return {
            circuit: context.parseEnum<CircuitType>(0),
            injectionRatio: context.parseNumberOrDefault(1, RebreatherDefaults.injectionRatio),
            metabolicO2: context.parseNumberOrDefault(2, RebreatherDefaults.metabolicO2),
            o2Flow: context.parseNumberOrDefault(3, RebreatherDefaults.o2Flow),
            loopVolume: context.parseNumberOrDefault(4, RebreatherDefaults.loopVolume),
            setpoint: context.parseNumberOrDefault(5, RebreatherDefaults.setpoint),
            descentSetpoint: context.parseNumberOrDefault(6, RebreatherDefaults.descentSetpoint),
            bottomSetpoint: context.parseNumberOrDefault(7, RebreatherDefaults.bottomSetpoint),
            decoSetpoint: context.parseNumberOrDefault(8, RebreatherDefaults.decoSetpoint),
            setpointSwitchDepth: context.parseNumberOrDefault(9, RebreatherDefaults.setpointSwitchDepth)
        };
    }

    private static toRebreatherParam(rebreather: RebreatherOptions): string {
        // all values for every rebreather, so the indexes stay stable
        return `${rebreather.circuit},${rebreather.injectionRatio},${rebreather.metabolicO2},` +
            `${rebreather.o2Flow},${rebreather.loopVolume},${rebreather.setpoint},` +
            `${rebreather.descentSetpoint},${rebreather.bottomSetpoint},${rebreather.decoSetpoint},${rebreather.setpointSwitchDepth}`;
    }

    /**
     * 从URL参数反序列化潜水员DTO
     * 若未提供 stressRmv，则使用标准呼吸代谢值计算
     * @param parseParam 潜水员参数字符串
     * @returns 潜水员DTO对象
     */
    private static fromDiverParam(parseParam: string): DiverDto {
        const context = new ParseContext(parseParam, ',');
        const result: DiverDto = {
            rmv: context.parseNumber(0),
            stressRmv: context.parseNumber(1)
        };

        if(!result.stressRmv) {
            result.stressRmv = new Diver(result.rmv).stressRmv;
        }

        return result;
    }

    /**
     * 将潜水员对象序列化为参数字符串
     * 格式：rmv,stressRmv
     * @param di 潜水员对象
     * @returns 潜水员参数字符串
     */
    private static toDiverParam(di: Diver): string {
        const result = `${di.rmv},${di.stressRmv}`;
        return result;
    }

    /**
     * 将气瓶数组反序列化为气瓶DTO列表
     * 使用 lodash 的 sortBy 按 ID 排序确保顺序一致
     * @param parseParam 气瓶参数字符串
     * @returns 气瓶DTO数组
     */
    private static fromTanksParam(parseParam: string): TankDto[] {
        let result: TankDto[] = [];
        const tanksContext = new ParseContext(parseParam, ',');

        tanksContext.processValues('-', (context: ParseContext) => {
            const tank: TankDto = {
                id: context.parseNumber(0),
                size: context.parseNumber(1),
                workPressure: context.parseNumber(2),
                startPressure: context.parseNumber(3),
                gas: {
                    fO2: context.parseNumber(4),
                    fHe: context.parseNumber(5)
                },
                // consumption properties are calculated, so ignoring them
            };
            result.push(tank);
        });

        result = _.sortBy(result, [(t) => t.id]);
        return result;
    }

    /**
     * 将气瓶数组序列化为参数字符串
     * 每个气瓶格式：ID-气瓶容量-工作压力-起始压力-氧分数-氦分数
     * 多个气瓶之间用逗号分隔
     * 注意：不包含消耗量和储备量（这些是计算值，无需序列化）
     * @param tanks 气瓶绑定数组
     * @returns 气瓶参数字符串
     */
    private static toTanksParam(tanks: TankBound[]): string {
        const result: string[] = [];

        // consumption and reserve are calculated values, we don't need to serialize them here
        tanks.forEach((t) => {
            const tank = t.tank;
            const gas = tank.gas;
            const workPressure = t.workingPressureBars;
            const tParam = `${tank.id}-${tank.size}-${workPressure}-${tank.startPressure}-${gas.fO2}-${gas.fHe}`;
            result.push(tParam);
        });
        return result.join(',');
    }

    /**
     * 从URL参数反序列化深度分段数组
     * 通过处理多个分段字符串构建完整的分段DTO列表
     * @param tanks 气瓶DTO数组（用于关联气体信息）
     * @param parseParam 深度参数字符串
     * @returns 分段DTO数组
     */
    private static fromDepthsParam(tanks: TankDto[], parseParam: string): SegmentDto[] {
        const result: SegmentDto[] = [];
        const segContext = new ParseContext(parseParam, ',');
        let last: SegmentDto;

        segContext.processValues('-', (context: ParseContext) => {
            const startDepth = last ? last.endDepth : 0;
            const segment = this.toSegment(context, tanks, startDepth);
            last = segment;
            result.push(segment);
        });

        return result;
    }

    /**
     * 将上下文解析为单个分段DTO
     * 根据气瓶ID关联气体信息（氧、氦组分）
     * @param context 包含分段参数的解析上下文
     * @param tanks 气瓶DTO数组，用于关联气体信息
     * @param startDepth 分段起始深度
     * @returns 分段DTO对象
     */
    private static toSegment(context: ParseContext, tanks: TankDto[], startDepth: number): SegmentDto {
        const segment: SegmentDto = {
            startDepth: startDepth,
            endDepth: context.parseNumber(1),
            duration: context.parseNumber(2),
            tankId: 1,
            gas: {
                fO2: 0,
                fHe: 0
            }
        };

        const tankId = context.parseNumber(3);

        if (0 < tankId && tankId <= tanks.length) {
            const tank = tanks[tankId - 1];
            segment.tankId = tankId;
            segment.gas.fO2 = tank.gas.fO2;
            segment.gas.fHe = tank.gas.fHe;
        }

        return segment;
    }

    /**
     * 将深度分段序列化为参数字符串
     * 每个分段格式：起始深度-结束深度-时长-气瓶ID
     * 分段之间用逗号分隔
     * @param segments 深度分段数组
     * @returns 深度参数字符串
     */
    private static toDepthsParam(segments: Segment[]): string {
        const result: string[] = [];

        segments.forEach((s: Segment) => {
            // here tanks is always defined
            const tankId = s.tank ? s.tank.id : 0;
            // gas isn't relevant, because in plan, gas is defined by tank
            const tParam = `${s.startDepth}-${s.endDepth}-${s.duration}-${tankId}`;
            result.push(tParam);
        });

        return result.join(',');
    }

    /**
     * 生成当前选中潜水计划的完整URL参数字符串
     * @returns 完整的URL参数字符串
     */
    public toUrl(): string {
        const diveId = this.schedules.selected.id;
        return this.toUrlFor(diveId);
    }

    /**
     * 生成指定潜水计划的完整URL参数字符串
     * 包含潜水计划参数和应用设置选项
     * @param diveId 潜水计划的ID
     * @returns 完整的URL参数字符串
     */
    public toUrlFor(diveId: number): string {
        const dive = this.schedules.byId(diveId) ?? this.schedules.selected;
        const diveUrl = this.toDiveUrl(dive);
        const appOptions = this.toAppOptions();
        return `${diveUrl}&ao=${appOptions}`;
    }

    /**
     * 从URL加载并恢复潜水计划
     * 解码URL → 解析DTO → 验证数据有效性 → 应用到系统
     * 验证失败或解析异常时记录警告日志
     * @param url 编码后的URL参数字符串
     */
    public fromUrl(url: string): void {
        try {
            if (!url) {
                return;
            }

            const decodedUrl = decodeURIComponent(url);
            const parsed = this.parseDto(decodedUrl);
            // use the same concept as with  preferences, so we can skip loading, if deserialization fails.
            const imperial = parsed.options.imperialUnits;
            const isValid = new PlanValidation(imperial).validate(parsed);

            if (isValid) {
                this.applyDiveUrl(decodedUrl, parsed);
            } else {
                Logger.warn('Unable to load planner from url parameters, due to invalid data.');
            }
        } catch {
            Logger.warn('Failed loading of planner from url parameters.');
        }
    }

    /**
     * 将反序列化的URL数据应用到潜水计划
     * 首先尝试在现有计划中查找匹配项，若找不到则作为新计划加载
     * @param url 解码后的URL参数字符串
     * @param parsed 已解析的应用偏好DTO对象
     */
    private applyDiveUrl(url: string, parsed: AppPreferencesDto): void {
        const diveUrl = this.subtractDiveUrl(url);
        const foundByUrl = _(this.schedules.dives).find(d => {
            const currentUrl = this.toDiveUrl(d);
            // url is always in metric, so it is ok compare different units
            // But never finds similar dive in different units, since the values arent rounded or normalized yet
            return diveUrl === currentUrl;
        });

        if (!foundByUrl) {
            // the loaded dive was valid in its original units, so normalization fixes the range.
            const added = this.preferences.addLoaded(parsed.dives[0]);
            this.normalization.applyDive(added);

            if (parsed.options.isComplex) {
                this.viewSwitch.isComplex = true;
            }

            return;
        }

        this.schedules.selected = foundByUrl;
    }

    /**
     * 从URL中提取纯潜水计划部分，去除应用设置参数
     * 查找 &ao= 分隔符并截断其前的部分，同时移除前导 ?
     * @param url 完整URL参数字符串
     * @returns 纯潜水计划参数字符串
     */
    private subtractDiveUrl(url: string): string {
        const appOptionsIndex = url.indexOf('&ao=');
        let trimmedUrl = url;

        if(appOptionsIndex > 0) {
            trimmedUrl = url.substring(0, appOptionsIndex);
        }

        return trimmedUrl.replace('?', ''); // remove the leading '?'
    }

    /**
     * 将应用设置（简单/复杂模式、单位制）序列化为参数字符串
     * @returns 应用设置参数字符串，格式：isComplex,imperialUnits
     */
    private toAppOptions(): string {
        const isComplex = ParseContext.serializeBoolean(this.viewSwitch.isComplex);
        const imperial = ParseContext.serializeBoolean(this.units.imperialUnits);
        return `${isComplex},${imperial}`;
    }

    /**
     * 将指定潜水计划生成为URL参数字符串
     * 包含气瓶、深度分段、潜水员信息、选项和再呼吸器设置
     * 重复性潜水会额外包含水面间隔时间
     * @param dive 潜水计划
     * @returns URL参数字符串
     */
    private toDiveUrl(dive: DiveSchedule): string {
        const tanksParam = PlanUrlSerialization.toTanksParam(dive.tanksService.tanks);
        const depthsParam = PlanUrlSerialization.toDepthsParam(dive.depths.segments);
        const diParam = PlanUrlSerialization.toDiverParam(dive.optionsService.getDiver());
        const options = dive.optionsService.getOptions();
        const optionsParam = PlanUrlSerialization.toOptionsParam(options);
        let result = `t=${tanksParam}&de=${depthsParam}&di=${diParam}&o=${optionsParam}`;

        // written only for rebreathers, so open circuit urls stay the same
        if (dive.optionsService.isRebreather) {
            result += `&r=${PlanUrlSerialization.toRebreatherParam(options.rebreather)}`;
        }

        if(dive.isRepetitive) {
            result += `&si=${dive.surfaceInterval}`;
        }

        return result;
    }

    /**
     * 将URL参数字符串解析为完整的应用偏好DTO
     * 解析流程：提取各项参数 → 构建各部分DTO → 组装完整对象
     * @param url URL参数字符串
     * @returns 应用偏好DTO对象
     */
    private parseDto(url: string): AppPreferencesDto {
        const params = new URLSearchParams(url);
        const appSettingsParam = params.get('ao') || '';
        const optionsParam = params.get('o') || '';
        const diverParam = params.get('di') || '';
        const tanksParam = params.get('t') || '';
        const depthsParam = params.get('de') || '';
        const siParam = params.get('si') || '';
        const rebreatherParam = params.get('r') || '';
        const siContext = new ParseContext(siParam, ',');

        const tanks = PlanUrlSerialization.fromTanksParam(tanksParam);
        const options = PlanUrlSerialization.fromOptionsParam(optionsParam);
        options.rebreather = PlanUrlSerialization.fromRebreatherParam(rebreatherParam);
        const parsed: AppPreferencesDto = {
            options: this.fromAppSettingsParam(appSettingsParam),
            dives: [{
                options: options,
                diver: PlanUrlSerialization.fromDiverParam(diverParam),
                tanks: tanks,
                plan: PlanUrlSerialization.fromDepthsParam(tanks, depthsParam),
                surfaceInterval: siContext.parseNullableNumber(0)
            }]
        };

        // for imperial units the string is long because of precise values,
        // consider rounding to 6 decimal places
        return parsed;
    }

    /**
     * 从URL参数反序列化应用设置选项
     * @param appSettings URL中的应用设置参数字符串
     * @returns 应用设置DTO对象
     */
    private fromAppSettingsParam(appSettings: string): AppOptionsDto {
        const context = new ParseContext(appSettings, ',');
        return {
            isComplex: context.parseBoolean(0),
            imperialUnits: context.parseBoolean(1),
            // Not part of the url:
            language: 'en',
            maxDensity: this.appSettings.settings.maxGasDensity,
            primaryTankReserve: this.appSettings.settings.primaryTankReserve,
            stageTankReserve: this.appSettings.settings.stageTankReserve,
            icdIgnored: this.appSettings.settings.icdIgnored,
            densityIgnored: this.appSettings.settings.densityIgnored,
            noDecoIgnored: this.appSettings.settings.noDecoIgnored,
            missingAirBreakIgnored: this.appSettings.settings.missingAirBreakIgnored,
            consumptionInLiters: this.viewSwitch.consumptionInLiters
        };
    }
}
