import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, delay } from 'rxjs';
import { VeiculoListComponent } from './veiculo-list.component';
import { VeiculoService } from './veiculo.service';
import { UnidadeService } from '../unidade/unidade.service';
import { PermissionService } from '../../core/services/permission.service';

describe('VeiculoListComponent — consulta paginada', () => {
  let fixture: ComponentFixture<VeiculoListComponent>;
  let component: VeiculoListComponent;
  let getPaged: jasmine.Spy;

  beforeEach(async () => {
    getPaged = jasmine.createSpy('getPaged').and.returnValue(
      of({
        items: [{ idVeiculo: 1, placa: 'ABC1D23' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 10,
      }).pipe(delay(20)),
    );

    await TestBed.configureTestingModule({
      imports: [VeiculoListComponent],
      providers: [
        provideRouter([]),
        {
          provide: VeiculoService,
          useValue: { getPaged },
        },
        {
          provide: UnidadeService,
          useValue: { getPaged: () => of({ items: [], totalCount: 0, totalPages: 0, page: 1, pageSize: 500 }) },
        },
        {
          provide: PermissionService,
          useValue: { can: () => true },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VeiculoListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('bloqueia limpar e paginar enquanto consulta em andamento', fakeAsync(() => {
    component.loadPage(1, undefined, 'filtrar');
    expect(component.loading).toBeTrue();
    const chamadasInicio = getPaged.calls.count();
    component.clearFilter();
    component.loadPage(2, undefined, 'paginar');
    expect(getPaged.calls.count()).toBe(chamadasInicio);
    tick(25);
  }));

  it('descarta resposta obsoleta quando nova consulta é disparada', fakeAsync(() => {
    tick(50);
    getPaged.calls.reset();
    getPaged.and.returnValues(
      of({
        items: [{ idVeiculo: 9, placa: 'VELHA' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 10,
      }).pipe(delay(30)),
      of({
        items: [{ idVeiculo: 2, placa: 'NOVA1' }],
        totalCount: 1,
        totalPages: 1,
        page: 1,
        pageSize: 12,
      }).pipe(delay(5)),
    );
    component.possuiResultadosAnteriores = true;
    component.pageSize = 10;
    component.loadPage(1, 10, 'redimensionar');
    component.loadPage(1, 12, 'redimensionar');
    tick(8);
    expect(component.paged?.items?.[0]?.placa).toBe('NOVA1');
    tick(30);
    expect(component.paged?.items?.[0]?.placa).toBe('NOVA1');
  }));

  it('não navega para edição durante loading', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    component.loading = true;
    component.goEdit({ idVeiculo: 1 } as never);
    expect(navigate).not.toHaveBeenCalled();
  });
});