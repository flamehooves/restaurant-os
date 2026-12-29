import type { MetadataRoute } from "next";

// Search engines may index the marketing and legal pages only. AI training crawlers
// are asked to stay out of everything (see the Privacy Policy, "What we never do").
const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "Google-Extended",
  "CCBot", "PerplexityBot", "Bytespider", "Applebot-Extended", "meta-externalagent", "FacebookBot",
  "cohere-ai", "Diffbot", "Amazonbot", "Omgilibot", "YouBot", "ImagesiftBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      {
        userAgent: "*",
        allow: ["/", "/tea-shop", "/restaurant", "/privacy", "/terms", "/refunds", "/cookies", "/subprocessors", "/licenses"],
        disallow: ["/order/", "/api/", "/login", "/dashboard", "/pos", "/waiter", "/kitchen", "/station", "/display", "/settings", "/privacy/request"],
      },
    ],
  };
}
