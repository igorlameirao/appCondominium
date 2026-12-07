using System.Security.Claims;
using AppCondominium.Application.Chamados;
using AppCondominium.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace AppCondominium.API.Controllers;

public abstract class ChamadoControllerBase(ICondominioContext tenant, IPermissionResolver permissoes) : ControllerBase
{
    protected const long LimiteRequisicaoImagens = 27L * 1024 * 1024;
    protected string? ChavePublicacao => Request.Headers["Idempotency-Key"].FirstOrDefault();

    protected Task<bool> TemPermissaoAsync(uint pessoa, string acao, CancellationToken ct) =>
        tenant.IdCondominio is uint condominio
            ? permissoes.HasAsync(pessoa, condominio, "CHAMADO", acao, ct)
            : Task.FromResult(false);

    protected async Task<IActionResult> ExecutarAsync(Func<uint, Task<IActionResult>> acao, CancellationToken ct,
        string? permissao = null)
    {
        if (!uint.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var pessoa) || pessoa == 0)
            return Unauthorized();
        if (tenant.IdCondominio is null) return Unauthorized();
        if (permissao != null && !await TemPermissaoAsync(pessoa, permissao, ct)) return Forbid();
        try { return await acao(pessoa); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    protected async Task<IActionResult> ComImagensAsync(IReadOnlyList<IFormFile>? arquivos,
        Func<IReadOnlyList<ArquivoChamadoEntrada>, Task<IActionResult>> acao)
    {
        if (arquivos is null || arquivos.Count == 0) return await acao([]);
        if (arquivos.Count > Application.Storage.StorageMedia.ImagemChamadoMaxPorPublicacao)
            return BadRequest(new { message = "É permitido no máximo 5 imagens por publicação." });
        var entradas = new List<ArquivoChamadoEntrada>(arquivos.Count);
        try
        {
            foreach (var arquivo in arquivos)
            {
                if (arquivo.Length <= 0 || arquivo.Length > Application.Storage.StorageMedia.ImagemChamadoMaxBytes)
                    return BadRequest(new { message = "Cada imagem deve ter de 1 byte a 5 MB." });
                entradas.Add(new() { Conteudo = arquivo.OpenReadStream(), ContentType = arquivo.ContentType, Tamanho = arquivo.Length });
            }
            return await acao(entradas);
        }
        finally
        {
            foreach (var entrada in entradas) await entrada.Conteudo.DisposeAsync();
        }
    }
}
