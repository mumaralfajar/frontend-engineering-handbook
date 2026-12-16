// File: src/app/shared/mask-nik.pipe.ts
import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({
  name: 'maskNik',
  pure: true,
})
export class MaskNikPipe implements PipeTransform {
  transform(nik: string): string {
    const clean = nik.trim();
    if (clean.length < 8) return clean;
    return `${clean.slice(0, 4)}${'*'.repeat(clean.length - 8)}${clean.slice(-4)}`;
  }
}
