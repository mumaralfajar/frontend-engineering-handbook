// File: src/app/mask-nik.pipe.ts
import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({
  name: 'maskNik',
  pure: true,
})
export class MaskNikPipe implements PipeTransform {
  transform(nik: string): string {
    const clean = nik.trim();
    if (clean.length < 8) return clean;
    const head = clean.slice(0, 4);
    const tail = clean.slice(-4);
    return `${head}${'*'.repeat(clean.length - 8)}${tail}`;
  }
}
