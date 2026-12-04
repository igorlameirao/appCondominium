using AppCondominium.Application.Encomendas;
using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Encomendas;
using AppCondominium.Domain.Validators;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace AppCondominium.Infrastructure.Services;

public class EncomendaPassaporteService : IEncomendaPassaporteService
{
    private const int RateLimitTentativas = 5;
    private static readonly TimeSpan RateLimitJanela = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan SessaoTtl = TimeSpan.FromMinutes(10);

    private static readonly uint[] PapeisPortaria =
    [
        PapelVinculoCodigos.Funcionario,
        PapelVinculoCodigos.Terceirizado,
        PapelVinculoCodigos.Sindico,
        PapelVinculoCodigos.Subsindico,
        PapelVinculoCodigos.Entregador,
        PapelVinculoCodigos.Administradora,
        PapelVinculoCodigos.Conselheiro
    ];

    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly EncomendaService _encomendas;
    private readonly IPassaporteCredencialProtector _credencialProtector;

    public EncomendaPassaporteService(
        AppDbContext db,
        ICondominioContext tenant,
        IEncomendaService encomendas,
        IPassaporteCredencialProtector credencialProtector)
    {
        _db = db;
        _tenant = tenant;
        _encomendas = (EncomendaService)encomendas;
        _credencialProtector = credencialProtector;
    }

    public async Task<PassaporteRetiradaEmitidoDto> EmitirAsync(
        EmitirPassaporteRetiradaRequest request, uint idPessoaEmissor, CancellationToken ct = default)
    {
        if (!EncomendaPassaporteValidadeHoras.Permitida(request.ValidadeHoras))
            throw new InvalidOperationException("Validade do passaporte inválida. Use 2, 6, 24 ou 48 horas.");

        var idCondominio = _tenant.RequireTenantId();
        var agora = DateTime.UtcNow;
        var credencial = await GerarCredencialUnicaAsync(ct);
        var hash = EncomendaPassaporteCredencialUtil.HashCredencial(credencial);
        var dataValidade = agora.AddHours(request.ValidadeHoras);

        if (request.IdsGuardaEncomenda is { Count: > 0 })
            return await EmitirEncomendasMoradorAsync(request, idPessoaEmissor, idCondominio, agora, credencial, hash, dataValidade, ct);

        if (request.IdsAutorizacao is { Count: > 0 })
            return await EmitirPontualAsync(request, idPessoaEmissor, idCondominio, agora, credencial, hash, dataValidade, ct);

        if (request.IdAutorizacao is ulong idAuthPerm)
            return await EmitirPermanenteAsync(idAuthPerm, request.ValidadeHoras, idPessoaEmissor, idCondominio, agora, credencial, hash, dataValidade, ct);

        throw new InvalidOperationException("Informe idsGuardaEncomenda (minhas encomendas), idsAutorizacao (pontual) ou idAutorizacao (permanente).");
    }

    public async Task<PassaporteRetiradaEmitidoDto> ReemitirAsync(
        ulong idPassaporte, uint idPessoaEmissor, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var passaporte = await _db.EncomendaPassaporteRetirada
            .FirstOrDefaultAsync(p => p.IdPassaporteRetirada == idPassaporte, ct)
            ?? throw new InvalidOperationException("Passaporte não encontrado.");

        await ValidarEmissorMoradorAsync(passaporte.IdVinculoConcedente!.Value, idPessoaEmissor, idCondominio, ct);
        if (passaporte.Situacao != SituacaoPassaporteRetiradaCodigos.Ativo)
            throw new InvalidOperationException("Somente passaportes ativos podem ser reemitidos.");

        var horas = (int)Math.Max(2, (passaporte.DataValidade!.Value - passaporte.DataEmissao!.Value).TotalHours);
        if (!EncomendaPassaporteValidadeHoras.Permitida(horas))
            horas = EncomendaPassaporteValidadeHoras.Padrao;

        passaporte.Situacao = SituacaoPassaporteRetiradaCodigos.Substituto;

        var agora = DateTime.UtcNow;
        var credencial = await GerarCredencialUnicaAsync(ct);
        var hash = EncomendaPassaporteCredencialUtil.HashCredencial(credencial);
        var novo = new EncomendaPassaporteRetirada
        {
            IdCondominio = idCondominio,
            TipoVinculo = passaporte.TipoVinculo,
            IdAutorizacaoRetirada = passaporte.IdAutorizacaoRetirada,
            IdVinculoConcedente = passaporte.IdVinculoConcedente,
            NomeTerceiroExibicao = passaporte.NomeTerceiroExibicao,
            CredencialHash = hash,
            CredencialCriptografada = _credencialProtector.Protect(credencial),
            DataEmissao = agora,
            DataValidade = agora.AddHours(horas),
            Situacao = SituacaoPassaporteRetiradaCodigos.Ativo,
            IdPessoaEmissor = idPessoaEmissor,
            IdPassaporteSubstituido = passaporte.IdPassaporteRetirada
        };
        _db.EncomendaPassaporteRetirada.Add(novo);
        await _db.SaveChangesAsync(ct);

        if (PassaporteUsaItensEncomenda(passaporte.TipoVinculo!.Value))
        {
            var itensAnteriores = await _db.EncomendaPassaporteItem
                .Where(i => i.IdPassaporteRetirada == passaporte.IdPassaporteRetirada)
                .ToListAsync(ct);
            foreach (var item in itensAnteriores.Where(i =>
                i.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel))
            {
                _db.EncomendaPassaporteItem.Add(new EncomendaPassaporteItem
                {
                    IdCondominio = idCondominio,
                    IdPassaporteRetirada = novo.IdPassaporteRetirada,
                    IdGuardaEncomenda = item.IdGuardaEncomenda,
                    IdAutorizacaoRetirada = item.IdAutorizacaoRetirada,
                    SituacaoItem = SituacaoPassaporteItemCodigos.Elegivel
                });
            }
        }

        await RegistrarEventoPassaporteAsync(idCondominio, null, passaporte.IdAutorizacaoRetirada, agora, idPessoaEmissor,
            EncomendaPassaporteEventoTipos.PassaporteReemitido, $"Reemissão do passaporte {passaporte.IdPassaporteRetirada}.", ct);
        await _db.SaveChangesAsync(ct);

        return await MontarEmitidoDtoAsync(novo, credencial, ct);
    }

