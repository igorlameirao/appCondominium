#!/usr/bin/env node
/**
 * Aplica o padrão homologado de carregamento SGE em listagens cadastro padrão.
 * Uso: node scripts/mdatec-lst-carregamento-rollout.mjs [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const FEATURES = path.join(ROOT, 'frontend/src/app/features');
const dryRun = process.argv.includes('--dry-run');

const EXCECOES = new Set([
  'auditoria/auditoria-list.component.ts',
  'veiculo/veiculo-list.component.ts',
  'unidade/unidade-list.component.ts',
  'chamados/chamados-list.component.ts',
  'banco/banco-list.component.ts',
  'app-banner/app-banner-list.component.ts',
  'fila-email/fila-email-list.component.ts',
  'morador-encomenda/morador-encomenda-list.component.ts',
  'morador-encomenda/morador-encomenda-autorizacoes-list.component.ts',
  'guardaencomenda/guardaencomenda-autorizacoes-list.component.ts',
  'convite/convite-list.component.ts',
]);

const IMPORTS_CARREGAMENTO = `import {
  processarErroConsultaPaginada,
  processarSucessoConsultaPaginada,
} from '../../shared/lista-sge/lista-sge-consulta-paginada.util';
import {
  gradeListaEmAtualizacao,
  indicadorListaModoSobreposicao,
  indicadorListaModoVazio,
  iniciarConsultaLista,
  podeDispararConsulta,
  rotuloAreaLista,
  type EstadoConsultaLista,
  type MotivoConsultaLista,
} from '../../shared/lista-sge/lista-sge-carregamento.util';
import { LstAcoesFiltroComponent } from '../../shared/lista-sge/lst-acoes-filtro.component';
import { LstIndicadorCarregamentoComponent } from '../../shared/lista-sge/lst-indicador-carregamento.component';`;

function listarAlvos() {
  const files = [];
  function walk(rel) {
    const abs = path.join(FEATURES, rel);
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('-list.component.ts')) files.push(r.replace(/\\/g, '/'));
    }
  }
  walk('');
  return files.filter(f => !EXCECOES.has(f));
}

function migrarImports(s) {
  s = s.replace(
    /import \{ finalizarCarregamentoListaErro, finalizarCarregamentoListaSucesso, iniciarCarregamentoLista \} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-erro\.util';\r?\n/,
    `${IMPORTS_CARREGAMENTO}\n`,
  );
  s = s.replace(
    /import \{\s*iniciarCarregamentoLista,\s*finalizarCarregamentoListaSucesso,\s*finalizarCarregamentoListaErro,\s*\} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-erro\.util';\r?\n/,
    `${IMPORTS_CARREGAMENTO}\n`,
  );
  if (!s.includes('SequenciaConsultaListaPaginada')) {
    s = s.replace(
      /import \{ TAMANHO_PAGINA_LISTA_PADRAO, ajustarTamanhoPaginaLista, agendarPrimeiraCargaLista \} from '\.\.\/\.\.\/shared\/lista-sge\/lista-sge-pagina\.util';/,
      `import {
  TAMANHO_PAGINA_LISTA_PADRAO,
  SequenciaConsultaListaPaginada,
  ajustarTamanhoPaginaLista,
  agendarPrimeiraCargaLista,
} from '../../shared/lista-sge/lista-sge-pagina.util';`,
    );
  }
  return s;
}

function adicionarComponentesImports(s) {
  if (s.includes('LstAcoesFiltroComponent')) return s;
  return s.replace(/imports: \[([^\]]+)\]/, (m, inner) => {
    const trimmed = inner.trimEnd();
    const sep = trimmed.endsWith(',') ? '' : ',';
    return `imports: [${trimmed}${sep} LstAcoesFiltroComponent, LstIndicadorCarregamentoComponent]`;
  });
}

const BLOCO_GETTERS = `  motivoConsulta: MotivoConsultaLista | null = null;
  possuiResultadosAnteriores = false;
  private readonly sequenciaConsulta = new SequenciaConsultaListaPaginada();

  get estadoConsulta(): EstadoConsultaLista {
    return this;
  }

  get mensagemAreaCarregamento(): string {
    return rotuloAreaLista(this);
  }

  get atualizandoGrade(): boolean {
    return gradeListaEmAtualizacao(this);
  }

  get indicadorSobreGrade(): boolean {
    return indicadorListaModoSobreposicao(this);
  }

  get indicadorAreaVazia(): boolean {
    return indicadorListaModoVazio(this);
  }

`;

function migrarClasse(s) {
  s = s.replace(/export class (\w+) implements OnInit/g, 'export class $1 implements OnInit, EstadoConsultaLista');
  if (s.includes('motivoConsulta:')) return s;
  if (s.includes('erroCarregamento:')) {
    s = s.replace(/erroCarregamento: string \| null = null;\r?\n/, `erroCarregamento: string | null = null;\n${BLOCO_GETTERS}`);
  } else if (s.includes('loading = false;')) {
    s = s.replace(
      /loading = false;\r?\n/,
      `loading = false;\n  erroCarregamento: string | null = null;\n${BLOCO_GETTERS}`,
    );
  }
  return s;
}

function migrarTemplate(s) {
  s = s.replace(
    /<div class="lst-filtros__acoes">\s*<button type="button" class="btn-filtrar" \(click\)="applyFilter\(\)">Filtrar<\/button>\s*<button type="button" class="btn-limpar" \(click\)="clearFilter\(\)">Limpar<\/button>\s*<\/div>/g,
    `<div class="lst-filtros__acoes">
                <app-lst-acoes-filtro
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />
              </div>`,
  );
  s = s.replace(
    /(<div class="lst-filtros__grade[^"]*">[\s\S]*?)<button type="button" class="btn-filtrar" \(click\)="applyFilter\(\)">Filtrar<\/button>\s*<button type="button" class="btn-limpar" \(click\)="clearFilter\(\)">Limpar<\/button>/,
    `$1<app-lst-acoes-filtro
                  class="lst-filtros__acoes-inline"
                  [estado]="estadoConsulta"
                  (filtrar)="applyFilter()"
                  (limpar)="clearFilter()" />`,
  );
  s = s.replace(/\[class\.is-loading\]="loading"/g, '[class.is-atualizando-grade]="atualizandoGrade"');
  s = s.replace(
    /<div class="lst-tabela__scroll" \[class\.is-atualizando-grade\]="atualizandoGrade">\s*<table class="lst-grade" \*ngIf="([^"]+); else lstEmpty">/g,
    `<div class="lst-tabela__scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="$1; else lstEmpty">
            <app-lst-indicador-carregamento
              *ngIf="indicadorSobreGrade"
              modo="sobreposicao"
              [visivel]="loading"
              [mensagem]="mensagemAreaCarregamento" />
            <table class="lst-grade">`,
  );
  s = s.replace(/<\/table>\s*<ng-template #lstEmpty>/g, `</table>
            </ng-container>
            <ng-template #lstEmpty>`);
  s = s.replace(
    /<p class="lst-vazio" \*ngIf="loading">Carregando\.\.\.<\/p>\s*/g,
    `<app-lst-indicador-carregamento
                *ngIf="indicadorAreaVazia"
                modo="vazio"
                [visivel]="loading"
                [mensagem]="mensagemAreaCarregamento" />
              `,
  );
  s = s.replace(
    /\(paginaChange\)="loadPage\(\$event\)"/g,
    `(paginaChange)="loadPage($event, undefined, 'paginar')" [consultaEmAndamento]="loading"`,
  );
  return s;
}

