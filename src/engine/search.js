/**
 * LiranzoAI Web Search Engine
 * Uses free public APIs for real-time web search.
 * Supports multiple search providers with fallback.
 */

import memory from './memory.js';

class WebSearchEngine {
    constructor() {
        this.providers = ['duckduckgo', 'searx'];
        this.currentProvider = 0;
    }

    /**
     * Search the web for information.
     * Returns structured results with titles, snippets, and URLs.
     */
    async search(query, maxResults = 5) {
        // Check cache first
        const cached = await memory.getCachedSearch(query);
        if (cached) {
            return { results: cached, fromCache: true };
        }

        let results = [];

        // Try DuckDuckGo Instant Answer API (free, no key needed)
        try {
            results = await this._searchDuckDuckGo(query, maxResults);
        } catch (e) {
            console.warn('DuckDuckGo search failed:', e);
        }

        // Fallback: Try SearX public instances
        if (results.length === 0) {
            try {
                results = await this._searchSearX(query, maxResults);
            } catch (e) {
                console.warn('SearX search failed:', e);
            }
        }

        // Fallback: Wikipedia API for factual queries
        if (results.length === 0) {
            try {
                results = await this._searchWikipedia(query, maxResults);
            } catch (e) {
                console.warn('Wikipedia search failed:', e);
            }
        }

        if (results.length > 0) {
            await memory.cacheSearch(query, results);

            // Auto-learn from search results
            for (const result of results.slice(0, 3)) {
                await memory.learnFact({
                    content: `${result.title}: ${result.snippet}`,
                    category: 'web_search',
                    source: result.url || 'web',
                    confidence: 0.7
                });
            }
        }

        return { results, fromCache: false };
    }

    async _searchDuckDuckGo(query, maxResults) {
        const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`DuckDuckGo returned ${response.status}`);

        const data = await response.json();
        const results = [];

        // Instant answer
        if (data.AbstractText) {
            results.push({
                title: data.Heading || query,
                snippet: data.AbstractText,
                url: data.AbstractURL || '',
                source: 'DuckDuckGo'
            });
        }

        // Related topics
        if (data.RelatedTopics) {
            for (const topic of data.RelatedTopics.slice(0, maxResults - results.length)) {
                if (topic.Text) {
                    results.push({
                        title: topic.Text.split(' - ')[0] || topic.Text.substring(0, 80),
                        snippet: topic.Text,
                        url: topic.FirstURL || '',
                        source: 'DuckDuckGo'
                    });
                }
                // Handle sub-topics
                if (topic.Topics) {
                    for (const sub of topic.Topics.slice(0, 2)) {
                        if (sub.Text) {
                            results.push({
                                title: sub.Text.split(' - ')[0] || sub.Text.substring(0, 80),
                                snippet: sub.Text,
                                url: sub.FirstURL || '',
                                source: 'DuckDuckGo'
                            });
                        }
                    }
                }
            }
        }

        // Definition
        if (data.Definition && results.length < maxResults) {
            results.push({
                title: `Definition: ${data.Heading || query}`,
                snippet: data.Definition,
                url: data.DefinitionURL || '',
                source: 'DuckDuckGo'
            });
        }

        return results.slice(0, maxResults);
    }

    async _searchSearX(query, maxResults) {
        // Use a public SearX instance
        const instances = [
            'https://searx.be',
            'https://search.ononoki.org',
        ];

        for (const instance of instances) {
            try {
                const url = `${instance}/search?q=${encodeURIComponent(query)}&format=json&categories=general`;
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 5000);

                const response = await fetch(url, {
                    signal: controller.signal,
                    headers: { 'Accept': 'application/json' }
                });
                clearTimeout(timeoutId);

                if (!response.ok) continue;

                const data = await response.json();
                if (data.results && data.results.length > 0) {
                    return data.results.slice(0, maxResults).map(r => ({
                        title: r.title || 'Untitled',
                        snippet: r.content || r.title || '',
                        url: r.url || '',
                        source: 'SearX'
                    }));
                }
            } catch (e) {
                continue;
            }
        }

        return [];
    }

    async _searchWikipedia(query, maxResults) {
        const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;

        try {
            const response = await fetch(url);
            if (!response.ok) {
                // Try search API instead
                return await this._searchWikipediaSearch(query, maxResults);
            }

            const data = await response.json();
            if (data.extract) {
                return [{
                    title: data.title || query,
                    snippet: data.extract,
                    url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(query)}`,
                    source: 'Wikipedia'
                }];
            }
        } catch (e) {
            return await this._searchWikipediaSearch(query, maxResults);
        }

        return [];
    }

    async _searchWikipediaSearch(query, maxResults) {
        const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*&srlimit=${maxResults}`;

        const response = await fetch(url);
        if (!response.ok) return [];

        const data = await response.json();
        if (data.query?.search) {
            return data.query.search.map(r => ({
                title: r.title,
                snippet: r.snippet.replace(/<[^>]*>/g, ''),
                url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title)}`,
                source: 'Wikipedia'
            }));
        }

        return [];
    }

    /**
     * Fetch and extract text content from a URL
     */
    async fetchPageContent(url, maxLength = 2000) {
        try {
            const response = await fetch(url);
            if (!response.ok) return null;

            const html = await response.text();
            // Simple HTML to text extraction
            const text = html
                .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            return text.substring(0, maxLength);
        } catch (e) {
            console.warn('Failed to fetch page:', e);
            return null;
        }
    }
}

export const webSearch = new WebSearchEngine();
export default webSearch;
