import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Paginacao } from './paginacao';

describe('Paginacao (modo sge)', () => {
  let fixture: ComponentFixture<Paginacao>;
  let component: Paginacao;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Paginacao],
    }).compileComponents();
    fixture = TestBed.createComponent(Paginacao);
    component = fixture.componentInstance;
    component.modo = 'sge';
    component.pagina = 2;
    component.total = 40;
    component.tamanho = 10;
    fixture.detectChanges();
  });

  it('ir não emite mudança de página com consultaEmAndamento', () => {
    component.consultaEmAndamento = true;
    fixture.detectChanges();
    let nova: number | undefined;
    component.paginaChange.subscribe(p => (nova = p));
    component.ir(3);
    expect(nova).toBeUndefined();
  });

  it('controles SGE ficam inert durante consulta', () => {
    component.consultaEmAndamento = true;
    fixture.detectChanges();
    const controles = fixture.nativeElement.querySelector('.lst-paginacao__controles');
    expect(controles.hasAttribute('inert')).toBeTrue();
    const botoes = controles.querySelectorAll('button');
    for (const btn of botoes) {
      expect(btn.disabled).toBeTrue();
    }
  });

  it('emite paginaChange quando consulta não está em andamento', () => {
    component.consultaEmAndamento = false;
    let nova: number | undefined;
    component.paginaChange.subscribe(p => (nova = p));
    component.ir(3);
    expect(nova).toBe(3);
  });

  it('confirmar respeita consultaEmAndamento no modo legado', () => {
    component.modo = 'legado';
    component.consultaEmAndamento = true;
    component.rascunho = 3;
    fixture.detectChanges();
    let nova: number | undefined;
    component.paginaChange.subscribe(p => (nova = p));
    component.confirmar();
    expect(nova).toBeUndefined();
  });
});