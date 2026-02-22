/**
 * LiranzoAI File Handler
 * Handles file uploads, text extraction, and image previews.
 * Supports: text, code, JSON, CSV, images, PDFs (text layer)
 */

class FileHandler {
    constructor() {
        this.maxFileSize = 10 * 1024 * 1024; // 10MB
        this.supportedTypes = {
            text: ['.txt', '.md', '.csv', '.json', '.xml', '.yaml', '.yml', '.log', '.ini', '.cfg', '.env'],
            code: ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.c', '.cpp', '.h', '.cs', '.go', '.rs', '.rb', '.php', '.swift', '.kt', '.scala', '.r', '.sql', '.sh', '.bat', '.ps1', '.html', '.css', '.scss', '.less', '.vue', '.svelte'],
            image: ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico'],
            document: ['.pdf']
        };
    }

    /**
     * Get the icon for a file type
     */
    getFileIcon(filename) {
        const ext = this._getExtension(filename);
        if (this.supportedTypes.code.includes(ext)) return '💻';
        if (this.supportedTypes.image.includes(ext)) return '🖼️';
        if (this.supportedTypes.document.includes(ext)) return '📄';
        if (ext === '.csv') return '📊';
        if (ext === '.json') return '📋';
        return '📎';
    }

    /**
     * Check if file is supported
     */
    isSupported(filename) {
        const ext = this._getExtension(filename);
        return Object.values(this.supportedTypes).flat().includes(ext);
    }

    /**
     * Read a file and extract its content
     */
    async readFile(file) {
        if (file.size > this.maxFileSize) {
            throw new Error(`File too large (max ${this.maxFileSize / 1024 / 1024}MB)`);
        }

        const ext = this._getExtension(file.name);
        const type = this._getType(ext);

        const result = {
            name: file.name,
            size: file.size,
            type: type,
            extension: ext,
            icon: this.getFileIcon(file.name),
            content: null,
            preview: null,
            dataUrl: null
        };

        if (type === 'image') {
            result.dataUrl = await this._readAsDataURL(file);
            result.preview = result.dataUrl;
            result.content = `[Image: ${file.name}, ${this._formatSize(file.size)}]`;
        } else if (type === 'text' || type === 'code') {
            result.content = await this._readAsText(file);
            result.preview = result.content.substring(0, 500);
        } else if (type === 'document') {
            result.content = await this._readAsText(file).catch(() => `[Document: ${file.name}]`);
            result.preview = result.content.substring(0, 500);
        } else {
            result.content = `[File: ${file.name}, ${this._formatSize(file.size)}]`;
        }

        return result;
    }

    /**
     * Format file content for LLM context
     */
    formatForContext(fileData) {
        if (fileData.type === 'image') {
            return `[Attached image: ${fileData.name}]`;
        }

        const langMap = {
            '.js': 'javascript', '.ts': 'typescript', '.py': 'python',
            '.java': 'java', '.cpp': 'cpp', '.c': 'c', '.cs': 'csharp',
            '.go': 'go', '.rs': 'rust', '.rb': 'ruby', '.php': 'php',
            '.html': 'html', '.css': 'css', '.sql': 'sql', '.sh': 'bash',
            '.json': 'json', '.xml': 'xml', '.yaml': 'yaml', '.yml': 'yaml',
            '.md': 'markdown', '.csv': 'csv'
        };

        const lang = langMap[fileData.extension] || 'text';
        const truncated = fileData.content.length > 8000
            ? fileData.content.substring(0, 8000) + '\n... (truncated)'
            : fileData.content;

        return `\n--- File: ${fileData.name} ---\n\`\`\`${lang}\n${truncated}\n\`\`\`\n`;
    }

    _getExtension(filename) {
        const idx = filename.lastIndexOf('.');
        return idx >= 0 ? filename.substring(idx).toLowerCase() : '';
    }

    _getType(ext) {
        for (const [type, exts] of Object.entries(this.supportedTypes)) {
            if (exts.includes(ext)) return type;
        }
        return 'unknown';
    }

    _formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    _readAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    }

    _readAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }
}

export const fileHandler = new FileHandler();
export default fileHandler;
