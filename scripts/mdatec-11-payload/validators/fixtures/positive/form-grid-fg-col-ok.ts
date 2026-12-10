export const template = `
  <div class="form-grid app-banner-form__grid">
    <div class="form-group fg-col-12">
      <label for="x">Campo</label>
      <input id="x" type="text" />
    </div>
    <div class="fg-col-12 app-banner-form__comportamento">
      <div class="form-grid app-banner-form__destino-linha">
        <div class="form-group app-banner-form__destino-acao">
          <label for="d">Acao</label>
          <select id="d"></select>
        </div>
      </div>
    </div>
  </div>
`;

export const styles = `
  .app-banner-form__destino-linha {
    grid-template-columns: minmax(0, 35fr) minmax(0, 65fr);
  }
`;