function pluralizarContagem(texto: string, padrao: RegExp, singular: string, plural: string): string {
  return texto.replace(padrao, (_, n: string) => {
    const num = Number.parseInt(n, 10);
    if (Number.isNaN(num)) return _;
    return num === 1 ? `1 ${singular}` : `${num} ${plural}`;
  });
}

/** Normaliza placeholders legados e pluralização nas mensagens de veículo/vagas. */
export function sanitizarTextoMensagemVeiculo(texto: string): string {
  let t = texto.trim();
  t = pluralizarContagem(t, /\b(\d+)\s*vaga\(s\)/gi, 'vaga', 'vagas');
  t = pluralizarContagem(t, /\b(\d+)\s*ve[ií]culo\(s\)/gi, 'veículo', 'veículos');
  t = t.replace(/\b1\s+vagas\b/gi, '1 vaga');
  t = t.replace(/\b1\s+ve[ií]culos\b/gi, '1 veículo');
  return t;
}

const PERGUNTAS_PADRAO_ALERTA = [
  /\s*Deseja continuar\??\s*$/i,
  /\s*Deseja confirmar a entrada deste veículo mesmo assim\??\s*$/i,
];

/** Texto introdutório da mensagem personalizada, sem repetir pergunta de confirmação do layout. */
export function parseIntroMensagemAlertaUnidade(
  mensagem: string,
  mensagemPersonalizada: boolean,
): { mensagemPersonalizada: boolean; textoIntro: string; exibirPerguntaPadrao: boolean } {
  if (!mensagemPersonalizada) {
    return { mensagemPersonalizada: false, textoIntro: '', exibirPerguntaPadrao: true };
  }
  let texto = sanitizarTextoMensagemVeiculo(mensagem);
  let exibirPerguntaPadrao = !texto.includes('?');
  for (const re of PERGUNTAS_PADRAO_ALERTA) {
    if (re.test(texto)) {
      texto = texto.replace(re, '').trim();
      exibirPerguntaPadrao = false;
      break;
    }
  }
  if (texto.includes('?')) {
    exibirPerguntaPadrao = false;
  }
  return { mensagemPersonalizada: true, textoIntro: texto, exibirPerguntaPadrao };
}

export function extrairContagemVagasLimite(texto: string): number | null {
  const m = texto.match(/\b(\d+)\s+vagas?\b/i);
  return m ? Number.parseInt(m[1], 10) : null;
}

export function extrairContagemVeiculosPresentes(texto: string): number | null {
  const presentes = texto.match(/\b(\d+)\s+ve[ií]culos?\s+presentes?\b/i);
  if (presentes) return Number.parseInt(presentes[1], 10);
  const veiculos = texto.match(/\b(\d+)\s+ve[ií]culos?\b/i);
  return veiculos ? Number.parseInt(veiculos[1], 10) : null;
}