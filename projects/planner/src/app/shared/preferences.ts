import { Injectable } from '@angular/core';
import _ from 'lodash';
import {
    AppOptionsDto, AppPreferences, AppPreferencesDto,
    AppStates, DiveDto, ITankBound, TankDto
} from './serialization.model';
import { DtoSerialization } from './dtoSerialization';
import { UnitConversion } from './UnitConversion';
import { ViewSwitchService } from './viewSwitchService';
import { KnownViews, ViewStates } from './viewStates';
import { DiveSetup } from './models';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { DashBoardViewState } from './views.model';
import { ApplicationSettingsService } from './ApplicationSettings';
import { QuizService } from './learn/quiz.service';
import { LanguageService } from './language.service';

@Injectable()
export class Preferences {
    constructor(
        private viewSwitch: ViewSwitchService,
        private units: UnitConversion,
        private schedules: DiveSchedules,
        private appSettings: ApplicationSettingsService,
        private viewStates: ViewStates,
        private quizService: QuizService,
        private languages: LanguageService
    ) { }

    /**
     * 从已加载的潜水数据中恢复气瓶工作压力
     * 仅当工作压力大于0时才复制（英制单位下0表示无效值，公制单位下0是默认值）
     * @param source 源气瓶DTO数组（包含工作压力数据）
     * @param target 目标气瓶绑定数组（需要设置工作压力的对象）
     */
    private static loadWorkingPressure(source: TankDto[], target: ITankBound[]): void {
        for (let index = 0; index < target.length; index++) {
            const loadedWorkingPressure = source[index].workPressure;

            // to prevent load 0 in imperial units, for metrics, 0 is default anyway
            if(loadedWorkingPressure > 0) {
                target[index].workingPressureBars = loadedWorkingPressure;
            }
        }
    }

    /**
     * 将当前应用状态序列化为 AppPreferences 对象
     * 用于保存用户的完整偏好设置，包括视图状态、应用选项、潜水计划和测验会话
     * @returns 包含所有应用偏好设置的 DTO 对象
     */
    public toPreferences(): AppPreferences {
        return {
            states: this.toStates(),
            options: this.toAppSettings(),
            dives: this.toDives(),
            quizSessions: this.quizService.serializeSessions()
        };
    }

    /**
     * 从 AppPreferences 对象加载应用完整状态
     * 恢复测验会话、应用选项、潜水计划、视图状态和当前选中的潜水索引
     * @param loaded 包含完整应用偏好设置的对象
     */
    public applyApp(loaded: AppPreferences): void {
        this.quizService.loadFrom(loaded.quizSessions);

        this.applyLoaded(loaded);
        this.viewStates.loadFrom(loaded.states);
        const mainView = this.viewStates.get<DashBoardViewState>(KnownViews.dashboard);

        if(mainView) {
            this.schedules.setSelectedIndex(mainView.selectedDiveIndex);
        }
    }

    /**
     * 将当前选中的潜水计划序列化为 DiveDto
     * @returns 当前选中的潜水计划对应的 DTO 对象
     */
    public toDive(): DiveDto {
        return this.toDiveFrom(this.schedules.selected);
    }

    /**
     * 将已加载的 DiveDto 数据应用到指定的潜水计划对象
     * 加载内容包括：潜水选项、潜水员信息、气瓶配置、深度段和水面间隔
     * @param diveSchedule 目标潜水计划对象
     * @param loadedDive 包含已加载数据的 DTO 对象
     */
    public loadDive(diveSchedule: DiveSchedule, loadedDive: DiveDto): void {
        const setup = this.toDiveSetup(loadedDive);
        diveSchedule.optionsService.loadFrom(setup.options, setup.diver);
        diveSchedule.tanksService.loadFrom(setup.tanks);
        // 单独处理工作压力，因为需要在气瓶加载后单独恢复
        Preferences.loadWorkingPressure(loadedDive.tanks, diveSchedule.tanksService.tanks);
        diveSchedule.depths.loadFrom(setup.segments);

        if(loadedDive.surfaceInterval) {
            diveSchedule.surfaceInterval = loadedDive.surfaceInterval;
        }
    }

    /**
     * 添加一个新的潜水计划并加载数据
     * 在潜水计划列表末尾创建新计划，然后加载给定数据
     * @param loaded 包含潜水计划数据的 DTO 对象
     * @returns 新添加的潜水计划对象
     */
    public addLoaded(loaded: DiveDto): DiveSchedule {
        const added = this.schedules.add();
        this.loadDive(added, loaded);
        return added;
    }

