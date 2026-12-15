using JobHunter.Api.Domain;
using JobHunter.Api.Infrastructure.Rag;

namespace JobHunter.Api.Tests;

public sealed class RagHybridRankerTests
{
    private static KnowledgeChunk CreateChunk(string title, string content, int ordinal = 0)
    {
        var document = new KnowledgeDocument { Title = title };
        var chunk = new KnowledgeChunk
        {
            Document = document,
            DocumentId = document.Id,
            Content = content,
            Ordinal = ordinal
        };
        document.Chunks.Add(chunk);
        return chunk;
    }

    [Fact]
    public void Rank_PrioritizesCoverageAndPhraseProximity()
    {
        var scattered = CreateChunk(
            "General notes",
            "Dependency appears in one paragraph. Injection is mentioned much later. Core is another topic.",
            0);
        var focused = CreateChunk(
            "ASP.NET Core dependency injection",
            "ASP.NET Core uses dependency injection to register application services in its service container.",
            1);

        var ranked = RagHybridRanker.Rank(
            [scattered, focused],
            "dependency injection ASP NET Core",
            ["dependency", "injection", "asp", "net", "core"],
            5);

        Assert.Equal(focused.Id, ranked[0].Chunk.Id);
        Assert.True(ranked[0].Score > ranked[1].Score);
    }

    [Fact]
    public void Rank_UsesDocumentTitleAsAdditionalSignal()
    {
        var genericTitle = CreateChunk(
            "Architecture notes",
            "Dependency injection registers services in the application container.");
        var relevantTitle = CreateChunk(
            "Dependency Injection",
            "Dependency injection registers services in the application container.");

        var ranked = RagHybridRanker.Rank(
            [genericTitle, relevantTitle],
            "dependency injection",
            ["dependency", "injection"],
            5);

        Assert.Equal(relevantTitle.Id, ranked[0].Chunk.Id);
    }


    [Fact]
    public void Rank_UsesVectorSimilarityToPromoteSemanticallyRelevantCandidate()
    {
        var lexicalMatch = CreateChunk(
            "General notes",
            "Dependency injection registers services in an application container.",
            0);
        var semanticMatch = CreateChunk(
            "Service composition patterns",
            "The application assembles components through a central service registry.",
            1);

        var semanticScores = new Dictionary<Guid, double>
        {
            [semanticMatch.Id] = 0.94d,
            [lexicalMatch.Id] = 0.22d
        };

        var ranked = RagHybridRanker.Rank(
            [lexicalMatch, semanticMatch],
            "dependency injection service registry",
            ["dependency", "injection", "service", "registry"],
            5,
            semanticScores);

        Assert.Equal(semanticMatch.Id, ranked[0].Chunk.Id);
    }

    [Fact]
    public void Rank_ReturnsOnlyRequestedNumberOfPositiveMatches()
    {
        var candidates = Enumerable.Range(0, 8)
            .Select(index => CreateChunk(
                $"Dependency Injection {index}",
                $"Dependency injection notes for service registration {index}.",
                index))
            .ToArray();

        var ranked = RagHybridRanker.Rank(
            candidates,
            "dependency injection",
            ["dependency", "injection"],
            3);

        Assert.Equal(3, ranked.Count);
        Assert.All(ranked, item => Assert.True(item.Score > 0));
    }

    [Fact]
    public void Rank_ReturnsEmptyForEmptyTermsOrNonPositiveLimit()
    {
        var candidate = CreateChunk("Notes", "Dependency injection.");

        Assert.Empty(RagHybridRanker.Rank([candidate], "dependency injection", [], 5));
        Assert.Empty(RagHybridRanker.Rank([candidate], "dependency injection", ["dependency"], 0));
    }
}