    public async Task CancelarAsync(ulong idPassaporte, uint idPessoaEmissor, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var passaporte = await _db.EncomendaPassaporteRetirada
            .FirstOrDefaultAsync(p => p.IdPassaporteRetirada == idPassaporte, ct)
            ?? throw new InvalidOperationException("Passaporte não encontrado.");

        await ValidarEmissorMoradorAsync(passaporte.IdVinculoConcedente!.Value, idPessoaEmissor, idCondominio, ct);
        if (passaporte.Situacao != SituacaoPassaporteRetiradaCodigos.Ativo)
            throw new InvalidOperationException("Passaporte não está ativo.");

        passaporte.Situacao = SituacaoPassaporteRetiradaCodigos.Cancelado;
        var agora = DateTime.UtcNow;
        await RegistrarEventoPassaporteAsync(idCondominio, null, passaporte.IdAutorizacaoRetirada, agora, idPessoaEmissor,
            EncomendaPassaporteEventoTipos.PassaporteCancelado, $"Passaporte {idPassaporte} cancelado.", ct);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<PassaporteRetiradaResumoMoradorDto>> ListarAtivosMoradorAsync(
        uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        var ids = vinculos.Select(v => v.IdVinculo!.Value).ToList();
        if (ids.Count == 0) return [];

        var agora = DateTime.UtcNow;
        var lista = await _db.EncomendaPassaporteRetirada.AsNoTracking()
            .Where(p => ids.Contains(p.IdVinculoConcedente!.Value))
            .Where(p => p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                || p.Situacao == SituacaoPassaporteRetiradaCodigos.Esgotado)
            .OrderByDescending(p => p.DataEmissao)
            .ToListAsync(ct);

        var resultado = new List<PassaporteRetiradaResumoMoradorDto>();
        foreach (var p in lista)
        {
            await AtualizarExpiracaoLazyAsync(p, agora, ct);
            var qtd = await ContarElegiveisAsync(p, agora, ct);
            var sit = p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo && p.DataValidade < agora
                ? SituacaoPassaporteRetiradaCodigos.Expirado
                : p.Situacao!.Value;
            var idsEnc = PassaporteUsaItensEncomenda(p.TipoVinculo!.Value)
                ? await IdsEncomendasElegiveisItemAsync(p.IdPassaporteRetirada!.Value, ct)
                : [];
            resultado.Add(new PassaporteRetiradaResumoMoradorDto
            {
                IdPassaporteRetirada = p.IdPassaporteRetirada!.Value,
                TipoVinculo = p.TipoVinculo!.Value,
                Situacao = sit,
                DataEmissao = p.DataEmissao!.Value,
                DataValidade = p.DataValidade!.Value,
                NomeTerceiroExibicao = p.NomeTerceiroExibicao,
                QuantidadeEncomendasElegiveis = qtd,
                IdAutorizacaoRetirada = p.IdAutorizacaoRetirada,
                IdsGuardaEncomendaElegiveis = idsEnc
            });
        }

        return resultado;
    }

    public async Task<PassaporteRetiradaConsultaMoradorDto> ConsultarMoradorAsync(
        ulong idPassaporte, uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var passaporte = await _db.EncomendaPassaporteRetirada
            .FirstOrDefaultAsync(p => p.IdPassaporteRetirada == idPassaporte, ct)
            ?? throw new InvalidOperationException("Passaporte não encontrado.");

        if (passaporte.IdCondominio != idCondominio)
            throw new InvalidOperationException("Passaporte pertence a outro condomínio.");

        await ValidarEmissorMoradorAsync(passaporte.IdVinculoConcedente!.Value, idPessoa, idCondominio, ct);
        return await MontarConsultaMoradorDtoAsync(passaporte, ct);
    }

    public async Task<PassaporteRetiradaConsultaMoradorDto> ConsultarPorEncomendaMoradorAsync(
        ulong idGuardaEncomenda, uint idPessoa, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        var enc = await _db.GuardaEncomenda
            .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == idGuardaEncomenda, ct)
            ?? throw new InvalidOperationException("Encomenda não encontrada.");

        if (enc.IdCondominio != idCondominio)
            throw new InvalidOperationException("Encomenda pertence a outro condomínio.");

        var vinculos = await VinculosMoradorAtivosAsync(idPessoa, idCondominio, ct);
        var idsVinculos = vinculos.Select(v => v.IdVinculo!.Value).ToHashSet();
        if (enc.IdVinculoDestinatario is not uint idDest || !idsVinculos.Contains(idDest))
            throw new InvalidOperationException("Sem permissão para consultar passaporte desta encomenda.");

        var idPassaporte = await (
            from item in _db.EncomendaPassaporteItem.AsNoTracking()
            join pass in _db.EncomendaPassaporteRetirada.AsNoTracking()
                on item.IdPassaporteRetirada equals pass.IdPassaporteRetirada
            where item.IdGuardaEncomenda == idGuardaEncomenda
                && item.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel
                && pass.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && pass.IdCondominio == idCondominio
            orderby pass.DataEmissao descending
            select pass.IdPassaporteRetirada
        ).FirstOrDefaultAsync(ct);

        if (idPassaporte is null or 0)
            throw new InvalidOperationException("Não há passaporte ativo associado a esta encomenda.");

        return await ConsultarMoradorAsync(idPassaporte.Value, idPessoa, ct);
    }

