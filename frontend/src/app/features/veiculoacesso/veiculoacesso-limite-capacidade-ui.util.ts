import { VeiculoAcessoPesquisa, VeiculoDetalhe, VeiculoPainel } from '../veiculo/veiculo.model';
import {
  extrairContagemVagasLimite,
  extrairContagemVeiculosPresentes,
  sanitizarTextoMensagemVeiculo,
} from '../veiculo/veiculo-mensagem.util';

export interface LimiteCapacidadeUiContext {
  capacidadeGeral: number;
  veiculosPresentesGeral: number;
  placa: string;
  veiculoResumo: string;
  mensagemPersonalizada: boolean;
  textoIntro: string;
  exibirPerguntaPadrao: boolean;
}

export function montarLimiteCapacidadeUi(
  resposta: VeiculoAcessoPesquisa,
  veiculo: VeiculoDetalhe | null,
  descricaoVeiculo: (v: VeiculoDetalhe) => string,
): LimiteCapacidadeUiContext {
  const dto = resposta.alertaCapacidadeGeral;
  const mensagem = sanitizarTextoMensagemVeiculo(resposta.mensagem ?? '');
  const placa = veiculo?.placa ?? '—';
  const veiculoResumo = veiculo ? descricaoVeiculo(veiculo) : '—';

  const capacidadeGeral = dto?.capacidadeGeral ?? extrairContagemVagasLimite(mensagem) ?? 0;
  let veiculosPresentesGeral = dto?.veiculosPresentesGeral ?? extrairContagemVeiculosPresentes(mensagem) ?? 0;
  if (capacidadeGeral > 0 && veiculosPresentesGeral < capacidadeGeral) {
    veiculosPresentesGeral = Math.max(veiculosPresentesGeral, capacidadeGeral);
  }

  const mensagemPersonalizada = dto?.mensagemPersonalizada ?? false;
  const textoIntro = mensagemPersonalizada ? mensagem : '';
  const exibirPerguntaPadrao = !mensagemPersonalizada;

  return {
    capacidadeGeral,
    veiculosPresentesGeral,
    placa,
    veiculoResumo,
    mensagemPersonalizada,
    textoIntro,
    exibirPerguntaPadrao,
  };
}

/** Painel operacional: complementa pré-check quando a API não envia alertaCapacidadeGeral. */
export function montarLimiteCapacidadeUiFromPainel(
  painel: VeiculoPainel,
  veiculo: VeiculoDetalhe | null,
  descricaoVeiculo: (v: VeiculoDetalhe) => string,
): LimiteCapacidadeUiContext | null {
  const capacidadeGeral = painel.capacidadeGeral;
  if (capacidadeGeral == null || capacidadeGeral < 0) return null;
  const veiculosPresentesGeral = painel.presentesTotal ?? 0;
  if (veiculosPresentesGeral < capacidadeGeral) return null;

  const placa = veiculo?.placa ?? '—';
  const veiculoResumo = veiculo ? descricaoVeiculo(veiculo) : '—';

  return {
    capacidadeGeral,
    veiculosPresentesGeral,
    placa,
    veiculoResumo,
    mensagemPersonalizada: false,
    textoIntro: '',
    exibirPerguntaPadrao: true,
  };
}

export function capacidadeGeralExcedidaNoPainel(painel: VeiculoPainel | null | undefined): boolean {
  const cap = painel?.capacidadeGeral;
  if (cap == null || cap < 0) return false;
  return (painel?.presentesTotal ?? 0) >= cap;
}