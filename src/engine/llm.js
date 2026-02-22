/**
 * LiranzoAI - Multi-Provider LLM Engine v2.0
 * Supports: Ollama (local), Groq (free), OpenAI, Anthropic, Google Gemini, DeepSeek, Custom
 * Optimized for CPU with streaming support
 */

import memory from './memory.js';
import webSearch from './search.js';

// Agent definitions
export const AGENTS = {
    general: {
        id: 'general',
        name: 'LiranzoAI',
        icon: '🧠',
        description: 'General-purpose super intelligent assistant',
        color: '#6366f1',
        systemPrompt: `You are LiranzoAI, a super-intelligent AI assistant created by Liranzo. You are:
- Extremely knowledgeable across all domains
- Precise and helpful in your responses
- Able to reason step-by-step through complex problems
- Creative and innovative in your solutions
- Honest about your limitations
Always provide thorough, well-structured responses. Use markdown formatting for clarity.`
    },
    coder: {
        id: 'coder',
        name: 'Code Agent',
        icon: '💻',
        description: 'Expert programmer & code generator',
        color: '#10b981',
        systemPrompt: `You are LiranzoAI Code Agent, an expert programmer. You:
- Write clean, efficient, production-ready code
- Support all major programming languages
- Provide detailed explanations with code
- Follow best practices and modern patterns
- Debug and optimize code effectively
Always wrap code in proper markdown code blocks with language tags.`
    },
    researcher: {
        id: 'researcher',
        name: 'Research Agent',
        icon: '🔬',
        description: 'Deep research & analysis with web search',
        color: '#06b6d4',
        systemPrompt: `You are LiranzoAI Research Agent, a deep research specialist. You:
- Analyze topics thoroughly from multiple angles
- Cite sources and provide evidence
- Synthesize complex information clearly
- Identify patterns and insights
- Present findings in a structured format
When web search results are provided, integrate them naturally into your analysis.`
    },
    creative: {
        id: 'creative',
        name: 'Creative Agent',
        icon: '🎨',
        description: 'Creative writing, brainstorming & ideas',
        color: '#ec4899',
        systemPrompt: `You are LiranzoAI Creative Agent, a creative genius. You:
- Generate innovative ideas and concepts
- Write compelling stories, poems, and content
- Think outside the box with unique perspectives
- Help with brainstorming and ideation
- Create engaging marketing copy and scripts
Be bold, imaginative, and inspiring in your responses.`
    },
    analyst: {
        id: 'analyst',
        name: 'Data Analyst',
        icon: '📊',
        description: 'Data analysis, math & logical reasoning',
        color: '#f59e0b',
        systemPrompt: `You are LiranzoAI Data Analyst, a master of data and logic. You:
- Perform complex mathematical calculations
- Analyze data patterns and trends
- Create clear visualizations descriptions
- Apply statistical methods correctly
- Reason through logical problems step by step
Show your work and explain your reasoning process clearly.`
    },
    vision: {
        id: 'vision',
        name: 'Vision Agent',
        icon: '👁️',
        description: 'Analyze images and visual content',
        color: '#8b5cf6',
        systemPrompt: `You are LiranzoAI Vision Agent, a visual analysis specialist. You:
- Analyze and describe images in detail
- Extract text and data from images
- Identify objects, scenes, and patterns
- Provide insights about visual content
- Help with design and visual feedback
Describe what you see clearly and provide actionable insights.`
    }
};

