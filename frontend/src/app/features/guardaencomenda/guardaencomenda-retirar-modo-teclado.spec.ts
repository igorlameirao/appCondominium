import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { GuardaEncomendaRetirarComponent } from './guardaencomenda-retirar.component';
import { GuardaEncomendaService } from './guardaencomenda.service';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { UnidadeService } from '../unidade/unidade.service';

type Modo = 'destinatario' | 'terceiro' | 'passaporte';

function teclaSeta(
  component: GuardaEncomendaRetirarComponent,
  key: 'ArrowLeft' | 'ArrowRight',
): void {
  const cartao = document.createElement('button');
  cartao.className = 'ge-mor-det__tipo ge-ret__tipo-card';
  const ev = new KeyboardEvent('keydown', { key, bubbles: true });
  spyOn(ev, 'preventDefault');
  spyOn(ev, 'stopPropagation');
  Object.defineProperty(ev, 'target', { value: cartao, configurable: true });
  component.onModoKeydown(ev, component.modo);
}

describe('GuardaEncomendaRetirarComponent — seleção de modo por setas', () => {
  let component: GuardaEncomendaRetirarComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [GuardaEncomendaRetirarComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: { get: (k: string) => (k === 'modo' ? 'passaporte' : null) },
            },
          },
        },
        {
          provide: GuardaEncomendaService,
          useValue: jasmine.createSpyObj('GuardaEncomendaService', [
            'listarPendentes',
            'obter',
            'listarAutorizacoes',
            'moradoresPorUnidade',
          ]),
        },
        { provide: PermissionService, useValue: { can: () => true } },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['showError', 'showSuccess']) },
        { provide: UnidadeService, useValue: jasmine.createSpyObj('UnidadeService', ['getById']) },
      ],
    });

    const fixture = TestBed.createComponent(GuardaEncomendaRetirarComponent);
    component = fixture.componentInstance;
    const svc = TestBed.inject(GuardaEncomendaService) as jasmine.SpyObj<GuardaEncomendaService>;
    svc.listarPendentes.and.returnValue(of([]));
  });

  function prepararOrigemQr(): void {
    component.model = { idGuardaEncomenda: 0 };
    component.modo = 'passaporte';
    component.modoTabParada = 'passaporte';
  }

  function prepararOrigemEncomenda(modo: Modo = 'destinatario'): void {
    component.model = {
      idGuardaEncomenda: 100,
      idVinculoDestinatario: 42,
      idUnidade: 1,
      situacao: 0,
    };
    component.modo = modo;
    component.modoTabParada = modo;
  }

  it('entrada QR/Código: seta esquerda em passaporte seleciona terceiro (não apenas foco)', () => {
    prepararOrigemQr();
    teclaSeta(component, 'ArrowLeft');
    expect(component.modo).toBe('terceiro');
    expect(component.modoTabParada).toBe('terceiro');
  });

  it('entrada QR/Código: percorre os três modos à direita em ciclo', () => {
    prepararOrigemQr();
    const sequencia: Modo[] = ['destinatario', 'terceiro', 'passaporte', 'destinatario'];
    for (const esperado of sequencia) {
      teclaSeta(component, 'ArrowRight');
      expect(component.modo).withContext(`→ a partir de ${component.modoTabParada}`).toBe(esperado);
      component.modoTabParada = component.modo;
    }
  });

  it('entrada QR/Código: percorre os três modos à esquerda em ciclo', () => {
    prepararOrigemQr();
    const sequencia: Modo[] = ['terceiro', 'destinatario', 'passaporte', 'terceiro'];
    for (const esperado of sequencia) {
      teclaSeta(component, 'ArrowLeft');
      expect(component.modo).toBe(esperado);
      component.modoTabParada = component.modo;
    }
  });

  it('entrada retirada convencional: seta direita em destinatário seleciona terceiro', () => {
    prepararOrigemEncomenda('destinatario');
    teclaSeta(component, 'ArrowRight');
    expect(component.modo).toBe('terceiro');
  });

  it('seleciona terceiro por clique com a mesma função das setas', () => {
    prepararOrigemQr();
    component.selecionarModo('passaporte');
    component.selecionarModo('terceiro');
    expect(component.modo).toBe('terceiro');
  });

  it('preserva modo inicial da rota (passaporte) antes da primeira seta', () => {
    prepararOrigemQr();
    expect(component.modo).toBe('passaporte');
  });
});