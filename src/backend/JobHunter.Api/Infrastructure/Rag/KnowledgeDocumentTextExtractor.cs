using System.Text;
using DocumentFormat.OpenXml.Packaging;
using UglyToad.PdfPig;

namespace JobHunter.Api.Infrastructure.Rag;

/// <summary>
/// Extracts text from supported, non-encrypted document formats.
/// Scanned/image-only PDFs require OCR and are intentionally rejected as empty text.
/// </summary>
public sealed class KnowledgeDocumentTextExtractor
{
    public const int MaxExtractedCharacters = 1_000_000;
    private const int MaxPdfPages = 250;

    public async Task<string> ExtractAsync(string fileName, Stream stream, CancellationToken cancellationToken)
    {
        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        string extracted = extension switch
        {
            ".txt" or ".md" => await ReadUtf8Async(stream, cancellationToken),
            ".pdf" => ExtractPdf(stream),
            ".docx" => ExtractDocx(stream),
            _ => throw new InvalidDataException("Formato non supportato. Usa TXT, Markdown, PDF o DOCX.")
        };

        extracted = extracted.Replace("\r\n", "\n").Trim();
        if (string.IsNullOrWhiteSpace(extracted))
            throw new InvalidDataException("Non è stato trovato testo estraibile nel documento. I PDF scansionati richiedono OCR.");
        if (extracted.Length > MaxExtractedCharacters)
            throw new InvalidDataException("Il testo estratto supera il limite di 1.000.000 caratteri.");

        return extracted;
    }

    private static async Task<string> ReadUtf8Async(Stream stream, CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(stream, new UTF8Encoding(false, true), detectEncodingFromByteOrderMarks: true, leaveOpen: true);
        return await reader.ReadToEndAsync(cancellationToken);
    }

    private static string ExtractPdf(Stream stream)
    {
        using var document = PdfDocument.Open(stream);
        var text = new StringBuilder();
        var pageCount = 0;
        foreach (var page in document.GetPages())
        {
            pageCount++;
            if (pageCount > MaxPdfPages)
                throw new InvalidDataException($"Il PDF supera il limite di {MaxPdfPages} pagine.");
            text.AppendLine(page.Text);
            if (text.Length > MaxExtractedCharacters)
                throw new InvalidDataException("Il testo estratto supera il limite di 1.000.000 caratteri.");
        }

        return text.ToString();
    }

    private static string ExtractDocx(Stream stream)
    {
        using var document = WordprocessingDocument.Open(stream, false, new OpenSettings
        {
            MaxCharactersInPart = MaxExtractedCharacters
        });
        return document.MainDocumentPart?.Document?.Body?.InnerText ?? string.Empty;
    }
}
