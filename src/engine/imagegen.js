/**
 * LiranzoAI Image Generation Engine
 * Uses free Pollinations.ai API — no API key required.
 */

class ImageGenerator {
    constructor() {
        this.baseUrl = 'https://image.pollinations.ai/prompt';
        this.isGenerating = false;
    }

    /**
     * Generate an image from a text prompt.
     * Returns: { url, prompt, width, height }
     */
    async generate(prompt, options = {}) {
        const {
            width = 768,
            height = 512,
            seed = Math.floor(Math.random() * 999999),
            model = 'flux',
            enhance = true
        } = options;

        this.isGenerating = true;

        try {
            // Enhance prompt for better results
            const enhancedPrompt = enhance
                ? `${prompt}, high quality, detailed, professional`
                : prompt;

            const encodedPrompt = encodeURIComponent(enhancedPrompt);
            const url = `${this.baseUrl}/${encodedPrompt}?width=${width}&height=${height}&seed=${seed}&model=${model}&nologo=true`;

            // Pre-fetch to ensure the image is generated
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Image generation failed: ${response.status}`);
            }

            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);

            return {
                url: objectUrl,
                originalUrl: url,
                prompt: prompt,
                width,
                height,
                seed,
                model
            };
        } finally {
            this.isGenerating = false;
        }
    }

    /**
     * Check if a message contains an image generation request
     */
    isImageRequest(text) {
        const lower = text.toLowerCase();
        const triggers = [
            'generate an image', 'create an image', 'make an image',
            'generate a picture', 'create a picture', 'make a picture',
            'draw', 'paint', 'illustrate', 'design an image',
            'generate art', 'create art', 'make art',
            'generate a photo', 'create a photo',
            '/image', '/imagine', '/draw'
        ];
        return triggers.some(t => lower.includes(t));
    }

    /**
     * Extract the image prompt from a message
     */
    extractPrompt(text) {
        const lower = text.toLowerCase();

        // Check for slash commands first
        for (const cmd of ['/image ', '/imagine ', '/draw ']) {
            const idx = lower.indexOf(cmd);
            if (idx !== -1) {
                return text.substring(idx + cmd.length).trim();
            }
        }

        // Remove trigger phrases and use the rest
        const triggers = [
            'generate an image of', 'create an image of', 'make an image of',
            'generate a picture of', 'create a picture of', 'make a picture of',
            'generate an image:', 'create an image:', 'make an image:',
            'draw me', 'draw a', 'draw an', 'draw',
            'paint me', 'paint a', 'paint an', 'paint',
            'illustrate', 'design an image of',
            'generate art of', 'create art of',
            'generate a photo of', 'create a photo of'
        ];

        for (const trigger of triggers) {
            const idx = lower.indexOf(trigger);
            if (idx !== -1) {
                return text.substring(idx + trigger.length).trim();
            }
        }

        return text;
    }
}

export const imageGen = new ImageGenerator();
export default imageGen;
