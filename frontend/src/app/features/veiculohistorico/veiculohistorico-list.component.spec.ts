import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { VeiculoHistoricoListComponent } from './veiculohistorico-list.component';
import { VeiculoAcessoService } from '../veiculoacesso/veiculoacesso.service';
import { UnidadeService } from '../unidade/unidade.service';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';

describe('VeiculoHistoricoListComponent — carga inicial', () => {
  let fixture: ComponentFixture<VeiculoHistoricoListComponent>;
  let component: VeiculoHistoricoListComponent;
  let listarHistorico: jasmine.Spy;

  const registro = {
    idVeiculoMovimentacao: 27,
    idVeiculo: 6,
    placa: 'KZA5J98',
    dataHoraEntrada: '2026-12-24T11:32:30.808',
    dataHoraSaida: '2026-12-25T13:13:23.880',
    finalidadeEntrada: 1,
    saidaAvulsa: false,
  };

  beforeEach(async () => {
    listarHistorico = jasmine.createSpy('listarHistorico').and.callFake((page: number, pageSize: number) =>
      of({
        items: [registro],
        totalCount: 1,
        totalPages: 1,
        page,
        pageSize,
        hasPreviousPage: false,
        hasNextPage: false,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [VeiculoHistoricoListComponent],
      providers: [
        provideRouter([]),
        provideNativeDateAdapter(),
        provideNoopAnimations(),
        { provide: VeiculoAcessoService, useValue: { listarHistorico } },
        {
          provide: UnidadeService,
          useValue: { getPaged: () => of({ items: [], totalCount: 0, totalPages: 0, page: 1, pageSize: 500 }) },
        },
        { provide: PermissionService, useValue: { can: () => true } },
        { provide: ToastService, useValue: { showWarning: () => undefined, showError: () => undefined } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VeiculoHistoricoListComponent);
    component = fixture.componentInstance;
  });

  it('dispara uma única consulta inicial de movimentações', fakeAsync(() => {
    fixture.detectChanges();
    tick(50);
    expect(listarHistorico).toHaveBeenCalledTimes(1);
  }));

  it('mantém cabeçalho da grade visível durante a carga inicial', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.vh-grade-historico thead th')).not.toBeNull();
  });

  it('exibe carregamento inicial sem Mostrando 0 registros', () => {
    expect(component.aguardandoCargaInicial).toBeTrue();
    expect(component.indicadorAreaVazia).toBeTrue();
    expect(component.mensagemCarregamentoExibida).toBe('Carregando registros...');
    expect(component.rodapeCargaInicial).toBeTrue();
    fixture.detectChanges();
    const resumo: HTMLElement | null = fixture.nativeElement.querySelector('.lst-paginacao__resumo');
    expect(resumo?.textContent?.trim()).toBe('Carregando registros...');
    expect(fixture.nativeElement.querySelector('app-paginacao')).toBeNull();
  });

  it('modos do indicador refletem carga inicial vs atualização', fakeAsync(() => {
    component.loading = true;
    component.possuiResultadosAnteriores = false;
    expect(component.indicadorAreaVazia).toBeTrue();
    expect(component.indicadorSobreGrade).toBeFalse();
    component.possuiResultadosAnteriores = true;
    expect(component.indicadorAreaVazia).toBeFalse();
    expect(component.indicadorSobreGrade).toBeTrue();
    tick();
  }));

  it('não repete a consulta quando o viewport reduz pageSize e todos os registros já estão na página', fakeAsync(() => {
    fixture.detectChanges();
    tick(50);
    listarHistorico.calls.reset();
    component.page = 1;
    component.pageSize = 10;
    component.paged = {
      items: [registro as never],
      totalCount: 1,
      totalPages: 1,
      page: 1,
      pageSize: 10,
      hasPreviousPage: false,
      hasNextPage: false,
    };
    component.aplicarTamanhoPagina(6);
    tick();
    expect(listarHistorico).not.toHaveBeenCalled();
    expect(component.pageSize).toBe(6);
  }));

  it('repete a consulta quando o novo pageSize não cobre todos os registros da página', fakeAsync(() => {
    listarHistorico.and.callFake((page: number, pageSize: number) =>
      of({
        items: [registro, { ...registro, idVeiculoMovimentacao: 28, placa: 'TTM3F10' }],
        totalCount: 8,
        totalPages: 2,
        page,
        pageSize,
        hasPreviousPage: false,
        hasNextPage: true,
      }),
    );
    fixture.detectChanges();
    tick(50);
    listarHistorico.calls.reset();
    component.page = 1;
    component.pageSize = 10;
    component.paged = {
      items: [registro as never, { ...registro, idVeiculoMovimentacao: 28, placa: 'TTM3F10' } as never],
      totalCount: 8,
      totalPages: 1,
      page: 1,
      pageSize: 10,
      hasPreviousPage: false,
      hasNextPage: false,
    };
    component.aplicarTamanhoPagina(6);
    tick();
    expect(listarHistorico).toHaveBeenCalled();
  }));

  it('formata saída persistida sem deslocar o relógio civil', () => {
    expect(component.formatarDataHora('2026-12-25T13:13:23.880')).toContain('13:13');
    expect(component.formatarDataHora('2026-12-25T11:47:33.404')).toContain('11:47');
  });
});
