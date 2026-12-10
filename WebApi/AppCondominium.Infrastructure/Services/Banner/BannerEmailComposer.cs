using AppBannerEntity = AppCondominium.Domain.Entities.AppBanner;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Banners;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services.Banner;

internal static class BannerEmailComposer
{
    public static async Task<(string Html, string Texto, string Assunto)> ComporAsync(
        AppDbContext db,
        IArquivoStorage arquivos,
        AppBannerEntity banner,
        uint idPessoa,
        CancellationToken ct)
    {
        var nomeDestinatario = await db.Pessoa.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.IdPessoa == idPessoa)
            .Select(p => p.Nome)
            .FirstOrDefaultAsync(ct) ?? "Morador";

        var nomeCondominio = banner.IdCondominio is uint idCondominio
            ? await db.Condominio.IgnoreQueryFilters().AsNoTracking()
                .Where(c => c.IdCondominio == idCondominio)
                .Select(c => c.Nome)
                .FirstOrDefaultAsync(ct) ?? "Condomínio"
            : "Condomínio";

        var imagemDataUri = await CarregarImagemDataUriAsync(arquivos, banner, ct);
        return BannerEmailTemplate.Montar(nomeDestinatario, nomeCondominio, banner, imagemDataUri);
    }

    private static async Task<string?> CarregarImagemDataUriAsync(
        IArquivoStorage arquivos, AppBannerEntity banner, CancellationToken ct)
    {
        var chave = banner.Formato == AppBannerFormato.ArteCompleta
            ? banner.ChaveArteCompleta
            : banner.ChaveImagemLateral;
        if (string.IsNullOrWhiteSpace(chave))
            return null;

        var objeto = await arquivos.AbrirAsync(chave, ct);
        if (objeto is null)
            return null;

        await using (objeto.Conteudo)
        {
            using var ms = new MemoryStream();
            await objeto.Conteudo.CopyToAsync(ms, ct);
            var bytes = ms.ToArray();
            if (bytes.Length == 0)
                return null;
            var mime = string.IsNullOrWhiteSpace(objeto.ContentType) ? "image/jpeg" : objeto.ContentType;
            return $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
        }
    }
}