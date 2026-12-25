import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, delay } from 'rxjs';
import { AuditoriaListComponent } from './auditoria-list.component';
import { AuditoriaService } from './auditoria.service';

describe('AuditoriaListComponent — consulta paginada', () => {
  let fixture: ComponentFixture<AuditoriaListComponent>;
  let component: AuditoriaListComponent;
  let getPaged: jasmine.Spy;

  beforeEach(async () => {
    getPaged = jasmine.createSpy('getPaged').and.returnValue(
      of({
        items: [{ idAuditoria: 1 }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 10,
      }).pipe(delay(10)),
    );

    await TestBed.configureTestingModule({
      imports: [AuditoriaListComponent],
      providers: [
        provideRouter([]),
        provideNativeDateAdapter(),
        provideNoopAnimations(),
        { provide: AuditoriaService, useValue: { getPaged } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditoriaListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('bloqueia limpar durante consulta', fakeAsync(() => {
    component.loadPage(1, undefined, 'inicial');
    const chamadas = getPaged.calls.count();
    component.clearFilter();
    expect(getPaged.calls.count()).toBe(chamadas);
    tick(15);
  }));

  it('modos do indicador refletem carga inicial vs atualização', () => {
    component.loading = true;
    component.possuiResultadosAnteriores = false;
    expect(component.indicadorAreaVazia).toBeTrue();
    expect(component.indicadorSobreGrade).toBeFalse();
    component.possuiResultadosAnteriores = true;
    expect(component.indicadorAreaVazia).toBeFalse();
    expect(component.indicadorSobreGrade).toBeTrue();
  });
});