function migrarMetodosComuns(s) {
  s = s.replace(/agendarPrimeiraCargaLista\(\(\) => this\.loadPage\(1\)\)/g,
    "agendarPrimeiraCargaLista(() => this.loadPage(1, undefined, 'inicial'))");
  s = s.replace(/applyFilter\(\): void \{ this\.page = 1; this\.loadPage\(1\); \}/g,
    `applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }`);
  s = s.replace(
    /clearFilter\(\): void \{\s*this\.filterText = '';\s*this\.page = 1;\s*this\.loadPage\(1\);\s*\}/g,
    `clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.loadPage(1, undefined, 'limpar');
  }`,
  );
  s = s.replace(/clearFilter\(\): void \{ this\.filterText = ''; this\.applyFilter\(\); \}/g,
    `clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.loadPage(1, undefined, 'limpar');
  }`);
  s = s.replace(
    /ajustarTamanhoPaginaLista\(ctx, novo\);\s*this\.page = ctx\.pagina;\s*this\.pageSize = ctx\.tamanhoPagina;/g,
    `const agendou = ajustarTamanhoPaginaLista(ctx, novo);
    if (!agendou) {
      this.page = ctx.pagina;
      this.pageSize = ctx.tamanhoPagina;
    }`,
  );
  s = s.replace(/carregar: \(\) => this\.loadPage\(this\.page\),/g,
    "carregar: (tamanho: number) => this.loadPage(this.page, tamanho, 'redimensionar'),");
  s = s.replace(/carregar: \(tamanho: number\) => this\.loadPage\(this\.page, tamanho\),/g,
    "carregar: (tamanho: number) => this.loadPage(this.page, tamanho, 'redimensionar'),");
  s = s.replace(/goEdit\(([^)]+)\): void \{\s*this\.router\.navigate/g,
    'goEdit($1): void {\n    if (this.loading) return;\n    this.router.navigate');
  s = s.replace(/solicitarExclusao\(([^)]+)\): void \{\s*this\.itemExcluir/g,
    'solicitarExclusao($1): void {\n    if (this.loading) return;\n    this.itemExcluir');
  return s;
}

