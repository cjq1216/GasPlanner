import { Injectable } from '@angular/core';

/**
 * URL 工具服务类
 * 统一管理应用中各种资源的路径生成，包括项目地址、帮助文档、图片等
 */
@Injectable({
  providedIn: 'root',
})
export class Urls {
    /** 当资源不可用时返回的占位符路径 */
    public static readonly notAvailable = 'not-available';
    /** GitHub 项目仓库根地址 */
    private static readonly rootUrl = 'https://github.com/cjq1216/GasPlanner';
    /** 静态文档资源在 assets 下的相对路径 */
    private static readonly assetsDoc = 'assets/doc/';

    /**
     * 获取项目 GitHub 仓库地址
     * @returns 项目根 URL
     */
    public get projectUrl(): string {
        return Urls.rootUrl;
    }

    /**
     * 生成帮助文档 Markdown 文件的完整 URL
     * @param fileName 文档文件名（不含扩展名）
     * @returns assets/doc/ 目录下的 .md 文件完整路径
     */
    public helpMarkdownUrl(fileName: string): string {
        return Urls.assetsDoc + `${fileName}.md`;
    }

    /**
     * 生成帮助页面路由路径
     * @param document 文档标识符
     * @param anchor 页面内锚点（可选），用于定位到特定章节
     * @returns 相对于 /help/ 的路由路径
     */
    public helpUrl(document: string, anchor?: string): string {
        const anchorPath = anchor ?? '';
        return `/help/${document}/${anchorPath}`;
    }

    /**
     * 生成静态图片资源的完整 URL
     * @param imageName 图片名称，支持 ./ 前缀格式
     * @returns assets/doc/ 目录下的图片完整路径
     */
    public imageUrl(imageName: string): string {
        // 移除 ./ 前缀，保持路径格式一致
        imageName = imageName.replace('./', '');
        return Urls.assetsDoc + imageName;
    }

    /** 获取项目分享演示文稿的访问路径 */
    public get projectSharingDeckUrl(): string {
        return 'assets/presentations/project-sharing.html';
    }
}