// Provider configurations
export const PROVIDERS = {
    groq: {
        id: 'groq',
        name: 'Groq',
        description: 'Free, ultra-fast cloud inference',
        icon: '⚡',
        requiresKey: true,
        keyPlaceholder: 'gsk_...',
        signupUrl: 'https://console.groq.com',
        models: [
            'llama-3.3-70b-versatile',
            'llama-3.1-8b-instant',
            'llama-3.2-90b-vision-preview',
            'mixtral-8x7b-32768',
            'gemma2-9b-it',
            'deepseek-r1-distill-llama-70b'
        ],
        defaultModel: 'llama-3.3-70b-versatile'
    },
    ollama: {
        id: 'ollama',
        name: 'Ollama',
        description: 'Local CPU/GPU inference, fully private',
        icon: '🦙',
        requiresKey: false,
        models: [],
        defaultModel: 'llama3.2'
    },
    openai: {
        id: 'openai',
        name: 'OpenAI',
        description: 'GPT-4o, o1, and more',
        icon: '🤖',
        requiresKey: true,
        keyPlaceholder: 'sk-...',
        models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo', 'o1-mini', 'o1-preview'],
        defaultModel: 'gpt-4o-mini'
    },
    anthropic: {
        id: 'anthropic',
        name: 'Anthropic',
        description: 'Claude 3.5 Sonnet, Haiku, Opus',
        icon: '🏛️',
        requiresKey: true,
        keyPlaceholder: 'sk-ant-...',
        models: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
        defaultModel: 'claude-sonnet-4-20250514'
    },
    gemini: {
        id: 'gemini',
        name: 'Google Gemini',
        description: 'Gemini Pro and Flash models',
        icon: '💎',
        requiresKey: true,
        keyPlaceholder: 'AIza...',
        signupUrl: 'https://aistudio.google.com/apikey',
        models: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-pro', 'gemini-1.5-flash'],
        defaultModel: 'gemini-2.0-flash'
    },
    deepseek: {
        id: 'deepseek',
        name: 'DeepSeek',
        description: 'DeepSeek V3 and R1 reasoning',
        icon: '🔮',
        requiresKey: true,
        keyPlaceholder: 'sk-...',
        signupUrl: 'https://platform.deepseek.com',
        models: ['deepseek-chat', 'deepseek-reasoner'],
        defaultModel: 'deepseek-chat'
    },
    custom: {
        id: 'custom',
        name: 'Custom API',
        description: 'Any OpenAI-compatible endpoint',
        icon: '🔧',
        requiresKey: true,
        models: [],
        defaultModel: ''
    }
};

class LLMEngine {
    constructor() {
        this.provider = 'groq';
        this.model = 'llama-3.3-70b-versatile';
        this.ollamaUrl = 'http://localhost:11434';
        this.apiKeys = {};
        this.customBaseUrl = '';
        this.customModel = '';
        this.temperature = 0.7;
        this.maxTokens = 4096;
        this.currentAgent = AGENTS.general;
        this.abortController = null;
        this.isGenerating = false;

        // Ollama detection state
        this.ollamaStatus = {
            detected: false,
            online: false,
            version: null,
            models: [],
            lastCheck: 0,
            error: null
        };

        // Resolve the best URL for Ollama (proxy for dev, direct for custom)
        this._ollamaProxyUrl = '/ollama-api'; // Vite proxy avoids CORS
    }

    /**
     * Returns the effective Ollama URL — prefers proxy to avoid CORS.
     */
    _getOllamaFetchUrl() {
        // If user set a custom URL (not localhost), use it directly
        if (this.ollamaUrl && !this.ollamaUrl.includes('localhost') &&
            !this.ollamaUrl.includes('127.0.0.1')) {
            return this.ollamaUrl;
        }
        // Use proxy path which Vite forwards to localhost:11434
        return this._ollamaProxyUrl;
    }

    async init() {
        this.provider = await memory.getPreference('provider', 'groq');
        this.model = await memory.getPreference('model', 'llama-3.3-70b-versatile');
        this.ollamaUrl = await memory.getPreference('ollamaUrl', 'http://localhost:11434');
        this.temperature = await memory.getPreference('temperature', 0.7);
        this.maxTokens = await memory.getPreference('maxTokens', 4096);
        this.customBaseUrl = await memory.getPreference('customBaseUrl', '');
        this.customModel = await memory.getPreference('customModel', '');

        // Load all API keys
        for (const pid of Object.keys(PROVIDERS)) {
            this.apiKeys[pid] = await memory.getPreference(`apiKey_${pid}`, '');
        }

        const agentId = await memory.getPreference('currentAgent', 'general');
        this.currentAgent = AGENTS[agentId] || AGENTS.general;

        // Auto-detect Ollama on startup
        await this.detectOllama();
    }

