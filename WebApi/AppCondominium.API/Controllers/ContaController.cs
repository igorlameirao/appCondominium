using System.Security.Claims;
using AppCondominium.API.Storage;
using AppCondominium.Application.DTOs;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.RecuperacaoSenha;
using AppCondominium.Infrastructure.Persistence;
using AppCondominium.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.API.Controllers;

[ApiController]
[Route("api/conta")]
[Authorize]
public class ContaController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly IPermissionResolver _permissions;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ArquivoAplicacao _arquivos;
    private readonly StorageObjectKeyBuilder _chaves;
    private readonly IFaceEmbeddingSync _embedding;
    private readonly IEmailSender _emailSender;
    private readonly IPreferenciaNotificacaoService _preferenciasNotificacao;
    private readonly INotificacaoEncomendaDelegadoService _delegadosNotificacao;
    private readonly IPessoaDispositivoPushService _dispositivoPush;
    private readonly ILogger<ContaController> _logger;

    public ContaController(
        AppDbContext db,
        ICondominioContext tenant,
        IPermissionResolver permissions,
        IPasswordHasher passwordHasher,
        ArquivoAplicacao arquivos,
        StorageObjectKeyBuilder chaves,
        IFaceEmbeddingSync embedding,
        IEmailSender emailSender,
        IPreferenciaNotificacaoService preferenciasNotificacao,
        INotificacaoEncomendaDelegadoService delegadosNotificacao,
        IPessoaDispositivoPushService dispositivoPush,
        ILogger<ContaController> logger)
    {
        _db = db;
        _tenant = tenant;
        _permissions = permissions;
        _passwordHasher = passwordHasher;
        _arquivos = arquivos;
        _chaves = chaves;
        _embedding = embedding;
        _emailSender = emailSender;
        _preferenciasNotificacao = preferenciasNotificacao;
        _delegadosNotificacao = delegadosNotificacao;
        _dispositivoPush = dispositivoPush;
        _logger = logger;
    }

    public record NotificacaoEncomendaDelegadosSalvarRequest(uint IdVinculo, IReadOnlyList<uint>? IdPessoasDelegadas);

    public record PerfilContaDto(string Nome, string Perfil, bool TemFoto, string? Email);
    public record AlterarSenhaRequest(string SenhaAtual, string SenhaNova);

    [HttpGet("perfil")]
    public async Task<ActionResult<PerfilContaDto>> Perfil(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id || _tenant.IdCondominio is not uint idCondominio)
            return Unauthorized();

        var pessoa = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdPessoa == id, ct);
        var pf = await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdPessoa == id, ct);
        var snapshot = await _permissions.SnapshotAsync(id, idCondominio, ct);
        var nome = pessoa?.Nome?.Trim() ?? User.Identity?.Name ?? "Usuário";
        var temFoto = await _arquivos.LerAsync(_chaves.FotoPerfil(id), somenteCabecalho: true, ct) is NoContentResult;
        return Ok(new PerfilContaDto(nome, snapshot.Perfil, temFoto, pf?.Email));
    }

    [HttpGet("foto")]
    [HttpHead("foto")]
    public Task<IActionResult> Foto(CancellationToken ct)
    {
        var id = IdPessoaAtual();
        if (id is not uint idPessoa)
            return Task.FromResult<IActionResult>(Unauthorized());
        return _arquivos.LerAsync(_chaves.FotoPerfil(idPessoa), HttpMethods.IsHead(Request.Method), ct);
    }

    [HttpPut("foto")]
    [RequestSizeLimit(StorageMedia.FotoPerfilMaxBytes + 1024)]
    public async Task<IActionResult> SalvarFoto(IFormFile? arquivo, CancellationToken ct)
    {
        var id = IdPessoaAtual();
        if (id is not uint idPessoa)
            return Unauthorized();
        if (await CarregarPessoaFisica(ct) == null)
            return NotFound();

        var resultado = await _arquivos.SalvarAsync(
            arquivo, _chaves.FotoPerfil(idPessoa), StorageMedia.FotoPerfilMaxBytes, StorageMedia.ImagensPerfil, ct);
        if (resultado is NoContentResult)
            await _embedding.RecalcularAsync(idPessoa, ct);
        return resultado;
    }

    [HttpDelete("foto")]
    public async Task<IActionResult> RemoverFoto(CancellationToken ct)
    {
        var id = IdPessoaAtual();
        if (id is not uint idPessoa)
            return Unauthorized();
        if (await CarregarPessoaFisica(ct) == null)
            return NotFound();

        var resultado = await _arquivos.ExcluirAsync(_chaves.FotoPerfil(idPessoa), ct);
        await _embedding.InvalidarAsync(idPessoa, ct);
        return resultado;
    }

    [HttpGet("preferencias-notificacao")]
    public async Task<ActionResult<PreferenciaNotificacaoListaDto>> ListarPreferenciasNotificacao(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();

        var categorias = await _preferenciasNotificacao.ListarAsync(id, ct);
        return Ok(new PreferenciaNotificacaoListaDto(categorias));
    }

    [HttpPut("dispositivo-push")]
    public async Task<IActionResult> RegistrarDispositivoPush(
        [FromBody] DispositivoPushRegistrarRequest req,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();

        try
        {
            await _dispositivoPush.RegistrarOuAtualizarAsync(
                id, req.InstalacaoId, req.FcmToken, req.Plataforma, ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpDelete("dispositivo-push")]
    public async Task<IActionResult> RemoverDispositivoPush(
        [FromQuery] string instalacaoId,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();
        if (string.IsNullOrWhiteSpace(instalacaoId))
            return BadRequest("Informe o identificador da instalação.");

        try
        {
            await _dispositivoPush.DesativarInstalacaoAsync(id, instalacaoId, ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("notificacao-encomenda/delegados")]
    public async Task<ActionResult<IReadOnlyList<NotificacaoEncomendaDelegadoItemDto>>> ListarDelegadosNotificacaoEncomenda(
        [FromQuery] uint idVinculo,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();
        if (idVinculo == 0)
            return BadRequest("Informe o vínculo.");

        uint idCondominio;
        try
        {
            idCondominio = _tenant.RequireTenantId();
        }
        catch (InvalidOperationException)
        {
            return Forbid();
        }

        try
        {
            var itens = await _delegadosNotificacao.ListarAsync(id, idCondominio, idVinculo, ct);
            return Ok(itens);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpGet("notificacao-encomenda/delegados/candidatos")]
    public async Task<ActionResult<IReadOnlyList<NotificacaoEncomendaDelegadoCandidatoDto>>> CandidatosDelegadosNotificacaoEncomenda(
        [FromQuery] uint idVinculo,
        [FromQuery] string? filter,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();
        if (idVinculo == 0)
            return BadRequest("Informe o vínculo.");

        uint idCondominio;
        try
        {
            idCondominio = _tenant.RequireTenantId();
        }
        catch (InvalidOperationException)
        {
            return Forbid();
        }

        try
        {
            var itens = await _delegadosNotificacao.BuscarCandidatosAsync(
                id, idCondominio, idVinculo, filter ?? string.Empty, ct);
            return Ok(itens);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("notificacao-encomenda/delegados")]
    public async Task<IActionResult> SalvarDelegadosNotificacaoEncomenda(
        [FromBody] NotificacaoEncomendaDelegadosSalvarRequest req,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();
        if (req.IdVinculo == 0)
            return BadRequest("Informe o vínculo.");

        uint idCondominio;
        try
        {
            idCondominio = _tenant.RequireTenantId();
        }
        catch (InvalidOperationException)
        {
            return Forbid();
        }

        try
        {
            await _delegadosNotificacao.SalvarAsync(
                id, idCondominio, req.IdVinculo, req.IdPessoasDelegadas ?? [], ct);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("preferencias-notificacao")]
    public async Task<ActionResult<PreferenciaNotificacaoListaDto>> SalvarPreferenciasNotificacao(
        [FromBody] PreferenciaNotificacaoSalvarRequest req,
        CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();

        if (req.Preferencias is null || req.Preferencias.Count == 0)
            return BadRequest("Informe ao menos uma preferência.");

        try
        {
            var categorias = await _preferenciasNotificacao.SalvarAsync(id, req.Preferencias, ct);
            return Ok(new PreferenciaNotificacaoListaDto(categorias));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("senha")]
    [EnableRateLimiting("conta-alterar-senha")]
    public async Task<IActionResult> AlterarSenha([FromBody] AlterarSenhaRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.SenhaAtual) || string.IsNullOrWhiteSpace(req.SenhaNova))
            return BadRequest("Informe a senha atual e a nova senha.");

        var senhaNova = req.SenhaNova.Trim();
        if (senhaNova.Length < 8)
            return BadRequest("A nova senha deve ter pelo menos 8 caracteres.");

        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return Unauthorized();

        var pf = await CarregarPessoaFisicaMutavel(ct);
        if (pf == null || string.IsNullOrEmpty(pf.Senha))
            return NotFound();
        if (!_passwordHasher.Verify(req.SenhaAtual, pf.Senha))
            return BadRequest("Senha atual incorreta.");
        if (_passwordHasher.Verify(senhaNova, pf.Senha))
            return BadRequest("A nova senha deve ser diferente da senha atual.");

        var agora = DateTime.UtcNow;
        var pendentes = await _db.RecuperacaoSenhaToken
            .Where(t => t.IdPessoa == id && t.Estado == RecuperacaoSenhaEstado.Pendente)
            .ToListAsync(ct);
        foreach (var antigo in pendentes)
        {
            antigo.Estado = RecuperacaoSenhaEstado.Invalidado;
            antigo.DataConsumo = agora;
        }

        pf.Senha = _passwordHasher.Hash(senhaNova);
        await _db.SaveChangesAsync(ct);

        await NotificarAlteracaoSenhaAsync(id, agora, ct);
        return NoContent();
    }

    private async Task NotificarAlteracaoSenhaAsync(uint idPessoa, DateTime alteradoUtc, CancellationToken ct)
    {
        var email = await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == idPessoa)
            .Select(p => p.Email)
            .FirstOrDefaultAsync(ct);
        if (string.IsNullOrWhiteSpace(email))
            return;

        var nome = await _db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == idPessoa)
            .Select(p => p.Nome)
            .FirstOrDefaultAsync(ct) ?? "Usuário";

        try
        {
            var html = PasswordChangeEmailTemplate.MontarHtml(nome.Trim(), alteradoUtc);
            var texto = PasswordChangeEmailTemplate.MontarTexto(nome.Trim(), alteradoUtc);
            await _emailSender.EnviarAsync(new EmailMessage(
                email.Trim(),
                "Senha alterada — AppCondominium",
                html,
                texto), ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Falha ao enfileirar e-mail de alteração de senha para IdPessoa {IdPessoa}", idPessoa);
        }
    }

    private uint? IdPessoaAtual()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return uint.TryParse(raw, out var id) ? id : null;
    }

    private async Task<Domain.Entities.Pessoafisica?> CarregarPessoaFisica(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return null;
        return await _db.Pessoafisica.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdPessoa == id, ct);
    }

    private async Task<Domain.Entities.Pessoafisica?> CarregarPessoaFisicaMutavel(CancellationToken ct)
    {
        var idPessoa = IdPessoaAtual();
        if (idPessoa is not uint id)
            return null;
        return await _db.Pessoafisica.IgnoreQueryFilters()
            .FirstOrDefaultAsync(p => p.IdPessoa == id, ct);
    }
}
