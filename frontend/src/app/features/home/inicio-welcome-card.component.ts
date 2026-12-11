import { Component, OnDestroy, OnInit, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ContaService } from '../../core/services/conta.service';
import { LookupService } from '../../core/services/lookup.service';
import { TenantHostService } from '../../core/services/tenant-host.service';
import { Icone } from '../../shared/icone';
import { iniciaisDeNome } from '../../shared/foto-perfil/foto-perfil.util';
import { urlImagemIconeSidebar } from '../auth/login-condominio-tema.util';
import { InicioPrevisaoTempoService } from './inicio-previsao-tempo.service';
import { PrevisaoTempoPainel } from './inicio-previsao-tempo.model';
import { iconeDeSimboloMet } from './met-symbol-icon.util';
import { condicaoDeSimboloMet } from './met-symbol-label.util';

@Component({
  selector: 'app-inicio-welcome-card',
  standalone: true,
  imports: [CommonModule, Icone],
  template: `
    <article class="inicio-welcome" aria-label="Boas-vindas">
      <div class="inicio-welcome__ident">
        <div class="inicio-welcome__linha-topo">
          <div class="inicio-welcome__avatar" aria-hidden="true">
            <img *ngIf="fotoUrl; else iniciaisTpl" [src]="fotoUrl" alt="" />
            <ng-template #iniciaisTpl>
              <span>{{ iniciais }}</span>
            </ng-template>
          </div>
          <div class="inicio-welcome__saudacao">
            <p class="inicio-welcome__oi">{{ saudacao }}, <strong>{{ primeiroNome }}!</strong></p>
            <p class="inicio-welcome__data">{{ dataPorExtenso }}</p>
          </div>
        </div>

        <div class="inicio-welcome__condominio" *ngIf="nomeCondominio">
          <img
            *ngIf="logoCondominio; else iconeCondominio"
            class="inicio-welcome__logo"
            [src]="logoCondominio"
            alt="" />
          <ng-template #iconeCondominio>
            <span class="inicio-welcome__logo-ph"><app-icone nome="building" [tamanho]="18" /></span>
          </ng-template>
          <div class="inicio-welcome__condominio-texto">
            <span class="inicio-welcome__condominio-nome">{{ nomeCondominio }}</span>
            <span class="inicio-welcome__perfil" *ngIf="perfilRotulo">Perfil: {{ perfilRotulo }}</span>
          </div>
        </div>
      </div>

      <div class="inicio-welcome__clima" aria-label="Previsão do tempo">
        <ng-container *ngIf="carregandoClima; else climaConteudo">
          <p class="inicio-welcome__clima-off">Carregando previsão…</p>
        </ng-container>
        <ng-template #climaConteudo>
          <ng-container *ngIf="previsao?.disponivel; else climaIndisponivel">
            <div *ngIf="previsao as p" class="inicio-welcome__clima-corpo">
              <div class="inicio-welcome__clima-icone" aria-hidden="true">
                <app-icone [nome]="iconeClima" [tamanho]="44" />
              </div>
              <div class="inicio-welcome__clima-principal">
                <p class="inicio-welcome__clima-temp">{{ formatarTempC(p.temperaturaAtualC) }}</p>
                <p class="inicio-welcome__clima-condicao" *ngIf="condicaoClima">{{ condicaoClima }}</p>
                <p class="inicio-welcome__clima-local" *ngIf="p.municipio">
                  <app-icone nome="map-pin" [tamanho]="12" />
                  <span>{{ p.municipio }}<ng-container *ngIf="p.siglaUf">, {{ p.siglaUf }}</ng-container></span>
                </p>
                <p class="inicio-welcome__clima-stale" *ngIf="p.dadoDesatualizado && p.atualizadoEmUtc">
                  Dado anterior · {{ formatarDataHora(p.atualizadoEmUtc) }}
                </p>
              </div>
              <ul class="inicio-welcome__clima-metricas" *ngIf="exibirMetricas">
                <li *ngIf="p.temperaturaMaximaC != null">
                  <span class="inicio-welcome__metrica-icone inicio-welcome__metrica-icone--max" aria-hidden="true">
                    <app-icone nome="arrow-up" [tamanho]="14" />
                  </span>
                  <span>{{ formatarTempC(p.temperaturaMaximaC, false) }}</span>
                </li>
                <li *ngIf="p.temperaturaMinimaC != null">
                  <span class="inicio-welcome__metrica-icone inicio-welcome__metrica-icone--min" aria-hidden="true">
                    <app-icone nome="arrow-down" [tamanho]="14" />
                  </span>
                  <span>{{ formatarTempC(p.temperaturaMinimaC, false) }}</span>
                </li>
                <li *ngIf="p.probabilidadePrecipitacaoPct != null">
                  <app-icone nome="droplet" [tamanho]="14" />
                  <span>Chuva: {{ Math.round(p.probabilidadePrecipitacaoPct) }}%</span>
                </li>
                <li *ngIf="p.probabilidadePrecipitacaoPct == null && p.precipitacaoProximaHoraMm != null && p.precipitacaoProximaHoraMm > 0">
                  <app-icone nome="droplet" [tamanho]="14" />
                  <span>{{ p.precipitacaoProximaHoraMm }} mm (1 h)</span>
                </li>
              </ul>
            </div>
          </ng-container>
          <ng-template #climaIndisponivel>
            <p class="inicio-welcome__clima-off">
              {{ previsao?.motivoIndisponivel || 'Previsão indisponível.' }}
            </p>
          </ng-template>
        </ng-template>
        <p class="inicio-welcome__fonte">Fonte: MET Norway</p>
      </div>
    </article>
  `,
})
export class InicioWelcomeCardComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();
  private readonly conta = inject(ContaService);

  readonly Math = Math;

  fotoUrl: string | null = null;
  primeiroNome = '';
  iniciais = '';
  nomeCondominio = '';
  logoCondominio: string | null = null;
  perfilRotulo = '';
  dataPorExtenso = '';
  previsao: PrevisaoTempoPainel | null = null;
  carregandoClima = false;
  iconeClima = 'cloud';
  condicaoClima: string | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly tenant: TenantHostService,
    private readonly lookup: LookupService,
    private readonly previsaoService: InicioPrevisaoTempoService,
  ) {
    effect(() => {
      const p = this.conta.perfil();
      const nome = p?.nome?.trim() ?? '';
      this.primeiroNome = nome.split(/\s+/)[0] || 'usuário';
      this.iniciais = iniciaisDeNome(nome || 'U');
      this.perfilRotulo = p?.perfil?.trim() ?? '';
    });
    effect(() => {
      this.fotoUrl = this.conta.fotoUrl();
    });
  }

  get saudacao(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  get exibirMetricas(): boolean {
    const p = this.previsao;
    if (!p?.disponivel) return false;
    return (
      p.temperaturaMaximaC != null
      || p.temperaturaMinimaC != null
      || p.probabilidadePrecipitacaoPct != null
      || (p.precipitacaoProximaHoraMm != null && p.precipitacaoProximaHoraMm > 0)
    );
  }

  ngOnInit(): void {
    this.atualizarData();

    const id = this.auth.idCondominioEfetivo;
    this.nomeCondominio = this.tenant.nomeCondominio?.trim() ?? '';
    if (id != null) {
      if (!this.nomeCondominio) {
        this.lookup.condominioResumo(id).subscribe({
          next: r => {
            this.nomeCondominio = r.nome?.trim() ?? '';
          },
        });
      }
      this.lookup.configuracaoPorCondominio(id).subscribe({
        next: cfg => {
          this.logoCondominio = urlImagemIconeSidebar(id, cfg);
        },
        error: () => {
          this.logoCondominio = null;
        },
      });
    }

    this.previsaoService.carregando$.pipe(takeUntil(this.destroy$)).subscribe(c => {
      this.carregandoClima = c;
    });
    this.previsaoService.previsao$.pipe(takeUntil(this.destroy$)).subscribe(p => {
      this.previsao = p;
      this.iconeClima = iconeDeSimboloMet(p?.codigoSimbolo);
      this.condicaoClima = condicaoDeSimboloMet(p?.codigoSimbolo);
    });
    this.previsaoService.sync();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  formatarTempC(valor: number | null | undefined, comUnidade = true): string {
    if (valor == null || Number.isNaN(valor)) return '—';
    const n = Math.round(valor);
    return comUnidade ? `${n}°C` : `${n}°`;
  }

  formatarDataHora(iso: string): string {
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  private atualizarData(): void {
    const raw = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    const idx = raw.indexOf(',');
    if (idx < 0) {
      this.dataPorExtenso = raw.charAt(0).toUpperCase() + raw.slice(1);
      return;
    }
    const diaSemana = raw.slice(0, idx);
    const resto = raw.slice(idx);
    this.dataPorExtenso =
      diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1) + resto;
  }
}