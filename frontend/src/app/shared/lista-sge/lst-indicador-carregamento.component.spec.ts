import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LstIndicadorCarregamentoComponent } from './lst-indicador-carregamento.component';

describe('LstIndicadorCarregamentoComponent', () => {
  let fixture: ComponentFixture<LstIndicadorCarregamentoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LstIndicadorCarregamentoComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(LstIndicadorCarregamentoComponent);
    fixture.detectChanges();
  });

  it('oculta indicador quando visivel é false', () => {
    fixture.componentInstance.visivel = false;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.lst-carregamento__painel')).toBeNull();
  });

  it('modo sobreposicao: mensagem com role status', () => {
    fixture.componentInstance.visivel = true;
    fixture.componentInstance.modo = 'sobreposicao';
    fixture.componentInstance.mensagem = 'Atualizando resultados...';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.lst-carregamento-casca--sobreposicao')).toBeTruthy();
    const painel = fixture.nativeElement.querySelector('.lst-carregamento__painel');
    expect(painel).toBeTruthy();
    expect(painel.getAttribute('role')).toBe('status');
    expect(painel.querySelector('.lst-btn-spinner--grade')).toBeTruthy();
    expect(painel.textContent).toContain('Atualizando resultados...');
  });

  it('modo vazio: mensagem na área de conteúdo', () => {
    fixture.componentInstance.visivel = true;
    fixture.componentInstance.modo = 'vazio';
    fixture.componentInstance.mensagem = 'Carregando registros...';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.lst-carregamento-casca--vazio')).toBeTruthy();
    const painel = fixture.nativeElement.querySelector('.lst-carregamento__painel');
    expect(painel).toBeTruthy();
    expect(painel.textContent).toContain('Carregando registros...');
  });
});