import { focarCampoFormulario } from './form-campo-sequencia.util';

describe('focarCampoFormulario', () => {
  const raiz = document.createElement('div');
  raiz.id = 'focar-campo-spec-raiz';

  beforeEach(() => {
    raiz.replaceChildren();
    if (!document.body.contains(raiz)) {
      document.body.appendChild(raiz);
    }
  });

  afterAll(() => {
    raiz.remove();
  });

  it('foca input nativo por id', () => {
    const input = document.createElement('input');
    input.id = 'campo-teste';
    input.type = 'text';
    raiz.appendChild(input);
    focarCampoFormulario('campo-teste');
    expect(document.activeElement).toBe(input);
  });

  it('aguarda campo deixar de estar disabled', (done) => {
    const input = document.createElement('input');
    input.id = 'campo-aguarda';
    input.type = 'text';
    input.disabled = true;
    raiz.appendChild(input);
    requestAnimationFrame(() => {
      input.disabled = false;
    });
    focarCampoFormulario('campo-aguarda', { aguardarHabilitado: true, maxTentativas: 120 });
    const verificar = (restam: number) => {
      if (document.activeElement === input) {
        expect(document.activeElement).toBe(input);
        done();
        return;
      }
      if (restam <= 0) {
        fail('campo não recebeu foco após habilitar');
        done();
        return;
      }
      requestAnimationFrame(() => verificar(restam - 1));
    };
    requestAnimationFrame(() => verificar(120));
  });

  it('foca .combo-input quando o id está no input da combo', () => {
    const comboInput = document.createElement('input');
    comboInput.className = 'combo-input';
    comboInput.id = 'combo-alvo';
    comboInput.type = 'text';
    const combo = document.createElement('div');
    combo.className = 'combo';
    const display = document.createElement('div');
    display.className = 'combo-display';
    display.appendChild(comboInput);
    combo.appendChild(display);
    raiz.appendChild(combo);
    focarCampoFormulario('combo-alvo');
    expect(document.activeElement).toBe(comboInput);
  });
});