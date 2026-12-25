import { VeiculoAcessoPesquisa, VeiculoDetalhe } from '../veiculo/veiculo.model';
import {
  extrairContagemVagasLimite,
  extrairContagemVeiculosPresentes,
  parseIntroMensagemAlertaUnidade,
  sanitizarTextoMensagemVeiculo,
} from '../veiculo/veiculo-mensagem.util';

export interface LimiteUnidadeUiContext {
  unidadeRotulo: string;
  veiculosPresentes: number;
  limiteVagas: number | null;
  placa: string;
  veiculoResumo: string;
  mensagemPersonalizada: boolean;
  textoIntro: string;
  exibirPerguntaPadrao: boolean;
}

export function montarLimiteUnidadeUi(
  resposta: VeiculoAcessoPesquisa,
  veiculo: VeiculoDetalhe | null,
  descricaoVeiculo: (v: VeiculoDetalhe) => string,
  rotuloUnidadeEntrada: string,
  modoBloqueio: boolean,
): LimiteUnidadeUiContext {
  const dto = resposta.alertaLimiteUnidade;
  const mensagem = sanitizarTextoMensagemVeiculo(resposta.mensagem ?? '');
  const placa = veiculo?.placa ?? '—';
  const veiculoResumo = veiculo ? descricaoVeiculo(veiculo) : '—';
  const unidadeRotulo = dto?.unidadeRotulo?.trim() || rotuloUnidadeEntrada || veiculo?.unidadeRotulo?.trim() || '—';

  let veiculosPresentes = dto?.veiculosPresentesUnidade ?? extrairContagemVeiculosPresentes(mensagem) ?? 0;
  let limiteVagas = dto?.limiteVagas ?? extrairContagemVagasLimite(mensagem);

  if (limiteVagas != null && veiculosPresentes < limiteVagas && modoBloqueio) {
    veiculosPresentes = Math.max(veiculosPresentes, limiteVagas);
  }

  const mensagemPersonalizadaApi = dto?.mensagemPersonalizada ?? false;
  const introBloqueioPadrao = mensagem.startsWith('Entrada bloqueada');
  const mensagemPersonalizada =
    mensagemPersonalizadaApi || (modoBloqueio && !introBloqueioPadrao && mensagem.length > 0);

  const parsed = parseIntroMensagemAlertaUnidade(mensagem, mensagemPersonalizada);
  let exibirPerguntaPadrao = parsed.exibirPerguntaPadrao;
  let textoIntro = parsed.textoIntro;

  if (!mensagemPersonalizada && modoBloqueio) {
    textoIntro = '';
    exibirPerguntaPadrao = true;
  }

  return {
    unidadeRotulo,
    veiculosPresentes,
    limiteVagas: limiteVagas ?? null,
    placa,
    veiculoResumo,
    mensagemPersonalizada,
    textoIntro,
    exibirPerguntaPadrao,
  };
}