    public async Task<ValidarPassaporteRetiradaResponse> ValidarCredencialPortariaAsync(
        ValidarPassaporteRetiradaRequest request, uint idPessoaPorteiro, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        await ValidarFuncionarioPortariaAsync(idPessoaPorteiro, idCondominio, ct);

        string credencial;
        try
        {
            credencial = EncomendaPassaporteCredencialUtil.NormalizarCredencial(request.Credencial);
        }
        catch (InvalidOperationException)
        {
            await RegistrarFalhaValidacaoAsync(idPessoaPorteiro, idCondominio, ct);
            throw;
        }

        await GarantirRateLimitAsync(idPessoaPorteiro, idCondominio, ct);

        var hash = EncomendaPassaporteCredencialUtil.HashCredencial(credencial);
        var passaporte = await _db.EncomendaPassaporteRetirada
            .FirstOrDefaultAsync(p => p.CredencialHash == hash, ct);

        if (passaporte is null || passaporte.IdCondominio != idCondominio)
        {
            await RegistrarFalhaValidacaoAsync(idPessoaPorteiro, idCondominio, ct);
            throw new InvalidOperationException("Passaporte não encontrado ou inválido.");
        }

        var agora = DateTime.UtcNow;
        await AtualizarExpiracaoLazyAsync(passaporte, agora, ct);

        if (passaporte.Situacao != SituacaoPassaporteRetiradaCodigos.Ativo)
        {
            await RegistrarFalhaValidacaoAsync(idPessoaPorteiro, idCondominio, ct);
            throw new InvalidOperationException("Passaporte não está disponível para validação.");
        }

        var elegiveis = await ListarEncomendasElegiveisAsync(passaporte, agora, ct);
        if (elegiveis.Count == 0)
        {
            await MarcarEsgotadoSeNecessarioAsync(passaporte, ct);
            await RegistrarFalhaValidacaoAsync(idPessoaPorteiro, idCondominio, ct);
            throw new InvalidOperationException("Não há encomendas elegíveis neste passaporte.");
        }

        var token = EncomendaPassaporteCredencialUtil.GerarTokenSessao();
        var sessao = new EncomendaPassaporteValidacaoSessao
        {
            TokenHash = EncomendaPassaporteCredencialUtil.HashTokenSessao(token),
            IdPassaporteRetirada = passaporte.IdPassaporteRetirada,
            IdPessoaPorteiro = idPessoaPorteiro,
            IdCondominio = idCondominio,
            DataCriacao = agora,
            DataExpiracao = agora.Add(SessaoTtl),
            Situacao = SituacaoPassaporteValidacaoSessaoCodigos.Ativa
        };
        _db.EncomendaPassaporteValidacaoSessao.Add(sessao);

        await RegistrarEventoPassaporteAsync(idCondominio, null, passaporte.IdAutorizacaoRetirada, agora, idPessoaPorteiro,
            EncomendaPassaporteEventoTipos.PassaporteValidacaoOk, "Validação de passaporte.", ct);
        await RegistrarEventoPassaporteAsync(idCondominio, null, passaporte.IdAutorizacaoRetirada, agora, idPessoaPorteiro,
            EncomendaPassaporteEventoTipos.PassaporteSessaoCriada, "Sessão de validação criada.", ct);
        await _db.SaveChangesAsync(ct);

        var unidadeId = elegiveis.Select(e => e.IdUnidade).FirstOrDefault();
        var rotuloUnidade = unidadeId is uint uid
            ? await _db.Unidade.AsNoTracking().Where(u => u.IdUnidade == uid).Select(u => u.Numero).FirstOrDefaultAsync(ct)
            : null;

        return new ValidarPassaporteRetiradaResponse
        {
            SessaoValidacao = token,
            DataExpiracaoSessao = sessao.DataExpiracao!.Value,
            NomeTerceiroExibicao = passaporte.NomeTerceiroExibicao,
            IdUnidade = unidadeId,
            RotuloUnidade = rotuloUnidade?.ToString(),
            TipoVinculo = passaporte.TipoVinculo!.Value,
            EncomendasElegiveis = elegiveis
        };
    }

