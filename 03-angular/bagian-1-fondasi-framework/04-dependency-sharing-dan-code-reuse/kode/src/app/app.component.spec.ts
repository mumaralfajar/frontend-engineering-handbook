// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 04 — DI inject(), hostDirectives & MaskNikPipe', () => {
  it('menyuntikkan token, menerapkan MaskNikPipe BR-04, dan menjalankan hostDirectives', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const nikEl = fixture.nativeElement.querySelector('[data-testid="masked-nik"]');
    const prefixEl = fixture.nativeElement.querySelector('[data-testid="prefix"]');
    expect(nikEl?.textContent).toContain('3171********0001');
    expect(prefixEl?.textContent).toContain('DEFAULT');

    fixture.nativeElement.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();

    expect(fixture.nativeElement.getAttribute('data-hovered')).toBe('true');
    expect(fixture.componentInstance.audit.entries()).toEqual(['hover:cif-row']);
  });
});
