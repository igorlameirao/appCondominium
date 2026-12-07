/** Badges de situação de Chamados — mesma aparência na listagem admin e morador. */
export const CHAMADO_SITUACAO_BADGE_STYLES = `
  .lst-badge--aviso {
    color: #b45309;
    background: #fffbeb;
  }

  .chamados-sit--aberto {
    color: #1d4ed8;
    background: #eff6ff;
  }

  .chamados-sit--recebido {
    color: #0e7490;
    background: #ecfeff;
  }

  .ch-sit-col {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .ch-sit-complemento {
    font-size: 12px;
    font-weight: 600;
    color: #b45309;
    line-height: 1.25;
  }
`;
