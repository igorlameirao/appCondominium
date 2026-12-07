import { Component, NgZone } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ListaSgeViewport } from './lista-sge-viewport.directive';

@Component({
  standalone: true,
  imports: [ListaSgeViewport],
  template: `
    <main class="app-premium-main" #mainEl>
      <div
        class="content-wrapper lst-wrapper"
        lstSgeViewport
        [tamanhoPagina]="pageSize"
        (tamanhoPaginaChange)="onCapacidade($event)"
        [itensNaPagina]="itensNaPagina"
        [totalItens]="totalItens"
        [filtrosRecolhidos]="filtrosRecolhidos"
      >
        <div class="lst-page">
          <header class="lst-cabecalho"><h1>Título</h1></header>
          <section class="lst-card lst-painel">
            <div class="lst-filtros">
              <button type="button">Filtros</button>
              @if (!filtrosRecolhidos) {
                <div class="lst-filtros__corpo" style="height: 220px">corpo filtros</div>
              }
            </div>
            <div class="lst-tabela__scroll">
              <table class="lst-grade">
                <thead>
                  <tr>
                    <th>Col</th>
                  </tr>
                </thead>
                <tbody>
                  @for (i of linhas; track i) {
                    <tr>
                      <td>Linha {{ i }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="lst-rodape">Rodapé</div>
          </section>
        </div>
      </div>
    </main>
  `,
})
class HostListaViewportComponent {
  pageSize = 12;
  itensNaPagina = 0;
  totalItens = 0;
  filtrosRecolhidos = false;
  linhas: number[] = [];
  emits: number[] = [];

  onCapacidade(n: number): void {
    this.emits.push(n);
    this.pageSize = n;
  }

  definirItens(qtd: number): void {
    this.itensNaPagina = qtd;
    this.totalItens = qtd;
    this.linhas = Array.from({ length: qtd }, (_, i) => i + 1);
  }
}

/** Simula shell com filtros altos: espacoScroll baixo ⇒ capacidade mínima (3) se emitida cedo. */
function aplicarAlturasChromeApertado(root: HTMLElement): void {
  const main = root.querySelector('.app-premium-main') as HTMLElement;
  Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 700 });

  const fixOffset = (sel: string, h: number) => {
    const el = root.querySelector(sel) as HTMLElement | null;
    if (!el) return;
    Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => h });
  };

  fixOffset('.lst-cabecalho', 96);
  fixOffset('.lst-filtros', 260);
  fixOffset('.lst-rodape', 48);

  root.querySelectorAll('.lst-tabela__scroll tbody tr').forEach(tr => {
    Object.defineProperty(tr, 'offsetHeight', { configurable: true, get: () => 32 });
    Object.defineProperty(tr, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ height: 32, width: 100, top: 0, left: 0, bottom: 32, right: 100, x: 0, y: 0, toJSON: () => ({}) }),
    });
  });

  const thead = root.querySelector('thead') as HTMLElement | null;
  if (thead) {
    Object.defineProperty(thead, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ height: 34, width: 100, top: 0, left: 0, bottom: 34, right: 100, x: 0, y: 0, toJSON: () => ({}) }),
    });
  }
}

describe('ListaSgeViewport', () => {
  let fixture: ComponentFixture<HostListaViewportComponent>;
  let host: HostListaViewportComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostListaViewportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HostListaViewportComponent);
    host = fixture.componentInstance;
  });

  it('com grade vazia e chrome alto não emite capacidade mínima (sintoma pageSize=3)', fakeAsync(() => {
    fixture.detectChanges();
    aplicarAlturasChromeApertado(fixture.nativeElement);
    tick(100);

    expect(host.emits).toEqual([]);
    expect(host.pageSize).toBe(12);
  }));

  it('após 0→N linhas remede capacidade e pode emitir valor maior que o mínimo', fakeAsync(() => {
    fixture.detectChanges();
    aplicarAlturasChromeApertado(fixture.nativeElement);
    tick(100);
    expect(host.emits).toEqual([]);

    // Espaço vertical amplo após “estabilizar” (ex.: card não mais colapsado).
    const main = fixture.nativeElement.querySelector('.app-premium-main') as HTMLElement;
    Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 900 });
    const filtros = fixture.nativeElement.querySelector('.lst-filtros') as HTMLElement;
    Object.defineProperty(filtros, 'offsetHeight', { configurable: true, get: () => 52 });
    host.filtrosRecolhidos = true;

    host.definirItens(8);
    fixture.detectChanges();
    aplicarAlturasChromeApertado(fixture.nativeElement);
    Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 900 });
    Object.defineProperty(filtros, 'offsetHeight', { configurable: true, get: () => 52 });
    tick(100);

    expect(host.emits.length).toBeGreaterThan(0);
    expect(Math.max(...host.emits)).toBeGreaterThan(3);
  }));

  it('mudança N→M de itensNaPagina não dispara nova capacidade (só scroll)', fakeAsync(() => {
    host.filtrosRecolhidos = true;
    host.definirItens(7);
    fixture.detectChanges();
    const main = fixture.nativeElement.querySelector('.app-premium-main') as HTMLElement;
    Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 900 });
    tick(100);

    const emitsAposCarga = host.emits.length;

    host.definirItens(9);
    fixture.detectChanges();
    tick(100);

    expect(host.emits.length).toBe(emitsAposCarga);
  }));

  it('reentra na NgZone ao medir capacidade após callback fora da zona', fakeAsync(() => {
    host.filtrosRecolhidos = true;
    host.definirItens(7);
    fixture.detectChanges();
    const main = fixture.nativeElement.querySelector('.app-premium-main') as HTMLElement;
    Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 900 });
    tick(100);

    const zone = TestBed.inject(NgZone);
    const runSpy = spyOn(zone, 'run').and.callThrough();
    const directive = fixture.debugElement.query(By.css('.lst-wrapper')).injector.get(ListaSgeViewport);

    zone.runOutsideAngular(() => {
      (
        directive as unknown as { agendarMedicaoCapacidade: (origem: string) => void }
      ).agendarMedicaoCapacidade('teste:fora-da-zona');
    });
    tick(100);

    expect(runSpy).toHaveBeenCalled();
  }));
});