    public async Task<ConfirmarRetiradaPassaporteResponse> ConfirmarRetiradaPortariaAsync(
        ConfirmarRetiradaPassaporteRequest request, uint idPessoaPorteiro, CancellationToken ct = default)
    {
        var idCondominio = _tenant.RequireTenantId();
        await ValidarFuncionarioPortariaAsync(idPessoaPorteiro, idCondominio, ct);

        if (string.IsNullOrWhiteSpace(request.SessaoValidacao))
            throw new InvalidOperationException("Sessão de validação é obrigatória.");
        if (request.IdsGuardaEncomenda is null || request.IdsGuardaEncomenda.Count == 0)
            throw new InvalidOperationException("Selecione ao menos uma encomenda.");

        ValidarDocumentoMatrizQr(request);

        if (string.IsNullOrWhiteSpace(request.NomeRetirante))
            throw new InvalidOperationException("Informe quem retirou.");

        var tokenHash = EncomendaPassaporteCredencialUtil.HashTokenSessao(request.SessaoValidacao.Trim());
        var agora = DateTime.UtcNow;

        var retiradas = new List<ulong>();

        await ExecutarComTransacaoVoidAsync(async innerCt =>
        {
            var sessao = await _db.EncomendaPassaporteValidacaoSessao
                .FirstOrDefaultAsync(s => s.TokenHash == tokenHash, innerCt)
                ?? throw new InvalidOperationException("Sessão de validação inválida. Valide o passaporte novamente.");

            if (sessao.IdCondominio != idCondominio || sessao.IdPessoaPorteiro != idPessoaPorteiro)
                throw new InvalidOperationException("Sessão não pertence ao porteiro ou condomínio ativo.");

            if (sessao.Situacao != SituacaoPassaporteValidacaoSessaoCodigos.Ativa)
                throw new InvalidOperationException("Sessão já utilizada ou encerrada.");

            if (sessao.DataExpiracao < agora)
            {
                sessao.Situacao = SituacaoPassaporteValidacaoSessaoCodigos.Expirada;
                await _db.SaveChangesAsync(innerCt);
                throw new InvalidOperationException("Sessão expirada. Valide o passaporte novamente.");
            }

            var passaporte = await _db.EncomendaPassaporteRetirada
                .FirstOrDefaultAsync(p => p.IdPassaporteRetirada == sessao.IdPassaporteRetirada, innerCt)
                ?? throw new InvalidOperationException("Passaporte não encontrado.");

            await AtualizarExpiracaoLazyAsync(passaporte, agora, innerCt);
            if (passaporte.Situacao != SituacaoPassaporteRetiradaCodigos.Ativo)
                throw new InvalidOperationException("Passaporte não está mais ativo.");

            var elegiveis = await ListarEncomendasElegiveisAsync(passaporte, agora, innerCt);
            var mapaElegiveis = elegiveis.ToDictionary(e => e.IdGuardaEncomenda);

            foreach (var idEnc in request.IdsGuardaEncomenda.Distinct())
            {
                if (!mapaElegiveis.TryGetValue(idEnc, out var refe))
                    throw new InvalidOperationException($"Encomenda {idEnc} não está elegível neste passaporte.");

                ulong? idAuth = refe.IdAutorizacaoRetirada;
                if (passaporte.TipoVinculo == TipoVinculoPassaporteCodigos.Permanente)
                    idAuth = passaporte.IdAutorizacaoRetirada;

                var nomeRetiranteEfetivo = request.NomeRetirante!.Trim();
                var nomeAutorizadoRef = string.IsNullOrWhiteSpace(passaporte.NomeTerceiroExibicao)
                    ? null
                    : passaporte.NomeTerceiroExibicao.Trim();

                var doc = string.IsNullOrWhiteSpace(request.DocumentoRetirante)
                    ? null
                    : request.DocumentoRetirante.Trim();

                await _encomendas.AplicarBaixaRetiradaNucleoAsync(new AplicarBaixaRetiradaRequest
                {
                    IdGuardaEncomenda = idEnc,
                    TipoRetirante = request.TipoRetirante,
                    NomeRetirante = nomeRetiranteEfetivo,
                    NomeAutorizadoReferencia = nomeAutorizadoRef,
                    DocumentoRetirante = doc,
                    MetodoValidacao = MetodoValidacaoCodigos.QrCode,
                    IdAutorizacaoRetirada = request.TipoRetirante == TipoRetiranteCodigos.Terceiro ? idAuth : null,
                    IdPassaporteRetirada = passaporte.IdPassaporteRetirada,
                    IdPessoaFuncionario = idPessoaPorteiro
                }, idCondominio, innerCt);

                if (PassaporteUsaItensEncomenda(passaporte.TipoVinculo!.Value))
                {
                    var itemPass = await _db.EncomendaPassaporteItem
                        .FirstOrDefaultAsync(i => i.IdPassaporteRetirada == passaporte.IdPassaporteRetirada
                            && i.IdGuardaEncomenda == idEnc, innerCt);
                    if (itemPass is not null)
                        itemPass.SituacaoItem = SituacaoPassaporteItemCodigos.Retirado;
                }

                retiradas.Add(idEnc);
            }

            sessao.Situacao = SituacaoPassaporteValidacaoSessaoCodigos.Consumida;
            await MarcarEsgotadoSeNecessarioAsync(passaporte, innerCt);

            await RegistrarEventoPassaporteAsync(idCondominio, null, passaporte.IdAutorizacaoRetirada, agora, idPessoaPorteiro,
                EncomendaPassaporteEventoTipos.PassaporteConfirmacaoRetirada,
                $"Confirmação retirada passaporte ({retiradas.Count} encomenda(s)).", innerCt);
            await _db.SaveChangesAsync(innerCt);
        }, ct);

        return new ConfirmarRetiradaPassaporteResponse { IdsGuardaEncomendaRetiradas = retiradas };
    }

