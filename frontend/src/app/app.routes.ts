import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { entityPermissionGuard } from './core/guards/permission.guard';
import { moradorEncomendaGuard } from './core/guards/morador-encomenda.guard';
import { moradorChamadoGuard } from './core/guards/morador-chamado.guard';
import { contextosDeMenu } from './features/pessoas/pessoa-contexto.config';

const ocupanteRotasLegado: Routes = [
  { path: 'moradores', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios' },
  { path: 'moradores/novo', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios/novo' },
  { path: 'moradores/:idPessoa', redirectTo: 'ocupantes-proprietarios/:idPessoa' },
  { path: 'proprietarios', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios' },
  { path: 'proprietarios/novo', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios/novo' },
  { path: 'proprietarios/:idPessoa', redirectTo: 'ocupantes-proprietarios/:idPessoa' },
  { path: 'locatarios', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios' },
  { path: 'locatarios/novo', pathMatch: 'full', redirectTo: 'ocupantes-proprietarios/novo' },
  { path: 'locatarios/:idPessoa', redirectTo: 'ocupantes-proprietarios/:idPessoa' },
];

const colaboradorRotasLegado: Routes = [
  { path: 'funcionarios', pathMatch: 'full', redirectTo: 'colaboradores' },
  { path: 'funcionarios/novo', pathMatch: 'full', redirectTo: 'colaboradores/novo' },
  { path: 'funcionarios/:idPessoa', redirectTo: 'colaboradores/:idPessoa' },
  { path: 'terceirizados', pathMatch: 'full', redirectTo: 'colaboradores' },
  { path: 'terceirizados/novo', pathMatch: 'full', redirectTo: 'colaboradores/novo' },
  { path: 'terceirizados/:idPessoa', redirectTo: 'colaboradores/:idPessoa' },
];

const gestoresRotasLegado: Routes = [
  { path: 'sindicos', pathMatch: 'full', redirectTo: 'gestores' },
  { path: 'sindicos/novo', pathMatch: 'full', redirectTo: 'gestores/novo' },
  { path: 'sindicos/:idPessoa', redirectTo: 'gestores/:idPessoa' },
  { path: 'subsindicos', pathMatch: 'full', redirectTo: 'gestores' },
  { path: 'subsindicos/novo', pathMatch: 'full', redirectTo: 'gestores/novo' },
  { path: 'subsindicos/:idPessoa', redirectTo: 'gestores/:idPessoa' },
  { path: 'conselheiros', pathMatch: 'full', redirectTo: 'gestores' },
  { path: 'conselheiros/novo', pathMatch: 'full', redirectTo: 'gestores/novo' },
  { path: 'conselheiros/:idPessoa', redirectTo: 'gestores/:idPessoa' },
  { path: 'administradoras', pathMatch: 'full', redirectTo: 'gestores' },
  { path: 'administradoras/novo', pathMatch: 'full', redirectTo: 'gestores/novo' },
  { path: 'administradoras/:idPessoa', redirectTo: 'gestores/:idPessoa' },
];

const pessoaContextoRoutes: Routes = contextosDeMenu().flatMap(ctx => {
  const lista = ctx.routeLista.replace(/^\//, '');
  const novo = ctx.routeNovo.replace(/^\//, '');
  return [
    {
      path: lista,
      loadComponent: () => import('./features/pessoas/pessoas-list.component').then(m => m.PessoasListComponent),
      data: { pessoaContexto: ctx.id }
    },
    {
      path: novo,
      loadComponent: () => import('./features/pessoas/pessoa-detail.component').then(m => m.PessoaDetailComponent),
      data: { pessoaContexto: ctx.id, modo: 'novo' }
    },
    {
      path: `${lista}/:idPessoa`,
      loadComponent: () => import('./features/pessoas/pessoa-detail.component').then(m => m.PessoaDetailComponent),
      data: { pessoaContexto: ctx.id, modo: 'detalhe' }
    }
  ];
});

const entityRoutes: Routes = [
  { path: 'uf', loadComponent: () => import('./features/uf/uf-list.component').then(m => m.UFListComponent) },
  { path: 'uf/novo', loadComponent: () => import('./features/uf/uf-form.component').then(m => m.UFFormComponent) },
  { path: 'uf/:siglaUF', loadComponent: () => import('./features/uf/uf-form.component').then(m => m.UFFormComponent) },
  { path: 'municipio', loadComponent: () => import('./features/municipio/municipio-list.component').then(m => m.MunicipioListComponent) },
  { path: 'municipio/novo', loadComponent: () => import('./features/municipio/municipio-form.component').then(m => m.MunicipioFormComponent) },
  { path: 'municipio/:codigoIBGEMunicipio', loadComponent: () => import('./features/municipio/municipio-form.component').then(m => m.MunicipioFormComponent) },
  { path: 'bairro', loadComponent: () => import('./features/bairro/bairro-list.component').then(m => m.BairroListComponent) },
  { path: 'bairro/novo', loadComponent: () => import('./features/bairro/bairro-form.component').then(m => m.BairroFormComponent) },
  { path: 'bairro/:idBairro', loadComponent: () => import('./features/bairro/bairro-form.component').then(m => m.BairroFormComponent) },
  { path: 'endereco', loadComponent: () => import('./features/endereco/endereco-list.component').then(m => m.EnderecoListComponent) },
  { path: 'endereco/novo', loadComponent: () => import('./features/endereco/endereco-form.component').then(m => m.EnderecoFormComponent) },
  { path: 'endereco/:idEndereco', loadComponent: () => import('./features/endereco/endereco-form.component').then(m => m.EnderecoFormComponent) },
  { path: 'condominio', loadComponent: () => import('./features/condominio/condominio-list.component').then(m => m.CondominioListComponent) },
  { path: 'condominio/novo', loadComponent: () => import('./features/condominio/condominio-form.component').then(m => m.CondominioFormComponent) },
  { path: 'condominio/:idCondominio', loadComponent: () => import('./features/condominio/condominio-form.component').then(m => m.CondominioFormComponent) },
  { path: 'configuracaocondominio', loadComponent: () => import('./features/configuracaocondominio/configuracaocondominio-list.component').then(m => m.ConfiguracaoCondominioListComponent) },
  { path: 'configuracaocondominio/novo', loadComponent: () => import('./features/configuracaocondominio/configuracaocondominio-form.component').then(m => m.ConfiguracaoCondominioFormComponent) },
  { path: 'configuracaocondominio/:idConfiguracao', loadComponent: () => import('./features/configuracaocondominio/configuracaocondominio-form.component').then(m => m.ConfiguracaoCondominioFormComponent) },
  { path: 'bloco', loadComponent: () => import('./features/bloco/bloco-list.component').then(m => m.BlocoListComponent) },
  { path: 'bloco/novo', loadComponent: () => import('./features/bloco/bloco-form.component').then(m => m.BlocoFormComponent) },
  { path: 'bloco/:idBloco', loadComponent: () => import('./features/bloco/bloco-form.component').then(m => m.BlocoFormComponent) },
  { path: 'tipounidade', loadComponent: () => import('./features/tipounidade/tipounidade-list.component').then(m => m.TipoUnidadeListComponent) },
  { path: 'tipounidade/novo', loadComponent: () => import('./features/tipounidade/tipounidade-form.component').then(m => m.TipoUnidadeFormComponent) },
  { path: 'tipounidade/:idTipoUnidade', loadComponent: () => import('./features/tipounidade/tipounidade-form.component').then(m => m.TipoUnidadeFormComponent) },
  { path: 'unidade', loadComponent: () => import('./features/unidade/unidade-list.component').then(m => m.UnidadeListComponent) },
  { path: 'unidade/novo', loadComponent: () => import('./features/unidade/unidade-form.component').then(m => m.UnidadeFormComponent) },
  { path: 'unidade/lote', loadComponent: () => import('./features/unidade/unidade-lote.component').then(m => m.UnidadeLoteComponent) },
  { path: 'unidade/copiar-bloco', loadComponent: () => import('./features/unidade/unidade-copiar-bloco.component').then(m => m.UnidadeCopiarBlocoComponent) },
  { path: 'unidade/:idUnidade', loadComponent: () => import('./features/unidade/unidade-form.component').then(m => m.UnidadeFormComponent) },
  { path: 'hidrometro', loadComponent: () => import('./features/hidrometro/hidrometro-list.component').then(m => m.HidrometroListComponent) },
  { path: 'hidrometro/novo', loadComponent: () => import('./features/hidrometro/hidrometro-form.component').then(m => m.HidrometroFormComponent) },
  { path: 'hidrometro/:idHidrometro', loadComponent: () => import('./features/hidrometro/hidrometro-form.component').then(m => m.HidrometroFormComponent) },
  { path: 'consumoagua', loadComponent: () => import('./features/consumoagua/consumoagua-list.component').then(m => m.ConsumoAguaListComponent) },
  { path: 'consumoagua/novo', loadComponent: () => import('./features/consumoagua/consumoagua-form.component').then(m => m.ConsumoAguaFormComponent) },
  { path: 'consumoagua/:idConsumoAgua', loadComponent: () => import('./features/consumoagua/consumoagua-form.component').then(m => m.ConsumoAguaFormComponent) },
  { path: 'pessoas', loadComponent: () => import('./features/pessoas/pessoas-list.component').then(m => m.PessoasListComponent), data: { pessoaContexto: 'pessoas' } },
  { path: 'pessoas/:idPessoa', loadComponent: () => import('./features/pessoas/pessoa-detail.component').then(m => m.PessoaDetailComponent), data: { pessoaContexto: 'pessoas', modo: 'detalhe' } },
  ...ocupanteRotasLegado,
  ...colaboradorRotasLegado,
  ...gestoresRotasLegado,
  ...pessoaContextoRoutes,
  { path: 'funcaocolaborador', loadComponent: () => import('./features/funcaocolaborador/funcaocolaborador-list.component').then(m => m.FuncaoColaboradorListComponent) },
  { path: 'funcaocolaborador/novo', loadComponent: () => import('./features/funcaocolaborador/funcaocolaborador-form.component').then(m => m.FuncaoColaboradorFormComponent) },
  { path: 'funcaocolaborador/:idFuncaoColaborador', loadComponent: () => import('./features/funcaocolaborador/funcaocolaborador-form.component').then(m => m.FuncaoColaboradorFormComponent) },
  { path: 'pessoavinculo', loadComponent: () => import('./features/pessoavinculo/pessoavinculo-list.component').then(m => m.PessoaVinculoListComponent) },
  { path: 'pessoavinculo/novo', loadComponent: () => import('./features/pessoavinculo/pessoavinculo-form.component').then(m => m.PessoaVinculoFormComponent) },
  { path: 'pessoavinculo/:idVinculo', loadComponent: () => import('./features/pessoavinculo/pessoavinculo-form.component').then(m => m.PessoaVinculoFormComponent) },
  { path: 'autorizacaoacessotemporario', loadComponent: () => import('./features/autorizacaoacessotemporario/autorizacaoacessotemporario-list.component').then(m => m.AutorizacaoAcessoTemporarioListComponent) },
  { path: 'convites', loadComponent: () => import('./features/convite/convite-list.component').then(m => m.ConviteListComponent) },
  { path: 'autorizacaoacessotemporario/novo', loadComponent: () => import('./features/autorizacaoacessotemporario/autorizacaoacessotemporario-form.component').then(m => m.AutorizacaoAcessoTemporarioFormComponent) },
  { path: 'autorizacaoacessotemporario/:idAutorizacao', loadComponent: () => import('./features/autorizacaoacessotemporario/autorizacaoacessotemporario-form.component').then(m => m.AutorizacaoAcessoTemporarioFormComponent) },
  { path: 'pessoafisica', redirectTo: 'pessoas', pathMatch: 'full' },
  { path: 'pessoafisica/novo', redirectTo: 'pessoas', pathMatch: 'full' },
  {
    path: 'pessoafisica/:idPessoa',
    loadComponent: () => import('./features/pessoas/pessoa-edit-redirect.component').then(m => m.PessoaEditRedirectComponent),
    data: { tipoPessoa: 'PF' }
  },
  { path: 'pessoajuridica', redirectTo: 'pessoas', pathMatch: 'full' },
  { path: 'pessoajuridica/novo', redirectTo: 'pessoas', pathMatch: 'full' },
  {
    path: 'pessoajuridica/:idPessoa',
    loadComponent: () => import('./features/pessoas/pessoa-edit-redirect.component').then(m => m.PessoaEditRedirectComponent),
    data: { tipoPessoa: 'PJ' }
  },
  { path: 'fornecedor', loadComponent: () => import('./features/fornecedor/fornecedor-list.component').then(m => m.FornecedorListComponent) },
  { path: 'fornecedor/novo', loadComponent: () => import('./features/fornecedor/fornecedor-form.component').then(m => m.FornecedorFormComponent) },
  { path: 'fornecedor/:idFornecedor', loadComponent: () => import('./features/fornecedor/fornecedor-form.component').then(m => m.FornecedorFormComponent) },
  { path: 'tipoatividadeeconomica', loadComponent: () => import('./features/tipoatividadeeconomica/tipoatividadeeconomica-list.component').then(m => m.TipoAtividadeEconomicaListComponent) },
  { path: 'tipoatividadeeconomica/novo', loadComponent: () => import('./features/tipoatividadeeconomica/tipoatividadeeconomica-form.component').then(m => m.TipoAtividadeEconomicaFormComponent) },
  { path: 'tipoatividadeeconomica/:codigoTipoAtividadeEconomica', loadComponent: () => import('./features/tipoatividadeeconomica/tipoatividadeeconomica-form.component').then(m => m.TipoAtividadeEconomicaFormComponent) },
  { path: 'atividadeeconomica', loadComponent: () => import('./features/atividadeeconomica/atividadeeconomica-list.component').then(m => m.AtividadeEconomicaListComponent) },
  { path: 'atividadeeconomica/novo', loadComponent: () => import('./features/atividadeeconomica/atividadeeconomica-form.component').then(m => m.AtividadeEconomicaFormComponent) },
  { path: 'atividadeeconomica/:codigoTipoAtividadeEconomica', loadComponent: () => import('./features/atividadeeconomica/atividadeeconomica-form.component').then(m => m.AtividadeEconomicaFormComponent) },
  { path: 'pessoacondominio', redirectTo: 'pessoavinculo', pathMatch: 'full' },
  { path: 'pessoacondominio/novo', redirectTo: 'pessoavinculo/novo', pathMatch: 'full' },
  { path: 'pessoacondominio/:idPessoa/:idCondominio', redirectTo: 'pessoavinculo', pathMatch: 'full' },
  { path: 'equipamento', loadComponent: () => import('./features/equipamento/equipamento-list.component').then(m => m.EquipamentoListComponent) },
  { path: 'equipamento/novo', loadComponent: () => import('./features/equipamento/equipamento-form.component').then(m => m.EquipamentoFormComponent) },
  { path: 'equipamento/:idEquipamento', loadComponent: () => import('./features/equipamento/equipamento-form.component').then(m => m.EquipamentoFormComponent) },
  { path: 'aluguelequipamento', loadComponent: () => import('./features/aluguelequipamento/aluguelequipamento-list.component').then(m => m.AluguelEquipamentoListComponent) },
  { path: 'aluguelequipamento/novo', loadComponent: () => import('./features/aluguelequipamento/aluguelequipamento-form.component').then(m => m.AluguelEquipamentoFormComponent) },
  { path: 'aluguelequipamento/:idAluguelEquipamento', loadComponent: () => import('./features/aluguelequipamento/aluguelequipamento-form.component').then(m => m.AluguelEquipamentoFormComponent) },
  { path: 'concorrencia', loadComponent: () => import('./features/concorrencia/concorrencia-list.component').then(m => m.ConcorrenciaListComponent) },
  { path: 'concorrencia/novo', loadComponent: () => import('./features/concorrencia/concorrencia-form.component').then(m => m.ConcorrenciaFormComponent) },
  { path: 'concorrencia/:idConcorrencia', loadComponent: () => import('./features/concorrencia/concorrencia-form.component').then(m => m.ConcorrenciaFormComponent) },
  { path: 'tipodespesa', loadComponent: () => import('./features/tipodespesa/tipodespesa-list.component').then(m => m.TipoDespesaListComponent) },
  { path: 'tipodespesa/novo', loadComponent: () => import('./features/tipodespesa/tipodespesa-form.component').then(m => m.TipoDespesaFormComponent) },
  { path: 'tipodespesa/:idTipoDespesa', loadComponent: () => import('./features/tipodespesa/tipodespesa-form.component').then(m => m.TipoDespesaFormComponent) },
  { path: 'despesa', loadComponent: () => import('./features/despesa/despesa-list.component').then(m => m.DespesaListComponent) },
  { path: 'despesa/novo', loadComponent: () => import('./features/despesa/despesa-form.component').then(m => m.DespesaFormComponent) },
  { path: 'despesa/:idDespesa', loadComponent: () => import('./features/despesa/despesa-form.component').then(m => m.DespesaFormComponent) },
  { path: 'ofertaconcorrencia', loadComponent: () => import('./features/ofertaconcorrencia/ofertaconcorrencia-list.component').then(m => m.OfertaConcorrenciaListComponent) },
  { path: 'ofertaconcorrencia/novo', loadComponent: () => import('./features/ofertaconcorrencia/ofertaconcorrencia-form.component').then(m => m.OfertaConcorrenciaFormComponent) },
  { path: 'ofertaconcorrencia/:idOfertaConcorrencia', loadComponent: () => import('./features/ofertaconcorrencia/ofertaconcorrencia-form.component').then(m => m.OfertaConcorrenciaFormComponent) },
  { path: 'banco', loadComponent: () => import('./features/banco/banco-list.component').then(m => m.BancoListComponent) },
  { path: 'banco/novo', loadComponent: () => import('./features/banco/banco-form.component').then(m => m.BancoFormComponent) },
  { path: 'banco/:idBanco', loadComponent: () => import('./features/banco/banco-form.component').then(m => m.BancoFormComponent) },
  { path: 'dadosbancarios', loadComponent: () => import('./features/dadosbancarios/dadosbancarios-list.component').then(m => m.DadosBancariosListComponent) },
  { path: 'dadosbancarios/novo', loadComponent: () => import('./features/dadosbancarios/dadosbancarios-form.component').then(m => m.DadosBancariosFormComponent) },
  { path: 'dadosbancarios/:conta/:idBanco/:agencia', loadComponent: () => import('./features/dadosbancarios/dadosbancarios-form.component').then(m => m.DadosBancariosFormComponent) },
  { path: 'cobranca', loadComponent: () => import('./features/cobranca/cobranca-list.component').then(m => m.CobrancaListComponent) },
  { path: 'cobranca/novo', loadComponent: () => import('./features/cobranca/cobranca-form.component').then(m => m.CobrancaFormComponent) },
  { path: 'cobranca/:idCobranca', loadComponent: () => import('./features/cobranca/cobranca-form.component').then(m => m.CobrancaFormComponent) },
  { path: 'guardaencomenda', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-list.component').then(m => m.GuardaEncomendaListComponent) },
  { path: 'guardaencomenda/receber', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-receber.component').then(m => m.GuardaEncomendaReceberComponent) },
  { path: 'guardaencomenda/passaporte', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-passaporte-validar.component').then(m => m.GuardaEncomendaPassaporteValidarComponent) },
  { path: 'guardaencomenda/retirada', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-retirar.component').then(m => m.GuardaEncomendaRetirarComponent) },
  { path: 'guardaencomenda/autorizacoes', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-autorizacoes-list.component').then(m => m.GuardaEncomendaAutorizacoesListComponent) },
  { path: 'guardaencomenda/autorizacoes/novo', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-autorizacao-form.component').then(m => m.GuardaEncomendaAutorizacaoFormComponent) },
  { path: 'guardaencomenda/novo', pathMatch: 'full', redirectTo: 'guardaencomenda/receber' },
  { path: 'guardaencomenda/:idGuardaEncomenda/retirar', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-retirar.component').then(m => m.GuardaEncomendaRetirarComponent) },
  { path: 'guardaencomenda/:idGuardaEncomenda', loadComponent: () => import('./features/guardaencomenda/guardaencomenda-detalhe.component').then(m => m.GuardaEncomendaDetalheComponent) },
  { path: 'chamado', loadComponent: () => import('./features/chamados/chamados-list.component').then(m => m.ChamadosListComponent) },
  { path: 'chamado/novo', loadComponent: () => import('./features/chamados/chamado-novo.component').then(m => m.ChamadoNovoComponent) },
  { path: 'chamado/:idChamado', loadComponent: () => import('./features/chamados/chamado-detalhe.component').then(m => m.ChamadoDetalheComponent) },
  { path: 'categoriachamado', loadComponent: () => import('./features/categoriachamado/categoriachamado-list.component').then(m => m.CategoriaChamadoListComponent) },
  { path: 'categoriachamado/novo', loadComponent: () => import('./features/categoriachamado/categoriachamado-form.component').then(m => m.CategoriaChamadoFormComponent) },
  { path: 'categoriachamado/:idCategoriaChamado', loadComponent: () => import('./features/categoriachamado/categoriachamado-form.component').then(m => m.CategoriaChamadoFormComponent) },
  { path: 'app-banner', loadComponent: () => import('./features/app-banner/app-banner-list.component').then(m => m.AppBannerListComponent) },
  { path: 'app-banner/novo', loadComponent: () => import('./features/app-banner/app-banner-form.component').then(m => m.AppBannerFormComponent) },
  { path: 'app-banner/:id', loadComponent: () => import('./features/app-banner/app-banner-form.component').then(m => m.AppBannerFormComponent) },
  { path: 'local', loadComponent: () => import('./features/local/local-list.component').then(m => m.LocalListComponent) },
  { path: 'local/novo', loadComponent: () => import('./features/local/local-form.component').then(m => m.LocalFormComponent) },
  { path: 'local/:idLocal', loadComponent: () => import('./features/local/local-form.component').then(m => m.LocalFormComponent) },
  { path: 'tipomaterial', loadComponent: () => import('./features/tipomaterial/tipomaterial-list.component').then(m => m.TipoMaterialListComponent) },
  { path: 'tipomaterial/novo', loadComponent: () => import('./features/tipomaterial/tipomaterial-form.component').then(m => m.TipoMaterialFormComponent) },
  { path: 'tipomaterial/:idTipoMaterial', loadComponent: () => import('./features/tipomaterial/tipomaterial-form.component').then(m => m.TipoMaterialFormComponent) },
  { path: 'tipomaterialcondominio', loadComponent: () => import('./features/tipomaterialcondominio/tipomaterialcondominio-list.component').then(m => m.TipoMaterialCondominioListComponent) },
  { path: 'tipomaterialcondominio/novo', loadComponent: () => import('./features/tipomaterialcondominio/tipomaterialcondominio-form.component').then(m => m.TipoMaterialCondominioFormComponent) },
  { path: 'tipomaterialcondominio/:idTipoMaterialCondominio', loadComponent: () => import('./features/tipomaterialcondominio/tipomaterialcondominio-form.component').then(m => m.TipoMaterialCondominioFormComponent) },
  { path: 'material', loadComponent: () => import('./features/material/material-list.component').then(m => m.MaterialListComponent) },
  { path: 'material/novo', loadComponent: () => import('./features/material/material-form.component').then(m => m.MaterialFormComponent) },
  { path: 'material/:idMaterial', loadComponent: () => import('./features/material/material-form.component').then(m => m.MaterialFormComponent) },
  { path: 'alocacaomaterial', loadComponent: () => import('./features/alocacaomaterial/alocacaomaterial-list.component').then(m => m.AlocacaoMaterialListComponent) },
  { path: 'alocacaomaterial/novo', loadComponent: () => import('./features/alocacaomaterial/alocacaomaterial-form.component').then(m => m.AlocacaoMaterialFormComponent) },
  { path: 'alocacaomaterial/:idAlocacaoMaterial', loadComponent: () => import('./features/alocacaomaterial/alocacaomaterial-form.component').then(m => m.AlocacaoMaterialFormComponent) },
  { path: 'estoquematerialconsumo', loadComponent: () => import('./features/estoquematerialconsumo/estoquematerialconsumo-list.component').then(m => m.EstoqueMaterialConsumoListComponent) },
  { path: 'estoquematerialconsumo/novo', loadComponent: () => import('./features/estoquematerialconsumo/estoquematerialconsumo-form.component').then(m => m.EstoqueMaterialConsumoFormComponent) },
  { path: 'estoquematerialconsumo/:idEstoqueMaterialConsumo', loadComponent: () => import('./features/estoquematerialconsumo/estoquematerialconsumo-form.component').then(m => m.EstoqueMaterialConsumoFormComponent) },
  { path: 'entradasaidamaterialconsumo', loadComponent: () => import('./features/entradasaidamaterialconsumo/entradasaidamaterialconsumo-list.component').then(m => m.EntradaSaidaMaterialConsumoListComponent) },
  { path: 'entradasaidamaterialconsumo/novo', loadComponent: () => import('./features/entradasaidamaterialconsumo/entradasaidamaterialconsumo-form.component').then(m => m.EntradaSaidaMaterialConsumoFormComponent) },
  { path: 'entradasaidamaterialconsumo/:idEntradaSaidaMaterialConsumo', loadComponent: () => import('./features/entradasaidamaterialconsumo/entradasaidamaterialconsumo-form.component').then(m => m.EntradaSaidaMaterialConsumoFormComponent) },
  { path: 'fila-email', loadComponent: () => import('./features/fila-email/fila-email-list.component').then(m => m.FilaEmailListComponent) },
  { path: 'configuracao-email', loadComponent: () => import('./features/configuracao-email/configuracao-email.component').then(m => m.ConfiguracaoEmailComponent) },
];

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'entrar', loadComponent: () => import('./features/auth/login-condominio.component').then(m => m.LoginCondominioComponent) },
  { path: 'recuperacao-senha/esqueci', loadComponent: () => import('./features/auth/esqueci-senha.component').then(m => m.EsqueciSenhaComponent) },
  { path: 'recuperacao-senha/redefinir', loadComponent: () => import('./features/auth/redefinir-senha.component').then(m => m.RedefinirSenhaComponent) },
  { path: 'convite/aceitar', loadComponent: () => import('./features/convite/convite-aceite.component').then(m => m.ConviteAceiteComponent) },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [entityPermissionGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent) },
      { path: 'minha-conta', loadComponent: () => import('./features/conta/minha-conta.component').then(m => m.MinhaContaComponent) },
      {
        path: 'minhas-encomendas',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-list.component').then(m => m.MoradorEncomendaListComponent),
      },
      {
        path: 'minhas-encomendas/autorizacoes',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-autorizacoes-list.component').then(m => m.MoradorEncomendaAutorizacoesListComponent),
      },
      {
        path: 'minhas-encomendas/autorizacoes/nova',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-autorizacao-form.component').then(m => m.MoradorEncomendaAutorizacaoFormComponent),
      },
      {
        path: 'minhas-encomendas/autorizacoes/:idAutorizacao/editar',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-autorizacao-form.component').then(m => m.MoradorEncomendaAutorizacaoFormComponent),
      },
      {
        path: 'minhas-encomendas/autorizacoes/:idAutorizacao',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-autorizacao-detalhe.component').then(m => m.MoradorEncomendaAutorizacaoDetalheComponent),
      },
      {
        path: 'minhas-encomendas/:idGuardaEncomenda/autorizar',
        pathMatch: 'full',
        redirectTo: 'minhas-encomendas/:idGuardaEncomenda',
      },
      {
        path: 'minhas-encomendas/:idGuardaEncomenda',
        canActivate: [moradorEncomendaGuard],
        loadComponent: () =>
          import('./features/morador-encomenda/morador-encomenda-detalhe.component').then(m => m.MoradorEncomendaDetalheComponent),
      },
      {
        path: 'meus-chamados',
        canActivate: [moradorChamadoGuard],
        loadComponent: () => import('./features/chamados/meus-chamados.component').then(m => m.MeusChamadosComponent),
      },
      {
        path: 'meus-chamados/novo',
        canActivate: [moradorChamadoGuard],
        loadComponent: () => import('./features/chamados/morador-chamado-novo.component').then(m => m.MoradorChamadoNovoComponent),
      },
      {
        path: 'meus-chamados/:idChamado',
        canActivate: [moradorChamadoGuard],
        loadComponent: () => import('./features/chamados/morador-chamado-detalhe.component').then(m => m.MoradorChamadoDetalheComponent),
      },
      { path: 'gerenciamento-permissoes', pathMatch: 'full', redirectTo: 'gerenciamento-permissoes/perfil' },
      { path: 'gerenciamento-permissoes/perfil', loadComponent: () => import('./features/permissoes/permissoes-perfil-lista.component').then(m => m.PermissoesPerfilListaComponent) },
      { path: 'gerenciamento-permissoes/perfil/:id', loadComponent: () => import('./features/permissoes/permissoes-perfil-edit.component').then(m => m.PermissoesPerfilEditComponent) },
      { path: 'gerenciamento-permissoes/pessoa', loadComponent: () => import('./features/permissoes/permissoes-pessoa-lista.component').then(m => m.PermissoesPessoaListaComponent) },
      { path: 'gerenciamento-permissoes/pessoa/:id', loadComponent: () => import('./features/permissoes/permissoes-pessoa-edit.component').then(m => m.PermissoesPessoaEditComponent) },
      ...entityRoutes
    ]
  },
  { path: '**', redirectTo: 'inicio' }
];