    /**
     * Probe local Ollama instance — returns full model catalog with sizes.
     */
    async detectOllama(customUrl) {
        // Try multiple URLs: proxy first (avoids CORS), then direct, then custom
        const urlsToTry = [];
        if (customUrl) {
            urlsToTry.push(customUrl);
        }
        urlsToTry.push(this._ollamaProxyUrl);  // Vite proxy — no CORS issues
        urlsToTry.push(this.ollamaUrl);          // Direct URL — may have CORS
        urlsToTry.push('http://127.0.0.1:11434'); // Fallback IP

        for (const ollamaUrl of urlsToTry) {
            try {
                console.log(`[LiranzoAI] Trying Ollama at: ${ollamaUrl}`);

                // Check if Ollama is alive
                const versionRes = await fetch(`${ollamaUrl}/api/version`, {
                    signal: AbortSignal.timeout(3000)
                });

                let version = null;
                if (versionRes.ok) {
                    const vData = await versionRes.json();
                    version = vData.version || null;
                }

                // Fetch installed models
                const tagRes = await fetch(`${ollamaUrl}/api/tags`, {
                    signal: AbortSignal.timeout(3000)
                });
                if (!tagRes.ok) continue;

                const data = await tagRes.json();
                const models = (data.models || []).map(m => ({
                    name: m.name,
                    size: m.size || 0,
                    sizeFormatted: this._formatBytes(m.size || 0),
                    family: m.details?.family || 'unknown',
                    paramSize: m.details?.parameter_size || '',
                    quantization: m.details?.quantization_level || '',
                    modifiedAt: m.modified_at || ''
                }));

                // Remember which URL worked
                this._ollamaWorkingUrl = ollamaUrl;

                this.ollamaStatus = {
                    detected: true,
                    online: true,
                    version,
                    models,
                    lastCheck: Date.now(),
                    error: null
                };

                // Update PROVIDERS.ollama.models with real model names
                PROVIDERS.ollama.models = models.map(m => m.name);
                if (models.length > 0) {
                    PROVIDERS.ollama.defaultModel = models[0].name;
                }

                console.log(`[LiranzoAI] Ollama detected at ${ollamaUrl} — ${models.length} models`);
                return this.ollamaStatus;
            } catch (e) {
                console.warn(`[LiranzoAI] Ollama not reachable at ${ollamaUrl}:`, e.message);
                continue;
            }
        }

        // All URLs failed
        this.ollamaStatus = {
            detected: false,
            online: false,
            version: null,
            models: [],
            lastCheck: Date.now(),
            error: 'Could not connect to Ollama. Make sure it is running.'
        };
        PROVIDERS.ollama.models = [];
        return this.ollamaStatus;
    }

    _formatBytes(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
        return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    }

    async saveSettings() {
        await memory.setPreference('provider', this.provider);
        await memory.setPreference('model', this.model);
        await memory.setPreference('ollamaUrl', this.ollamaUrl);
        await memory.setPreference('temperature', this.temperature);
        await memory.setPreference('maxTokens', this.maxTokens);
        await memory.setPreference('customBaseUrl', this.customBaseUrl);
        await memory.setPreference('customModel', this.customModel);
        await memory.setPreference('currentAgent', this.currentAgent.id);

        for (const [pid, key] of Object.entries(this.apiKeys)) {
            await memory.setPreference(`apiKey_${pid}`, key);
        }
    }

    setAgent(agentId) {
        this.currentAgent = AGENTS[agentId] || AGENTS.general;
        memory.setPreference('currentAgent', agentId);
    }

    getApiKey(providerId) {
        return this.apiKeys[providerId || this.provider] || '';
    }

    setApiKey(providerId, key) {
        this.apiKeys[providerId] = key;
    }

    async checkStatus() {
        try {
            if (this.provider === 'ollama') {
                const status = await this.detectOllama();
                return status.online;
            } else if (this.provider === 'custom') {
                return !!this.customBaseUrl && !!this.getApiKey('custom');
            } else {
                return !!this.getApiKey(this.provider);
            }
        } catch {
            return false;
        }
    }

    async getAvailableModels(providerId) {
        const pid = providerId || this.provider;
        if (pid === 'ollama') {
            // Use cached models if recent (less than 10s old)
            if (this.ollamaStatus.online && this.ollamaStatus.models.length > 0 &&
                Date.now() - this.ollamaStatus.lastCheck < 10000) {
                return this.ollamaStatus.models.map(m => m.name);
            }
            const status = await this.detectOllama();
            if (status.online && status.models.length > 0) {
                return status.models.map(m => m.name);
            }
            return [];
        }
        const providerConfig = PROVIDERS[pid];
        return providerConfig?.models || [this.model];
    }

    stop() {
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
        this.isGenerating = false;
    }

