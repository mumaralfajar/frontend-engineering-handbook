// File: src/app/core/dynamic-form-builder.service.ts
import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators, type ValidatorFn } from '@angular/forms';

export interface DynamicFieldSchema {
  readonly key: string;
  readonly required?: boolean;
  readonly min?: number;
  readonly initialValue?: string | number;
}

@Injectable({ providedIn: 'root' })
export class DynamicFormBuilderService {
  buildFormGroup(schemas: readonly DynamicFieldSchema[]): FormGroup {
    const group: Record<string, FormControl> = {};
    for (const field of schemas) {
      const validators: ValidatorFn[] = [];
      if (field.required) validators.push(Validators.required);
      if (typeof field.min === 'number') validators.push(Validators.min(field.min));
      group[field.key] = new FormControl(field.initialValue ?? '', validators);
    }
    return new FormGroup(group);
  }
}