    private async Task<PassaporteRetiradaEmitidoDto> EmitirPontualAsync(
        EmitirPassaporteRetiradaRequest request, uint idPessoaEmissor, uint idCondominio, DateTime agora,
        string credencial, string hash, DateTime dataValidade, CancellationToken ct)
    {
        var ids = request.IdsAutorizacao!.Distinct().ToList();
        var auths = await _db.EncomendaAutorizacaoRetirada
            .Where(a => ids.Contains(a.IdAutorizacaoRetirada!.Value))
            .ToListAsync(ct);

        if (auths.Count != ids.Count)
            throw new InvalidOperationException("Uma ou mais autorizações não foram encontradas.");

        var concedente = auths[0].IdVinculoConcedente;
        var nomeTerceiro = auths[0].NomeTerceiro;
        foreach (var a in auths)
        {
            if (a.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Pontual)
                throw new InvalidOperationException("Emitir passaporte pontual exige autorizações pontuais.");
            if (a.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
                throw new InvalidOperationException("Autorização não está ativa.");
            if (EncomendaAutorizacaoValidade.ExpiradaEm(a.DataValidade, agora))
                throw new InvalidOperationException("Autorização expirada.");
            if (a.IdVinculoConcedente != concedente)
                throw new InvalidOperationException("Autorizações devem pertencer ao mesmo morador concedente.");
            if (!string.Equals(a.NomeTerceiro, nomeTerceiro, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Autorizações devem ser do mesmo terceiro (lote).");
        }

        await ValidarEmissorMoradorAsync(concedente!.Value, idPessoaEmissor, idCondominio, ct);
        await GarantirUmAtivoPontualAsync(concedente!.Value, nomeTerceiro!, ct);

        var passaporte = new EncomendaPassaporteRetirada
        {
            IdCondominio = idCondominio,
            TipoVinculo = TipoVinculoPassaporteCodigos.PontualLote,
            IdVinculoConcedente = concedente,
            NomeTerceiroExibicao = nomeTerceiro?.Trim(),
            CredencialHash = hash,
            CredencialCriptografada = _credencialProtector.Protect(credencial),
            DataEmissao = agora,
            DataValidade = dataValidade,
            Situacao = SituacaoPassaporteRetiradaCodigos.Ativo,
            IdPessoaEmissor = idPessoaEmissor
        };
        _db.EncomendaPassaporteRetirada.Add(passaporte);
        await _db.SaveChangesAsync(ct);

        foreach (var a in auths)
        {
            var enc = await _db.GuardaEncomenda.FirstOrDefaultAsync(e => e.IdGuardaEncomenda == a.IdGuardaEncomenda, ct)
                ?? throw new InvalidOperationException("Encomenda da autorização não encontrada.");
            if (enc.Situacao != SituacaoEncomendaCodigos.Pendente)
                throw new InvalidOperationException("Encomenda não está pendente.");

            _db.EncomendaPassaporteItem.Add(new EncomendaPassaporteItem
            {
                IdCondominio = idCondominio,
                IdPassaporteRetirada = passaporte.IdPassaporteRetirada,
                IdGuardaEncomenda = a.IdGuardaEncomenda,
                IdAutorizacaoRetirada = a.IdAutorizacaoRetirada,
                SituacaoItem = SituacaoPassaporteItemCodigos.Elegivel
            });
        }

        await RegistrarEventoPassaporteAsync(idCondominio, null, null, agora, idPessoaEmissor,
            EncomendaPassaporteEventoTipos.PassaporteEmitido, "Emissão de passaporte pontual.", ct);
        await _db.SaveChangesAsync(ct);

        return await MontarEmitidoDtoAsync(passaporte, credencial, ct);
    }

    private async Task<PassaporteRetiradaEmitidoDto> EmitirEncomendasMoradorAsync(
        EmitirPassaporteRetiradaRequest request, uint idPessoaEmissor, uint idCondominio, DateTime agora,
        string credencial, string hash, DateTime dataValidade, CancellationToken ct)
    {
        var nome = request.NomeTerceiro?.Trim();
        if (string.IsNullOrWhiteSpace(nome))
            throw new InvalidOperationException("Nome completo do autorizado é obrigatório.");

        var ids = request.IdsGuardaEncomenda!.Distinct().ToList();
        if (ids.Count == 0)
            throw new InvalidOperationException("Selecione ao menos uma encomenda.");

        var vinculosMorador = await VinculosMoradorAtivosAsync(idPessoaEmissor, idCondominio, ct);
        if (vinculosMorador.Count == 0)
            throw new InvalidOperationException("Morador sem vínculo ativo no condomínio.");

        var idsVinculosMorador = vinculosMorador.Select(v => v.IdVinculo!.Value).ToHashSet();
        var encomendas = await _db.GuardaEncomenda
            .Where(e => ids.Contains(e.IdGuardaEncomenda!.Value))
            .ToListAsync(ct);

        if (encomendas.Count != ids.Count)
            throw new InvalidOperationException("Uma ou mais encomendas não foram encontradas.");

        uint? vinculoConcedente = null;
        foreach (var enc in encomendas)
        {
            if (enc.IdCondominio != idCondominio)
                throw new InvalidOperationException("Encomenda pertence a outro condomínio.");
            if (enc.Situacao != SituacaoEncomendaCodigos.Pendente)
                throw new InvalidOperationException("Somente encomendas pendentes podem entrar no passaporte.");
            if (enc.IdVinculoDestinatario is not uint idDest || !idsVinculosMorador.Contains(idDest))
                throw new InvalidOperationException("Encomenda não pertence à sua unidade.");

            if (vinculoConcedente is null)
                vinculoConcedente = idDest;
            else if (vinculoConcedente != idDest)
                throw new InvalidOperationException("Selecione encomendas do mesmo vínculo de destinatário.");
        }

        await ValidarEmissorMoradorAsync(vinculoConcedente!.Value, idPessoaEmissor, idCondominio, ct);
        await GarantirSemPassaporteAtivoSobrepostoAsync(vinculoConcedente.Value, nome, ids, ct);

        var passaporte = new EncomendaPassaporteRetirada
        {
            IdCondominio = idCondominio,
            TipoVinculo = TipoVinculoPassaporteCodigos.EncomendasMorador,
            IdVinculoConcedente = vinculoConcedente,
            NomeTerceiroExibicao = nome,
            CredencialHash = hash,
            CredencialCriptografada = _credencialProtector.Protect(credencial),
            DataEmissao = agora,
            DataValidade = dataValidade,
            Situacao = SituacaoPassaporteRetiradaCodigos.Ativo,
            IdPessoaEmissor = idPessoaEmissor
        };
        _db.EncomendaPassaporteRetirada.Add(passaporte);
        await _db.SaveChangesAsync(ct);

        foreach (var enc in encomendas)
        {
            _db.EncomendaPassaporteItem.Add(new EncomendaPassaporteItem
            {
                IdCondominio = idCondominio,
                IdPassaporteRetirada = passaporte.IdPassaporteRetirada,
                IdGuardaEncomenda = enc.IdGuardaEncomenda,
                IdAutorizacaoRetirada = null,
                SituacaoItem = SituacaoPassaporteItemCodigos.Elegivel
            });
        }

        await RegistrarEventoPassaporteAsync(idCondominio, null, null, agora, idPessoaEmissor,
            EncomendaPassaporteEventoTipos.PassaporteEmitido, "Emissão de passaporte (minhas encomendas).", ct);
        await _db.SaveChangesAsync(ct);

        return await MontarEmitidoDtoAsync(passaporte, credencial, ct);
    }

    private async Task<PassaporteRetiradaEmitidoDto> EmitirPermanenteAsync(
        ulong idAutorizacao, int validadeHoras, uint idPessoaEmissor, uint idCondominio, DateTime agora,
        string credencial, string hash, DateTime dataValidade, CancellationToken ct)
    {
        var auth = await _db.EncomendaAutorizacaoRetirada
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAutorizacao, ct)
            ?? throw new InvalidOperationException("Autorização não encontrada.");

        if (auth.TipoAutorizacao != TipoAutorizacaoRetiradaCodigos.Permanente)
            throw new InvalidOperationException("Passaporte permanente exige autorização permanente.");
        if (auth.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
            throw new InvalidOperationException("Autorização não está ativa.");
        if (EncomendaAutorizacaoValidade.ExpiradaEm(auth.DataValidade, agora))
            throw new InvalidOperationException("Autorização expirada.");

        await ValidarEmissorMoradorAsync(auth.IdVinculoConcedente!.Value, idPessoaEmissor, idCondominio, ct);

        var ativo = await _db.EncomendaPassaporteRetirada.AnyAsync(p =>
            p.TipoVinculo == TipoVinculoPassaporteCodigos.Permanente
            && p.IdAutorizacaoRetirada == idAutorizacao
            && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo, ct);
        if (ativo)
            throw new InvalidOperationException("Já existe passaporte ativo para esta autorização. Reemita ou cancele.");

        var passaporte = new EncomendaPassaporteRetirada
        {
            IdCondominio = idCondominio,
            TipoVinculo = TipoVinculoPassaporteCodigos.Permanente,
            IdAutorizacaoRetirada = idAutorizacao,
            IdVinculoConcedente = auth.IdVinculoConcedente,
            NomeTerceiroExibicao = auth.NomeTerceiro?.Trim(),
            CredencialHash = hash,
            CredencialCriptografada = _credencialProtector.Protect(credencial),
            DataEmissao = agora,
            DataValidade = dataValidade,
            Situacao = SituacaoPassaporteRetiradaCodigos.Ativo,
            IdPessoaEmissor = idPessoaEmissor
        };
        _db.EncomendaPassaporteRetirada.Add(passaporte);

        await RegistrarEventoPassaporteAsync(idCondominio, null, idAutorizacao, agora, idPessoaEmissor,
            EncomendaPassaporteEventoTipos.PassaporteEmitido, "Emissão de passaporte permanente.", ct);
        await _db.SaveChangesAsync(ct);

        return await MontarEmitidoDtoAsync(passaporte, credencial, ct);
    }

    private async Task<List<PassaporteEncomendaElegivelDto>> ListarEncomendasElegiveisAsync(
        EncomendaPassaporteRetirada passaporte, DateTime agora, CancellationToken ct)
    {
        if (passaporte.TipoVinculo == TipoVinculoPassaporteCodigos.EncomendasMorador)
        {
            return await ListarElegiveisItensSemAutorizacaoAsync(passaporte, agora, ct);
        }

        if (passaporte.TipoVinculo == TipoVinculoPassaporteCodigos.PontualLote)
        {
            var itens = await _db.EncomendaPassaporteItem
                .Where(i => i.IdPassaporteRetirada == passaporte.IdPassaporteRetirada
                    && i.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel)
                .ToListAsync(ct);

            var resultado = new List<PassaporteEncomendaElegivelDto>();
            foreach (var item in itens)
            {
                var auth = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
                    .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == item.IdAutorizacaoRetirada, ct);
                var enc = await _db.GuardaEncomenda.AsNoTracking()
                    .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == item.IdGuardaEncomenda, ct);
                if (auth is null || enc is null) continue;
                if (auth.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa) continue;
                if (EncomendaAutorizacaoValidade.ExpiradaEm(auth.DataValidade, agora)) continue;
                if (enc.Situacao != SituacaoEncomendaCodigos.Pendente) continue;

                resultado.Add(MapElegivel(enc, item.IdAutorizacaoRetirada));
            }

            return resultado;
        }

        if (passaporte.IdAutorizacaoRetirada is not ulong idAuth)
            return [];

        var authPerm = await _db.EncomendaAutorizacaoRetirada.AsNoTracking()
            .FirstOrDefaultAsync(a => a.IdAutorizacaoRetirada == idAuth, ct);
        if (authPerm is null || authPerm.Situacao != SituacaoAutorizacaoRetiradaCodigos.Ativa)
            return [];
        if (EncomendaAutorizacaoValidade.ExpiradaEm(authPerm.DataValidade, agora))
            return [];

        var pendentes = await _db.GuardaEncomenda.AsNoTracking()
            .Where(e => e.IdVinculoDestinatario == authPerm.IdVinculoConcedente
                && e.Situacao == SituacaoEncomendaCodigos.Pendente)
            .ToListAsync(ct);

        return pendentes.Select(e => MapElegivel(e, idAuth)).ToList();
    }

    private static PassaporteEncomendaElegivelDto MapElegivel(GuardaEncomenda enc, ulong? idAuth) => new()
    {
        IdGuardaEncomenda = enc.IdGuardaEncomenda!.Value,
        CodigoEncomenda = enc.CodigoEncomenda,
        IdUnidade = enc.IdUnidade,
        Transportadora = enc.Transportadora,
        IdAutorizacaoRetirada = idAuth
    };

    private async Task<int> ContarElegiveisAsync(EncomendaPassaporteRetirada p, DateTime agora, CancellationToken ct) =>
        (await ListarEncomendasElegiveisAsync(p, agora, ct)).Count;

    private async Task MarcarEsgotadoSeNecessarioAsync(EncomendaPassaporteRetirada passaporte, CancellationToken ct)
    {
        if (!PassaporteUsaItensEncomenda(passaporte.TipoVinculo!.Value)) return;
        var agora = DateTime.UtcNow;
        var qtd = await ContarElegiveisAsync(passaporte, agora, ct);
        if (qtd == 0 && passaporte.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo)
            passaporte.Situacao = SituacaoPassaporteRetiradaCodigos.Esgotado;
    }

    private async Task AtualizarExpiracaoLazyAsync(EncomendaPassaporteRetirada p, DateTime agora, CancellationToken ct)
    {
        if (p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo && p.DataValidade < agora)
        {
            p.Situacao = SituacaoPassaporteRetiradaCodigos.Expirado;
            await _db.SaveChangesAsync(ct);
        }
    }

    private async Task<PassaporteRetiradaEmitidoDto> MontarEmitidoDtoAsync(
        EncomendaPassaporteRetirada passaporte, string credencial, CancellationToken ct)
    {
        var agora = DateTime.UtcNow;
        var elegiveis = await ListarEncomendasElegiveisAsync(passaporte, agora, ct);
        return new PassaporteRetiradaEmitidoDto
        {
            IdPassaporteRetirada = passaporte.IdPassaporteRetirada!.Value,
            Credencial = credencial,
            DataEmissao = passaporte.DataEmissao!.Value,
            DataValidade = passaporte.DataValidade!.Value,
            TipoVinculo = passaporte.TipoVinculo!.Value,
            NomeTerceiroExibicao = passaporte.NomeTerceiroExibicao,
            IdVinculoConcedente = passaporte.IdVinculoConcedente!.Value,
            Encomendas = elegiveis
        };
    }

    private async Task<PassaporteRetiradaConsultaMoradorDto> MontarConsultaMoradorDtoAsync(
        EncomendaPassaporteRetirada passaporte, CancellationToken ct)
    {
        var agora = DateTime.UtcNow;
        await AtualizarExpiracaoLazyAsync(passaporte, agora, ct);

        var sit = passaporte.Situacao!.Value;
        if (sit == SituacaoPassaporteRetiradaCodigos.Ativo && passaporte.DataValidade < agora)
            sit = SituacaoPassaporteRetiradaCodigos.Expirado;

        var vinculadas = await ListarEncomendasVinculadasAsync(passaporte, ct);
        string? credencial = null;
        if (sit == SituacaoPassaporteRetiradaCodigos.Ativo
            && passaporte.DataValidade >= agora
            && !string.IsNullOrWhiteSpace(passaporte.CredencialCriptografada))
        {
            credencial = _credencialProtector.Unprotect(passaporte.CredencialCriptografada);
        }

        return new PassaporteRetiradaConsultaMoradorDto
        {
            IdPassaporteRetirada = passaporte.IdPassaporteRetirada!.Value,
            Situacao = sit,
            Credencial = credencial,
            DataEmissao = passaporte.DataEmissao!.Value,
            DataValidade = passaporte.DataValidade!.Value,
            TipoVinculo = passaporte.TipoVinculo!.Value,
            NomeTerceiroExibicao = passaporte.NomeTerceiroExibicao,
            IdVinculoConcedente = passaporte.IdVinculoConcedente!.Value,
            Encomendas = vinculadas
        };
    }

    private async Task<List<PassaporteEncomendaElegivelDto>> ListarEncomendasVinculadasAsync(
        EncomendaPassaporteRetirada passaporte, CancellationToken ct)
    {
        if (passaporte.TipoVinculo == TipoVinculoPassaporteCodigos.Permanente)
        {
            var agora = DateTime.UtcNow;
            return await ListarEncomendasElegiveisAsync(passaporte, agora, ct);
        }

        if (!PassaporteUsaItensEncomenda(passaporte.TipoVinculo!.Value))
            return [];

        var itens = await _db.EncomendaPassaporteItem.AsNoTracking()
            .Where(i => i.IdPassaporteRetirada == passaporte.IdPassaporteRetirada)
            .ToListAsync(ct);

        var resultado = new List<PassaporteEncomendaElegivelDto>();
        foreach (var item in itens)
        {
            var enc = await _db.GuardaEncomenda.AsNoTracking()
                .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == item.IdGuardaEncomenda, ct);
            if (enc is null) continue;
            resultado.Add(MapElegivel(enc, item.IdAutorizacaoRetirada));
        }

        return resultado;
    }