function migrarLoadPagePadrao(s) {
  s = s.replace(
    /loadPage\(p: number\): void \{\s*this\.page = p;\s*iniciarCarregamentoLista\(this\);/g,
    `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);`,
  );
  s = s.replace(/this\.service\.getPaged\(this\.page, this\.pageSize,/g,
    'this.service.getPaged(paginaPedido, tamanhoPedido,');
  s = s.replace(
    /next: \(r\) => \{ this\.paged = r; finalizarCarregamentoListaSucesso\(this\); \},\s*error: \(e\) => finalizarCarregamentoListaErro\(this, e\)/g,
    'next: r => processarSucessoConsultaPaginada(this, pedido, r),\n      error: e => processarErroConsultaPaginada(this, pedido, e)',
  );
  s = s.replace(
    /next: r => \{ this\.paged = r; finalizarCarregamentoListaSucesso\(this\); \},\s*error: \(e\) => finalizarCarregamentoListaErro\(this, e\)/g,
    'next: r => processarSucessoConsultaPaginada(this, pedido, r),\n      error: e => processarErroConsultaPaginada(this, pedido, e)',
  );
  return s;
}

function migrarLoadPageParcial(s) {
  return s.replace(
    /loadPage\(p: number, tamanhoPagina\?: number\): void \{[\s\S]*?\n  \}/m,
    match => {
      if (match.includes("motivo: MotivoConsultaLista")) return match;
      const body = match
        .replace(/loadPage\(p: number, tamanhoPagina\?: number\): void \{/, `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;`)
        .replace(/this\.page = p;\s*\n\s*const size = tamanhoPagina \?\? this\.pageSize;\s*\n\s*if \(size !== this\.pageSize\) this\.pageSize = size;\s*\n/g, '')
        .replace(/this\.page = p;\s*\n\s*const size = tamanhoPagina \?\? this\.pageSize;\s*\n\s*if \(size !== this\.pageSize\) \{\s*\n\s*this\.pageSize = size;\s*\n\s*\}\s*\n/g, '')
        .replace(
          /const pedido = this\.sequenciaConsulta\.iniciar\(this\.page, size\);/g,
          `const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);`,
        )
        .replace(/iniciarCarregamentoLista\(this\);/g, 'iniciarConsultaLista(this, motivo);')
        .replace(/this\.service\.getPaged\(this\.page, size,/g, 'this.service.getPaged(paginaPedido, tamanhoPedido,')
        .replace(/next: r => \{\s*if \(!this\.sequenciaConsulta\.aindaVigente\(pedido\.sequencia\)\) return;\s*if \(!respostaListaPaginadaCoerente\(pedido, r\)\) return;\s*this\.paged = r;\s*finalizarCarregamentoListaSucesso\(this\);\s*\},\s*error: e => \{\s*if \(!this\.sequenciaConsulta\.aindaVigente\(pedido\.sequencia\)\) return;\s*finalizarCarregamentoListaErro\(this, e\);\s*\},/gs,
          'next: r => processarSucessoConsultaPaginada(this, pedido, r),\n      error: e => processarErroConsultaPaginada(this, pedido, e),');
      return body;
    },
  );
}

function migrarVeiculoHistorico(s) {
  return s.replace(
    /loadPage\(p: number, tamanhoPagina\?: number\): void \{[\s\S]*?\n  \}/m,
    match => {
      if (!match.includes('listarHistorico')) return match;
      let body = match
        .replace(/loadPage\(p: number, tamanhoPagina\?: number\): void \{/, `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);`)
        .replace(/this\.page = p;[\s\S]*?iniciarCarregamentoLista\(this\);\s*/m, '')
        .replace(/\.listarHistorico\(this\.page, size,/g, '.listarHistorico(paginaPedido, tamanhoPedido,')
        .replace(/next: r => \{[\s\S]*?finalizarCarregamentoListaSucesso\(this\);[\s\S]*?\},[\s\S]*?error: e => \{[\s\S]*?finalizarCarregamentoListaErro\(this, e\);[\s\S]*?\},/m,
          'next: r => processarSucessoConsultaPaginada(this, pedido, r),\n        error: e => processarErroConsultaPaginada(this, pedido, e),');
      return body;
    },
  );
}

function migrarConfiguracaoCondominio(s) {
  return s.replace(
    /loadPage\(p: number\): void \{[\s\S]*?error: \(e\) => finalizarCarregamentoListaErro\(this, e\),\s*\}\);\s*\n  \}/m,
    `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    this.service.getPaged(paginaPedido, tamanhoPedido, f).subscribe({
      next: r => {
        this.enriquecerNomesCondominio(r.items ?? []).subscribe({
          next: items => processarSucessoConsultaPaginada(this, pedido, { ...r, items }),
          error: () => processarSucessoConsultaPaginada(this, pedido, r),
        });
      },
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }`,
  );
}

function migrarPessoas(s) {
  s = s.replace(
    /applyFilter\(\): void \{ this\.page = 1; this\.loadPage\(1\); \}/,
    `applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }`,
  );
  s = s.replace(
    /clearFilter\(\): void \{[\s\S]*?this\.page = 1;[\s\S]*?this\.loadPage\(1\);\s*\}/m,
    `clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filterText = '';
    this.filtroTipo = this.contexto.tipoPessoa === 'PF' ? 'PF' : '';
    this.filtroSituacao = '';
    this.loadPage(1, undefined, 'limpar');
  }`,
  );
  s = s.replace(
    /loadPage\(p: number\): void \{\s*this\.page = p;\s*iniciarCarregamentoLista\(this\);[\s\S]*?error: \(e\) => finalizarCarregamentoListaErro\(this, e\)\s*\}\);\s*\}/m,
    `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    const tipo = this.contexto.tipoPessoa === 'PF' ? 'PF' : this.filtroTipo;
    this.consulta.listar(paginaPedido, tamanhoPedido, f, tipo, this.filtroSituacao, this.contextoEspecializado ? this.contexto.id : undefined).subscribe({
      next: r => processarSucessoConsultaPaginada(this, pedido, r),
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }`,
  );
  s = s.replace(/abrir\(item: PessoaListagemItem\): void \{\s*const tipo/,
    'abrir(item: PessoaListagemItem): void {\n    if (this.loading) return;\n    const tipo');
  return s;
}

function migrarGuardaEncomenda(s) {
  s = s.replace(/applyFilter\(\): void \{\s*this\.page = 1;\s*this\.loadPage\(1\);\s*\}/,
    `applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }`);
  s = s.replace(
    /clearFilter\(\): void \{[\s\S]*?this\.applyFilter\(\);\s*\}/m,
    `clearFilter(): void {
    if (!podeDispararConsulta(this, 'limpar')) return;
    this.filtroCodigo = '';
    this.filtroUnidade = undefined;
    this.filtroDestinatario = undefined;
    this.filtroSituacao = SITUACAO_ENCOMENDA.pendente;
    this.aoMudarUnidade();
    this.loadPage(1, undefined, 'limpar');
  }`,
  );
  s = s.replace(
    /loadPage\(p: number\): void \{[\s\S]*?error: \(e\) => finalizarCarregamentoListaErro\(this, e\),\s*\}\);\s*\}/m,
    `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    this.service.listarPaginado({
      page: paginaPedido,
      pageSize: tamanhoPedido,
      situacao: this.situacaoApi(),
      idUnidade: this.filtroUnidade,
      idVinculoDestinatario: this.filtroDestinatario,
      codigo: this.filtroCodigo,
    }).subscribe({
      next: r => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        this.itensPagina = r.items ?? [];
        this.totalCount = r.totalCount ?? 0;
        this.page = r.page ?? paginaPedido;
        this.pageSize = r.pageSize ?? tamanhoPedido;
        this.preencherDestinatariosNaPagina(this.itensPagina);
        finalizarConsultaListaSucesso(this);
        this.carregarContagemPendentes();
      },
      error: e => {
        if (!this.sequenciaConsulta.aindaVigente(pedido.sequencia)) return;
        finalizarConsultaListaErro(this, e);
      },
    });
  }`,
  );
  s = s.replace(/goDetalhe\(item: GuardaEncomendaResumo\): void \{\s*this\.router/,
    'goDetalhe(item: GuardaEncomendaResumo): void {\n    if (this.loading) return;\n    this.router');
  return s;
}

function migrarBanco(s) {
  s = s.replace(
    /loadPage\(p: number\): void \{[\s\S]*?this\.loading = false;\s*\},\s*\}\);\s*\}/m,
    `loadPage(p: number, tamanhoPagina?: number, motivo: MotivoConsultaLista = 'paginar'): void {
    if (!podeDispararConsulta(this, motivo)) return;
    const paginaPedido = p;
    const tamanhoPedido = tamanhoPagina ?? this.pageSize;
    const pedido = this.sequenciaConsulta.iniciar(paginaPedido, tamanhoPedido);
    iniciarConsultaLista(this, motivo);
    const f = this.filterText.trim().length >= 3 ? this.filterText.trim() : undefined;
    this.service.getPaged(paginaPedido, tamanhoPedido, f).subscribe({
      next: r => processarSucessoConsultaPaginada(this, pedido, r),
      error: e => processarErroConsultaPaginada(this, pedido, e),
    });
  }`,
  );
  s = s.replace(
    /<div class="lst-tabela__scroll" \[class\.is-atualizando-grade\]="atualizandoGrade">\s*<table class="lst-grade" \*ngIf="paged\?\.items\?\.length; else lstEmpty">/,
    `<div class="lst-tabela__scroll" [class.is-atualizando-grade]="atualizandoGrade">
            <ng-container *ngIf="paged?.items?.length; else lstEmpty">
            <app-lst-indicador-carregamento
              *ngIf="indicadorSobreGrade"
              modo="sobreposicao"
              [visivel]="loading"
              [mensagem]="mensagemAreaCarregamento" />
            <table class="lst-grade">`,
  );
  return s;
}

