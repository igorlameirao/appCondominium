import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, delay } from 'rxjs';
import { UnidadeListComponent } from './unidade-list.component';
import { UnidadeService } from './unidade.service';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';

describe('UnidadeListComponent — consulta paginada', () => {
  let fixture: ComponentFixture<UnidadeListComponent>;
  let component: UnidadeListComponent;
  let getPaged: jasmine.Spy;

  beforeEach(async () => {
    getPaged = jasmine.createSpy('getPaged').and.returnValue(
      of({
        items: [{ idUnidade: 1, numero: '101' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 10,
      }).pipe(delay(10)),
    );

    await TestBed.configureTestingModule({
      imports: [UnidadeListComponent],
      providers: [
        provideRouter([]),
        { provide: UnidadeService, useValue: { getPaged, delete: () => of(undefined) } },
        { provide: PermissionService, useValue: { can: () => true } },
        { provide: ToastService, useValue: { showError: () => undefined } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UnidadeListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('bloqueia filtrar concorrente', fakeAsync(() => {
    component.loadPage(1, undefined, 'filtrar');
    component.applyFilter();
    expect(getPaged.calls.count()).toBe(1);
    tick(15);
  }));

  it('descarta resposta obsoleta', fakeAsync(() => {
    getPaged.and.returnValues(
      of({
        items: [{ idUnidade: 1, numero: 101, blocoDescricao: 'ANTIGA' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 10,
      }).pipe(delay(25)),
      of({
        items: [{ idUnidade: 2, numero: 202, blocoDescricao: 'NOVA' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 12,
      }).pipe(delay(5)),
    );
    component.possuiResultadosAnteriores = true;
    component.loadPage(1, undefined, 'redimensionar');
    component.loadPage(1, 12, 'redimensionar');
    tick(8);
    expect(component.paged?.items?.[0]?.blocoDescricao).toBe('NOVA');
    tick(30);
    expect(component.paged?.items?.[0]?.blocoDescricao).toBe('NOVA');
  }));
});