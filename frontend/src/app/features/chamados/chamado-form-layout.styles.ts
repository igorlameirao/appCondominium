/**
 * Layout proporcional do formulário Novo chamado (admin + morador).
 * Grades em fr — sem larguras fixas por campo.
 */
export const CHAMADO_FORM_LAYOUT_STYLES = `
  .cad-page--chamado-form {
    max-width: min(56rem, 100%);
  }

  .ch-form-l1--admin {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(0, 0.72fr);
    gap: 1rem 1.25rem;
    align-items: end;
  }

  .ch-form-l1--morador {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1rem 1.25rem;
    align-items: end;
  }

  .ch-form-l2 {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 1rem 1.25rem;
    align-items: end;
    margin-top: 1rem;
  }

  .ch-form-unidade {
    margin-bottom: 1rem;
    min-width: 0;
    max-width: min(28rem, 100%);
  }

  .ch-form-descricao {
    margin-top: 1rem;
    width: 100%;
    min-width: 0;
  }

  .ch-form-imagens {
    margin-top: 1rem;
    min-width: 0;
  }

  .ch-form-l1--admin .form-group,
  .ch-form-l1--morador .form-group,
  .ch-form-l2 .form-group {
    min-width: 0;
  }

  @media (max-width: 720px) {
    .ch-form-l1--admin,
    .ch-form-l1--morador,
    .ch-form-l2 {
      grid-template-columns: 1fr;
    }

    .ch-form-unidade {
      max-width: 100%;
    }
  }
`;