    /**
     * 将潜水计划序列化为 DiveDto
     * 执行完整序列化：选项、潜水员信息、气瓶、深度段
     * 仅当潜水为重复潜水时才包含水面间隔
     * @param dive 潜水计划对象
     * @returns 潜水计划 DTO 对象
     */
    public toDiveFrom(dive: DiveSchedule): DiveDto {
        // 仅重复潜水才有水面间隔
        const surfaceInterval = dive.isRepetitive ? dive.surfaceInterval : undefined;
        return {
            options: DtoSerialization.fromOptions(dive.optionsService.getOptions()),
            diver: DtoSerialization.fromDiver(dive.optionsService.getDiver()),
            tanks: DtoSerialization.fromTanks(dive.tanksService.tanks),
            plan: DtoSerialization.fromSegments(dive.depths.segments),
            surfaceInterval: surfaceInterval
        };
    }

    /**
     * 应用已加载的偏好设置（不包括测验会话）
     * 注意：必须首先应用单位设置，以防止加载无效值
     * @param loaded 包含应用偏好设置的 DTO 对象
     */
    private applyLoaded(loaded: AppPreferencesDto): void {
        // first apply units to prevent loading of invalid values
        this.units.imperialUnits = loaded.options.imperialUnits;
        this.languages.setLanguage(loaded.options.language);
        this.applyDives(loaded.dives);
        this.appSettings.loadFrom(loaded.options);

        // now we are able to switch the view
        this.viewSwitch.isComplex = loaded.options.isComplex;
        this.viewSwitch.consumptionInLiters = loaded.options.consumptionInLiters;
        this.viewSwitch.showBailoutProfile = loaded.options.showBailoutProfile ?? false;
        // not using normalization to fix values here, because expecting they are valid
    }

    /**
     * 应用已加载的潜水计划列表
     * 清空现有列表后逐个加载潜水数据，第一项复用列表首元素以保持关联
     * @param loaded 潜水计划 DTO 数组
     */
    private applyDives(loaded: DiveDto[]): void {
        if(loaded.length > 0) {
            // consider better way than rebuild dives from scratch
            this.schedules.clear();
            this.loadDive(this.schedules.dives[0], loaded[0]);

            for (let index = 1; index < loaded.length; index++) {
                this.addLoaded(loaded[index]);
            }
        }
    }

    /**
     * 将 DiveDto 转换为 DiveSetup 对象
     * 执行完整的反序列化：气瓶、潜水员信息、选项和深度段
     * @param loadedDive 已加载的潜水计划 DTO
     * @returns 转换后的 DiveSetup 配置对象
     */
    private toDiveSetup(loadedDive: DiveDto): DiveSetup {
        const tanks = DtoSerialization.toTanks(loadedDive.tanks);
        return {
            diver: DtoSerialization.toDiver(loadedDive.diver),
            options: DtoSerialization.toOptions(loadedDive.options),
            tanks: tanks,
            // 深度段需要气瓶信息来解析气体类型
            segments: DtoSerialization.toSegments(loadedDive.plan, tanks)
        };
    }

    /**
     * 将当前应用设置转换为 AppOptionsDto
     * 收集单位制、视图模式、气体密度限制、气瓶储备量和各类忽略选项
     * @returns 应用选项 DTO 对象
     */
    private toAppSettings(): AppOptionsDto {
        const settings = this.appSettings.settings;
        return {
            imperialUnits: this.units.imperialUnits,
            isComplex: this.viewSwitch.isComplex,
            consumptionInLiters: this.viewSwitch.consumptionInLiters,
            showBailoutProfile: this.viewSwitch.showBailoutProfile,
            language: this.languages.currentCode,
            maxDensity: settings.maxGasDensity,
            primaryTankReserve: settings.primaryTankReserve,
            stageTankReserve: settings.stageTankReserve,
            icdIgnored: settings.icdIgnored,
            densityIgnored: settings.densityIgnored,
            noDecoIgnored: settings.noDecoIgnored,
            missingAirBreakIgnored: settings.missingAirBreakIgnored
        };
    }

    /**
     * 将所有潜水计划序列化为 DiveDto 数组
     * 使用 lodash map 遍历所有潜水计划并转换
     * @returns 潜水计划 DTO 数组
     */
    private toDives(): DiveDto[] {
        return _(this.schedules.dives)
            .map(d => this.toDiveFrom(d))
            .value();
    }

    /**
     * 将视图状态序列化为 AppStates
     * 记录上次访问的视图和所有视图的当前状态
     * @returns 应用状态对象
     */
    private toStates(): AppStates {
        return {
            lastScreen: this.viewStates.lastView,
            states: this.viewStates.all
        };
    }
}
