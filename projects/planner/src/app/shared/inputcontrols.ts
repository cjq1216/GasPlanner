import { AbstractControl } from '@angular/forms';
import { FieldState } from '@angular/forms/signals';

// A signal form field where we don't care about the value, only the state
type SignalFieldState =
    Pick<FieldState<unknown>, 'invalid' | 'dirty' | 'touched'>;

/**
 * 输入控件服务
 * 提供表单控件验证状态判断等辅助功能
 */
export class InputControls {
    /** For reactive forms */
    public static isControlInvalid(control: AbstractControl | null | undefined): boolean {
        return !!control && control.invalid && (control.dirty || control.touched);
    }

    /** For signal forms */
    public static isFieldInvalid(field: SignalFieldState | null | undefined): boolean {
        return !!field && field.invalid() && (field.dirty() || field.touched());
    }
}
