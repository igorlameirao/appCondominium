import { Component } from '@angular/core';
import { Icone } from '../../shared/icone';

/** Estrutura estável do detalhe de Chamado durante a 1.ª carga (evita colapso sob o overlay). */
@Component({
  selector: 'app-chamado-detalhe-esqueleto',
  standalone: true,
  imports: [Icone],
  template: `
    <div class="form-scroll cad-form-scroll" aria-hidden="true">
      <section class="cad-painel-card">
        <div class="cad-painel-card__corpo">
          <div class="cad-secao ge-mor-det__secao-cab">
            <app-icone class="cad-secao__icone" nome="clipboard-list" [tamanho]="26" />
            <div>
              <h2 class="cad-secao__titulo">Dados do chamado</h2>
            </div>
          </div>
          <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l1" role="presentation">
            <div class="ge-mor-det__campo">
              <span class="ge-mor-det__rotulo">Solicitante</span>
              <span class="ge-mor-det__valor ge-mor-det__valor--sk">
                <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
              </span>
            </div>
            <div class="ge-mor-det__campo">
              <span class="ge-mor-det__rotulo">Unidade</span>
              <span class="ge-mor-det__valor ge-mor-det__valor--sk">
                <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
              </span>
            </div>
          </div>
          <div class="ge-mor-det__faixa ge-mor-det__faixa--dados ch-det__faixa-dados ch-det__faixa-l2" role="presentation">
            <div class="ge-mor-det__campo">
              <span class="ge-mor-det__rotulo">Categoria</span>
              <span class="ge-mor-det__valor ge-mor-det__valor--sk">
                <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
              </span>
            </div>
            <div class="ge-mor-det__campo">
              <span class="ge-mor-det__rotulo">Local do problema</span>
              <span class="ge-mor-det__valor ge-mor-det__valor--sk">
                <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
              </span>
            </div>
            <div class="ge-mor-det__campo">
              <span class="ge-mor-det__rotulo">Abertura</span>
              <span class="ge-mor-det__valor ge-mor-det__valor--sk">
                <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor"></span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="cad-painel-card">
        <div class="cad-painel-card__corpo">
          <div class="cad-secao ge-mor-det__secao-cab">
            <app-icone class="cad-secao__icone" nome="file-text" [tamanho]="26" />
            <div>
              <h2 class="cad-secao__titulo">Descrição do problema</h2>
            </div>
          </div>
          <div class="ch-det__descricao ch-det__descricao--sk">
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor ge-mor-det__pass-sk--md"></span>
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 72%"></span>
          </div>
        </div>
      </section>

      <section class="cad-painel-card">
        <div class="cad-painel-card__corpo">
          <div class="cad-secao ge-mor-det__secao-cab">
            <app-icone class="cad-secao__icone" nome="clock" [tamanho]="26" />
            <div>
              <h2 class="cad-secao__titulo">Histórico</h2>
            </div>
          </div>
          <div class="ch-det__hist-sk">
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 55%"></span>
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 40%"></span>
            <span class="ge-mor-det__pass-sk ge-mor-det__pass-sk--valor" style="width: 48%"></span>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .ch-det__descricao--sk {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 4.5rem;
      }

      .ch-det__hist-sk {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0 8px;
        min-height: 6rem;
      }
    `,
  ],
})
export class ChamadoDetalheEsqueletoComponent {}
