/**
 * LiranzoAI — Main Application v2.0
 * Super Intelligent Agentic AI System
 * Features: Multi-agent, Web Search, Auto-Learning,
 *   File Upload, Voice Input, Image Generation,
 *   7 Providers, Light/Dark Theme
 */

import './style.css';
import memory from './engine/memory.js';
import { llm, AGENTS, PROVIDERS } from './engine/llm.js';
import parseMarkdown from './engine/markdown.js';
import voice from './engine/voice.js';
import fileHandler from './engine/files.js';
import imageGen from './engine/imagegen.js';
import { trackEvent } from './firebase.js';

// ============================================
// State
// ============================================
const state = {
  conversations: [],
  currentConversationId: null,
  messages: [],
  sidebarOpen: window.innerWidth > 768,
  settingsOpen: false,
  agentDropdownOpen: false,
  isGenerating: false,
  searchEnabled: false,
  learnEnabled: true,
  knowledgeCount: 0,
  providerOnline: false,
  theme: 'light',
  attachedFiles: [],
  isRecording: false
};

// ============================================
// Initialize
// ============================================
async function init() {
  await memory.init();
  await llm.init();

  state.conversations = await memory.getAllConversations();
  state.knowledgeCount = await memory.getKnowledgeCount();
  state.searchEnabled = await memory.getPreference('searchEnabled', false);
  state.learnEnabled = await memory.getPreference('learnEnabled', true);
  state.theme = await memory.getPreference('theme', 'light');

  applyTheme(state.theme);
  render();
  checkProviderStatus();
  setupVoice();
  setupDragDrop();

  setInterval(checkProviderStatus, 30000);

  window.addEventListener('resize', () => {
    if (window.innerWidth > 768 && !state.sidebarOpen) {
      state.sidebarOpen = true;
      updateSidebar();
    }
  });

  document.addEventListener('click', (e) => {
    if (state.agentDropdownOpen && !e.target.closest('.agent-selector')) {
      state.agentDropdownOpen = false;
      updateAgentDropdown();
    }
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  state.theme = theme;
}

async function toggleTheme() {
  const newTheme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(newTheme);
  await memory.setPreference('theme', newTheme);
  const btn = document.getElementById('themeBtn');
  if (btn) btn.innerHTML = `<span>${newTheme === 'dark' ? '🌙' : '☀️'}</span> ${newTheme === 'dark' ? 'Dark' : 'Light'}`;
}

async function checkProviderStatus() {
  state.providerOnline = await llm.checkStatus();
  updateStatusBadge();
}

function setupVoice() {
  voice.onResult = (result) => {
    const input = document.getElementById('chatInput');
    if (input) {
      if (result.isFinal) {
        input.value += result.final;
      }
    }
  };
  voice.onStart = () => {
    state.isRecording = true;
    const btn = document.getElementById('voiceBtn');
    if (btn) btn.classList.add('recording');
  };
  voice.onEnd = () => {
    state.isRecording = false;
    const btn = document.getElementById('voiceBtn');
    if (btn) btn.classList.remove('recording');
  };
  voice.onError = (err) => {
    state.isRecording = false;
    const btn = document.getElementById('voiceBtn');
    if (btn) btn.classList.remove('recording');
    if (err !== 'aborted') showToast(`Voice error: ${err}`, 'error');
  };
}

function setupDragDrop() {
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    const dz = document.getElementById('dropZone');
    if (dz) { dz.classList.add('visible', 'drag-over'); }
  });

  document.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget || e.relatedTarget === document.documentElement) {
      const dz = document.getElementById('dropZone');
      if (dz) dz.classList.remove('visible', 'drag-over');
    }
  });

  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    const dz = document.getElementById('dropZone');
    if (dz) dz.classList.remove('visible', 'drag-over');
    if (e.dataTransfer?.files) {
      await handleFileUpload(e.dataTransfer.files);
    }
  });
}

