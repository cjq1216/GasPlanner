import {
    ComputerRequestDto,
    ComputerResultDto,
    ConsumptionRequestDto,
    ConsumptionResultDto,
    DiveInfoRequestDto,
    DiveInfoResultDto,
    ProfileRequestDto,
    ProfileResultDto,
    RestIntervalRequestDto,
    RestIntervalResultDto
} from './serialization.model';
import {
    BackgroundTask, IBackgroundTask,
    IRestartableTask, RestartableBackgroundTask
} from '../workers/background-task';
import { WorkersFactoryCommon } from './serial.workers.factory';

/**
 * Web Worker 工厂类
 * 负责创建和管理潜水计算相关的 Web Worker 实例
 * 继承自 WorkersFactoryCommon，使用 BackgroundTask 包装原生 Worker 以支持任务管理
 */
export class WorkersFactory extends WorkersFactoryCommon {
    /**
     * 创建潜水剖面计算 Worker
     * 用于在后台线程执行潜水剖面规划计算，包括减压停留、梯度因子控制等
     * @returns 包装了 profile.worker 的 BackgroundTask 实例
     */
    public createProfileWorker(): IBackgroundTask<ProfileRequestDto, ProfileResultDto> {
        const profileWorker = new Worker(new URL('../workers/profile.worker', import.meta.url));
        return new BackgroundTask<ProfileRequestDto, ProfileResultDto>(profileWorker);
    }

    /**
     * 创建潜水信息计算 Worker
     * 用于在后台线程计算潜水基本信息，如免减压极限、所需气体量等
     * @returns 包装了 diveInfo.worker 的 BackgroundTask 实例
     */
    public createDiveInfoWorker(): IBackgroundTask<DiveInfoRequestDto, DiveInfoResultDto> {
        const diveInfoWorker = new Worker(new URL('../workers/diveInfo.worker', import.meta.url));
        return new BackgroundTask<DiveInfoRequestDto, DiveInfoResultDto>(diveInfoWorker);
    }

    /**
     * 创建气体消耗计算 Worker
     * 用于在后台线程计算潜水过程中的气体消耗情况，包括当前钢瓶余量、预计消耗等
     * @returns 包装了 consumption.worker 的 BackgroundTask 实例
     */
    public createConsumptionWorker(): IBackgroundTask<ConsumptionRequestDto, ConsumptionResultDto> {
        const consumptionWorker = new Worker(new URL('../workers/consumption.worker', import.meta.url));
        return new BackgroundTask<ConsumptionRequestDto, ConsumptionResultDto>(consumptionWorker);
    }

    public createComputerWorker(): IRestartableTask<ComputerRequestDto, ComputerResultDto> {
        return new RestartableBackgroundTask<ComputerRequestDto, ComputerResultDto>(
            () => new Worker(new URL('../workers/computer.worker', import.meta.url)));
    }

    public createRestIntervalWorker(): IRestartableTask<RestIntervalRequestDto, RestIntervalResultDto> {
        return new RestartableBackgroundTask<RestIntervalRequestDto, RestIntervalResultDto>(
            () => new Worker(new URL('../workers/restInterval.worker', import.meta.url)));
    }
}
