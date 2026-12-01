import { Injectable } from '@angular/core';
import { takeUntil } from 'rxjs';
import { WayPointsService } from './waypoints.service';
import { WorkersFactoryCommon } from './serial.workers.factory';
import {
    CalculatedProfile, Precision
} from 'scuba-physics';
import {
    ConsumptionResultDto, ConsumptionRequestDto, EventOptionsDto,
    ProfileRequestDto, ProfileResultDto, DiveInfoResultDto,
    DiveInfoRequestDto, CalculatedProfileDto, PlanRequestDto
} from './serialization.model';
import { DtoSerialization } from './dtoSerialization';
import { PlanRequestFactory } from './planRequestFactory';
import { IBackgroundTask } from '../workers/background-task';
import { Streamed } from './streamed';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { UnitConversion } from './UnitConversion';
import { ReloadDispatcher } from './reloadDispatcher';
import { Logger } from './Logger';
import { ViewSwitchService } from './viewSwitchService';
import { WayPoint } from './wayPoint';
import { ApplicationSettingsService } from './ApplicationSettings';
import { IgnoredIssuesService } from './IgnoredIssues.service';
import { BoundEvent } from './models';


@Injectable()
export class PlannerService extends Streamed {
    private profileTask: IBackgroundTask<ProfileRequestDto, ProfileResultDto>;
    private consumptionTask: IBackgroundTask<ConsumptionRequestDto, ConsumptionResultDto>;
    private diveInfoTask: IBackgroundTask<DiveInfoRequestDto, DiveInfoResultDto>;
    private waypoints: WayPointsService;
    private ignoredIssues: IgnoredIssuesService;

    constructor(
        private schedules: DiveSchedules,
        private dispatcher: ReloadDispatcher,
        private viewSwitch: ViewSwitchService,
        private appSettings: ApplicationSettingsService,
        workerFactory: WorkersFactoryCommon,
        private units: UnitConversion) {
        super();

        this.waypoints = new WayPointsService(units);
        this.ignoredIssues = new IgnoredIssuesService(this.appSettings);
        this.profileTask = workerFactory.createProfileWorker();
        this.profileTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((data) => this.continueCalculation(data));
        this.profileTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());