function transformar(src, rel) {
  if (src.includes('app-lst-acoes-filtro')) return null;
  if (!src.includes('lst-wrapper')) return null;
  const ehBanco = rel === 'banco/banco-list.component.ts';
  if (!src.includes('iniciarCarregamentoLista') && !ehBanco) return null;

  let s = src;
  s = migrarImports(s);
  if (!s.includes('LstAcoesFiltroComponent')) return null;
  s = adicionarComponentesImports(s);
  s = migrarClasse(s);
  s = migrarTemplate(s);
  s = migrarMetodosComuns(s);

  if (rel.includes('configuracaocondominio')) s = migrarConfiguracaoCondominio(s);
  else if (rel.includes('guardaencomenda/guardaencomenda-list')) s = migrarGuardaEncomenda(s);
  else if (rel.includes('pessoas/pessoas-list')) s = migrarPessoas(s);
  else if (rel.includes('veiculohistorico')) s = migrarVeiculoHistorico(s);
  else if (src.includes('loadPage(p: number, tamanhoPagina?: number)') && src.includes('respostaListaPaginadaCoerente')) {
    s = migrarLoadPageParcial(s);
    s = s.replace(/applyFilter\(\): void \{\s*this\.loadPage\(1\);\s*\}/g,
      `applyFilter(): void {
    if (!podeDispararConsulta(this, 'filtrar')) return;
    this.loadPage(1, undefined, 'filtrar');
  }`);
    s = s.replace(/clearFilter\(\): void \{[\s\S]*?this\.loadPage\(1\);\s*\}/m, m => {
      if (m.includes('podeDispararConsulta')) return m;
      return m.replace(/this\.loadPage\(1\);/, "this.loadPage(1, undefined, 'limpar');")
        .replace('clearFilter(): void {', 'clearFilter(): void {\n    if (!podeDispararConsulta(this, \'limpar\')) return;');
    });
  } else if (ehBanco) s = migrarBanco(s);
  else s = migrarLoadPagePadrao(s);

  if (/iniciarCarregamentoLista\(/.test(s)) return null;
  if (/finalizarCarregamentoListaSucesso/.test(s)) return null;
  return s;
}

const alvos = listarAlvos();
let ok = 0;
const skipReasons = [];
for (const rel of alvos) {
  const abs = path.join(FEATURES, rel);
  const original = fs.readFileSync(abs, 'utf8');
  const next = transformar(original, rel);
  if (!next || next === original) {
    skipReasons.push(`${rel}: sem alteração aplicável`);
    continue;
  }
  if (!dryRun) fs.writeFileSync(abs, next);
  ok++;
  console.log(dryRun ? 'DRY' : 'OK', rel);
}
console.log(`\nAlterados: ${ok}, ignorados: ${skipReasons.length}`);
if (skipReasons.length) skipReasons.forEach(r => console.log('SKIP', r));