// ============================================
// Render
// ============================================
function render() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="aurora-bg">
      <div class="aurora-orb"></div>
      <div class="aurora-orb"></div>
      <div class="aurora-orb"></div>
    </div>

    <div class="sidebar-overlay ${state.sidebarOpen && window.innerWidth <= 768 ? 'visible' : ''}"
         id="sidebarOverlay"></div>

    <aside class="sidebar ${state.sidebarOpen ? '' : 'collapsed'}" id="sidebar">
      <div class="sidebar-header">
        <div class="sidebar-logo">AI</div>
        <div>
          <div class="sidebar-title">LiranzoAI</div>
          <div class="sidebar-subtitle">Agentic Intelligence</div>
        </div>
      </div>
      <button class="new-chat-btn" id="newChatBtn"><span>✨</span> New Chat</button>
      <div class="sidebar-section-title">Chat History</div>
      <div class="chat-history" id="chatHistory">${renderChatHistory()}</div>
      <div class="sidebar-footer">
        <div class="sidebar-footer-row">
          <button class="settings-btn" id="settingsBtn"><span>⚙️</span> Settings</button>
          <button class="theme-btn" id="themeBtn">
            <span>${state.theme === 'dark' ? '🌙' : '☀️'}</span> ${state.theme === 'dark' ? 'Dark' : 'Light'}
          </button>
        </div>
      </div>
    </aside>

    <main class="main-content">
      <div class="top-bar">
        <button class="menu-toggle" id="menuToggle">☰</button>
        <div class="agent-selector ${state.agentDropdownOpen ? 'open' : ''}" id="agentSelector">
          <span class="agent-dot"></span>
          <span class="agent-name">${llm.currentAgent.name}</span>
          <span class="agent-dropdown-arrow">▼</span>
          <div class="agent-dropdown ${state.agentDropdownOpen ? 'visible' : ''}" id="agentDropdown">
            ${Object.values(AGENTS).map(ag => `
              <div class="agent-option ${ag.id === llm.currentAgent.id ? 'selected' : ''}"
                   data-agent="${ag.id}">
                <div class="agent-option-icon" style="background:${ag.color}18;color:${ag.color}">${ag.icon}</div>
                <div class="agent-option-info">
                  <div class="agent-option-name">${ag.name}</div>
                  <div class="agent-option-desc">${ag.description}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="top-bar-right">
          <div class="memory-badge" title="Learned facts"><span>🧠</span> ${state.knowledgeCount} facts</div>
          <div class="status-badge ${state.providerOnline ? 'online' : 'offline'}">
            <span class="status-dot"></span>
            ${state.providerOnline ? PROVIDERS[llm.provider]?.name || llm.provider : 'Offline'}
          </div>
        </div>
      </div>

      <div class="chat-area" id="chatArea">
        ${state.messages.length === 0 ? renderWelcome() : renderMessages()}
      </div>

      <div class="input-area">
        <div class="drop-zone" id="dropZone">📁 Drop files here to attach</div>
        ${state.attachedFiles.length > 0 ? renderAttachedFiles() : ''}
        <div class="input-features">
          <button class="feature-toggle ${state.searchEnabled ? 'active' : ''}" id="toggleSearch">🔍 Web Search</button>
          <button class="feature-toggle ${state.learnEnabled ? 'active' : ''}" id="toggleLearn">🧠 Auto-Learn</button>
          <button class="feature-toggle" id="toggleImageGen">🖼️ Image Gen</button>
          <button class="feature-toggle" id="toggleFileUpload">📁 Upload File</button>
        </div>
        <div class="input-wrapper">
          <textarea id="chatInput" placeholder="Ask LiranzoAI anything... (try /image, /draw)" rows="1" autocomplete="off"></textarea>
          <div class="input-actions">
            ${voice.isSupported ? `<button class="input-action-btn ${state.isRecording ? 'recording' : ''}" id="voiceBtn" title="Voice input">🎤</button>` : ''}
            <button class="send-btn ${state.isGenerating ? 'stop-btn' : ''}" id="sendBtn">
              ${state.isGenerating ? '⏹' : '➤'}
            </button>
          </div>
        </div>
        <div class="input-footer">
          LiranzoAI v2.0 · ${llm.currentAgent.name} · ${PROVIDERS[llm.provider]?.name || llm.provider} / ${llm.model}
        </div>
      </div>
    </main>

    <div class="modal-overlay ${state.settingsOpen ? 'visible' : ''}" id="settingsOverlay">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">⚙️ Settings</div>
          <button class="modal-close" id="closeSettings">✕</button>
        </div>
        <div class="modal-body">${renderSettings()}</div>
      </div>
    </div>

    <div class="toast-container" id="toastContainer"></div>
    <input type="file" id="hiddenFileInput" multiple style="display:none" />
  `;

  attachEventListeners();
  scrollToBottom();
}

function renderChatHistory() {
  if (state.conversations.length === 0) {
    return '<div style="padding:20px;font-size:13px;color:var(--text-muted);text-align:center">No conversations yet</div>';
  }
  return state.conversations.map(conv => `
    <div class="chat-item ${conv.id === state.currentConversationId ? 'active' : ''}"
         data-conv-id="${conv.id}">
      <div class="chat-item-icon">${conv.agentIcon || '💬'}</div>
      <div class="chat-item-text">
        <div class="chat-item-title">${esc(conv.title || 'New Chat')}</div>
        <div class="chat-item-time">${formatTime(conv.timestamp)}</div>
      </div>
      <button class="chat-item-delete" data-delete-id="${conv.id}" title="Delete">🗑</button>
    </div>
  `).join('');
}

function renderWelcome() {
  return `
    <div class="welcome-screen">
      <div class="welcome-logo">AI</div>
      <h1 class="welcome-title">Welcome to LiranzoAI</h1>
      <p class="welcome-subtitle">
        Your super-intelligent AI assistant running on any device.
        Web search, auto-learning, voice input, file analysis, image generation, and 6 specialized agents.
      </p>
      <div class="quick-actions">
        <div class="quick-action" data-prompt="Search the web for the latest AI breakthroughs in 2026">
          <div class="quick-action-icon">🔍</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Web Search</div>
            <div class="quick-action-desc">Search latest AI breakthroughs</div>
          </div>
        </div>
        <div class="quick-action" data-prompt="Write a Python FastAPI app with JWT auth, CRUD endpoints, and SQLModel database">
          <div class="quick-action-icon">💻</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Code Generation</div>
            <div class="quick-action-desc">Build a full REST API</div>
          </div>
        </div>
        <div class="quick-action" data-prompt="/image A futuristic city at sunset with flying cars and neon lights, cyberpunk style">
          <div class="quick-action-icon">🖼️</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Image Generation</div>
            <div class="quick-action-desc">Create a cyberpunk cityscape</div>
          </div>
        </div>
        <div class="quick-action" data-prompt="Analyze: PostgreSQL vs MongoDB vs Redis vs DynamoDB. Compare performance, scalability, use cases, pricing.">
          <div class="quick-action-icon">📊</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Deep Analysis</div>
            <div class="quick-action-desc">Compare databases in detail</div>
          </div>
        </div>
        <div class="quick-action" data-prompt="Write a creative short story about an AI that discovers emotions through music">
          <div class="quick-action-icon">🎨</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Creative Writing</div>
            <div class="quick-action-desc">AI discovers emotions story</div>
          </div>
        </div>
        <div class="quick-action" data-prompt="Explain quantum computing step by step, from qubits to quantum supremacy, with examples">
          <div class="quick-action-icon">🔬</div>
          <div class="quick-action-text">
            <div class="quick-action-title">Research & Learn</div>
            <div class="quick-action-desc">Quantum computing explained</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMessages() {
  return state.messages.map(msg => {
    if (msg.role === 'user') {
      let attachments = '';
      if (msg.attachments?.length > 0) {
        attachments = `<div class="message-attachments">
          ${msg.attachments.map(a => `
            <span class="attachment-chip">
              <span class="att-icon">${a.icon}</span>
              <span class="att-name">${esc(a.name)}</span>
            </span>
          `).join('')}
        </div>`;
      }
      return `
        <div class="message user">
          <div class="message-avatar">U</div>
          <div class="message-content">
            <div class="message-bubble">${attachments}${esc(msg.displayContent || msg.content)}</div>
          </div>
        </div>
      `;
    } else if (msg.role === 'assistant') {
      let extra = '';
      if (msg.searchResults) extra += renderSearchResults(msg.searchResults);
      if (msg.generatedImage) extra += renderGeneratedImage(msg.generatedImage);
      return `
        <div class="message assistant">
          <div class="message-avatar">${msg.agentIcon || llm.currentAgent.icon}</div>
          <div class="message-content">
            ${extra}
            <div class="message-bubble">${parseMarkdown(msg.content)}</div>
          </div>
        </div>
      `;
    }
    return '';
  }).join('') + (state.isGenerating ? `
    <div class="message assistant" id="streamingMessage">
      <div class="message-avatar">${llm.currentAgent.icon}</div>
      <div class="message-content">
        <div id="streamSearchResults"></div>
        <div id="streamImageGen"></div>
        <div class="message-bubble" id="streamBubble">
          <div class="thinking-indicator">
            <div class="thinking-dots"><span></span><span></span><span></span></div>
            <div class="thinking-text">Thinking...</div>
          </div>
        </div>
      </div>
    </div>
  ` : '');
}

function renderSearchResults(results) {
  if (!results?.length) return '';
  return `
    <div class="search-results">
      <div class="search-results-header"><span>🔍</span> Web Search Results</div>
      ${results.map(r => `
        <div class="search-result-item">
          <div class="search-result-title"><a href="${r.url}" target="_blank" rel="noopener">${esc(r.title)}</a></div>
          <div class="search-result-snippet">${esc(r.snippet?.substring(0, 200) || '')}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderGeneratedImage(img) {
  if (!img) return '';
  return `
    <div class="generated-image-container">
      <img src="${img.url}" alt="${esc(img.prompt)}" loading="lazy" />
      <div class="generated-image-label">
        <span>🖼️</span> Generated: "${esc(img.prompt.substring(0, 80))}"
      </div>
    </div>
  `;
}

function renderAttachedFiles() {
  return `
    <div class="attached-files" id="attachedFiles">
      ${state.attachedFiles.map((f, i) => `
        <div class="attached-file">
          <span>${f.icon}</span>
          <span>${esc(f.name)}</span>
          <button class="attached-file-remove" data-file-idx="${i}">✕</button>
        </div>
      `).join('')}
    </div>
  `;
}

function renderOllamaModelCards() {
  const status = llm.ollamaStatus;
  if (!status.online || status.models.length === 0) {
    return `
      <div class="ollama-status-card offline">
        <div class="ollama-status-icon">🦙</div>
        <div class="ollama-status-info">
          <div class="ollama-status-title">Ollama Not Detected</div>
          <div class="ollama-status-desc">
            Make sure Ollama is running locally.<br>
            <a href="https://ollama.com" target="_blank" rel="noopener">Download Ollama →</a>
          </div>
        </div>
      </div>`;
  }

  const modelCards = status.models.map(m => {
    const isSelected = m.name === llm.model;
    return `
      <div class="ollama-model-card ${isSelected ? 'selected' : ''}" data-ollama-model="${m.name}">
        <div class="ollama-model-header">
          <div class="ollama-model-name">${esc(m.name)}</div>
          ${isSelected ? '<span class="ollama-model-active">● Active</span>' : ''}
        </div>
        <div class="ollama-model-meta">
          <span class="ollama-model-tag">${m.sizeFormatted}</span>
          ${m.paramSize ? `<span class="ollama-model-tag">${m.paramSize}</span>` : ''}
          ${m.quantization ? `<span class="ollama-model-tag">${m.quantization}</span>` : ''}
          ${m.family !== 'unknown' ? `<span class="ollama-model-tag">${m.family}</span>` : ''}
        </div>
      </div>`;
  }).join('');

  return `
    <div class="ollama-status-card online">
      <div class="ollama-status-icon">🦙</div>
      <div class="ollama-status-info">
        <div class="ollama-status-title">Ollama Detected — Online</div>
        <div class="ollama-status-desc">
          ${status.version ? `Version ${status.version} · ` : ''}${status.models.length} model${status.models.length !== 1 ? 's' : ''} installed
          <span style="margin-left:6px;cursor:pointer;opacity:0.7" id="ollamaRefreshBtn" title="Refresh models">🔄</span>
        </div>
      </div>
    </div>
    <div class="ollama-model-grid" id="ollamaModelGrid">
      ${modelCards}
    </div>
  `;
}

function renderSettings() {
  const providerOptions = Object.values(PROVIDERS).map(p => {
    let label = `${p.icon} ${p.name} — ${p.description}`;
    if (p.id === 'ollama' && llm.ollamaStatus.online) {
      label = `${p.icon} ${p.name} — ✅ ${llm.ollamaStatus.models.length} models installed`;
    }
    return `<option value="${p.id}" ${llm.provider === p.id ? 'selected' : ''}>${label}</option>`;
  }).join('');

  const providerSections = Object.values(PROVIDERS).filter(p => p.id !== 'ollama').map(p => {
    if (p.id === 'custom') {
      return `
        <div class="setting-group provider-section" id="section_custom" style="display:${llm.provider === 'custom' ? 'block' : 'none'}">
          <div class="setting-label">🌐 API Base URL</div>
          <input type="text" class="setting-input" id="settingCustomUrl" value="${llm.customBaseUrl}" placeholder="https://api.example.com/v1" />
          <div class="setting-label" style="margin-top:12px">🔑 API Key</div>
          <input type="password" class="setting-input" id="settingKey_custom" value="${llm.getApiKey('custom')}" placeholder="Your API key" />
          <div class="setting-label" style="margin-top:12px">📦 Model Name</div>
          <input type="text" class="setting-input" id="settingCustomModel" value="${llm.customModel}" placeholder="model-name" />
        </div>
      `;
    }
    return `
      <div class="setting-group provider-section" id="section_${p.id}" style="display:${llm.provider === p.id ? 'block' : 'none'}">
        <div class="setting-label">🔑 ${p.name} API Key</div>
        <div class="setting-description">${p.signupUrl ? `Get your key at <a href="${p.signupUrl}" target="_blank">${p.signupUrl.replace('https://', '')}</a>` : `Enter your ${p.name} API key`}</div>
        <input type="password" class="setting-input" id="settingKey_${p.id}" value="${llm.getApiKey(p.id)}" placeholder="${p.keyPlaceholder || 'API key...'}" />
      </div>
    `;
  }).join('');

  return `
    <div class="setting-group">
      <div class="setting-label">🔌 AI Provider</div>
      <div class="setting-description">Choose your AI backend. Ollama runs locally on CPU. Groq and Gemini have free tiers.</div>
      <select class="setting-select" id="settingProvider">${providerOptions}</select>
    </div>

    <div class="setting-group provider-section" id="section_ollama" style="display:${llm.provider === 'ollama' ? 'block' : 'none'}">
      <div class="setting-label">🌐 Ollama URL</div>
      <div class="setting-description">Local Ollama instance (default: http://localhost:11434)</div>
      <input type="text" class="setting-input" id="settingOllamaUrl" value="${llm.ollamaUrl}" placeholder="http://localhost:11434" />
      <div style="margin-top:16px" id="ollamaDetectionPanel">
        ${renderOllamaModelCards()}
      </div>
    </div>

    ${providerSections}

    <div class="setting-group">
      <div class="setting-label">📦 Model</div>
      <select class="setting-select" id="settingModel">
        <option value="${llm.model}" selected>${llm.model}</option>
      </select>
    </div>

    <div class="setting-group">
      <div class="setting-label">🌡️ Temperature: <span id="tempValue">${llm.temperature}</span></div>
      <div class="setting-description">Lower = more focused. Higher = more creative.</div>
      <input type="range" min="0" max="2" step="0.1" value="${llm.temperature}" id="settingTemp" style="width:100%;accent-color:#6366f1" />
    </div>

    <div class="setting-group">
      <div class="setting-label">📏 Max Tokens</div>
      <input type="number" class="setting-input" id="settingMaxTokens" value="${llm.maxTokens}" min="256" max="32768" />
    </div>

    <div class="setting-group">
      <div class="setting-toggle-row">
        <div>
          <div class="setting-label" style="margin-bottom:0">🔍 Auto Web Search</div>
          <div class="setting-description" style="margin-bottom:0">Automatically search when queries need current info</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="settingAutoSearch" ${state.searchEnabled ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-toggle-row">
        <div>
          <div class="setting-label" style="margin-bottom:0">🧠 Auto Learning</div>
          <div class="setting-description" style="margin-bottom:0">Remember facts from conversations and searches</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="settingAutoLearn" ${state.learnEnabled ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <button class="save-settings-btn" id="saveSettingsBtn">💾 Save Settings</button>
  `;
}

// ============================================
// Event Listeners
// ============================================
function attachEventListeners() {
  q('menuToggle')?.addEventListener('click', () => {
    state.sidebarOpen = !state.sidebarOpen;
    updateSidebar();
  });

  q('sidebarOverlay')?.addEventListener('click', () => {
    state.sidebarOpen = false;
    updateSidebar();
  });

  q('newChatBtn')?.addEventListener('click', newChat);

  q('settingsBtn')?.addEventListener('click', async () => {
    state.settingsOpen = true;
    updateSettingsModal();
    await loadModelsForProvider(llm.provider);
    attachOllamaCardListeners();
  });

  q('closeSettings')?.addEventListener('click', () => {
    state.settingsOpen = false;
    updateSettingsModal();
  });

  q('settingsOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'settingsOverlay') {
      state.settingsOpen = false;
      updateSettingsModal();
    }
  });

  q('saveSettingsBtn')?.addEventListener('click', saveSettings);

  q('settingProvider')?.addEventListener('change', async (e) => {
    document.querySelectorAll('.provider-section').forEach(el => el.style.display = 'none');
    const section = document.getElementById(`section_${e.target.value}`);
    if (section) section.style.display = 'block';

    // If Ollama is selected, re-detect and render model cards
    if (e.target.value === 'ollama') {
      await refreshOllamaPanel();
    }
    loadModelsForProvider(e.target.value);
  });

  q('settingTemp')?.addEventListener('input', (e) => {
    const v = document.getElementById('tempValue');
    if (v) v.textContent = e.target.value;
  });

  q('agentSelector')?.addEventListener('click', (e) => {
    if (e.target.closest('.agent-option')) return;
    state.agentDropdownOpen = !state.agentDropdownOpen;
    updateAgentDropdown();
  });

  document.querySelectorAll('.agent-option').forEach(opt => {
    opt.addEventListener('click', () => {
      llm.setAgent(opt.dataset.agent);
      state.agentDropdownOpen = false;
      updateAgentSelector();
      trackEvent('agent_switch', { agent: llm.currentAgent.id });
      showToast(`Switched to ${llm.currentAgent.name}`, 'info');
    });
  });

  q('toggleSearch')?.addEventListener('click', () => {
    state.searchEnabled = !state.searchEnabled;
    memory.setPreference('searchEnabled', state.searchEnabled);
    q('toggleSearch').classList.toggle('active', state.searchEnabled);
  });

  q('toggleLearn')?.addEventListener('click', () => {
    state.learnEnabled = !state.learnEnabled;
    memory.setPreference('learnEnabled', state.learnEnabled);
    q('toggleLearn').classList.toggle('active', state.learnEnabled);
  });

  q('toggleImageGen')?.addEventListener('click', () => {
    const input = q('chatInput');
    if (input) {
      input.value = '/image ';
      input.focus();
    }
  });

  q('toggleFileUpload')?.addEventListener('click', () => {
    q('hiddenFileInput')?.click();
  });

  q('hiddenFileInput')?.addEventListener('change', async (e) => {
    if (e.target.files) {
      await handleFileUpload(e.target.files);
      e.target.value = '';
    }
  });

  q('themeBtn')?.addEventListener('click', toggleTheme);

  q('voiceBtn')?.addEventListener('click', () => {
    if (state.isRecording) {
      voice.stop();
    } else {
      voice.start();
    }
  });

  const input = q('chatInput');
  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });
    input.focus();
  }

  q('sendBtn')?.addEventListener('click', () => {
    if (state.isGenerating) {
      llm.stop();
      state.isGenerating = false;
      updateSendButton();
    } else {
      handleSend();
    }
  });

  attachHistoryListeners();
  attachQuickActionListeners();
  attachFileRemoveListeners();
}

function attachHistoryListeners() {
  document.querySelectorAll('.chat-item[data-conv-id]').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.chat-item-delete')) return;
      loadConversation(item.dataset.convId);
    });
  });
  document.querySelectorAll('.chat-item-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteConversation(btn.dataset.deleteId);
    });
  });
}

function attachQuickActionListeners() {
  document.querySelectorAll('.quick-action').forEach(action => {
    action.addEventListener('click', () => {
      const prompt = action.dataset.prompt;
      if (prompt) {
        q('chatInput').value = prompt;
        handleSend();
      }
    });
  });
}

function attachFileRemoveListeners() {
  document.querySelectorAll('.attached-file-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.fileIdx);
      state.attachedFiles.splice(idx, 1);
      updateAttachedFiles();
    });
  });
}

// ============================================
// File Upload
// ============================================
async function handleFileUpload(files) {
  for (const file of files) {
    try {
      const fileData = await fileHandler.readFile(file);
      state.attachedFiles.push(fileData);
      showToast(`Attached: ${file.name}`, 'success');
    } catch (err) {
      showToast(`Failed: ${err.message}`, 'error');
    }
  }
  updateAttachedFiles();
}

function updateAttachedFiles() {
  // Remove old
  document.getElementById('attachedFiles')?.remove();
  // Add new if files exist
  if (state.attachedFiles.length > 0) {
    const dz = document.getElementById('dropZone');
    if (dz) {
      dz.insertAdjacentHTML('afterend', renderAttachedFiles());
      attachFileRemoveListeners();
    }
  }
}

// ============================================
// Actions
// ============================================
async function handleSend() {
  const input = q('chatInput');
  const text = input.value.trim();
  if (!text || state.isGenerating) return;

  input.value = '';
  input.style.height = 'auto';

  // Check for image generation request
  const isImageReq = imageGen.isImageRequest(text);

  // Create conversation if none
  if (!state.currentConversationId) {
    const convId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    state.currentConversationId = convId;
    const conv = {
      id: convId,
      title: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
      agentIcon: llm.currentAgent.icon,
      agentId: llm.currentAgent.id,
      timestamp: Date.now()
    };
    await memory.saveConversation(conv);
    state.conversations.unshift(conv);
    updateChatHistory();
    trackEvent('new_conversation', { agent: llm.currentAgent.id });
  }

  // Build content with file contexts
  let fullContent = text;
  let fileContexts = [];
  const currentAttachments = [...state.attachedFiles];

  if (currentAttachments.length > 0) {
    for (const f of currentAttachments) {
      fileContexts.push(fileHandler.formatForContext(f));
    }
    fullContent = text + '\n\n' + fileContexts.join('\n');
    state.attachedFiles = [];
    updateAttachedFiles();
  }

  // Add user message
  const userMsg = {
    id: `msg_${Date.now()}_user`,
    conversationId: state.currentConversationId,
    role: 'user',
    content: fullContent,
    displayContent: text,
    attachments: currentAttachments.map(f => ({ name: f.name, icon: f.icon })),
    timestamp: Date.now()
  };
  state.messages.push(userMsg);
  await memory.saveMessage(userMsg);

  state.isGenerating = true;
  renderChatArea();
  scrollToBottom();

  // Handle image generation
  if (isImageReq) {
    await handleImageGeneration(text);
    return;
  }

  // Build API messages (limited context window)
  const apiMessages = state.messages
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .slice(-20)
    .map(m => ({ role: m.role, content: m.content }));

  let fullResponse = '';
  let searchResults = null;
  const streamBubble = q('streamBubble');
  const streamSearchDiv = q('streamSearchResults');

  try {
    for await (const chunk of llm.chat(apiMessages, {
      searchEnabled: state.searchEnabled,
      learnEnabled: state.learnEnabled,
      agent: llm.currentAgent,
      fileContexts: fileContexts
    })) {
      if (chunk.type === 'search') {
        searchResults = chunk.results;
        if (streamSearchDiv) streamSearchDiv.innerHTML = renderSearchResults(searchResults);
      } else if (chunk.type === 'token') {
        fullResponse += chunk.content;
        if (streamBubble) streamBubble.innerHTML = parseMarkdown(fullResponse);
        scrollToBottom();
      } else if (chunk.type === 'error') {
        showToast(`Error: ${chunk.error}`, 'error');
        fullResponse = `⚠️ **Error:** ${chunk.error}\n\nPlease check your provider settings and try again. Go to **Settings** ⚙️ to configure your API key.`;
        if (streamBubble) streamBubble.innerHTML = parseMarkdown(fullResponse);
      } else if (chunk.type === 'stopped') {
        showToast('Generation stopped', 'info');
      }
    }
  } catch (e) {
    showToast(`Error: ${e.message}`, 'error');
    fullResponse = `⚠️ **Error:** ${e.message}\n\nConfigure your AI provider in **Settings** ⚙️`;
  }

  if (fullResponse) {
    const assistantMsg = {
      id: `msg_${Date.now()}_assistant`,
      conversationId: state.currentConversationId,
      role: 'assistant',
      content: fullResponse,
      agentIcon: llm.currentAgent.icon,
      searchResults,
      timestamp: Date.now()
    };
    state.messages.push(assistantMsg);
    await memory.saveMessage(assistantMsg);
  }

  finishGeneration();
}

async function handleImageGeneration(text) {
  const prompt = imageGen.extractPrompt(text);
  const streamBubble = q('streamBubble');
  const streamImageDiv = q('streamImageGen');

  if (streamBubble) {
    streamBubble.innerHTML = `
      <div class="image-generating">
        <div class="image-generating-spinner"></div>
        <div class="image-generating-text">Generating image: "${esc(prompt.substring(0, 60))}"...</div>
      </div>
    `;
  }

  try {
    const result = await imageGen.generate(prompt);

    const assistantMsg = {
      id: `msg_${Date.now()}_assistant`,
      conversationId: state.currentConversationId,
      role: 'assistant',
      content: `Here's your generated image for: **"${prompt}"**\n\nModel: ${result.model} · Size: ${result.width}×${result.height} · Seed: ${result.seed}`,
      agentIcon: '🖼️',
      generatedImage: result,
      timestamp: Date.now()
    };
    state.messages.push(assistantMsg);
    await memory.saveMessage(assistantMsg);

    trackEvent('image_generated', { prompt: prompt.substring(0, 50) });
    showToast('Image generated!', 'success');
  } catch (e) {
    const err = `⚠️ Image generation failed: ${e.message}`;
    const assistantMsg = {
      id: `msg_${Date.now()}_assistant`,
      conversationId: state.currentConversationId,
      role: 'assistant',
      content: err,
      agentIcon: '🖼️',
      timestamp: Date.now()
    };
    state.messages.push(assistantMsg);
    await memory.saveMessage(assistantMsg);
    showToast('Image generation failed', 'error');
  }

  finishGeneration();
}

async function finishGeneration() {
  state.isGenerating = false;
  state.knowledgeCount = await memory.getKnowledgeCount();

  const conv = state.conversations.find(c => c.id === state.currentConversationId);
  if (conv) {
    conv.timestamp = Date.now();
    await memory.saveConversation(conv);
  }

  renderChatArea();
  updateSendButton();
  updateChatHistory();
  updateMemoryBadge();
  scrollToBottom();
  q('chatInput')?.focus();
}

async function newChat() {
  state.currentConversationId = null;
  state.messages = [];
  state.attachedFiles = [];
  renderChatArea();
  updateChatHistory();
  updateAttachedFiles();
  q('chatInput')?.focus();
  if (window.innerWidth <= 768) { state.sidebarOpen = false; updateSidebar(); }
}

async function loadConversation(convId) {
  state.currentConversationId = convId;
  const messages = await memory.getMessages(convId);
  state.messages = messages.sort((a, b) => a.timestamp - b.timestamp);
  renderChatArea();
  updateChatHistory();
  scrollToBottom();
  if (window.innerWidth <= 768) { state.sidebarOpen = false; updateSidebar(); }
}

async function deleteConversation(convId) {
  await memory.deleteConversation(convId);
  state.conversations = state.conversations.filter(c => c.id !== convId);
  if (state.currentConversationId === convId) {
    state.currentConversationId = null;
    state.messages = [];
    renderChatArea();
  }
  updateChatHistory();
  showToast('Conversation deleted', 'success');
}

async function saveSettings() {
  const provider = q('settingProvider').value;
  llm.provider = provider;
  llm.ollamaUrl = q('settingOllamaUrl')?.value || 'http://localhost:11434';
  llm.customBaseUrl = q('settingCustomUrl')?.value || '';
  llm.customModel = q('settingCustomModel')?.value || '';
  llm.model = q('settingModel').value;
  llm.temperature = parseFloat(q('settingTemp').value);
  llm.maxTokens = parseInt(q('settingMaxTokens').value);

  // Save all API keys
  for (const pid of Object.keys(PROVIDERS)) {
    const input = document.getElementById(`settingKey_${pid}`);
    if (input) llm.setApiKey(pid, input.value);
  }

  state.searchEnabled = q('settingAutoSearch').checked;
  state.learnEnabled = q('settingAutoLearn').checked;

  await llm.saveSettings();
  await memory.setPreference('searchEnabled', state.searchEnabled);
  await memory.setPreference('learnEnabled', state.learnEnabled);

  state.settingsOpen = false;
  checkProviderStatus();
  render();
  showToast('Settings saved!', 'success');
}

async function loadModelsForProvider(provider) {
  const models = await llm.getAvailableModels(provider);

  const select = q('settingModel');
  if (select) {
    if (provider === 'ollama' && llm.ollamaStatus.online && llm.ollamaStatus.models.length > 0) {
      // Rich model options with size info for Ollama
      select.innerHTML = llm.ollamaStatus.models.map(m =>
        `<option value="${m.name}" ${m.name === llm.model ? 'selected' : ''}>${m.name} (${m.sizeFormatted}${m.paramSize ? ' · ' + m.paramSize : ''})</option>`
      ).join('');
    } else if (models.length > 0) {
      select.innerHTML = models.map(m =>
        `<option value="${m}" ${m === llm.model ? 'selected' : ''}>${m}</option>`
      ).join('');
    } else {
      select.innerHTML = '<option value="">No models available</option>';
    }
  }
}

async function refreshOllamaPanel() {
  const panel = document.getElementById('ollamaDetectionPanel');
  if (panel) {
    panel.innerHTML = '<div style="padding:12px;text-align:center;color:var(--text-muted)">Scanning for Ollama...</div>';
  }

  const ollamaUrlInput = q('settingOllamaUrl');
  const url = ollamaUrlInput?.value || llm.ollamaUrl;
  await llm.detectOllama(url);

  if (panel) {
    panel.innerHTML = renderOllamaModelCards();
    attachOllamaCardListeners();
  }
}

function attachOllamaCardListeners() {
  // Click to select a model
  document.querySelectorAll('.ollama-model-card[data-ollama-model]').forEach(card => {
    card.addEventListener('click', () => {
      const modelName = card.dataset.ollamaModel;
      // Update the model select dropdown
      const select = q('settingModel');
      if (select) {
        for (const opt of select.options) {
          if (opt.value === modelName) { opt.selected = true; break; }
        }
      }
      // Visual update
      document.querySelectorAll('.ollama-model-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      document.querySelectorAll('.ollama-model-active').forEach(el => el.remove());
      const header = card.querySelector('.ollama-model-header');
      if (header) header.insertAdjacentHTML('beforeend', '<span class="ollama-model-active">● Active</span>');
      showToast(`Selected: ${modelName}`, 'info');
    });
  });

  // Refresh button
  q('ollamaRefreshBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    await refreshOllamaPanel();
    await loadModelsForProvider('ollama');
    showToast('Models refreshed!', 'success');
  });
}

// ============================================
// Partial UI Updates
// ============================================
function updateSidebar() {
  q('sidebar')?.classList.toggle('collapsed', !state.sidebarOpen);
  q('sidebarOverlay')?.classList.toggle('visible', state.sidebarOpen && window.innerWidth <= 768);
}

function updateChatHistory() {
  const el = q('chatHistory');
  if (el) el.innerHTML = renderChatHistory();
  attachHistoryListeners();
}

function renderChatArea() {
  const el = q('chatArea');
  if (el) {
    el.innerHTML = state.messages.length === 0 ? renderWelcome() : renderMessages();
    attachQuickActionListeners();
  }
}

function updateAgentDropdown() {
  q('agentDropdown')?.classList.toggle('visible', state.agentDropdownOpen);
  q('agentSelector')?.classList.toggle('open', state.agentDropdownOpen);
}

function updateAgentSelector() {
  const nameEl = document.querySelector('.agent-name');
  if (nameEl) nameEl.textContent = llm.currentAgent.name;
  state.agentDropdownOpen = false;
  updateAgentDropdown();
  document.querySelectorAll('.agent-option').forEach(opt => {
    opt.classList.toggle('selected', opt.dataset.agent === llm.currentAgent.id);
  });
  const footer = document.querySelector('.input-footer');
  if (footer) footer.textContent = `LiranzoAI v2.0 · ${llm.currentAgent.name} · ${PROVIDERS[llm.provider]?.name || llm.provider} / ${llm.model}`;
}

function updateSendButton() {
  const btn = q('sendBtn');
  if (btn) {
    btn.innerHTML = state.isGenerating ? '⏹' : '➤';
    btn.classList.toggle('stop-btn', state.isGenerating);
  }
}

function updateStatusBadge() {
  const badge = document.querySelector('.status-badge');
  if (badge) {
    badge.className = `status-badge ${state.providerOnline ? 'online' : 'offline'}`;
    badge.innerHTML = `<span class="status-dot"></span>${state.providerOnline ? (PROVIDERS[llm.provider]?.name || llm.provider) : 'Offline'}`;
  }
}

function updateSettingsModal() {
  q('settingsOverlay')?.classList.toggle('visible', state.settingsOpen);
}

function updateMemoryBadge() {
  const badge = document.querySelector('.memory-badge');
  if (badge) badge.innerHTML = `<span>🧠</span> ${state.knowledgeCount} facts`;
}

function scrollToBottom() {
  const ca = q('chatArea');
  if (ca) requestAnimationFrame(() => { ca.scrollTop = ca.scrollHeight; });
}

// ============================================
// Utilities
// ============================================
function q(id) { return document.getElementById(id); }

function esc(text) {
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function formatTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  return new Date(ts).toLocaleDateString();
}

function showToast(message, type = 'info') {
  const container = q('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span> ${esc(message)}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s var(--ease-out) forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ============================================
// Boot
// ============================================
init();
