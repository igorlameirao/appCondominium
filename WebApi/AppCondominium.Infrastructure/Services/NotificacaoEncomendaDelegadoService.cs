using AppCondominium.Application.Common;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public sealed class NotificacaoEncomendaDelegadoService : INotificacaoEncomendaDelegadoService
{
    private readonly AppDbContext _db;

    public NotificacaoEncomendaDelegadoService(AppDbContext db) => _db = db;

    public async Task<IReadOnlyList<NotificacaoEncomendaDelegadoItemDto>> ListarAsync(
        uint idPessoaAtual, uint idCondominio, uint idVinculoTitular, CancellationToken ct = default)
    {
        var titular = await NotificacaoEncomendaDelegadoElegibilidade.ObterVinculoTitularDoMoradorAsync(
            _db, idCondominio, idPessoaAtual, idVinculoTitular, ct)
            ?? throw new InvalidOperationException("Vínculo não encontrado ou sem permissão.");

        var delegados = await _db.PessoaNotificacaoEncomendaDelegado.AsNoTracking()
            .Where(d => d.IdVinculoTitular == idVinculoTitular)
            .ToListAsync(ct);

        return await MapearItensAsync(titular, delegados, ct);
    }

    public async Task SalvarAsync(
        uint idPessoaAtual,
        uint idCondominio,
        uint idVinculoTitular,
        IReadOnlyList<uint> idPessoasDelegadas,
        CancellationToken ct = default)
    {
        var distintos = idPessoasDelegadas.Distinct().ToList();

        await EfTransacaoCompativel.ExecutarAsync(_db, async () =>
        {
            var titular = await NotificacaoEncomendaDelegadoElegibilidade.ObterVinculoTitularDoMoradorAsync(
                _db, idCondominio, idPessoaAtual, idVinculoTitular, ct)
                ?? throw new InvalidOperationException("Vínculo não encontrado ou sem permissão.");

            foreach (var idDelegado in distintos)
            {
                if (!await NotificacaoEncomendaDelegadoElegibilidade.ElegivelComoDelegadoAsync(
                        _db, titular, idDelegado, ct))
                    throw new InvalidOperationException("Pessoa não é morador ativo nesta unidade.");
            }

            var atuais = await _db.PessoaNotificacaoEncomendaDelegado
                .Where(d => d.IdVinculoTitular == idVinculoTitular)
                .ToListAsync(ct);

            var remover = atuais.Where(a => !distintos.Contains(a.IdPessoaDelegada)).ToList();
            _db.PessoaNotificacaoEncomendaDelegado.RemoveRange(remover);

            var existentes = atuais.Select(a => a.IdPessoaDelegada).ToHashSet();
            var agora = DateTime.UtcNow;
            foreach (var idDelegado in distintos)
            {
                if (existentes.Contains(idDelegado))
                    continue;

                _db.PessoaNotificacaoEncomendaDelegado.Add(new PessoaNotificacaoEncomendaDelegado
                {
                    IdCondominio = idCondominio,
                    IdVinculoTitular = idVinculoTitular,
                    IdPessoaDelegada = idDelegado,
                    DataCriacao = agora,
                    DataAtualizacao = agora
                });
            }

            foreach (var row in atuais.Where(a => distintos.Contains(a.IdPessoaDelegada)))
                row.DataAtualizacao = agora;

            await _db.SaveChangesAsync(ct);
        }, ct);
    }

    public async Task<IReadOnlyList<NotificacaoEncomendaDelegadoCandidatoDto>> BuscarCandidatosAsync(
        uint idPessoaAtual,
        uint idCondominio,
        uint idVinculoTitular,
        string filter,
        CancellationToken ct = default)
    {
        var titular = await NotificacaoEncomendaDelegadoElegibilidade.ObterVinculoTitularDoMoradorAsync(
            _db, idCondominio, idPessoaAtual, idVinculoTitular, ct)
            ?? throw new InvalidOperationException("Vínculo não encontrado ou sem permissão.");

        var termo = (filter ?? string.Empty).Trim();
        var filtrarPorTexto = termo.Length >= 3;

        var jaSelecionados = await _db.PessoaNotificacaoEncomendaDelegado.AsNoTracking()
            .Where(d => d.IdVinculoTitular == idVinculoTitular)
            .Select(d => d.IdPessoaDelegada)
            .ToListAsync(ct);

        var moradores = await _db.PessoaVinculo.IgnoreQueryFilters().AsNoTracking()
            .Where(v => v.IdUnidade == titular.IdUnidade
                && v.IdCondominio == idCondominio
                && v.CodigoPapelVinculo == Domain.Vinculos.PapelVinculoCodigos.Morador
                && v.IdPessoa != titular.IdPessoaTitular
                && v.DataInicio != null)
            .ToListAsync(ct);

        var hoje = Domain.Vinculos.PessoaVinculoAtivo.HojeUtc();
        moradores = moradores
            .Where(v => Domain.Vinculos.PessoaVinculoAtivo.EstaAtivo(v.DataInicio, v.DataFim, hoje))
            .Where(v => v.IdPessoa is uint idP && !jaSelecionados.Contains(idP))
            .ToList();

        var idsPessoa = moradores.Where(v => v.IdPessoa != null).Select(v => v.IdPessoa!.Value).Distinct().ToList();
        if (idsPessoa.Count == 0)
            return [];

        var nomes = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => idsPessoa.Contains(p.IdPessoa!.Value))
            .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome ?? string.Empty, ct);

        var unidadeExibicao = await MontarUnidadeExibicaoAsync(titular.IdUnidade, idCondominio, ct);

        var candidatos = moradores
            .Where(v => v.IdPessoa is uint idP)
            .Select(v => new
            {
                IdPessoa = v.IdPessoa!.Value,
                Nome = nomes.GetValueOrDefault(v.IdPessoa!.Value) ?? string.Empty
            });

        if (filtrarPorTexto)
        {
            candidatos = candidatos.Where(x =>
                x.Nome.Contains(termo, StringComparison.OrdinalIgnoreCase)
                || unidadeExibicao.Contains(termo, StringComparison.OrdinalIgnoreCase));
        }

        return candidatos
            .OrderBy(x => x.Nome)
            .Take(filtrarPorTexto ? 20 : 100)
            .Select(x => new NotificacaoEncomendaDelegadoCandidatoDto(x.IdPessoa, x.Nome.Trim(), unidadeExibicao))
            .ToList();
    }

    private async Task<IReadOnlyList<NotificacaoEncomendaDelegadoItemDto>> MapearItensAsync(
        VinculoMoradorTitularContext titular,
        IReadOnlyList<PessoaNotificacaoEncomendaDelegado> delegados,
        CancellationToken ct)
    {
        if (delegados.Count == 0)
            return [];

        var ids = delegados.Select(d => d.IdPessoaDelegada).Distinct().ToList();
        var nomes = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => ids.Contains(p.IdPessoa!.Value))
            .ToDictionaryAsync(p => p.IdPessoa!.Value, p => p.Nome ?? string.Empty, ct);

        var unidadeExibicao = await MontarUnidadeExibicaoAsync(titular.IdUnidade, titular.IdCondominio, ct);

        var itens = new List<NotificacaoEncomendaDelegadoItemDto>();
        foreach (var d in delegados.OrderBy(d => nomes.GetValueOrDefault(d.IdPessoaDelegada)))
        {
            var ativo = await NotificacaoEncomendaDelegadoElegibilidade.ElegivelComoDelegadoAsync(
                _db, titular, d.IdPessoaDelegada, ct);
            itens.Add(new NotificacaoEncomendaDelegadoItemDto(
                d.IdPessoaDelegada,
                nomes.GetValueOrDefault(d.IdPessoaDelegada)?.Trim() ?? "Morador",
                unidadeExibicao,
                ativo));
        }

        return itens;
    }

    private async Task<string> MontarUnidadeExibicaoAsync(uint idUnidade, uint idCondominio, CancellationToken ct)
    {
        var unidade = await _db.Unidade.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(u => u.IdUnidade == idUnidade, ct);
        string? bloco = null;
        if (unidade?.IdBloco is uint idBloco)
        {
            bloco = await _db.Bloco.IgnoreQueryFilters().AsNoTracking()
                .Where(b => b.IdBloco == idBloco && b.IdCondominio == idCondominio)
                .Select(b => b.Descricao)
                .FirstOrDefaultAsync(ct);
        }

        return UnidadeExibicao.FormatarDescricaoExibicao(bloco, unidade?.Numero, idUnidade);
    }
}