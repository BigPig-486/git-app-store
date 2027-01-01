using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace GitAppStore;

public class Rating
{
    [JsonPropertyName("avg")] public double Avg { get; set; }
    [JsonPropertyName("count")] public int Count { get; set; }
}

public class Release
{
    [JsonPropertyName("tag")] public string Tag { get; set; } = "";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("publishedAt")] public string PublishedAt { get; set; } = "";
    [JsonPropertyName("assetName")] public string AssetName { get; set; } = "";
    [JsonPropertyName("size")] public long Size { get; set; }
    [JsonPropertyName("downloadUrl")] public string DownloadUrl { get; set; } = "";
}

public class AppItem
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("developer")] public string Developer { get; set; } = "";
    [JsonPropertyName("description")] public string Description { get; set; } = "";
    [JsonPropertyName("category")] public string Category { get; set; } = "";
    [JsonPropertyName("version")] public string Version { get; set; } = "";
    [JsonPropertyName("size")] public long Size { get; set; }
    [JsonPropertyName("downloadUrl")] public string DownloadUrl { get; set; } = "";
    [JsonPropertyName("icon")] public string Icon { get; set; } = "";
    [JsonPropertyName("shots")] public List<string> Shots { get; set; } = new();
    [JsonPropertyName("releases")] public List<Release> Releases { get; set; } = new();
    [JsonPropertyName("stars")] public int Stars { get; set; }
    [JsonPropertyName("license")] public string License { get; set; } = "";
    [JsonPropertyName("sourceUrl")] public string SourceUrl { get; set; } = "";
    [JsonPropertyName("packageName")] public string PackageName { get; set; } = "";
    [JsonPropertyName("type")] public string Type { get; set; } = "";
    [JsonPropertyName("featured")] public bool Featured { get; set; }
    [JsonPropertyName("tags")] public List<string> Tags { get; set; } = new();
    [JsonPropertyName("changelog")] public string Changelog { get; set; } = "";
    [JsonPropertyName("rating")] public Rating Rating { get; set; } = new();
    [JsonPropertyName("color")] public string Color { get; set; } = "";
    [JsonPropertyName("storeUrl")] public string StoreUrl { get; set; } = "";
    [JsonPropertyName("platform")] public List<string> Platform { get; set; } = new();
    [JsonPropertyName("adult")] public bool Adult { get; set; }

    public bool OpenSource => !string.IsNullOrWhiteSpace(License) || SourceUrl.Contains("github.com");
    public string TypeLabel => Type == "store" ? "商店应用" : Type == "custom" ? "自制应用" : "GitHub 开源";
    public bool TargetsWindows => Platform.Exists(p => p.Contains("windows", System.StringComparison.OrdinalIgnoreCase));
    public string SizeText => Size <= 0 ? "" : Size < 1024 * 1024
        ? $"{Size / 1024.0:F0} KB"
        : Size < 1024L * 1024 * 1024 ? $"{Size / 1024.0 / 1024.0:F1} MB" : $"{Size / 1024.0 / 1024.0 / 1024.0:F2} GB";
}

public class Review
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("userName")] public string UserName { get; set; } = "";
    [JsonPropertyName("user")] public string User { get; set; } = "";
    [JsonPropertyName("rating")] public int Rating { get; set; }
    [JsonPropertyName("content")] public string Content { get; set; } = "";
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("createdAt")] public string CreatedAt { get; set; } = "";
    [JsonPropertyName("media")] public List<string> Media { get; set; } = new();

    public string Author => string.IsNullOrWhiteSpace(UserName) ? (string.IsNullOrWhiteSpace(User) ? "匿名用户" : User) : UserName;
}

public class Paged
{
    [JsonPropertyName("items")] public List<AppItem> Items { get; set; } = new();
    [JsonPropertyName("total")] public int Total { get; set; }
}

public class Meta
{
    [JsonPropertyName("users")] public int Users { get; set; }
    [JsonPropertyName("reviews")] public int Reviews { get; set; }
    [JsonPropertyName("apps")] public int Apps { get; set; }
}
