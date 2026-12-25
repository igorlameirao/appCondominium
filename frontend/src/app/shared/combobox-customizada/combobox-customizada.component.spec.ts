import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, delay } from 'rxjs';
import { ComboboxCustomizadaComponent, ComboboxItem, ComboboxOption } from './combobox-customizada.component';
import { COMBO_DEPENDENTE_ROTULOS } from './combobox-dependente.util';

describe('ComboboxCustomizadaComponent — teclado', () => {
  let fixture: ComponentFixture<ComboboxCustomizadaComponent>;
  let component: ComboboxCustomizadaComponent;
  let input: HTMLInputElement;

  const opcoes: ComboboxOption[] = [
    { value: 1, label: 'Bloco A — 101' },
    { value: 2, label: 'Bloco A — 102' },
    { value: 3, label: 'Bloco B — 201', disabled: true },
    { value: 4, label: 'Bloco B — 202' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComboboxCustomizadaComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(ComboboxCustomizadaComponent);
    component = fixture.componentInstance;
    component.inputId = 'teste-combo';
    component.options = opcoes;
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('.combo-input') as HTMLInputElement;
  });

  function key(key: string, opts: Partial<KeyboardEventInit> = {}): void {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...opts }));
    fixture.detectChanges();
  }

  it('valor 0 sem opção zero exibe campo vazio (combo de FK)', () => {
    component.required = true;
    component.writeValue(0);
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(component.invalido).toBeTrue();
    expect(component.temValorSelecionado).toBeFalse();
  });

  it('abre e destaca a opção selecionada ao focar', () => {
    component.value = 2;
    component.ngOnChanges({ value: { currentValue: 2, previousValue: null, firstChange: true, isFirstChange: () => true } });
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.open).toBeTrue();
    expect(component.indiceDestaque).toBe(1);
  });

  it('seta recolhe o painel ao segundo clique', () => {
    const seta = fixture.nativeElement.querySelector('.combo-seta') as HTMLButtonElement;
    seta.click();
    fixture.detectChanges();
    expect(component.open).toBeTrue();
    seta.click();
    fixture.detectChanges();
    expect(component.open).toBeFalse();
  });

  it('mousedown no input com painel aberto recolhe (combo local)', () => {
    component.remoteSearch = false;
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.open).toBeTrue();
    input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(component.open).toBeFalse();
  });

  it('remoteSearch: mousedown com mínimo atingido mantém painel aberto', () => {
    component.remoteSearch = true;
    component.minSearchLength = 3;
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    component.search = 'abc';
    component.onSearch();
    fixture.detectChanges();
    input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(component.open).toBeTrue();
  });

  it('remoteSearch: atualizar options com foco reabre o painel', () => {
    component.remoteSearch = true;
    component.minSearchLength = 3;
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    component.fechar();
    expect(component.open).toBeFalse();
    input.focus();
    component.search = 'maria';
    component.options = [{ value: 1, label: 'Maria Silva' }];
    component.ngOnChanges({
      options: {
        currentValue: component.options,
        previousValue: [],
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    fixture.detectChanges();
    expect(component.open).toBeTrue();
    expect(component.filtered.length).toBe(1);
  });

  it('↑ e ↓ navegam apenas opções habilitadas', () => {
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.indiceDestaque).toBe(0);
    key('ArrowDown');
    expect(component.indiceDestaque).toBe(1);
    key('ArrowDown');
    expect(component.indiceDestaque).toBe(3);
    key('ArrowUp');
    expect(component.indiceDestaque).toBe(1);
  });

  it('Enter com lista aberta seleciona destaque e emite enterAvancar', fakeAsync(() => {
    const avancou: boolean[] = [];
    component.required = true;
    component.enterAvancar.subscribe(() => avancou.push(true));
    component.abrir();
    fixture.detectChanges();
    component.aoKeydown(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    tick();
    fixture.detectChanges();
    expect(component.value).toBe(1);
    expect(component.open).toBeFalse();
    expect(avancou.length).toBe(1);
  }));

  it('Enter com lista aberta não emite enterAvancar do formulário pai (preventDefault)', () => {
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    const prevented = !input.dispatchEvent(ev);
    component.aoEnter(ev);
    expect(ev.defaultPrevented || prevented).toBeTrue();
  });

  it('Esc fecha sem alterar o valor', () => {
    component.value = 2;
    component.search = 'Bloco X';
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    key('Escape');
    expect(component.open).toBeFalse();
    expect(component.value).toBe(2);
    expect(component.search).toContain('102');
  });

  it('Tab fecha sem auto-commit de texto parcial', () => {
    component.value = 2;
    component.search = 'parcial';
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    key('Tab');
    input.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(component.value).toBe(2);
  });

  it('Enter em combo opcional vazio avança sem selecionar', fakeAsync(() => {
    const avancou: boolean[] = [];
    component.required = false;
    component.enterAvancar.subscribe(() => avancou.push(true));
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    component.aoKeydown(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    tick();
    expect(component.open).toBeFalse();
    expect(avancou.length).toBe(1);
    expect(component.value).toBeNull();
  }));

  it('filtrar reinicia destaque na primeira opção visível', () => {
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    component.search = '202';
    component.onSearch();
    fixture.detectChanges();
    expect(component.filtered.length).toBe(1);
    expect(component.indiceDestaque).toBe(0);
  });

  it('fetchItems: ao abrir carrega conjunto inicial sem digitar', fakeAsync(() => {
    const inicial: ComboboxItem[] = [
      { id: '2', label: 'B — Beta' },
      { id: '1', label: 'A — Alfa' },
    ];
    component.fetchItems = (q: string) => of(q === '' ? inicial : []);
    component.minSearchLength = 3;
    component.abrir();
    tick();
    fixture.detectChanges();
    expect(component.filtered.map(o => o.label).sort()).toEqual(['A — Alfa', 'B — Beta']);
    expect(component.mensagemListaVazia).toBe('');
    expect(component.exibirDicaMinCaracteresRodape).toBeTrue();
  }));

  it('fetchItems: vazio só após busca refinada concluída sem resultados', fakeAsync(() => {
    component.fetchItems = (q: string) => of(q.length >= 3 ? [] : [{ id: '1', label: 'Item' }]).pipe(delay(0));
    component.minSearchLength = 3;
    component.abrir();
    tick();
    fixture.detectChanges();
    expect(component.filtered.length).toBe(1);

    component.search = 'xyz';
    component.onSearch();
    tick(350);
    fixture.detectChanges();
    expect(component.mensagemListaVazia).toBe('Nenhum registro encontrado');
  }));

  it('fetchItems: painel visível após resposta assíncrona com input focado', fakeAsync(() => {
    component.remoteSearch = true;
    component.fetchItems = (q: string) =>
      of(q.length >= 3 ? [{ id: '1', label: 'Encontrado' }] : []).pipe(delay(10));
    component.minSearchLength = 3;
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    component.search = 'abc';
    component.onSearch();
    tick(350);
    tick(10);
    fixture.detectChanges();
    expect(component.open).toBeTrue();
    expect(component.filtered.some(o => o.label === 'Encontrado')).toBeTrue();
  }));

  it('fetchItems: ignora resposta antiga se o termo saiu do escopo durante a busca', fakeAsync(() => {
    let n = 0;
    component.fetchItems = () => {
      n++;
      if (n === 1) {
        return of([{ id: '1', label: 'Antigo' }]).pipe(delay(200));
      }
      return of([{ id: '2', label: 'Novo' }]).pipe(delay(0));
    };
    component.minSearchLength = 3;
    component.abrir();
    tick();
    component.search = 'abc';
    component.onSearch();
    tick(350);
    // Fora do escopo de "abc" → novo remoto (híbrido).
    component.search = 'xyz';
    component.onSearch();
    tick(350);
    tick(200);
    fixture.detectChanges();
    expect(component.filtered.some(o => o.label === 'Novo')).toBeTrue();
    expect(component.filtered.some(o => o.label === 'Antigo')).toBeFalse();
  }));

  it('fetchItems: reutiliza cache para o mesmo termo sem nova chamada', fakeAsync(() => {
    let chamadas = 0;
    component.fetchItems = (q: string) => {
      chamadas++;
      return of([{ id: '1', label: q || 'init' }]);
    };
    component.minSearchLength = 3;
    component.abrir();
    tick();
    expect(chamadas).toBe(1);
    component.search = 'abc';
    component.onSearch();
    tick(350);
    expect(chamadas).toBe(2);
    component.search = 'abc';
    component.onSearch();
    tick(350);
    fixture.detectChanges();
    expect(chamadas).toBe(2);
  }));

  it('fetchItems: filtro parcial não encolhe o conjunto inicial', fakeAsync(() => {
    component.fetchItems = () =>
      of([
        { id: '1', label: 'Alpha' },
        { id: '2', label: 'Beta' },
      ]);
    component.minSearchLength = 3;
    component.abrir();
    tick();
    expect(component.options.length).toBe(2);
    component.search = 'al';
    component.onSearch();
    fixture.detectChanges();
    expect(component.options.length).toBe(2);
    expect(component.filtered.length).toBe(1);
    expect(component.filtered[0].label).toBe('Alpha');
  }));

  it('fetchItems: lote completo refina localmente no escopo sem nova API', fakeAsync(() => {
    let apiChamada = 0;
    component.fetchItems = (q: string) => {
      apiChamada++;
      if (q === 'abai') {
        return of([{ id: '1', label: 'Santo Antônio do Rio Abaixo (MG)' }]).pipe(delay(50));
      }
      return of([]).pipe(delay(50));
    };
    component.minSearchLength = 3;
    component.abrir();
    tick();
    const aposInit = apiChamada;
    component.search = 'abai';
    component.onSearch();
    tick(350);
    tick(50);
    fixture.detectChanges();
    expect(component.filtered.some(o => o.label.includes('Abaixo'))).toBeTrue();
    expect(apiChamada).toBe(aposInit + 1);

    component.search = 'abaix';
    component.onSearch();
    fixture.detectChanges();
    expect(component.filtered.length).toBe(1);
    expect(component.filtered[0].label).toContain('Abaixo');
    expect(apiChamada).toBe(aposInit + 1);
    tick(350);
    expect(apiChamada).toBe(aposInit + 1);
  }));

  it('remoteSearch: lote completo refina local; incompleto dispara novo searchChange', fakeAsync(() => {
    const termos: string[] = [];
    component.remoteSearch = true;
    component.minSearchLength = 3;
    component.searchChange.subscribe((t: string) => termos.push(t.trim()));
    input.focus();
    component.search = 'mar';
    component.onSearch();
    tick(350);
    expect(termos).toEqual(['mar']);
    component.options = [
      { value: 1, label: 'Maria Silva' },
      { value: 2, label: 'Mario Souza' },
    ];
    component.remoteTotalCount = 2;
    component.ngOnChanges({
      options: {
        currentValue: component.options,
        previousValue: [],
        firstChange: false,
        isFirstChange: () => false,
      },
      remoteTotalCount: {
        currentValue: 2,
        previousValue: null,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    fixture.detectChanges();
    expect(component.filtered.length).toBe(2);

    component.search = 'mari';
    component.onSearch();
    fixture.detectChanges();
    expect(component.filtered.map(o => o.label)).toEqual(['Maria Silva', 'Mario Souza']);
    tick(350);
    expect(termos).toEqual(['mar']);

    component.search = 'mar';
    component.onSearch();
    fixture.detectChanges();
    expect(component.filtered.length).toBe(2);
    tick(350);
    expect(termos).toEqual(['mar']);

    component.remoteContextKey = 'ctx-incompleto';
    component.ngOnChanges({
      remoteContextKey: {
        currentValue: 'ctx-incompleto',
        previousValue: null,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    component.search = 'mar';
    component.onSearch();
    tick(350);
    expect(termos[termos.length - 1]).toBe('mar');
    component.options = [{ value: 1, label: 'Maria Silva' }];
    component.remoteTotalCount = 50;
    component.ngOnChanges({
      options: {
        currentValue: component.options,
        previousValue: [],
        firstChange: false,
        isFirstChange: () => false,
      },
      remoteTotalCount: {
        currentValue: 50,
        previousValue: null,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    component.search = 'mari';
    component.onSearch();
    tick(350);
    expect(termos[termos.length - 1]).toBe('mari');
  }));

  it('fetchItems: filtro local ignora acentuação', fakeAsync(() => {
    component.fetchItems = () =>
      of([{ id: '1', label: 'Santo Antônio do Rio Abaixo (MG)' }]);
    component.minSearchLength = 3;
    component.abrir();
    tick();
    component.search = 'antonio';
    component.onSearch();
    fixture.detectChanges();
    expect(component.filtered.length).toBe(1);
    tick(350);
  }));

  it('fetchItems: ao limpar texto restaura opções iniciais', fakeAsync(() => {
    component.fetchItems = (q: string) =>
      of(
        q === ''
          ? [{ id: '1', label: 'Inicial' }]
          : [{ id: '2', label: 'Refinado' }]
      );
    component.minSearchLength = 3;
    component.abrir();
    tick();
    component.search = 'abc';
    component.onSearch();
    tick(350);
    fixture.detectChanges();
    expect(component.filtered[0].label).toBe('Refinado');

    component.search = '';
    component.onSearch();
    tick(350);
    fixture.detectChanges();
    expect(component.filtered[0].label).toBe('Inicial');
  }));

  it('optionsBlocked exibe placeholder de lista não carregada e desabilita interação', () => {
    component.optionsBlocked = true;
    component.placeholder = COMBO_DEPENDENTE_ROTULOS.selecione;
    fixture.detectChanges();
    expect(component.effectivePlaceholder).toBe(COMBO_DEPENDENTE_ROTULOS.listaNaoCarregada);
    expect(component.interacaoDesabilitada).toBeTrue();
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.open).toBeFalse();
  });

  it('optionsLoading exibe placeholder de carregamento, mantém TAB e bloqueia interação', () => {
    component.optionsLoading = true;
    component.placeholder = COMBO_DEPENDENTE_ROTULOS.selecione;
    fixture.detectChanges();
    expect(component.effectivePlaceholder).toBe(COMBO_DEPENDENTE_ROTULOS.carregando);
    expect(component.interacaoBloqueada).toBeTrue();
    expect(component.campoDesabilitado).toBeFalse();
    expect(input.disabled).toBeFalse();
    expect(input.readOnly).toBeTrue();
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.open).toBeFalse();
  });

  it('optionsLoading permite Tab e bloqueia teclas de edição/navegação na lista', () => {
    component.optionsLoading = true;
    fixture.detectChanges();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    const preventTab = spyOn(tab, 'preventDefault').and.callThrough();
    input.dispatchEvent(tab);
    expect(preventTab).not.toHaveBeenCalled();

    const seta = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    const preventSeta = spyOn(seta, 'preventDefault').and.callThrough();
    input.dispatchEvent(seta);
    fixture.detectChanges();
    expect(preventSeta).toHaveBeenCalled();
    expect(component.open).toBeFalse();
  });

  it('optionsLoading ao terminar não rouba foco se o utilizador já saiu do campo', () => {
    const outro = document.createElement('input');
    document.body.appendChild(outro);
    component.optionsLoading = true;
    fixture.detectChanges();
    input.focus();
    outro.focus();
    expect(document.activeElement).toBe(outro);

    component.optionsLoading = false;
    component.ngOnChanges({
      optionsLoading: {
        currentValue: false,
        previousValue: true,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    fixture.detectChanges();
    expect(document.activeElement).toBe(outro);
    outro.remove();
  });

  it('ao digitar sobre valor selecionado não emite selectionChange', () => {
    const changes: (unknown)[] = [];
    component.selectionChange.subscribe(v => changes.push(v));
    component.value = 2;
    component.ngOnChanges({
      value: { currentValue: 2, previousValue: null, firstChange: false, isFirstChange: () => false },
    });
    component.search = 'texto diferente';
    component.onSearch();
    fixture.detectChanges();
    expect(component.value).toBeNull();
    expect(changes.length).toBe(0);
  });
});