using System.Text.RegularExpressions;
using JobHunter.Api.Domain;

namespace JobHunter.Api.Infrastructure.Rag;

public sealed record RagRankedChunk(KnowledgeChunk Chunk, string Title, double Score);

/// <summary>
/// Re-ranks a bounded full-text candidate set with complementary lexical signals.
/// This is a hybrid lexical ranker, not an embedding/vector similarity implementation.
/// </summary>
public static partial class RagHybridRanker
{
    [GeneratedRegex(@"[\p{L}\p{N}]+", RegexOptions.CultureInvariant)]
    private static partial Regex WordRegex();

    public static IReadOnlyList<RagRankedChunk> Rank(
        IEnumerable<KnowledgeChunk> candidates,
        string question,
        IReadOnlyCollection<string> queryTerms,
        int limit,
        IReadOnlyDictionary<Guid, double>? semanticScores = null)
    {
        if (limit <= 0 || queryTerms.Count == 0)
            return [];

        var terms = queryTerms
            .Where(term => !string.IsNullOrWhiteSpace(term))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (terms.Length == 0)
            return [];

        var normalizedQuestion = Normalize(question);
        var questionWords = WordRegex().Matches(normalizedQuestion)
            .Select(match => match.Value)
            .ToArray();

        return candidates
            .Where(chunk => chunk.Document is not null)
            .Select(chunk =>
            {
                var title = chunk.Document!.Title;
                var normalizedContent = Normalize(chunk.Content);
                var normalizedTitle = Normalize(title);
                var counts = terms.Select(term => CountOccurrences(normalizedContent, term)).ToArray();
                var coveredTerms = counts.Count(count => count > 0);
                var coverage = (double)coveredTerms / terms.Length;
                var frequency = counts.Sum(count => Math.Min(count, 4)) / (double)(terms.Length * 4);
                var phrase = normalizedQuestion.Length > 0 &&
                    normalizedContent.Contains(normalizedQuestion, StringComparison.Ordinal) ? 1d : 0d;
                var titleCoverage = terms.Count(term =>
                    normalizedTitle.Contains(term, StringComparison.Ordinal)) / (double)terms.Length;
                var adjacentPairs = questionWords.Length < 2
                    ? 0
                    : Enumerable.Range(0, questionWords.Length - 1)
                        .Count(index => normalizedContent.Contains(
                            $"{questionWords[index]} {questionWords[index + 1]}",
                            StringComparison.Ordinal));
                var phraseProximity = questionWords.Length < 2
                    ? 0d
                    : adjacentPairs / (double)(questionWords.Length - 1);

                // Coverage dominates; frequency, phrase proximity and title match break ties.
                var lexicalScore = (coverage * 0.50d) +
                    (frequency * 0.15d) +
                    (Math.Max(phrase, phraseProximity) * 0.20d) +
                    (titleCoverage * 0.15d);
                var score = semanticScores is not null &&
                    semanticScores.TryGetValue(chunk.Id, out var cosineSimilarity)
                    ? (lexicalScore * 0.65d) + (Math.Clamp(cosineSimilarity, 0d, 1d) * 0.35d)
                    : lexicalScore;

                return new RagRankedChunk(chunk, title, score);
            })
            .Where(item => item.Score > 0)
            .OrderByDescending(item => item.Score)
            .ThenBy(item => item.Chunk.Ordinal)
            .ThenBy(item => item.Title, StringComparer.OrdinalIgnoreCase)
            .Take(limit)
            .ToArray();
    }

    private static int CountOccurrences(string content, string term)
    {
        var escaped = Regex.Escape(Normalize(term));
        if (escaped.Length == 0)
            return 0;

        return Regex.Matches(
            content,
            $@"(?<![\p{{L}}\p{{N}}]){escaped}(?![\p{{L}}\p{{N}}])",
            RegexOptions.CultureInvariant).Count;
    }

    private static string Normalize(string value) =>
        string.Join(' ', WordRegex().Matches(value.ToLowerInvariant())
            .Select(match => match.Value));
}
