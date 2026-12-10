import { Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Icone } from '../../shared/icone';
import { HugFileUploadComponent } from '../../shared/hug-file-upload/hug-file-upload.component';
import { HugImageUploadComponent } from '../../shared/hug-image-upload/hug-image-upload.component';
import { AppBannerImageFramingComponent } from './app-banner-image-framing.component';
import { AppBannerUploadDicasComponent } from './app-banner-upload-dicas.component';
import { BANNER_ARTE_CARROSSEL, BANNER_LATERAL_FAIXA } from './app-banner.constants';
@Component({
  selector: 'app-app-banner-midia-upload',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    Icone,
    HugFileUploadComponent,
    HugImageUploadComponent,
    AppBannerImageFramingComponent,
    AppBannerUploadDicasComponent,
  ],
  template: `
    <ng-container *ngIf="painelAparencia && modoLateral; else layoutPadrao">
      <div class="ab-midia-ap" [class.ab-midia-ap--desab]="disabled">
        <label class="ab-midia-ap__label" id="ab-upload-lateral-lbl">Imagem lateral</label>
        <div class="ab-midia-ap__caixa" aria-labelledby="ab-upload-lateral-lbl">
          <div class="ab-midia-ap__corpo">
            <div class="ab-midia-ap__zona">
              <div class="ab-midia-ap__slot">
                <app-hug-file-upload
                  #hugLateralPainel
                  [modoImagem]="true"
                  label=""
                  layout="quadrado"
                  [varianteCard]="false"
                  [previewUrl]="previewUrl"
                  [carregando]="carregando"
                  [invalido]="invalido"
                  [disabled]="disabled"
                  [exibirVisualizar]="false"
                  [exibirSubstituir]="false"
                  [exibirRemover]="false"
                  [maxMb]="5"
                  accept="image/png,image/jpeg,image/webp"
                  metaFormatos=""
                  dimensaoRecomendada=""
                  [tituloVazioPersonalizado]="tituloVazio"
                  (arquivoSelecionado)="arquivoSelecionado.emit($event)"
                  (removido)="removido.emit()" />
                <div
                  class="ab-midia-ap__acoes"
                  role="toolbar"
                  aria-label="Ações da imagem lateral"
                  [class.ab-midia-ap__acoes--inativa]="!previewUrl">
                  <button
                    type="button"
                    class="ab-midia-ap__acao"
                    title="Visualizar"
                    aria-label="Visualizar imagem lateral"
                    [disabled]="!previewUrl || carregando || disabled"
                    (click)="painelVisualizar()">
                    <app-icone nome="eye" [tamanho]="15" />
                  </button>
                  <button
                    type="button"
                    class="ab-midia-ap__acao"
                    title="Substituir imagem"
                    aria-label="Substituir imagem lateral"
                    [disabled]="!previewUrl || disabled || carregando"
                    (click)="painelSubstituir()">
                    <app-icone nome="upload" [tamanho]="15" />
                  </button>
                  <button
                    type="button"
                    class="ab-midia-ap__acao ab-midia-ap__acao--perigo"
                    title="Remover imagem"
                    aria-label="Remover imagem lateral"
                    [disabled]="!previewUrl || disabled || carregando"
                    (click)="painelRemover()">
                    <app-icone nome="trash" [tamanho]="15" />
                  </button>
                </div>
              </div>
            </div>
            <div class="ab-midia-ap__info">
              <p><strong>Formatos</strong> JPG, PNG ou WEBP</p>
              <p><strong>Tamanho máximo</strong> 5 MB</p>
              <p><strong>Proporção</strong> {{ rotuloProporcaoLateral }}</p>
              <details class="ab-midia-ap__det">
                <summary class="ab-midia-ap__det-sum">Mais orientações</summary>
                <app-app-banner-upload-dicas [lateral]="true" modo="lista" />
              </details>
              <details class="ab-midia-ap__det ab-midia-ap__det--frame" *ngIf="previewUrl">
                <summary class="ab-midia-ap__det-sum">Ajustar enquadramento</summary>
                <div class="ab-midia-ap__frame-inner">
                  <app-app-banner-image-framing
                    [chave]="chaveFraming"
                    [idPrefix]="idPrefix"
                    [enquadramentoJson]="enquadramentoJson"
                    (enquadramentoJsonChange)="onEnquadramento($event)"
                    [disabled]="disabled" />
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>
    </ng-container>
    <ng-template #layoutPadrao>
      <div class="ab-midia">
        <div class="ab-midia__upload">
          <app-hug-image-upload
            [label]="labelUpload"
            [layout]="modoLateral ? 'quadrado' : 'paisagem'"
            [varianteCard]="!!previewUrl"
            [previewUrl]="previewUrl"
            [carregando]="carregando"
            [obrigatorio]="false"
            [invalido]="invalido"
            [tituloVazio]="tituloVazio"
            [disabled]="disabled"
            [maxMb]="5"
            metaFormatos="JPG, PNG ou WEBP"
            [dimensaoRecomendada]="dimensaoRecomendada"
            (arquivoSelecionado)="arquivoSelecionado.emit($event)"
            (removido)="removido.emit()" />
          <app-app-banner-image-framing
            *ngIf="previewUrl"
            [chave]="chaveFraming"
            [idPrefix]="idPrefix"
            [enquadramentoJson]="enquadramentoJson"
            (enquadramentoJsonChange)="onEnquadramento($event)"
            [disabled]="disabled" />
        </div>
        <app-app-banner-upload-dicas [lateral]="modoLateral" />
      </div>
    </ng-template>
  `,
  styles: [`
    .ab-midia{display:grid;grid-template-columns:minmax(0,60fr) minmax(0,40fr);gap:14px 16px;margin:12px 0 4px;align-items:start}
    @media (max-width:760px){.ab-midia{grid-template-columns:1fr}}
    .ab-midia__upload{display:flex;flex-direction:column;gap:10px;min-width:0}
    :host ::ng-deep .ab-midia__upload{width:100%}
    :host ::ng-deep .ab-midia__upload .hug-img-upload{width:100%}
    :host ::ng-deep .ab-midia__upload .hug-img-preview__quadro{
      height:10.5rem;min-height:10.5rem;max-height:10.5rem;width:100%;overflow:hidden;
      display:flex;align-items:center;justify-content:center;box-sizing:border-box;
    }
    :host ::ng-deep .ab-midia__upload .hug-img-preview__quadro:not(:has(.hug-img-preview__img)){
      border-style:dashed;border-width:2px;
    }
    :host ::ng-deep .ab-midia__upload .hug-img-preview__img{
      object-fit:contain;max-width:100%;max-height:100%;width:auto;height:auto;
    }
    :host ::ng-deep .ab-midia__upload .hug-img-upload__meta{display:none}
    :host ::ng-deep app-app-banner-upload-dicas .ab-dicas{align-self:start;box-sizing:border-box}

    :host{display:block;height:100%;min-width:0}
    .ab-midia-ap{display:flex;flex-direction:column;height:100%;min-width:0;box-sizing:border-box}
    .ab-midia-ap__label{
      display:block;margin:0 0 8px;font-size:12px;font-weight:600;color:#334155;line-height:1.2;
    }
    .ab-midia-ap__caixa{
      flex:1;display:flex;flex-direction:column;min-height:10.5rem;
      border:1px solid var(--cad-campo-borda,#cbd5e1);border-radius:10px;background:#fff;
      padding:10px 12px;box-sizing:border-box;min-width:0;
    }
    .ab-midia-ap--desab{opacity:.65}
    .ab-midia-ap--desab .ab-midia-ap__slot,
    .ab-midia-ap--desab .ab-midia-ap__det{pointer-events:none}
    .ab-midia-ap__corpo{
      display:flex;flex:1;gap:12px;align-items:stretch;min-height:0;width:100%;
    }
    .ab-midia-ap__zona{
      flex:0 0 auto;display:flex;align-items:flex-start;justify-content:center;
      min-width:0;max-width:42%;padding-top:2px;
    }
    .ab-midia-ap__slot{
      --ab-lat-h:7rem;
      --ab-lat-w:calc(var(--ab-lat-h) * 324 / 412);
      display:flex;flex-direction:column;align-items:center;gap:6px;
      width:var(--ab-lat-w);min-width:var(--ab-lat-w);max-width:var(--ab-lat-w);
      min-height:calc(var(--ab-lat-h) + 34px);
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-upload{
      width:var(--ab-lat-w);padding:0;border:none;box-shadow:none;background:transparent;gap:0;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-upload__corpo{gap:0}
    :host ::ng-deep .ab-midia-ap__slot .hug-img-upload > .hug-img-upload__rotulo{display:none}
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview{
      width:var(--ab-lat-w);gap:0;align-items:center;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__barra{display:none}
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview--quadrado .hug-img-preview__quadro{
      width:var(--ab-lat-w);height:var(--ab-lat-h);min-width:var(--ab-lat-w);max-width:var(--ab-lat-w);
      min-height:var(--ab-lat-h);max-height:var(--ab-lat-h);
      aspect-ratio:324 / 412;margin:0;flex:none;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__quadro:not(:has(.hug-img-preview__img)){
      border-style:dashed;border-width:2px;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__img{
      object-fit:cover;width:100%;height:100%;padding:0;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__placeholder{
      padding:6px;gap:2px;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__placeholder-titulo{
      font-size:10px;line-height:1.3;
    }
    :host ::ng-deep .ab-midia-ap__slot .hug-img-preview__placeholder-dica{display:none}
    :host ::ng-deep .ab-midia-ap__slot .hug-img-upload__meta{display:none}
    .ab-midia-ap__acoes{
      display:flex;flex-direction:row;justify-content:center;align-items:center;gap:6px;
      width:100%;min-height:28px;flex:0 0 28px;
    }
    .ab-midia-ap__acoes--inativa{visibility:hidden;pointer-events:none}
    .ab-midia-ap__acao{
      display:inline-flex;align-items:center;justify-content:center;
      width:28px;height:28px;padding:0;border:1px solid var(--cad-campo-borda,#cbd5e1);
      border-radius:var(--cad-campo-raio,6px);background:#fff;color:#334155;cursor:pointer;
    }
    .ab-midia-ap__acao:hover:not(:disabled){
      border-color:var(--cad-primary,#0e7490);color:var(--cad-primary,#0e7490);background:#f8fafc;
    }
    .ab-midia-ap__acao--perigo:hover:not(:disabled){
      border-color:var(--cad-campo-erro,#dc3545);color:var(--cad-campo-erro,#dc3545);
    }
    .ab-midia-ap__acao:disabled{opacity:.45;cursor:not-allowed}
    .ab-midia-ap__info{
      flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-start;
      gap:0;font-size:11px;line-height:1.45;color:#475569;
    }
    .ab-midia-ap__info p{margin:0 0 5px}
    .ab-midia-ap__info strong{font-weight:600;color:#334155}
    .ab-midia-ap__det{font-size:11px;color:#475569;margin:4px 0 0;min-width:0}
    .ab-midia-ap__det--frame{margin-top:6px}
    .ab-midia-ap__det-sum{
      cursor:pointer;font-weight:600;color:var(--cad-primary,#0e7490);list-style:none;user-select:none;
    }
    .ab-midia-ap__det-sum::-webkit-details-marker{display:none}
    .ab-midia-ap__frame-inner{max-height:8.5rem;overflow:auto;margin-top:6px}
    :host ::ng-deep .ab-midia-ap__det app-app-banner-upload-dicas .ab-dicas{
      margin-top:6px;padding:6px 8px;font-size:11px;
    }
    :host ::ng-deep .ab-midia-ap__frame-inner .ab-framing{margin:0}
  `],
})
export class AppBannerMidiaUploadComponent {
  readonly rotuloProporcaoLateral =
    `${BANNER_LATERAL_FAIXA.rotuloDimensao} · faixa ~27% do banner`;

