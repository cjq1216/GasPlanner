import { AbstractControl } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Injectable } from '@angular/core';

/**
 * 输入控件服务
 * 提供表单控件验证状态判断等辅助功能
 */
@Injectable()
export class InputControls {

    constructor(private numberPipe: DecimalPipe) {}

    /**
     * 判断表单控件是否处于无效状态且已被用户交互
     * 用于在模板中显示验证错误信息
     * @param control - Angular 表单控件，可能为 undefined
     * @returns true 如果控件存在、验证失败、且用户已修改或触摸过该控件
     */
    public controlInValid(control: AbstractControl | undefined): boolean {
        return !!control && control.invalid && (control.dirty || control.touched);
    }
}
