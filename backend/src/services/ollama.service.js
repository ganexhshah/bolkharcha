const axios = require('axios');
const logger = require('../utils/logger');

class OllamaService {
  constructor() {
    this.baseURL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'llama2';
    this.enabled = process.env.USE_OLLAMA === 'true';
  }

  /**
   * Check if Ollama is available
   */
  async isAvailable() {
    try {
      const response = await axios.get(`${this.baseURL}/api/tags`, {
        timeout: 3000
      });
      return response.status === 200;
    } catch (error) {
      logger.warn('Ollama not available', { error: error.message });
      return false;
    }
  }

  /**
   * Generate completion using Ollama
   */
  async generate(prompt, options = {}) {
    try {
      if (!this.enabled) {
        throw new Error('Ollama is not enabled');
      }

      logger.info('Generating with Ollama', { model: this.model });

      const response = await axios.post(
        `${this.baseURL}/api/generate`,
        {
          model: this.model,
          prompt: prompt,
          stream: false,
          options: {
            temperature: options.temperature || 0.3,
            top_p: options.top_p || 0.9,
            ...options
          }
        },
        {
          timeout: 30000 // 30 seconds
        }
      );

      return {
        success: true,
        response: response.data.response,
        model: response.data.model,
        created_at: response.data.created_at
      };

    } catch (error) {
      logger.error('Ollama generation failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Chat completion using Ollama
   */
  async chat(userMessage, conversationHistory = [], options = {}) {
    try {
      if (!this.enabled) {
        throw new Error('Ollama is not enabled');
      }

      // If userMessage is a string, convert to messages array
      let messages;
      if (typeof userMessage === 'string') {
        messages = [
          {
            role: 'system',
            content: 'You are a friendly, helpful assistant for an expense tracking app. Keep responses short and natural. Be conversational and friendly.'
          },
          ...conversationHistory,
          {
            role: 'user',
            content: userMessage
          }
        ];
      } else {
        messages = userMessage;
      }

      logger.info('Chat with Ollama', { model: this.model, messages: messages.length });

      const response = await axios.post(
        `${this.baseURL}/api/chat`,
        {
          model: this.model,
          messages: messages,
          stream: false,
          options: {
            temperature: options.temperature || 0.7,
            top_p: options.top_p || 0.9,
            ...options
          }
        },
        {
          timeout: 30000
        }
      );

      // Return just the message content if it's a simple chat
      if (typeof userMessage === 'string') {
        return response.data.message?.content || response.data.message || 'I\'m here to help!';
      }

      return {
        success: true,
        message: response.data.message,
        model: response.data.model,
        created_at: response.data.created_at
      };

    } catch (error) {
      logger.error('Ollama chat failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Process expense text using Ollama
   */
  async processExpenseText(text, language = 'ne') {
    try {
      const systemPrompt = this.getSystemPrompt();
      const userPrompt = this.buildPrompt(text, language);

      const messages = [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: userPrompt
        }
      ];

      const result = await this.chat(messages, { temperature: 0.3 });

      // Parse JSON from response
      const jsonMatch = result.message.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      logger.info('Ollama processing successful', { parsed });

      return {
        success: true,
        data: this.normalizeResult(parsed),
        confidence: parsed.confidence || 0.7,
        originalText: text,
        provider: 'ollama'
      };

    } catch (error) {
      logger.error('Ollama expense processing failed', { error: error.message });
      throw error;
    }
  }

  /**
   * System prompt for expense extraction
   */
  getSystemPrompt() {
    return `You are an expert expense tracking assistant that understands Nepali, Hindi, Hinglish, and English.

Your task is to extract expense information from user input and return structured JSON data.

Extract:
1. amount: The monetary value (number only, no currency symbols)
2. items: Array of items/services purchased (in English)
3. category: Best matching category from this list:
   - Food & Dining
   - Transportation
   - Shopping
   - Entertainment
   - Bills & Utilities
   - Healthcare
   - Education
   - Personal Care
   - Travel
   - Groceries
   - Rent
   - Insurance
   - Gifts & Donations
   - Other
4. date: Relative date (today, yesterday, or specific date in YYYY-MM-DD format)
5. type: "expense" or "income"
6. description: Brief description in English
7. confidence: Your confidence score (0.0 to 1.0)

Common Nepali/Hindi words:
- चिया/chai = tea
- खाना/khana = food
- पेट्रोल/petrol = petrol/gas
- किराना/kirana = groceries
- दवाई/dawai = medicine
- कपडा/kapda = clothes
- आज/aaj = today
- हिजो/hijo = yesterday
- रुपैयाँ/rupees = currency

Return ONLY valid JSON, no additional text.`;
  }

  /**
   * Build user prompt
   */
  buildPrompt(text, language) {
    return `Extract expense information from this ${language} text:

"${text}"

Return JSON with this exact structure:
{
  "amount": <number>,
  "items": ["item1", "item2"],
  "category": "<category name>",
  "date": "<today|yesterday|YYYY-MM-DD>",
  "type": "expense",
  "description": "<brief description>",
  "confidence": <0.0-1.0>
}`;
  }

  /**
   * Normalize result
   */
  normalizeResult(result) {
    return {
      amount: parseFloat(result.amount) || 0,
      items: Array.isArray(result.items) ? result.items : [result.items || 'Unknown'],
      category: result.category || 'Other',
      date: this.normalizeDate(result.date),
      type: result.type || 'expense',
      description: result.description || result.items?.join(', ') || 'Expense',
      confidence: parseFloat(result.confidence) || 0.7
    };
  }

  /**
   * Normalize date
   */
  normalizeDate(dateStr) {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    
    const today = new Date();
    const dateMap = {
      'today': today,
      'आज': today,
      'aaj': today,
      'yesterday': new Date(today.setDate(today.getDate() - 1)),
      'हिजो': new Date(today.setDate(today.getDate() - 1)),
      'hijo': new Date(today.setDate(today.getDate() - 1)),
    };

    const normalized = dateMap[dateStr.toLowerCase()];
    if (normalized) {
      return normalized.toISOString().split('T')[0];
    }

    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }

    return new Date().toISOString().split('T')[0];
  }

  /**
   * List available models
   */
  async listModels() {
    try {
      const response = await axios.get(`${this.baseURL}/api/tags`);
      return {
        success: true,
        models: response.data.models || []
      };
    } catch (error) {
      logger.error('Failed to list Ollama models', { error: error.message });
      return {
        success: false,
        models: [],
        error: error.message
      };
    }
  }

  /**
   * Pull a model
   */
  async pullModel(modelName) {
    try {
      logger.info('Pulling Ollama model', { model: modelName });

      const response = await axios.post(
        `${this.baseURL}/api/pull`,
        {
          name: modelName,
          stream: false
        },
        {
          timeout: 300000 // 5 minutes for model download
        }
      );

      return {
        success: true,
        status: response.data.status
      };

    } catch (error) {
      logger.error('Failed to pull Ollama model', { error: error.message });
      throw error;
    }
  }
}

module.exports = new OllamaService();