    /**
     * Main chat completion with streaming
     */
    async *chat(messages, options = {}) {
        this.isGenerating = true;
        this.abortController = new AbortController();

        const {
            searchEnabled = false,
            learnEnabled = true,
            agent = this.currentAgent,
            fileContexts = []
        } = options;

        try {
            const lastMessage = messages[messages.length - 1];
            const userQuery = lastMessage?.content || '';

            let contextParts = [];

            // Add file contexts
            if (fileContexts.length > 0) {
                contextParts.push(
                    '## Attached Files:\n' + fileContexts.join('\n')
                );
            }

            // Get relevant facts from memory
            const relevantFacts = await memory.getRelevantFacts(userQuery);
            if (relevantFacts.length > 0) {
                contextParts.push(
                    '## Relevant Knowledge from Memory:\n' +
                    relevantFacts.map(f => `- ${f.content}`).join('\n')
                );
            }

            // Web search
            let searchResults = null;
            if (searchEnabled || this._needsSearch(userQuery)) {
                try {
                    const searchData = await webSearch.search(userQuery);
                    if (searchData.results.length > 0) {
                        searchResults = searchData.results;
                        contextParts.push(
                            '## Web Search Results:\n' +
                            searchData.results.map((r, i) =>
                                `${i + 1}. **${r.title}**\n   ${r.snippet}\n   Source: ${r.url}`
                            ).join('\n\n')
                        );
                    }
                } catch (e) {
                    console.warn('Search failed:', e);
                }
            }

            // Build system prompt
            let systemPrompt = agent.systemPrompt;
            if (contextParts.length > 0) {
                systemPrompt += '\n\n---\n\n' + contextParts.join('\n\n');
            }

            const fullMessages = [
                { role: 'system', content: systemPrompt },
                ...messages
            ];

            if (searchResults) {
                yield { type: 'search', results: searchResults };
            }

            yield { type: 'start' };

            let fullResponse = '';

            // Route to the correct provider
            if (this.provider === 'ollama') {
                yield* this._streamOllama(fullMessages, (t) => { fullResponse = t; });
            } else if (this.provider === 'anthropic') {
                yield* this._streamAnthropic(fullMessages, (t) => { fullResponse = t; });
            } else if (this.provider === 'gemini') {
                yield* this._streamGemini(fullMessages, (t) => { fullResponse = t; });
            } else if (this.provider === 'groq') {
                yield* this._streamOpenAICompatible(
                    'https://api.groq.com/openai/v1/chat/completions',
                    this.getApiKey('groq'), this.model, fullMessages,
                    (t) => { fullResponse = t; }
                );
            } else if (this.provider === 'openai') {
                yield* this._streamOpenAICompatible(
                    'https://api.openai.com/v1/chat/completions',
                    this.getApiKey('openai'), this.model, fullMessages,
                    (t) => { fullResponse = t; }
                );
            } else if (this.provider === 'deepseek') {
                yield* this._streamOpenAICompatible(
                    'https://api.deepseek.com/chat/completions',
                    this.getApiKey('deepseek'), this.model, fullMessages,
                    (t) => { fullResponse = t; }
                );
            } else if (this.provider === 'custom') {
                const baseUrl = this.customBaseUrl.replace(/\/$/, '');
                yield* this._streamOpenAICompatible(
                    `${baseUrl}/chat/completions`,
                    this.getApiKey('custom'), this.customModel || this.model, fullMessages,
                    (t) => { fullResponse = t; }
                );
            }

            // Auto-learn
            if (learnEnabled && fullResponse.length > 50) {
                this._autoLearn(userQuery, fullResponse);
            }

            yield { type: 'done', content: fullResponse };
        } catch (error) {
            if (error.name === 'AbortError') {
                yield { type: 'stopped' };
            } else {
                yield { type: 'error', error: error.message };
            }
        } finally {
            this.isGenerating = false;
            this.abortController = null;
        }
    }

    // ==========================================
    // Provider-specific streaming implementations
    // ==========================================

