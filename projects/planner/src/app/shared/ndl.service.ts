import { Injectable } from '@angular/core';
import {
    AlgorithmParams, BuhlmannAlgorithm, DepthConverterFactory, Gas, OpenCircuitBreathing, Options, Time
} from 'scuba-physics';

/**
 * 无减压时间限制结果
 * 用于存储特定深度下的最大安全免减压潜水时间
 */
export class NdlLimit {
    /** 深度（米），潜水员所处深度 */
    public depth = 0;
    /** 时间限制，特定深度下不需减压的最大停留时间（默认为1小时） */
    public limit = Time.oneHour;
}

/**
 * 无减压极限（NDL）计算服务
 * 基于 Bühlmann ZHL-16C 算法计算免减压时间限制
 * 用于休闲潜水计划，帮助潜水员了解在不同深度下可安全停留的时长
 */
@Injectable()
export class NdlService {
    /**
     * 计算给定气体和选项组合下，各个深度对应的无减压极限
     *
     * @param gas 呼吸气体混合物，包含气体成分（氧气、氮气等）
     * @param options 潜水选项，包含最大氧分压、减压停留间距等参数
     * @returns NdlLimit 数组，每项包含深度和该深度下的免减压时间限制
     */
    public calculate(gas: Gas, options: Options): NdlLimit[] {
        const results: NdlLimit[] = [];
        const depthConverter = new DepthConverterFactory(options).create();
        // 计算气体的最大使用深度（MOD）
        const maxDepthBars = gas.mod(options.maxPpO2);
        let mod = depthConverter.fromBar(maxDepthBars);
        // 安全限制：休闲潜水最大深度不超过42米
        if(mod > 42) {
            mod = 42;
        }

        // 创建 Bühlmann 算法实例用于计算免减压时间
        const algorithm = new BuhlmannAlgorithm();
        const breathing = new OpenCircuitBreathing(depthConverter);

        // 遍历从12米到MOD的深度范围，12米是休闲潜水的常见起始深度
        for(let depth = 12; depth <= mod; depth += options.decoStopDistance) {
            const parameters = AlgorithmParams.forSimpleDive(depth, gas, options, breathing);
            // 计算该深度下的无减压时间限制
            const duration = algorithm.noDecoLimit(parameters);
            const found: NdlLimit = {
                depth: depth,
                limit: duration
            };
            results.push(found);
        }

        return results;
    }
}