        this.diveInfoTask = workerFactory.createDiveInfoWorker();
        this.diveInfoTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((calculated) => this.finishDiveInfo(calculated));
        this.diveInfoTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());

        this.consumptionTask = workerFactory.createConsumptionWorker();
        this.consumptionTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((data) => this.finishConsumption(data));
        this.consumptionTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());
    }

    /**
     * 手动触发潜水档案计算（非自动调用）
     * 验证潜水 ID 有效性，标记计算开始，创建并提交档案计算任务到后台 worker
     * @param diveId 潜水计划 ID
     */
    /** Not called by default, needs to be called manually */
    public calculate(diveId: number): void {
        const dive = this.schedules.byId(diveId);
        if(!dive) {
            return;
        }

        Logger.debug(`Planner calculated: ${diveId}`);
        this.schedules.markStart(diveId);
        const profileRequest = this.createPlanRequest(dive);
        this.profileTask.calculate(profileRequest);
    }

    /**
     * 继续处理档案计算结果
     * 将 DTO 结果转换为领域模型，更新潜水结果的 waypoints 和最终组织惰性气体
     * 如果潜水在水面结束则继续处理档案，否则标记失败
     * @param result 后台 worker 返回的档案计算结果
     */
    private continueCalculation(result: ProfileResultDto): void {
        // still we may assign result to wrong dive after a dive is removed and Ids are rearranged
        // but there should be following schedule to fix it
        const dive = this.schedules.byId(result.diveId);
        if(!dive) {
            return;
        }

        const tankData = dive.tanksService.tankData;
        const calculatedProfile = DtoSerialization.toProfile(result.profile, tankData);
        const diveResult = dive.diveResult;
        const wayPoints = this.wayPointsFromResult(calculatedProfile);
        const profile = calculatedProfile.errors.length > 0 ? [] : calculatedProfile.segments;
        diveResult.updateProfile(wayPoints, calculatedProfile.finalTissues, profile);

        if (diveResult.endsOnSurface) {
            this.processCalculatedProfile(result.profile, dive);
        } else {
            // fires info finished before the profile finished, case of error it doesn't matter
            // 在档案结束前触发 info finished，出错时不影响
            diveResult.endFailed();
            this.sendFailedEvents();
        }
    }

    /**
     * 处理已计算的档案，启动详细信息和气体消耗计算
     * 根据计算出的档案段创建潜水信息请求和气体消耗请求，分别提交给后台 worker
     * @param calculatedProfile 已计算的档案数据
     * @param dive 潜水计划
     */
    private processCalculatedProfile(calculatedProfile: CalculatedProfileDto, dive: DiveSchedule) {
        const infoRequest = this.createPlanRequest(dive) as DiveInfoRequestDto;
        infoRequest.calculatedProfile = calculatedProfile.segments;
        infoRequest.calculatedTissues = calculatedProfile.finalTissues;
        infoRequest.eventOptions = this.createEventOptions();
        const previousResult = this.schedules.previousDiveResult(dive.id);
        infoRequest.previousCns = previousResult?.cns ?? 0;
        infoRequest.previousCnsExposures = previousResult?.cnsExposures ?? [];
        this.diveInfoTask.calculate(infoRequest);

        // 获取前一次潜水结束时的组织惰性气体状态，用于计算间隔时间后的脱饱和
        const previousTissues = this.schedules.previousDiveTissues(dive.id);
        const consumptionRequest = {
            diveId: dive.id,
            isComplex: this.viewSwitch.isComplex,
            plan: infoRequest.plan,
            profile: calculatedProfile.segments,
            options: infoRequest.options,
            consumptionOptions: {
                diver: DtoSerialization.fromDiver(dive.optionsService.getDiver()),
                primaryTankReserve: this.appSettings.primaryTankReserve,
                stageTankReserve: this.appSettings.stageTankReserve
            },
            tanks: infoRequest.tanks,
            previousTissues: previousTissues,
            surfaceInterval: dive.surfaceInterval
        };

        this.consumptionTask.calculate(consumptionRequest);
        this.dispatcher.sendWayPointsCalculated(dive.id);
    }

    /**
     * 从潜水计划创建可序列化的请求 DTO
     * 收集潜水 ID、气瓶数据、深度段、选项和前一次潜水组织状态
     * @param dive 潜水计划
     * @returns 用于后台 worker 的序列化请求对象
     */
    private createPlanRequest(dive: DiveSchedule): PlanRequestDto {
        const previousTissues = this.schedules.previousDiveTissues(dive.id);
        return PlanRequestFactory.create(dive, previousTissues);
    }

    /**
     * 从计算结果中提取 waypoints（路径点）
     * 如果档案存在错误则返回空数组，否则根据档案段计算 waypoints
     * @param calculatedProfile 计算后的档案
     * @returns waypoints 数组
     */
    private wayPointsFromResult(calculatedProfile: CalculatedProfile): WayPoint[] {
        if(calculatedProfile.errors.length > 0) {
            return [];
        }

        return this.waypoints.calculateWayPoints(calculatedProfile.segments);
    }

    /**
     * 处理档案计算失败
     * 由于无法区分哪个档案失败，采取保守策略：重置所有潜水的计算状态并发送失败事件
     */
    private profileFailed(): void {
        // We are unable to distinguish, which profile failed, so panic and reset all.
        // 无法确定是哪个档案失败，所以重置所有潜水的结果
        this.schedules.dives.forEach(d => d.diveResult.endFailed());
        this.sendFailedEvents();
    }

    /**
     * 完成潜水信息计算
     * 将详细的减压信息、事件、密度等更新到潜水结果中，并触发完成事件
     * 会过滤掉用户忽略的问题事件
     * @param diveInfoResult 潜水信息计算结果
     */
    private finishDiveInfo(diveInfoResult: DiveInfoResultDto): void {
        const dive = this.schedules.byId(diveInfoResult.diveId);
        if(!dive) {
            return;
        }

        const diveResult = dive.diveResult;
        const events = DtoSerialization.toEvents(diveInfoResult.events);
        // 过滤掉用户在设置中忽略的事件类型
        const filteredEvents = this.ignoredIssues.filterIgnored(events.items)
            .map(e => new BoundEvent(this.units, e));
        const density = DtoSerialization.toDensity(diveInfoResult.density);
        diveResult.updateDiveInfo(
            diveInfoResult.noDeco,
            dive.depths.notEnoughTime,
            dive.depths.planDuration,
            diveInfoResult.averageDepth,
            diveInfoResult.surfaceGradient,
            diveInfoResult.offgasingStartTime,
            diveInfoResult.offgasingStartDepth,
            diveInfoResult.otu,
            diveInfoResult.cns,
            density,
            // ceilings and overpressures have simple data, no custom conversion needed
            // ceilings and overpressures 数据的结构简单，无需自定义转换
            diveInfoResult.ceilings,
            diveInfoResult.tissueOverPressures,
            filteredEvents,
            diveInfoResult.dailyCns,
            diveInfoResult.cnsExposures,
            events.items,
            diveInfoResult.tissues
        );
        this.fireFinishedEvents(dive);
    }

    /**
     * 完成气体消耗计算
     * 更新各气瓶的消耗数据，计算回气压力、转水时间、紧急上升路径等
     * 并将结果更新到潜水结果中，触发完成事件
     * @param result 气体消耗计算结果
     */
    private finishConsumption(result: ConsumptionResultDto): void {
        const dive = this.schedules.byId(result.diveId);
        if(!dive) {
            return;
        }

        const tanks = dive.tanksService;
        // result of a plan with other tanks arrived after the tanks were changed, the following result will be applied
        if (result.tanks.length !== tanks.tanks.length) {
            return;
        }

        tanks.copyTanksConsumption(result.tanks);
        const diveResult = dive.diveResult;
        const turnPressure = tanks.calculateTurnPressure();
        // this needs to be moved to each gas or do we have other option?
        // 是否需要返回的判断逻辑待优化，可能需要移到每个气体配置中
        const needsReturn = dive.depths.needsReturn && tanks.singleTank;
        const turnTime = Precision.floor(dive.depths.planDuration / 2);
        const emergencyAscentSegments = DtoSerialization.toSegments(result.emergencyAscent, tanks.tankData);
        const ascentStart = dive.depths.startAscentTime;
        // 计算紧急上升的 waypoints，从开始上升的时间点计算
        const emergencyAscent = this.waypoints.calculateWayPoints(emergencyAscentSegments, ascentStart);
        const consumedGases = DtoSerialization.toConsumedGases(result.gases);

        diveResult.updateConsumption(
            result.maxTime,
            result.timeToSurface,
            ascentStart,
            turnPressure,
            turnTime,
            needsReturn,
            !tanks.enoughGas,
            emergencyAscent,
            consumedGases
        );

        this.fireFinishedEvents(dive);
    }

    /**
     * 创建事件选项 DTO
     * 包含潜水过程中各种事件的配置，如最大气体密度限值
     * @returns 事件选项对象
     */
    private createEventOptions(): EventOptionsDto {
        return {
            maxDensity: this.appSettings.settings.maxGasDensity
        };
    }

    /**
     * 触发潜水计算完成事件
     * 只有当潜水结果不再处于运行状态时才发送计算完成事件
     * 避免在潜水被取消时发送错误的完成信号
     * @param dive 潜水计划
     */
    private fireFinishedEvents(dive: DiveSchedule) {
        if(!dive.diveResult.running) {
            this.dispatcher.sendInfoCalculated(dive.id);
        }
    }

    /**
     * 发送计算失败事件
     * 当档案计算失败时触发，由于无法确定是哪个潜水失败，
     * 发送空的 waypoints 和 info 事件，让界面重置显示
     */
    private sendFailedEvents(): void {
        // Fire events, because there will be no continuation.
        // But we dont know which one.
        // It is Ok to send waypoints calculated, since they are already set to empty.
        // 发送失败事件，但无法确定是哪个潜水失败
        // 发送空的 waypoints 是安全的，因为它们已经被设置为空
        this.dispatcher.sendWayPointsCalculated();
        this.dispatcher.sendInfoCalculated();
    }
}
