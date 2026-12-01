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
import { IBackgroundTask, IRestartableTask } from '../workers/background-task';
import { Subject } from 'rxjs';
import { PlanningTasks } from '../workers/planning.tasks';
import { ComputerTasks } from '../workers/computer.tasks';

/**
 * 潜水计算工作器工厂类
 * 用于创建各种后台计算任务的工作器，支持异步执行减压计算、潜水信息和气体消耗计算
 * 注意：此类在测试环境中用于避免并行计算导致的问题
 */
/** Used to avoid parallelism in tests */
export class WorkersFactoryCommon {
    /**
     * 创建减压计算工作器
     * @returns 返回包含计算结果 Observable 和失败信号的工作器实例
     *          调用 calculate() 方法后，结果通过 calculated$ 发布
     *          计算过程中发生异常时通过 failed$ 发出信号
     */
    public createProfileWorker(): IBackgroundTask<ProfileRequestDto, ProfileResultDto> {
        const subject = new Subject<ProfileResultDto>();
        const failedSubject = new Subject<void>();
        return {
            calculated$: subject,
            calculate: (request: ProfileRequestDto): void => {
                this.tryAction((r) => PlanningTasks.calculateDecompression(r), request, subject, failedSubject);
            },
            failed$: failedSubject,
        };
    }

    /**
     * 创建潜水信息服务工作器
     * @returns 返回潜水信息计算的工作器实例
     *          用于获取指定潜水配置文件的详细潜水信息（如最深深度、底部时间等）
     */
    public createDiveInfoWorker(): IBackgroundTask<DiveInfoRequestDto, DiveInfoResultDto> {
        const subject = new Subject<DiveInfoResultDto>();
        const failedSubject = new Subject<void>();
        return {
            calculated$: subject,
            calculate: (request: DiveInfoRequestDto): void => {
                this.tryAction((r) => PlanningTasks.diveInfo(r), request, subject, failedSubject);
            },
            failed$: failedSubject,
        };
    }

    /**
     * 创建气体消耗计算工作器
     * @returns 返回气体消耗计算的工作器实例
     *          用于计算潜水过程中的气体消耗量（基于呼吸率和水下时间）
     */
    public createConsumptionWorker(): IBackgroundTask<ConsumptionRequestDto, ConsumptionResultDto> {
        const subject = new Subject<ConsumptionResultDto>();
        const failedSubject = new Subject<void>();
        return {
            calculated$: subject,
            calculate: (request: ConsumptionRequestDto): void => {
                this.tryAction((r) => PlanningTasks.calculateConsumption(r), request, subject, failedSubject);
            },
            failed$: failedSubject,
        };
    }

    public createComputerWorker(): IRestartableTask<ComputerRequestDto, ComputerResultDto> {
        const subject = new Subject<ComputerResultDto>();
        const failedSubject = new Subject<void>();
        return {
            calculated$: subject,
            calculate: (request: ComputerRequestDto): void => {
                try {
                    ComputerTasks.calculate(request, (message) => subject.next(message));
                } catch {
                    failedSubject.next();
                }
            },
            failed$: failedSubject,
            cancel: (): void => {
                // synchronous calculation is always finished, nothing to interrupt
            },
            terminate: (): void => {
                // no background thread to stop
            }
        };
    }

    public createRestIntervalWorker(): IRestartableTask<RestIntervalRequestDto, RestIntervalResultDto> {
        const subject = new Subject<RestIntervalResultDto>();
        const failedSubject = new Subject<void>();
        return {
            calculated$: subject,
            calculate: (request: RestIntervalRequestDto): void => {
                this.tryAction((r) => PlanningTasks.restIntervalTissues(r), request, subject, failedSubject);
            },
            failed$: failedSubject,
            cancel: (): void => {
                // synchronous calculation is always finished, nothing to interrupt
            },
            terminate: (): void => {
                // no background thread to stop
            }
        };
    }

    /**
     * 执行计算任务并处理异常的私有方法
     * @param action - 要执行的计算函数，接收请求并返回结果
     * @param request - 计算请求参数
     * @param subject$ - 成功结果的发布主题，计算成功时结果通过此主题发出
     * @param failed$ - 失败信号的发布主题，执行过程中发生异常时发出
     * @description 此方法模拟 Web Worker 的错误处理机制：
     *              - 正常情况下将计算结果通过 subject$ 发布
     *              - 发生异常时通过 failed$ 发出失败信号，便于调用方处理
     */
    /** simulate worker error reporting */
    private tryAction<TRequest, TResponse>(action: (r: TRequest) => TResponse,
        request: TRequest, subject$: Subject<TResponse>, failed$: Subject<void>): void {
        try {
            const result = action(request);
            subject$.next(result);
        } catch {
            failed$.next();
        }
    }
}
