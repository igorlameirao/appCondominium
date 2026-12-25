# Aplicado — APP-AUTORIZAR (shell + condomínio)

Diff abaixo foi aplicado em `app.component.ts` e `condominio-form.component.ts`. Mantido como referência.

---

# Referência original — APP-AUTORIZAR (shell + condomínio)

Os hooks MDATEC só registram concessão quando a mensagem do utilizador é **uma única linha** (sem outro texto). Enviar **dois turnos** ou **uma linha com paths separados por vírgula**:

```
APP-AUTORIZAR: frontend/src/app/app.component.ts, frontend/src/app/features/condominio/condominio-form.component.ts | menu Veículos e Vagas e QuantidadeVagas condomínio | 8h
```

Aguardar confirmação do hook (`Autorização … até …`). Depois aplicar o diff abaixo (ou pedir ao agente para reaplicar).

## app.component.ts — substituir grupo «Veículos» por:

```typescript
    { label: 'Veículos e Vagas', icon: 'car', links: [
      { label: 'Veículos', route: '/veiculo' },
      { label: 'Vagas', route: '/vaga' },
      { label: 'Controle veicular', route: '/veiculoacesso' },
      { label: 'Histórico veicular', route: '/veiculohistorico' },
    ]},
    { label: 'Catálogo de veículos', icon: 'layers', links: [
      { label: 'Tipos de veículos', route: '/veiculotipo' },
      { label: 'Fabricantes', route: '/veiculofabricante' },
      { label: 'Modelos', route: '/veiculomodelo' },
    ]},
```

## condominio-form.component.ts

Após «Quantidade Total Unidades»:

```html
            <div class="form-group fg-col-3">
              <label>Quantidade de vagas (geral)</label>
              <input type="number" min="0" [(ngModel)]="model.quantidadeVagas" name="quantidadeVagas" [readonly]="fieldDisabled('quantidadeVagas')" />
            </div>
```

Incluir `'quantidadeVagas'` no array `roFields` (se aplicável ao perfil).