    private async Task<string> GerarCredencialUnicaAsync(CancellationToken ct)
    {
        for (var i = 0; i < 12; i++)
        {
            var c = EncomendaPassaporteCredencialUtil.GerarCredencial();
            var h = EncomendaPassaporteCredencialUtil.HashCredencial(c);
            if (!await _db.EncomendaPassaporteRetirada.AnyAsync(p => p.CredencialHash == h, ct))
                return c;
        }

        throw new InvalidOperationException("Não foi possível gerar credencial única.");
    }

    private async Task GarantirUmAtivoPontualAsync(uint idConcedente, string nomeTerceiro, CancellationToken ct)
    {
        var existe = await _db.EncomendaPassaporteRetirada.AnyAsync(p =>
            p.TipoVinculo == TipoVinculoPassaporteCodigos.PontualLote
            && p.IdVinculoConcedente == idConcedente
            && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
            && p.NomeTerceiroExibicao == nomeTerceiro, ct);
        if (existe)
            throw new InvalidOperationException("Já existe passaporte pontual ativo para este terceiro. Reemita ou cancele.");
    }

    private async Task GarantirSemPassaporteAtivoSobrepostoAsync(
        uint idConcedente, string nomeTerceiro, IReadOnlyList<ulong> idsEncomenda, CancellationToken ct)
    {
        var nomeNorm = nomeTerceiro.Trim();
        var ativos = await _db.EncomendaPassaporteRetirada
            .Where(p => p.IdVinculoConcedente == idConcedente
                && p.Situacao == SituacaoPassaporteRetiradaCodigos.Ativo
                && p.NomeTerceiroExibicao == nomeNorm
                && (p.TipoVinculo == TipoVinculoPassaporteCodigos.EncomendasMorador
                    || p.TipoVinculo == TipoVinculoPassaporteCodigos.PontualLote))
            .Select(p => p.IdPassaporteRetirada)
            .ToListAsync(ct);

        if (ativos.Count == 0) return;

        var idsSet = idsEncomenda.ToHashSet();
        var sobreposto = await _db.EncomendaPassaporteItem.AnyAsync(i =>
            ativos.Contains(i.IdPassaporteRetirada)
            && i.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel
            && idsSet.Contains(i.IdGuardaEncomenda!.Value), ct);

        if (sobreposto)
            throw new InvalidOperationException(
                "Já existe passaporte ativo para estas encomendas e autorizado. Visualize o passaporte ou reemita com confirmação.");
    }

