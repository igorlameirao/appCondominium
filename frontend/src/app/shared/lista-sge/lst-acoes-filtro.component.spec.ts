import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LstAcoesFiltroComponent } from './lst-acoes-filtro.component';
import { iniciarConsultaLista, type EstadoConsultaLista } from './lista-sge-carregamento.util';

describe('LstAcoesFiltroComponent', () => {
  let fixture: ComponentFixture<LstAcoesFiltroComponent>;
  let estado: EstadoConsultaLista;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LstAcoesFiltroComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(LstAcoesFiltroComponent);
    estado = { loading: false, erroCarregamento: null };
    fixture.componentInstance.estado = estado;
    fixture.detectChanges();
  });

  function botaoFiltrar(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.btn-filtrar');
  }

  function botaoLimpar(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.btn-limpar');
  }

  it('exibe spinner e rótulo Filtrando... no motivo filtrar', () => {
    iniciarConsultaLista(estado, 'filtrar');
    fixture.detectChanges();
    expect(botaoFiltrar().textContent?.trim()).toContain('Filtrando...');
    expect(botaoFiltrar().querySelector('.lst-btn-spinner--icone')).toBeTruthy();
    expect(botaoFiltrar().classList.contains('lst-btn--consulta-ativa')).toBeTrue();
    expect(botaoFiltrar().disabled).toBeFalse();
    expect(botaoFiltrar().getAttribute('aria-disabled')).toBe('true');
    expect(botaoLimpar().disabled).toBeTrue();
  });

  it('exibe spinner e rótulo Limpando... no motivo limpar', () => {
    iniciarConsultaLista(estado, 'limpar');
    fixture.detectChanges();
    expect(botaoLimpar().textContent?.trim()).toContain('Limpando...');
    expect(botaoLimpar().querySelector('.lst-btn-spinner--icone')).toBeTruthy();
    expect(botaoLimpar().classList.contains('lst-btn--consulta-ativa')).toBeTrue();
  });

  it('não emite filtrar/limpar quando desabilitado', () => {
    iniciarConsultaLista(estado, 'paginar');
    fixture.detectChanges();
    let filtrou = false;
    let limpou = false;
    fixture.componentInstance.filtrar.subscribe(() => (filtrou = true));
    fixture.componentInstance.limpar.subscribe(() => (limpou = true));
    botaoFiltrar().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    botaoLimpar().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(filtrou).toBeFalse();
    expect(limpou).toBeFalse();
  });

  it('emite filtrar quando idle', () => {
    let filtrou = false;
    fixture.componentInstance.filtrar.subscribe(() => (filtrou = true));
    botaoFiltrar().click();
    expect(filtrou).toBeTrue();
  });
});