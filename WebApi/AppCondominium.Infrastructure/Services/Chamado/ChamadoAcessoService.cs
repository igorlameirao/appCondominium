using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Chamados;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using ChamadoEntity = AppCondominium.Domain.Entities.Chamado;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoAcessoService(AppDbContext db, IPermissionResolver permissoes) : IChamadoAcessoService
{
    public async Task<bool> PodeVisualizarAsync(ulong idChamado, uint idPessoa, bool adminComPermissaoVisualizar,
        uint? idVinculoMorador, CancellationToken ct = default)
    {
        var chamado = await Publicados().AsNoTracking().SingleOrDefaultAsync(c => c.IdChamado == idChamado, ct);
        if (chamado is null) return false;
        if (chamado.IdPessoaAutor == idPessoa || adminComPermissaoVisualizar) return true;
        return await VisiveisAoMorador(db.Chamado.Where(c => c.IdChamado == idChamado), idPessoa, idVinculoMorador)
            .AnyAsync(ct);
    }

    public async Task<bool> PodeReceberNotificacaoAsync(ulong idChamado, uint idPessoaDestinatario, string codigoTipo,
        CancellationToken ct = default)
    {
        var chamado = await Publicados().AsNoTracking().SingleOrDefaultAsync(c => c.IdChamado == idChamado, ct);
        return chamado is not null && await PodeReceberAsync(chamado, idPessoaDestinatario, codigoTipo, ct);
    }

    internal async Task<bool> PodeReceberAsync(ChamadoEntity chamado, uint pessoa, string tipo, CancellationToken ct)
    {
        if (!await VinculosAtivos().AnyAsync(v => v.IdPessoa == pessoa, ct)) return false;
        if (tipo == "CHAMADO_NOVO" && chamado.IdPessoaAutor == pessoa)
        {
            var ator = await db.ChamadoHistorico.AsNoTracking()
                .Where(h => h.IdChamado == chamado.IdChamado && h.Publicado
                    && h.TipoHistorico == ChamadoHistoricoTipos.Abertura)
                .OrderBy(h => h.IdChamadoHistorico)
                .Select(h => h.IdPessoaAtor)
                .FirstOrDefaultAsync(ct);
            return ator != 0 && ator != pessoa;
        }
        if (ParaAdministracao(tipo))
        {
            var config = await db.ChamadoNotificacaoDestinatario.AsNoTracking().ToListAsync(ct);
            if (config.Count == 0) return false;
            var perfis = config.Where(x => x.IdPerfil != null).Select(x => x.IdPerfil!.Value).ToArray();
            var explicitas = config.Where(x => x.IdPessoa != null).Select(x => x.IdPessoa!.Value).ToArray();
            var naConfig = await VinculosAtivos().AnyAsync(v => v.IdPessoa == pessoa
                && ((v.IdPerfil != null && perfis.Contains(v.IdPerfil.Value)) || explicitas.Contains(pessoa)), ct);
            if (!naConfig) return false;
            return await permissoes.HasAsync(pessoa, chamado.IdCondominio!.Value, "CHAMADO", "Visualizar", ct);
        }
        if (!ParaAutor(tipo)) return false;
        if (chamado.IdPessoaAutor == pessoa) return true;
        return ParaSeguidores(tipo) && await SeguidoresComAcesso(chamado).AnyAsync(s => s.IdPessoa == pessoa, ct);
    }

    internal IQueryable<ChamadoEntity> Publicados() =>
        db.Chamado.Where(c => db.ChamadoHistorico.Any(h => h.IdChamado == c.IdChamado && h.Publicado
            && h.TipoHistorico == ChamadoHistoricoTipos.Abertura));

    internal IQueryable<PessoaVinculo> VinculosAtivos()
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        return db.PessoaVinculo.AsNoTracking().Where(v => v.IdCondominio == db.CurrentTenantId
            && v.DataInicio <= hoje && (v.DataFim == null || v.DataFim >= hoje));
    }

    internal IQueryable<PessoaVinculo> VinculosMorador() => VinculosAtivos().Where(v => v.IdUnidade != null
        && (v.CodigoPapelVinculo == PapelVinculoCodigos.Proprietario
            || v.CodigoPapelVinculo == PapelVinculoCodigos.Morador
            || v.CodigoPapelVinculo == PapelVinculoCodigos.Locatario
            || v.CodigoPapelVinculo == PapelVinculoCodigos.DependenteUnidade));

    internal IQueryable<ChamadoEntity> VisiveisAoMorador(IQueryable<ChamadoEntity> chamados, uint pessoa, uint? vinculo)
    {
        var unidades = from v in VinculosMorador()
                       join u in db.Unidade on v.IdUnidade equals u.IdUnidade
                       where v.IdPessoa == pessoa && (vinculo == null || v.IdVinculo == vinculo)
                       select u.IdBloco;
        return chamados.Where(c => c.IdPessoaAutor == pessoa
            || (c.Visibilidade == ChamadoVisibilidadeCodigos.PublicoCondominio && unidades.Any())
            || (c.Visibilidade == ChamadoVisibilidadeCodigos.PublicoBloco && c.IdBloco != null
                && unidades.Any(b => b == c.IdBloco)));
    }

    internal IQueryable<ChamadoSeguidor> SeguidoresComAcesso(ChamadoEntity chamado)
    {
        var vinculos = VinculosMorador();
        var seguidores = db.ChamadoSeguidor.Where(s => s.IdChamado == chamado.IdChamado);
        return seguidores.Where(s => s.IdPessoa == chamado.IdPessoaAutor ||
            (chamado.Visibilidade != ChamadoVisibilidadeCodigos.Privado
                && (from v in vinculos
                    join u in db.Unidade on v.IdUnidade equals u.IdUnidade
                    where v.IdVinculo == s.IdVinculo && v.IdPessoa == s.IdPessoa
                        && (chamado.Visibilidade == ChamadoVisibilidadeCodigos.PublicoCondominio
                            || (chamado.IdBloco != null && u.IdBloco == chamado.IdBloco))
                    select v.IdVinculo).Any()));
    }

    internal static bool ParaAdministracao(string tipo) =>
        tipo is "CHAMADO_NOVO" or "CHAMADO_COMPLEMENTO_AUTOR" or "CHAMADO_REABERTURA_SOLICITADA" or "CHAMADO_CANCELADO";

    internal static bool ParaAutor(string tipo) =>
        ParaSeguidores(tipo) || tipo == "CHAMADO_REABERTURA_DECISAO";

    internal static bool ParaSeguidores(string tipo) =>
        tipo is "CHAMADO_RECEBIMENTO_CONFIRMADO" or "CHAMADO_ATUALIZACAO_ADMIN"
            or "CHAMADO_SITUACAO_ALTERADA" or "CHAMADO_FINALIZADO" or "CHAMADO_CANCELADO";
}