    private static bool PassaporteUsaItensEncomenda(byte tipoVinculo) =>
        tipoVinculo is TipoVinculoPassaporteCodigos.PontualLote or TipoVinculoPassaporteCodigos.EncomendasMorador;

    private async Task<List<PassaporteEncomendaElegivelDto>> ListarElegiveisItensSemAutorizacaoAsync(
        EncomendaPassaporteRetirada passaporte, DateTime agora, CancellationToken ct)
    {
        var itens = await _db.EncomendaPassaporteItem
            .Where(i => i.IdPassaporteRetirada == passaporte.IdPassaporteRetirada
                && i.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel)
            .ToListAsync(ct);

        var resultado = new List<PassaporteEncomendaElegivelDto>();
        foreach (var item in itens)
        {
            var enc = await _db.GuardaEncomenda.AsNoTracking()
                .FirstOrDefaultAsync(e => e.IdGuardaEncomenda == item.IdGuardaEncomenda, ct);
            if (enc is null || enc.Situacao != SituacaoEncomendaCodigos.Pendente) continue;
            if (passaporte.DataValidade < agora) continue;

            resultado.Add(MapElegivel(enc, null));
        }

        return resultado;
    }

    private async Task<IReadOnlyList<ulong>> IdsEncomendasElegiveisItemAsync(ulong idPassaporte, CancellationToken ct) =>
        await _db.EncomendaPassaporteItem.AsNoTracking()
            .Where(i => i.IdPassaporteRetirada == idPassaporte
                && i.SituacaoItem == SituacaoPassaporteItemCodigos.Elegivel)
            .Select(i => i.IdGuardaEncomenda!.Value)
            .ToListAsync(ct);

