const OpenAI = require('openai');
const logger = require('../utils/logger');
const ollamaService = require('./ollama.service');

class AIService {
  constructor() {
    this.useOllama = process.env.USE_OLLAMA === 'true';
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  /**
   * Process voice transcript and extract expense information
   * Supports Nepali, Hindi, Hinglish, and English
   * Uses Ollama if enabled, falls back to OpenAI
   */
  async processExpenseText(text, language = 'ne') {
    try {
      logger.info('Processing expense text with AI', { text, language, provider: this.useOllama ? 'ollama' : 'openai' });

      // Try Ollama first if enabled
      if (this.useOllama) {
        try {
          const isAvailable = await ollamaService.isAvailable();
          if (isAvailable) {
            logger.info('Using Ollama for processing');
            return await ollamaService.processExpenseText(text, language);
          } else {
            logger.warn('Ollama not available, falling back to OpenAI');
          }
        } catch (ollamaError) {
          logger.warn('Ollama processing failed, falling back to OpenAI', { error: ollamaError.message });
        }
      }

      // Use OpenAI
      return await this.processWithOpenAI(text, language);

    } catch (error) {
      logger.error('AI processing failed', { error: error.message });
      
      // Fallback to regex-based extraction
      return this.fallbackExtraction(text);
    }
  }

  /**
   * Process with OpenAI
   */
  async processWithOpenAI(text, language) {
    const prompt = this.buildPrompt(text, language);
    
    const completion = await this.openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: this.getSystemPrompt()
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const result = JSON.parse(completion.choices[0].message.content);
    
    logger.info('OpenAI processing successful', { result });
    
    return {
      success: true,
      data: this.normalizeResult(result),
      confidence: result.confidence || 0.8,
      originalText: text,
      provider: 'openai'
    };
  }

  /**
   * System prompt for AI model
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
   * Normalize AI result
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
   * Normalize date from various formats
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

    // Try to parse as date
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }

    return new Date().toISOString().split('T')[0];
  }

  /**
   * Fallback extraction using regex (when AI fails)
   */
  fallbackExtraction(text) {
    logger.info('Using fallback extraction', { text });

    // Extract amount using regex
    const amountPatterns = [
      /(\d+)\s*(?:रुपैयाँ|rupees?|rs\.?|npr)/i,
      /(?:रु\.?|rs\.?)\s*(\d+)/i,
      /(\d+)\s*(?:को|ka)/i,
      /(\d+)/
    ];

    let amount = 0;
    for (const pattern of amountPatterns) {
      const match = text.match(pattern);
      if (match) {
        amount = parseInt(match[1]);
        break;
      }
    }

    // Extract items (simple keyword matching)
    const itemKeywords = {
      'चिया': 'tea',
      'chai': 'tea',
      'खाना': 'food',
      'khana': 'food',
      'पेट्रोल': 'petrol',
      'petrol': 'petrol',
      'बिस्कुट': 'biscuits',
      'biscuit': 'biscuits',
      'दूध': 'milk',
      'milk': 'milk'
    };

    const items = [];
    for (const [keyword, item] of Object.entries(itemKeywords)) {
      if (text.toLowerCase().includes(keyword.toLowerCase())) {
        items.push(item);
      }
    }

    // Determine category based on items
    let category = 'Other';
    if (items.some(item => ['tea', 'food', 'biscuits', 'milk'].includes(item))) {
      category = 'Food & Dining';
    } else if (items.includes('petrol')) {
      category = 'Transportation';
    }

    return {
      success: true,
      data: {
        amount,
        items: items.length > 0 ? items : ['Unknown'],
        category,
        date: new Date().toISOString().split('T')[0],
        type: 'expense',
        description: items.join(', ') || 'Expense',
        confidence: 0.5 // Lower confidence for fallback
      },
      confidence: 0.5,
      originalText: text,
      usedFallback: true
    };
  }

  /**
   * Check spending limits and generate alerts
   */
  async checkSpendingLimits(userId, amount, Transaction, User) {
    try {
      const user = await User.findByPk(userId);
      if (!user) return { alerts: [] };

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

      // Get today's spending
      const todaySpending = await Transaction.sum('amount', {
        where: {
          userId,
          type: 'expense',
          date: {
            [require('sequelize').Op.gte]: today
          }
        }
      }) || 0;

      // Get month's spending
      const monthSpending = await Transaction.sum('amount', {
        where: {
          userId,
          type: 'expense',
          date: {
            [require('sequelize').Op.gte]: startOfMonth
          }
        }
      }) || 0;

      const alerts = [];

      // Check daily limit
      if (user.dailyLimit && (todaySpending + amount) > user.dailyLimit) {
        alerts.push({
          type: 'warning',
          level: 'daily',
          message: `Daily limit exceeded! Spent: Rs. ${todaySpending + amount}, Limit: Rs. ${user.dailyLimit}`,
          current: todaySpending + amount,
          limit: user.dailyLimit,
          percentage: ((todaySpending + amount) / user.dailyLimit * 100).toFixed(1)
        });
      }

      // Check monthly budget
      if (user.monthlyBudget && (monthSpending + amount) > user.monthlyBudget) {
        alerts.push({
          type: 'danger',
          level: 'monthly',
          message: `Monthly budget exceeded! Spent: Rs. ${monthSpending + amount}, Budget: Rs. ${user.monthlyBudget}`,
          current: monthSpending + amount,
          limit: user.monthlyBudget,
          percentage: ((monthSpending + amount) / user.monthlyBudget * 100).toFixed(1)
        });
      }

      // Warning at 80% of limits
      if (user.dailyLimit && (todaySpending + amount) > (user.dailyLimit * 0.8) && (todaySpending + amount) <= user.dailyLimit) {
        alerts.push({
          type: 'info',
          level: 'daily',
          message: `Approaching daily limit! Spent: Rs. ${todaySpending + amount} (${((todaySpending + amount) / user.dailyLimit * 100).toFixed(1)}%)`,
          current: todaySpending + amount,
          limit: user.dailyLimit,
          percentage: ((todaySpending + amount) / user.dailyLimit * 100).toFixed(1)
        });
      }

      return {
        alerts,
        todaySpending: todaySpending + amount,
        monthSpending: monthSpending + amount,
        dailyLimit: user.dailyLimit,
        monthlyBudget: user.monthlyBudget
      };

    } catch (error) {
      logger.error('Error checking spending limits', { error: error.message });
      return { alerts: [] };
    }
  }
}

module.exports = new AIService();
