using AppCondominium.Application.Chamados;
using AppCondominium.Application.Storage;
using SkiaSharp;

namespace AppCondominium.Infrastructure.Services.Chamado;

public sealed class ChamadoImagemProcessador
{
    public sealed record Imagem(byte[] Bytes, string ContentType);

    public async Task<IReadOnlyList<Imagem>> ProcessarAsync(IReadOnlyList<ArquivoChamadoEntrada> arquivos, CancellationToken ct)
    {
        if (arquivos.Count > StorageMedia.ImagemChamadoMaxPorPublicacao)
            throw new InvalidOperationException($"É permitido no máximo {StorageMedia.ImagemChamadoMaxPorPublicacao} imagens por publicação.");

        var lista = new List<Imagem>(arquivos.Count);
        foreach (var arquivo in arquivos)
        {
            if (arquivo.Tamanho <= 0 || arquivo.Tamanho > StorageMedia.ImagemChamadoMaxBytes || arquivo.Conteudo?.CanRead != true)
                throw new InvalidOperationException("Imagem vazia, indisponível ou maior que 5 MB.");

            using var entrada = new MemoryStream();
            var buffer = new byte[81920];
            int lidos;
            while ((lidos = await arquivo.Conteudo.ReadAsync(buffer, ct)) > 0)
            {
                if (entrada.Length + lidos > StorageMedia.ImagemChamadoMaxBytes)
                    throw new InvalidOperationException("Imagem excede o tamanho máximo de 5 MB.");
                entrada.Write(buffer, 0, lidos);
            }

            entrada.Position = 0;
            var validada = new ArquivoChamadoEntrada { Conteudo = entrada, ContentType = arquivo.ContentType, Tamanho = entrada.Length };
            ChamadoImagemValidacao.ValidarArquivo(validada, lista.Count + 1);
            using var conteudo = validada.Conteudo;
            using var codec = SKCodec.Create(conteudo);
            if (codec is null || codec.Info.Width <= 0 || codec.Info.Height <= 0
                || (long)codec.Info.Width * codec.Info.Height > 24_000_000)
                throw new InvalidOperationException("Imagem inválida ou com resolução muito alta.");

            var info = new SKImageInfo(codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
            using var original = new SKBitmap(info);
            if (codec.GetPixels(info, original.GetPixels()) != SKCodecResult.Success)
                throw new InvalidOperationException("A imagem está incompleta ou inválida.");
            ct.ThrowIfCancellationRequested();

            var (w, h) = (info.Width, info.Height);
            var origem = codec.EncodedOrigin;
            var inverterDimensoes = origem is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
                or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
            using var imagemLimpa = new SKBitmap(new SKImageInfo(inverterDimensoes ? h : w, inverterDimensoes ? w : h,
                SKColorType.Rgba8888, SKAlphaType.Premul));
            using (var canvas = new SKCanvas(imagemLimpa))
            {
                canvas.Clear(SKColors.Transparent);
                canvas.SetMatrix(origem switch
                {
                    SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
                    SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
                    SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
                    SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
                    SKEncodedOrigin.RightTop => new SKMatrix(0, -1, h, 1, 0, 0, 0, 0, 1),
                    SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, h, -1, 0, w, 0, 0, 1),
                    SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, w, 0, 0, 1),
                    _ => SKMatrix.Identity
                });
                canvas.DrawBitmap(original, 0, 0, new SKSamplingOptions(SKFilterMode.Nearest));
                canvas.Flush();
            }

            using var codigo = imagemLimpa.Encode(SKEncodedImageFormat.Webp, 85);
            if (codigo is null || codigo.Size <= 0 || codigo.Size > StorageMedia.ImagemChamadoMaxBytes)
                throw new InvalidOperationException("Não foi possível gerar uma imagem de até 5 MB.");
            lista.Add(new Imagem(codigo.ToArray(), "image/webp"));
        }
        return lista;
    }
}