    private static void ValidarDocumentoMatrizQr(ConfirmarRetiradaPassaporteRequest request)
    {
        if (request.TipoRetirante == TipoRetiranteCodigos.Terceiro
            && string.IsNullOrWhiteSpace(request.NomeRetirante)
            && string.IsNullOrWhiteSpace(request.DocumentoRetirante))
        {
            // Nome pode vir do passaporte na confirmação; documento opcional com QR.
        }
    }

    private async Task GarantirRateLimitAsync(uint idPorteiro, uint idCondominio, CancellationToken ct)
    {
        var desde = DateTime.UtcNow - RateLimitJanela;
        var falhas = await _db.EncomendaEvento.AsNoTracking()
            .CountAsync(e => e.IdCondominio == idCondominio
                && e.IdPessoaAtor == idPorteiro
                && e.TipoEvento == EncomendaPassaporteEventoTipos.PassaporteValidacaoFalha
                && e.DataHoraEvento >= desde, ct);
        if (falhas >= RateLimitTentativas)
            throw new InvalidOperationException("Muitas tentativas inválidas. Aguarde 15 minutos.");
    }

    private async Task RegistrarFalhaValidacaoAsync(uint idPorteiro, uint idCondominio, CancellationToken ct)
    {
        await RegistrarEventoPassaporteAsync(idCondominio, null, null, DateTime.UtcNow, idPorteiro,
            EncomendaPassaporteEventoTipos.PassaporteValidacaoFalha, "Validação de passaporte falhou.", ct);
        await _db.SaveChangesAsync(ct);
    }

    private Task RegistrarEventoPassaporteAsync(
        uint idCondominio, ulong? idGuardaEncomenda, ulong? idAutorizacao, DateTime quando, uint idAtor,
        string tipo, string detalhe, CancellationToken ct)
    {
        _db.EncomendaEvento.Add(new EncomendaEvento
        {
            IdCondominio = idCondominio,
            IdGuardaEncomenda = idGuardaEncomenda,
            IdAutorizacaoRetirada = idAutorizacao,
            TipoEvento = tipo,
            DataHoraEvento = quando,
            IdPessoaAtor = idAtor,
            Detalhe = detalhe
        });
        return Task.CompletedTask;
    }

    private async Task ValidarEmissorMoradorAsync(uint idVinculoConcedente, uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var vinculo = await _db.PessoaVinculo.IgnoreQueryFilters()
            .FirstOrDefaultAsync(v => v.IdVinculo == idVinculoConcedente, ct)
            ?? throw new InvalidOperationException("Vínculo concedente inexistente.");
        if (vinculo.IdCondominio != idCondominio || vinculo.IdPessoa != idPessoa)
            throw new InvalidOperationException("Somente o morador concedente pode gerenciar o passaporte.");
        if (vinculo.CodigoPapelVinculo != PapelVinculoCodigos.Morador
            || vinculo.DataInicio is null || vinculo.DataInicio > hoje
            || (vinculo.DataFim is not null && vinculo.DataFim < hoje))
            throw new InvalidOperationException("Vínculo de morador inválido.");
    }

    private async Task ValidarFuncionarioPortariaAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        var ok = await _db.PessoaVinculo.IgnoreQueryFilters().AnyAsync(v =>
            v.IdPessoa == idPessoa
            && v.IdCondominio == idCondominio
            && v.DataInicio != null
            && v.DataInicio <= hoje
            && (v.DataFim == null || v.DataFim >= hoje)
            && PapeisPortaria.Contains(v.CodigoPapelVinculo!.Value), ct);
        if (!ok)
            throw new InvalidOperationException("Colaborador sem vínculo ativo de portaria no condomínio.");
    }

    private async Task<List<PessoaVinculo>> VinculosMoradorAtivosAsync(uint idPessoa, uint idCondominio, CancellationToken ct)
    {
        var hoje = PessoaVinculoAtivo.HojeUtc();
        return await _db.PessoaVinculo.IgnoreQueryFilters()
            .Where(v => v.IdPessoa == idPessoa
                && v.IdCondominio == idCondominio
                && v.CodigoPapelVinculo == PapelVinculoCodigos.Morador
                && v.DataInicio != null
                && v.DataInicio <= hoje
                && (v.DataFim == null || v.DataFim >= hoje))
            .ToListAsync(ct);
    }

    private async Task ExecutarComTransacaoVoidAsync(Func<CancellationToken, Task> operacao, CancellationToken ct)
    {
        if (!_db.Database.IsRelational())
        {
            await operacao(ct);
            return;
        }

        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            await operacao(ct);
            await tx.CommitAsync(ct);
        });
    }
}