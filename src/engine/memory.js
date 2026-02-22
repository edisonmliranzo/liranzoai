/**
 * LiranzoAI Memory System
 * Persistent local memory with auto-learning capabilities.
 * Stores conversation history, learned facts, user preferences,
 * and web-searched knowledge.
 */

const DB_NAME = 'LiranzoAI_Memory';
const DB_VERSION = 2;

class MemoryStore {
  constructor() {
    this.db = null;
    this.cache = new Map();
    this.facts = [];
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Conversations store
        if (!db.objectStoreNames.contains('conversations')) {
          const convStore = db.createObjectStore('conversations', { keyPath: 'id' });
          convStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
        
        // Messages store
        if (!db.objectStoreNames.contains('messages')) {
          const msgStore = db.createObjectStore('messages', { keyPath: 'id' });
          msgStore.createIndex('conversationId', 'conversationId', { unique: false });
          msgStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
        
        // Learned facts / knowledge base
        if (!db.objectStoreNames.contains('knowledge')) {
          const knStore = db.createObjectStore('knowledge', { keyPath: 'id' });
          knStore.createIndex('category', 'category', { unique: false });
          knStore.createIndex('timestamp', 'timestamp', { unique: false });
          knStore.createIndex('source', 'source', { unique: false });
        }
        
        // User preferences / personality adaptation
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'key' });
        }

        // Search cache
        if (!db.objectStoreNames.contains('searchCache')) {
          const searchStore = db.createObjectStore('searchCache', { keyPath: 'query' });
          searchStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
      
      request.onsuccess = (event) => {
        this.db = event.target.result;
        this.initialized = true;
        this._loadFactsToCache();
        resolve();
      };
      
      request.onerror = (event) => {
        console.error('IndexedDB error:', event.target.error);
        // Fallback to localStorage
        this.initialized = true;
        resolve();
      };
    });
  }

  async _loadFactsToCache() {
    try {
      const facts = await this._getAll('knowledge');
      this.facts = facts.sort((a, b) => b.timestamp - a.timestamp).slice(0, 200);
    } catch (e) {
      console.warn('Could not load facts cache:', e);
    }
  }

  // === Conversation Management ===
  
  async saveConversation(conv) {
    return this._put('conversations', conv);
  }

  async getConversation(id) {
    return this._get('conversations', id);
  }

  async getAllConversations() {
    const convs = await this._getAll('conversations');
    return convs.sort((a, b) => b.timestamp - a.timestamp);
  }

  async deleteConversation(id) {
    await this._delete('conversations', id);
    // Delete associated messages
    const messages = await this.getMessages(id);
    for (const msg of messages) {
      await this._delete('messages', msg.id);
    }
  }

  // === Message Management ===

  async saveMessage(msg) {
    return this._put('messages', msg);
  }

  async getMessages(conversationId) {
    return this._getAllByIndex('messages', 'conversationId', conversationId);
  }

  // === Knowledge / Learning ===

  async learnFact(fact) {
    const entry = {
      id: `fact_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      content: fact.content,
      category: fact.category || 'general',
      source: fact.source || 'conversation',
      confidence: fact.confidence || 0.8,
      timestamp: Date.now(),
      accessCount: 0
    };
    await this._put('knowledge', entry);
    this.facts.unshift(entry);
    if (this.facts.length > 200) this.facts.pop();
    return entry;
  }

  async getRelevantFacts(query, limit = 10) {
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2);
    
    const scored = this.facts.map(fact => {
      const content = fact.content.toLowerCase();
      let score = 0;
      
      for (const word of queryWords) {
        if (content.includes(word)) score += 1;
      }
      
      // Boost recent facts
      const ageHours = (Date.now() - fact.timestamp) / (1000 * 60 * 60);
      if (ageHours < 1) score += 0.5;
      else if (ageHours < 24) score += 0.3;
      
      // Boost high-confidence facts  
      score += fact.confidence * 0.2;
      
      return { ...fact, relevanceScore: score };
    });
    
    return scored
      .filter(f => f.relevanceScore > 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  async getKnowledgeCount() {
    return this.facts.length;
  }

  // === Search Cache ===

  async getCachedSearch(query) {
    try {
      const cached = await this._get('searchCache', query.toLowerCase().trim());
      if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) { // 30 min cache
        return cached.results;
      }
    } catch (e) {}
    return null;
  }

  async cacheSearch(query, results) {
    return this._put('searchCache', {
      query: query.toLowerCase().trim(),
      results,
      timestamp: Date.now()
    });
  }

  // === Preferences ===

  async setPreference(key, value) {
    return this._put('preferences', { key, value, timestamp: Date.now() });
  }

  async getPreference(key, defaultValue = null) {
    try {
      const pref = await this._get('preferences', key);
      return pref ? pref.value : defaultValue;
    } catch {
      return defaultValue;
    }
  }

  // === Internal DB Helpers ===

  _put(storeName, data) {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        // Fallback to localStorage
        const key = `${storeName}_${data.id || data.key || data.query}`;
        localStorage.setItem(key, JSON.stringify(data));
        resolve();
        return;
      }
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(data);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  _get(storeName, key) {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        const data = localStorage.getItem(`${storeName}_${key}`);
        resolve(data ? JSON.parse(data) : null);
        return;
      }
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  _getAll(storeName) {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve([]);
        return;
      }
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  _getAllByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve([]);
        return;
      }
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  _delete(storeName, key) {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        localStorage.removeItem(`${storeName}_${key}`);
        resolve();
        return;
      }
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

// Singleton
export const memory = new MemoryStore();
export default memory;
