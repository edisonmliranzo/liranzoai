import { defineConfig } from 'vite';

export default defineConfig({
    server: {
        host: true,
        proxy: {
            // Proxy all /ollama-api requests to the local Ollama instance
            // This avoids CORS issues when the browser tries to reach localhost:11434
            '/ollama-api': {
                target: 'http://localhost:11434',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/ollama-api/, ''),
                configure: (proxy) => {
                    proxy.on('error', () => {
                        // Silently handle connection errors (Ollama not running)
                    });
                }
            }
        }
    }
});