  @ViewChild('hugLateralPainel') hugLateralPainel?: HugFileUploadComponent;

  @Input() modoLateral = true;
  @Input() painelAparencia = false;
  @Input() previewUrl: string | null = null;
  @Input() carregando = false;
  @Input() invalido = false;
  @Input() disabled = false;
  @Input() enquadramentoJson: string | null = null;
  @Output() enquadramentoJsonChange = new EventEmitter<string | null>();

  onEnquadramento(v: string | null): void {
    this.enquadramentoJson = v;
    this.enquadramentoJsonChange.emit(v);
  }
  @Output() arquivoSelecionado = new EventEmitter<File>();
  @Output() removido = new EventEmitter<void>();

  painelVisualizar(): void {
    this.hugLateralPainel?.abrirVisualizacao();
  }

  painelSubstituir(): void {
    this.hugLateralPainel?.abrirSeletor();
  }

  painelRemover(): void {
    this.hugLateralPainel?.remover();
  }

  get labelUpload(): string {
    return this.modoLateral ? 'Imagem lateral' : 'Arte completa';
  }

  get tituloVazio(): string {
    return this.modoLateral
      ? 'Enviar imagem'
      : 'Clique ou arraste a arte do banner aqui';
  }

  get dimensaoRecomendada(): string {
    if (this.modoLateral) {
      return BANNER_LATERAL_FAIXA.rotuloDimensao;
    }
    return `Carrossel Home · ${BANNER_ARTE_CARROSSEL.rotuloDimensao}`;
  }

  get chaveFraming(): 'lateral' | 'arteCompleta' {
    return this.modoLateral ? 'lateral' : 'arteCompleta';
  }

  get idPrefix(): string {
    return this.modoLateral ? 'ab-lat' : 'ab-arte';
  }
}