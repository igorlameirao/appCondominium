import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChamadosListComponent } from './chamados-list.component';
import { ChamadosService } from './chamados.service';
import { CategoriaChamadoService } from '../categoriachamado/categoriachamado.service';
import { BlocoService } from '../bloco/bloco.service';
import { UnidadeService } from '../unidade/unidade.service';
import { PermissionService } from '../../core/services/permission.service';

/**
 * Reproduz o sintoma: estrutura (grade/filtros) deve existir sem registros.
 * Antes: *ngIf na tabela removia a grade até a API — card estreito / filtros quebrados.
 */
describe('ChamadosListComponent estrutura dimensional', () => {
  let fixture: ComponentFixture<ChamadosListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChamadosListComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideNativeDateAdapter(),
        {
          provide: ChamadosService,
          useValue: {
            listarAdmin: () => of({ items: [], page: 1, pageSize: 10, totalCount: 0 }),
          },
        },
        {
          provide: CategoriaChamadoService,
          useValue: { getPaged: () => of({ items: [], page: 1, pageSize: 100, totalCount: 0 }) },
        },
        {
          provide: BlocoService,
          useValue: { getPaged: () => of({ items: [], page: 1, pageSize: 200, totalCount: 0 }) },
        },
        {
          provide: UnidadeService,
          useValue: { getPaged: () => of({ items: [], page: 1, pageSize: 500, totalCount: 0 }) },
        },
        { provide: PermissionService, useValue: { can: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChamadosListComponent);
    fixture.componentInstance.paged = null;
    fixture.componentInstance.loading = true;
    fixture.detectChanges();
  });

  it('mantém .lst-grade no DOM durante carregamento sem registros', () => {
    const grade = fixture.nativeElement.querySelector('.lst-grade');
    expect(grade).toBeTruthy();
    expect(grade.querySelectorAll('thead th').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelector('.lst-tabela__scroll.is-loading')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.lst-vazio')?.textContent).toContain('Carregando');
    expect(fixture.nativeElement.querySelector('app-paginacao')).toBeFalsy();
  });

  it('mantém .lst-grade com lista vazia já resolvida', () => {
    const host = fixture.componentInstance;
    host.loading = false;
    host.paged = {
      items: [],
      page: 1,
      pageSize: 10,
      totalCount: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    };
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.lst-grade')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.lst-vazio')?.textContent).toContain('Nenhum chamado');
    expect(fixture.nativeElement.querySelector('.lst-tabela__scroll.is-loading')).toBeFalsy();
  });

  it('expõe modificador de page para largura estrutural (shell), independente dos registros', () => {
    expect(fixture.nativeElement.querySelector('.lst-page--chamados-admin')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.lst-filtros__corpo--chamados')).toBeTruthy();
  });
});
