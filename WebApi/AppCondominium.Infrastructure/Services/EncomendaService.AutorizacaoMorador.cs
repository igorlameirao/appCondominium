using AppCondominium.Application.Encomendas;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public partial class EncomendaService
{
    public async Task<MoradorAutorizacaoDetalheDto?> ObterDetalheAutorizacaoMoradorAsync(
        ulong idAutorizacao, uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        await ValidarMoradorAcessoAutorizacaoAsync(idPessoa, idCondominio, ct);

        var referencia = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAutorizacao, ct);
        if (referencia is null || referencia.IdCondominio != idCondominio)
            return null;

        var vinculosMorador = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        if (!vinculosMorador.Any(v => v.IdVinculo == referencia.IdVinculoConcedente))
            throw new InvalidOperationException("Autorização não pertence às suas unidades.");

        var membros = await ListarMembrosGrupoAsync(referencia, ct);
        var idsAuth = membros.Where(m => m.IdAutorizacaoRetirada != null)
            .Select(m => m.IdAutorizacaoRetirada!.Value).ToList();

        var encomendasDto = await MontarEncomendasVinculoMoradorAsync(membros, ct);
        var historico = await ListarHistoricoAutorizacaoMoradorAsync(idsAuth, membros, ct);

        var houveRetirada = membros.Any(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada);
        var agora = DateTime.UtcNow;
        var podeEditar = referencia.IdPessoaCriador == idPessoa;

        if (referencia.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente)
        {
            podeEditar = podeEditar
                && referencia.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa
                && !EncomendaAutorizacaoValidade.ExpiradaEm(referencia.DataValidade, agora);
        }
        else
        {
            var temAtiva = membros.Any(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa);
            var somenteRevogada = membros.All(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Revogada);
            podeEditar = podeEditar && temAtiva && !somenteRevogada;
        }

        return new MoradorAutorizacaoDetalheDto
        {
            IdAutorizacaoReferencia = referencia.IdAutorizacaoRetirada!.Value,
            TipoAutorizacao = referencia.TipoAutorizacao!.Value,
            IdVinculoConcedente = referencia.IdVinculoConcedente!.Value,
            IdPessoaTerceiro = referencia.IdPessoaTerceiro,
            NomeTerceiro = referencia.NomeTerceiro,
            SituacaoAgregada = referencia.Situacao,
            DataCriacao = referencia.DataCriacao,
            DataValidade = referencia.DataValidade,
            DataRevogacao = referencia.DataRevogacao,
            IdPessoaCriador = referencia.IdPessoaCriador,
            PodeEditar = podeEditar,
            NomeTerceiroBloqueado = houveRetirada || referencia.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Pontual,
            IdsAutorizacaoAtivasPassaporte = membros
                .Where(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa && m.IdAutorizacaoRetirada != null)
                .Select(m => m.IdAutorizacaoRetirada!.Value)
                .ToList(),
            Encomendas = encomendasDto,
            Historico = historico
        };
    }

    public Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPontualMoradorAsync(
        EditarAutorizacaoPontualRetiradaRequest request, uint idPessoa, CancellationToken ct = default)
        => ExecutarComTransacaoRetryAsync(
            innerCt => EditarAutorizacaoPontualNucleoAsync(request, idPessoa, innerCt), ct);

    public Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPermanenteMoradorAsync(
        ulong idAutorizacao, EditarAutorizacaoPermanenteRequest request, uint idPessoa, CancellationToken ct = default)
        => ExecutarComTransacaoRetryAsync(
            innerCt => EditarAutorizacaoPermanenteNucleoAsync(idAutorizacao, request, idPessoa, innerCt), ct);

    private async Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPontualNucleoAsync(
        EditarAutorizacaoPontualRetiradaRequest request, uint idPessoa, CancellationToken ct)
    {
        var idCondominio = _tenant.RequireTenantId();
        var referencia = await _db.EncomendaAutorizacaoRetirada
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == request.IdAutorizacaoReferencia, ct)
            ?? throw new InvalidOperationException("Autorização não encontrada.");

        if (referencia.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Pontual)
            throw new InvalidOperationException("Esta operação é somente para autorização pontual.");
        if (referencia.IdPessoaCriador != idPessoa)
            throw new InvalidOperationException("Somente quem criou a autorização pode editá-la.");
        if (referencia.IdCondominio != idCondominio)
            throw new InvalidOperationException("Autorização não pertence a este condomínio.");

        await ValidarConcedenteMoradorAsync(referencia.IdVinculoConcedente!.Value, idPessoa, idCondominio, ct);

        var membros = await _db.EncomendaAutorizacaoRetirada
            .Where(a => a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual
                && a.IdVinculoConcedente == referencia.IdVinculoConcedente
                && a.IdPessoaCriador == referencia.IdPessoaCriador
                && a.DataCriacao == referencia.DataCriacao
                && a.NomeTerceiro != null
                && referencia.NomeTerceiro != null
                && a.NomeTerceiro.ToUpper() == referencia.NomeTerceiro.ToUpper())
            .ToListAsync(ct);

        if (!membros.Any(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa)
            && !membros.Any(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada))
            throw new InvalidOperationException("Autorização encerrada ou revogada; não pode ser editada.");

        var houveRetirada = membros.Any(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada);
        var agora = DateTime.UtcNow;
        var idsDestino = (request.IdsGuardaEncomenda ?? []).Distinct().ToList();
        if (idsDestino.Count == 0)
            throw new InvalidOperationException("A autorização deve incluir ao menos uma encomenda pendente.");

        var idsBloqueados = new HashSet<ulong>();
        foreach (var m in membros)
        {
            if (m.IdGuardaEncomenda is not ulong idEnc) continue;
            if (m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada)
            {
                idsBloqueados.Add(idEnc);
                continue;
            }
            var enc = await _db.GuardaEncomenda.AsNoTracking()
                .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idEnc, ct);
            if (enc?.Situacao == SituacaoEncomendaCodigos.Retirado)
                idsBloqueados.Add(idEnc);
        }

        foreach (var idObrigatorio in idsBloqueados)
        {
            if (!idsDestino.Contains(idObrigatorio))
                throw new InvalidOperationException("Não é permitido remover encomendas já retiradas do conjunto autorizado.");
        }

        var idsAtivosAtuais = membros
            .Where(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa && m.IdGuardaEncomenda != null)
            .Select(m => m.IdGuardaEncomenda!.Value)
            .ToHashSet();

        var idsRemover = idsAtivosAtuais.Where(id => !idsDestino.Contains(id)).ToList();
        var idsAdicionar = idsDestino.Where(id => !idsAtivosAtuais.Contains(id) && !idsBloqueados.Contains(id)).ToList();

        if (!string.IsNullOrWhiteSpace(request.NomeTerceiro))
        {
            var novoNome = request.NomeTerceiro.Trim();
            if (!string.Equals(novoNome, referencia.NomeTerceiro, StringComparison.OrdinalIgnoreCase))
            {
                if (houveRetirada)
                    throw new InvalidOperationException("O nome do autorizado não pode ser alterado após a primeira retirada.");
                foreach (var m in membros.Where(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa))
                    m.NomeTerceiro = novoNome;
                referencia.NomeTerceiro = novoNome;
            }
        }

        foreach (var idEnc in idsRemover)
        {
            var auth = membros.FirstOrDefault(m =>
                m.IdGuardaEncomenda == idEnc && m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa);
            if (auth is null) continue;
            auth.Situacao = SituacaoAutorizacaoRetiradaCodigos.Revogada;
            auth.DataRevogacao = agora;
            await RegistrarEventoAsync(idCondominio, idEnc, auth.IdAutorizacaoRetirada,
                EncomendaEventoTipos.AutorizacaoAlterada, agora, idPessoa, referencia.IdVinculoConcedente,
                "Encomenda removida na edição da autorização pontual.", ct);
        }

        var nomeGrupo = membros.First(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa
            || m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada).NomeTerceiro
            ?? referencia.NomeTerceiro!;

        foreach (var idEnc in idsAdicionar)
        {
            var enc = await _db.GuardaEncomenda.FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idEnc, ct)
                ?? throw new InvalidOperationException("Encomenda não encontrada.");
            ValidarEncomendaPontualParaAutorizacao(enc, referencia.IdVinculoConcedente!.Value);

            var jaExiste = membros.Any(m => m.IdGuardaEncomenda == idEnc
                && m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa);
            if (jaExiste) continue;

            var dupAtiva = await _db.EncomendaAutorizacaoRetirada.AnyAsync(a =>
                a.IdGuardaEncomenda == idEnc
                && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa, ct);
            if (dupAtiva)
                throw new InvalidOperationException("Encomenda já possui autorização pontual ativa.");

            var nova = new EncomendaAutorizacaoRetirada
            {
                IdCondominio = idCondominio,
                TipoAutorizacao = TipoAutorizacaoRetiradaCodigos.Pontual,
                IdGuardaEncomenda = idEnc,
                IdVinculoConcedente = referencia.IdVinculoConcedente,
                IdPessoaTerceiro = referencia.IdPessoaTerceiro,
                NomeTerceiro = nomeGrupo,
                Situacao = SituacaoAutorizacaoRetiradaCodigos.Ativa,
                DataCriacao = referencia.DataCriacao,
                IdPessoaCriador = referencia.IdPessoaCriador,
            };
            _db.EncomendaAutorizacaoRetirada.Add(nova);
            await _db.SaveChangesAsync(ct);
            await RegistrarEventoAsync(idCondominio, idEnc, nova.IdAutorizacaoRetirada,
                EncomendaEventoTipos.AutorizacaoAlterada, agora, idPessoa, referencia.IdVinculoConcedente,
                "Encomenda incluída na edição da autorização pontual.", ct);
        }

        await _db.SaveChangesAsync(ct);

        var pendentesRestantes = await ContarAtivasComEncomendaPendenteAposEdicaoAsync(
            referencia, nomeGrupo, ct);
        if (pendentesRestantes == 0)
            throw new InvalidOperationException("Mantenha ao menos uma encomenda pendente autorizada.");

        var alterouConjunto = idsRemover.Count > 0 || idsAdicionar.Count > 0;
        if (alterouConjunto)
        {
            await InvalidarPassaportesPontuaisAtivosAsync(
                referencia.IdVinculoConcedente!.Value, nomeGrupo, idPessoa, idCondominio, agora, ct);
        }

        await RegistrarEventoAsync(idCondominio, null, referencia.IdAutorizacaoRetirada,
            EncomendaEventoTipos.AutorizacaoAlterada, agora, idPessoa, referencia.IdVinculoConcedente,
            "Autorização pontual atualizada pelo morador.", ct);

        var detalhe = await ObterDetalheAutorizacaoMoradorAsync(referencia.IdAutorizacaoRetirada!.Value, idPessoa, ct);
        return detalhe ?? throw new InvalidOperationException("Não foi possível carregar a autorização após salvar.");
    }

    private async Task<MoradorAutorizacaoDetalheDto> EditarAutorizacaoPermanenteNucleoAsync(
        ulong idAutorizacao, EditarAutorizacaoPermanenteRequest request, uint idPessoa, CancellationToken ct)
    {
        var idCondominio = _tenant.RequireTenantId();
        var auth = await _db.EncomendaAutorizacaoRetirada
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAutorizacao, ct)
            ?? throw new InvalidOperationException("Autorização não encontrada.");

        if (auth.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Permanente)
            throw new InvalidOperationException("Esta operação é somente para autorização permanente.");
        if (auth.IdPessoaCriador != idPessoa)
            throw new InvalidOperationException("Somente quem criou a autorização pode editá-la.");
        if (auth.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
            throw new InvalidOperationException("Autorização encerrada ou revogada; não pode ser editada.");

        await ValidarConcedenteMoradorAsync(auth.IdVinculoConcedente!.Value, idPessoa, idCondominio, ct);

        DateTime? novaValidade = null;
        if (!request.SemDataTermino)
        {
            if (request.DataValidade is null)
                throw new InvalidOperationException("Informe a data de término ou selecione sem data de término.");
            if (EncomendaAutorizacaoValidade.DataTerminoAntesDeHoje(request.DataValidade))
                throw new InvalidOperationException("A data de término não pode estar no passado.");
            novaValidade = EncomendaAutorizacaoValidade.NormalizarFimDoUltimoDia(request.DataValidade);
        }

        var anterior = auth.DataValidade?.ToString("O") ?? "(sem término)";
        auth.DataValidade = novaValidade;
        var agora = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var novo = auth.DataValidade?.ToString("O") ?? "(sem término)";
        await RegistrarEventoAsync(idCondominio, null, auth.IdAutorizacaoRetirada,
            EncomendaEventoTipos.AutorizacaoAlterada, agora, idPessoa, auth.IdVinculoConcedente,
            $"Validade da autorização permanente alterada: {anterior} → {novo}.", ct);

        var detalhe = await ObterDetalheAutorizacaoMoradorAsync(idAutorizacao, idPessoa, ct);
        return detalhe ?? throw new InvalidOperationException("Não foi possível carregar a autorização após salvar.");
    }

    private async Task<List<EncomendaAutorizacaoRetirada>> ListarMembrosGrupoAsync(
        EncomendaAutorizacaoRetirada referencia, CancellationToken ct)
    {
        if (referencia.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Permanente)
            return [referencia];

        return await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .Where(a => a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual
                && a.IdVinculoConcedente == referencia.IdVinculoConcedente
                && a.IdPessoaCriador == referencia.IdPessoaCriador
                && a.DataCriacao == referencia.DataCriacao
                && a.NomeTerceiro != null
                && referencia.NomeTerceiro != null
                && a.NomeTerceiro.ToUpper() == referencia.NomeTerceiro.ToUpper())
            .OrderBy(a => a.IdGuardaEncomenda)
            .ToListAsync(ct);
    }

    private async Task<List<AutorizacaoEncomendaVinculoMoradorDto>> MontarEncomendasVinculoMoradorAsync(
        List<EncomendaAutorizacaoRetirada> membros, CancellationToken ct)
    {
        var idsEnc = membros.Where(m => m.IdGuardaEncomenda != null)
            .Select(m => m.IdGuardaEncomenda!.Value).Distinct().ToList();
        var encs = idsEnc.Count == 0
            ? new Dictionary<ulong, GuardaEncomenda>()
            : await _db.GuardaEncomenda.AsNoTracking()
                .Where(e => idsEnc.Contains(e.IdGuardaEncomenda!.Value))
                .ToDictionaryAsync(e => e.IdGuardaEncomenda!.Value, ct);

        return membros
            .Where(m => m.IdGuardaEncomenda != null)
            .Select(m =>
            {
                var idEnc = m.IdGuardaEncomenda!.Value;
                encs.TryGetValue(idEnc, out var enc);
                var retirada = m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Usada
                    || enc?.Situacao == SituacaoEncomendaCodigos.Retirado;
                return new AutorizacaoEncomendaVinculoMoradorDto
                {
                    IdAutorizacaoRetirada = m.IdAutorizacaoRetirada,
                    IdGuardaEncomenda = idEnc,
                    CodigoEncomenda = enc?.CodigoEncomenda,
                    SituacaoAutorizacao = m.Situacao,
                    SituacaoEncomenda = enc?.Situacao,
                    BloqueadaParaEdicao = retirada,
                };
            })
            .ToList();
    }

    private async Task<List<EncomendaEventoDto>> ListarHistoricoAutorizacaoMoradorAsync(
        List<ulong> idsAuth, List<EncomendaAutorizacaoRetirada> membros, CancellationToken ct)
    {
        if (idsAuth.Count == 0) return [];
        var idsEnc = membros.Where(m => m.IdGuardaEncomenda != null)
            .Select(m => m.IdGuardaEncomenda!.Value).ToList();

        var eventos = await _db.EncomendaEvento.AsNoTracking()
            .Where(e => (e.IdAutorizacaoRetirada != null && idsAuth.Contains(e.IdAutorizacaoRetirada.Value))
                || (e.IdGuardaEncomenda != null && idsEnc.Contains(e.IdGuardaEncomenda.Value)
                    && (e.TipoEvento == EncomendaEventoTipos.Retirada
                        || e.TipoEvento == EncomendaEventoTipos.AutorizacaoConsumida)))
            .OrderByDescending(e => e.DataHoraEvento)
            .Take(80)
            .ToListAsync(ct);

        return eventos.Select(MapEvento).ToList();
    }

    private static EncomendaEventoDto MapEvento(EncomendaEvento e) => new()
    {
        IdEncomendaEvento = e.IdEncomendaEvento!.Value,
        TipoEvento = e.TipoEvento,
        DataHoraEvento = e.DataHoraEvento,
        IdPessoaAtor = e.IdPessoaAtor,
        IdVinculoAtor = e.IdVinculoAtor,
        Detalhe = e.Detalhe,
    };

    private async Task<int> ContarAtivasComEncomendaPendenteAsync(
        List<EncomendaAutorizacaoRetirada> membros, CancellationToken ct)
    {
        var ativas = membros.Where(m => m.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa
            && m.IdGuardaEncomenda != null).ToList();
        if (ativas.Count == 0) return 0;
        var ids = ativas.Select(m => m.IdGuardaEncomenda!.Value).ToList();
        var pendentes = await _db.GuardaEncomenda.AsNoTracking()
            .CountAsync(e => ids.Contains(e.IdGuardaEncomenda!.Value)
                && e.Situacao == SituacaoEncomendaCodigos.Pendente, ct);
        return pendentes;
    }

    private async Task<int> ContarAtivasComEncomendaPendenteAposEdicaoAsync(
        EncomendaAutorizacaoRetirada referencia, string nomeGrupo, CancellationToken ct)
    {
        var ativas = await _db.EncomendaAutorizacaoRetirada
            .Where(a => a.TipoAutorizacao == TipoAutorizacaoRetiradaCodigos.Pontual
                && a.IdVinculoConcedente == referencia.IdVinculoConcedente
                && a.IdPessoaCriador == referencia.IdPessoaCriador
                && a.DataCriacao == referencia.DataCriacao
                && a.NomeTerceiro != null
                && a.NomeTerceiro.ToUpper() == nomeGrupo.ToUpper()
                && a.Situacao == SituacaoAutorizacaoRetiradaCodigos.Ativa)
            .Select(a => a.IdGuardaEncomenda)
            .ToListAsync(ct);

        if (ativas.Count == 0) return 0;
        return await _db.GuardaEncomenda.AsNoTracking()
            .CountAsync(e => ativas.Contains(e.IdGuardaEncomenda)
                && e.Situacao == SituacaoEncomendaCodigos.Pendente, ct);
    }

    private async Task ValidarMoradorAcessoAutorizacaoAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        if (vinculos.Count == 0)
            throw new InvalidOperationException("Morador sem vínculo ativo.");
    }

    private async Task InvalidarPassaportesPontuaisAtivosAsync(
        uint idVinculoConcedente, string nomeTerceiro, uint idPessoaMorador, uint idCondominio,
        DateTime agora, CancellationToken ct)
    {
        var nome = nomeTerceiro.Trim();
        var passaportes = await _db.EncomendaPassaporteRetirada
            .Where(p => p.TipoVinculo == TipoVinculoPassaporteCodigos.PontualLote
                && p.IdVinculoConcedente == idVinculoConcedente
                && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && p.NomeTerceiroExibicao != null
                && p.NomeTerceiroExibicao.ToUpper() == nome.ToUpper())
            .ToListAsync(ct);

        if (passaportes.Count == 0) return;

        foreach (var p in passaportes)
        {
            p.Situacao = SituacaoPassaporteRetiradaCodigos.Cancelado;
            var sessoes = await _db.EncomendaPassaporteValidacaoSessao
                .Where(s => s.IdPassaporteRetirada == p.IdPassaporteRetirada
                    && s.Situacao == SituacaoPassaporteValidacaoSessaoCodigos.Ativa)
                .ToListAsync(ct);
            foreach (var s in sessoes)
                s.Situacao = SituacaoPassaporteValidacaoSessaoCodigos.Expirada;

            AdicionarEvento(idCondominio, null, null, EncomendaPassaporteEventoTipos.PassaporteCancelado,
                agora, idPessoaMorador, idVinculoConcedente,
                $"Passaporte {p.IdPassaporteRetirada} cancelado por alteração na autorização pontual.");
        }

        await _db.SaveChangesAsync(ct);
    }
}