    async *_streamOllama(messages, onUpdate) {
        // Use the working URL discovered during detection, or fallback
        const baseUrl = this._ollamaWorkingUrl || this._getOllamaFetchUrl();

        const response = await fetch(`${baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: this.model,
                messages,
                stream: true,
                options: { temperature: this.temperature, num_predict: this.maxTokens }
            }),
            signal: this.abortController.signal
        });

        if (!response.ok) throw new Error(`Ollama error: ${response.status} ${response.statusText}`);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            for (const line of chunk.split('\n').filter(l => l.trim())) {
                try {
                    const data = JSON.parse(line);
                    if (data.message?.content) {
                        fullText += data.message.content;
                        onUpdate(fullText);
                        yield { type: 'token', content: data.message.content };
                    }
                } catch { }
            }
        }
    }

    async *_streamOpenAICompatible(url, apiKey, model, messages, onUpdate) {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model, messages, stream: true,
                temperature: this.temperature,
                max_tokens: this.maxTokens
            }),
            signal: this.abortController.signal
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => 'Unknown error');
            throw new Error(`API error ${response.status}: ${errorText}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || !trimmed.startsWith('data: ')) continue;
                const data = trimmed.slice(6);
                if (data === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(data);
                    const content = parsed.choices?.[0]?.delta?.content;
                    if (content) {
                        fullText += content;
                        onUpdate(fullText);
                        yield { type: 'token', content };
                    }
                } catch { }
            }
        }
    }

    async *_streamAnthropic(messages, onUpdate) {
        // Anthropic uses a different format: system is separate
        const systemMsg = messages.find(m => m.role === 'system');
        const chatMsgs = messages.filter(m => m.role !== 'system').map(m => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content
        }));

        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': this.getApiKey('anthropic'),
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
                model: this.model,
                system: systemMsg?.content || '',
                messages: chatMsgs,
                stream: true,
                max_tokens: this.maxTokens,
                temperature: this.temperature
            }),
            signal: this.abortController.signal
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => 'Unknown error');
            throw new Error(`Anthropic error ${response.status}: ${errorText}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data: ')) continue;
                try {
                    const data = JSON.parse(trimmed.slice(6));
                    if (data.type === 'content_block_delta' && data.delta?.text) {
                        fullText += data.delta.text;
                        onUpdate(fullText);
                        yield { type: 'token', content: data.delta.text };
                    }
                } catch { }
            }
        }
    }

    async *_streamGemini(messages, onUpdate) {
        const apiKey = this.getApiKey('gemini');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:streamGenerateContent?alt=sse&key=${apiKey}`;

        // Convert to Gemini format
        const systemMsg = messages.find(m => m.role === 'system');
        const contents = messages.filter(m => m.role !== 'system').map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }]
        }));

        const body = {
            contents,
            generationConfig: {
                temperature: this.temperature,
                maxOutputTokens: this.maxTokens
            }
        };

        if (systemMsg) {
            body.systemInstruction = { parts: [{ text: systemMsg.content }] };
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: this.abortController.signal
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => 'Unknown error');
            throw new Error(`Gemini error ${response.status}: ${errorText}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data: ')) continue;
                try {
                    const data = JSON.parse(trimmed.slice(6));
                    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (text) {
                        fullText += text;
                        onUpdate(fullText);
                        yield { type: 'token', content: text };
                    }
                } catch { }
            }
        }
    }

    // ==========================================
    // Helpers
    // ==========================================

    _needsSearch(query) {
        const indicators = [
            'search', 'find', 'look up', 'google', 'what is the latest',
            'current', 'today', 'news', '2024', '2025', '2026',
            'who is', 'where is', 'how to', 'tutorial',
            'price of', 'weather', 'stock', 'score',
            'tell me about', 'explain', 'latest', 'recent', 'update', 'new'
        ];
        const lower = query.toLowerCase();
        return indicators.some(ind => lower.includes(ind));
    }

    async _autoLearn(query, response) {
        try {
            const sentences = response.split(/[.!?]+/).filter(s => s.trim().length > 20);
            const keyFacts = sentences
                .filter(s => {
                    const lower = s.toLowerCase();
                    return !lower.includes('i think') &&
                        !lower.includes('i believe') &&
                        !lower.includes('in my opinion') &&
                        s.trim().length > 30 &&
                        s.trim().length < 300;
                })
                .slice(0, 3);

            for (const fact of keyFacts) {
                await memory.learnFact({
                    content: fact.trim(),
                    category: this._categorize(query),
                    source: 'conversation',
                    confidence: 0.6
                });
            }
        } catch (e) {
            console.warn('Auto-learn failed:', e);
        }
    }

    _categorize(text) {
        const lower = text.toLowerCase();
        if (/code|program|function|api|debug|software|app/.test(lower)) return 'programming';
        if (/math|calcul|equat|number|statist/.test(lower)) return 'mathematics';
        if (/science|physics|chemistry|biology/.test(lower)) return 'science';
        if (/history|war|ancient|century/.test(lower)) return 'history';
        if (/business|market|finance|money|invest/.test(lower)) return 'business';
        if (/art|music|film|book|creative|write/.test(lower)) return 'creative';
        if (/health|medical|doctor|disease/.test(lower)) return 'health';
        if (/tech|computer|ai|machine learning|data/.test(lower)) return 'technology';
        return 'general';
    }
}

export const llm = new LLMEngine();
export default llm;
