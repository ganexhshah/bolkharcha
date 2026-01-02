/**
 * Rule-Based Expense Parser
 * Extracts amount, items, category, and date from Nepali/Hinglish text
 * FREE, FAST, OFFLINE
 */

class ExpenseParser {
  constructor() {
    // Nepali number mapping
    this.nepaliNumbers = {
      '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
      '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
    };

    // Item-to-category mapping
    this.itemCategories = {
      // Food & Dining
      'चिया': 'Food & Dining',
      'tea': 'Food & Dining',
      'chai': 'Food & Dining',
      'खाना': 'Food & Dining',
      'food': 'Food & Dining',
      'khana': 'Food & Dining',
      'बिस्कुट': 'Food & Dining',
      'biscuit': 'Food & Dining',
      'biscutie': 'Food & Dining',
      'biskut': 'Food & Dining',
      'दूध': 'Food & Dining',
      'milk': 'Food & Dining',
      'dudh': 'Food & Dining',
      'रोटी': 'Food & Dining',
      'bread': 'Food & Dining',
      'roti': 'Food & Dining',
      'मासु': 'Food & Dining',
      'meat': 'Food & Dining',
      'masu': 'Food & Dining',
      'खाएँ': 'Food & Dining',
      'खाएको': 'Food & Dining',
      'खाको': 'Food & Dining',
      'khaeko': 'Food & Dining',
      'khako': 'Food & Dining',
      'खाजा': 'Food & Dining',
      'snack': 'Food & Dining',
      'khaja': 'Food & Dining',
      'तरकारी': 'Groceries',
      'vegetables': 'Groceries',
      'चामल': 'Groceries',
      'rice': 'Groceries',
      'दाल': 'Groceries',
      'lentils': 'Groceries',
      'तेल': 'Groceries',
      'oil': 'Groceries',
      'नुन': 'Groceries',
      'salt': 'Groceries',
      'चिनी': 'Groceries',
      'sugar': 'Groceries',
      
      // Transportation
      'पेट्रोल': 'Transportation',
      'petrol': 'Transportation',
      'डिजेल': 'Transportation',
      'diesel': 'Transportation',
      'भाडा': 'Transportation',
      'fare': 'Transportation',
      'टिकट': 'Transportation',
      'ticket': 'Transportation',
      'बस': 'Transportation',
      'bus': 'Transportation',
      'ट्याक्सी': 'Transportation',
      'taxi': 'Transportation',
      'रिक्सा': 'Transportation',
      'rickshaw': 'Transportation',
      
      // Shopping
      'कपडा': 'Shopping',
      'clothes': 'Shopping',
      'जुत्ता': 'Shopping',
      'shoes': 'Shopping',
      'झोला': 'Shopping',
      'bag': 'Shopping',
      
      // Bills & Utilities
      'बिजुली': 'Bills & Utilities',
      'electricity': 'Bills & Utilities',
      'पानी': 'Bills & Utilities',
      'water': 'Bills & Utilities',
      'इन्टरनेट': 'Bills & Utilities',
      'internet': 'Bills & Utilities',
      'फोन': 'Bills & Utilities',
      'phone': 'Bills & Utilities',
      'रिचार्ज': 'Bills & Utilities',
      'recharge': 'Bills & Utilities',
      
      // Healthcare
      'दवाई': 'Healthcare',
      'medicine': 'Healthcare',
      'डाक्टर': 'Healthcare',
      'doctor': 'Healthcare',
      'अस्पताल': 'Healthcare',
      'hospital': 'Healthcare',
      
      // Entertainment
      'सिनेमा': 'Entertainment',
      'movie': 'Entertainment',
      'खेल': 'Entertainment',
      'game': 'Entertainment',
      'पार्टी': 'Entertainment',
      'party': 'Entertainment'
    };

    // Date keywords
    this.dateKeywords = {
      'आज': 0,
      'today': 0,
      'aaj': 0,
      'हिजो': -1,
      'yesterday': -1,
      'hijo': -1,
      'भोलि': 1,
      'tomorrow': 1,
      'bholi': 1,
      'अस्ति': -2,
      'asti': -2
    };
  }

  /**
   * Main parsing function
   * @param {string} text - Input text in Nepali/Hinglish
   * @returns {Object} Parsed expense data
   */
  parse(text) {
    const result = {
      amount: this.extractAmount(text),
      items: this.extractItems(text),
      category: null,
      date: this.extractDate(text),
      confidence: 0,
      originalText: text
    };

    // Determine category from items
    result.category = this.determineCategory(result.items, text);
    
    // Calculate confidence
    result.confidence = this.calculateConfidence(result);

    return result;
  }

  /**
   * Extract amount from text
   * Supports: 200, Rs 200, २००, 200 रुपैयाँ, 200 को, खाको 300 को
   */
  extractAmount(text) {
    // Convert Nepali numbers to English
    let normalizedText = text;
    for (const [nepali, english] of Object.entries(this.nepaliNumbers)) {
      normalizedText = normalizedText.replace(new RegExp(nepali, 'g'), english);
    }

    // Patterns to match amounts (in priority order)
    const patterns = [
      /(\d+)\s*(?:रुपैयाँ|रुपिया|rupees?|rs\.?|npr)/i,  // 200 रुपैयाँ
      /(?:रु\.?|rs\.?)\s*(\d+)/i,                        // रु 200
      /(\d+)\s*(?:को|ka|ko)/i,                          // 300 को, 300 ko
      /(?:को|ka|ko)\s*(\d+)/i,                          // को 300
      /(\d+)/                                            // Just number
    ];

    for (const pattern of patterns) {
      const match = normalizedText.match(pattern);
      if (match) {
        return parseInt(match[1]);
      }
    }

    return 0;
  }

  /**
   * Extract items from text
   */
  extractItems(text) {
    const items = [];
    const lowerText = text.toLowerCase();

    for (const item of Object.keys(this.itemCategories)) {
      if (lowerText.includes(item.toLowerCase())) {
        items.push(item);
      }
    }

    return items.length > 0 ? items : ['Unknown'];
  }

  /**
   * Determine category from items and text context
   */
  determineCategory(items, text) {
    // Check each item's category
    for (const item of items) {
      const category = this.itemCategories[item.toLowerCase()];
      if (category) {
        return category;
      }
    }

    // Fallback: check text for category keywords
    const lowerText = text.toLowerCase();
    
    if (lowerText.match(/खाना|खाएँ|खाएको|खाको|food|lunch|dinner|breakfast|खाजा|चिया|tea|बिस्कुट|biscuit|biscutie/)) {
      return 'Food & Dining';
    }
    if (lowerText.match(/पेट्रोल|भाडा|transport|taxi|bus|यातायात/)) {
      return 'Transportation';
    }
    if (lowerText.match(/किनेको|किने|bought|shopping|purchase|खरीद/)) {
      return 'Shopping';
    }
    if (lowerText.match(/बिल|bill|electricity|water|बिजुली|पानी/)) {
      return 'Bills & Utilities';
    }
    if (lowerText.match(/दवाई|medicine|doctor|hospital|डाक्टर/)) {
      return 'Healthcare';
    }
    if (lowerText.match(/सिनेमा|movie|entertainment|मनोरञ्जन/)) {
      return 'Entertainment';
    }

    return 'Other';
  }

  /**
   * Extract date from text
   */
  extractDate(text) {
    const lowerText = text.toLowerCase();
    const today = new Date();

    // Check for date keywords
    for (const [keyword, offset] of Object.entries(this.dateKeywords)) {
      if (lowerText.includes(keyword)) {
        const date = new Date(today);
        date.setDate(date.getDate() + offset);
        return date.toISOString().split('T')[0];
      }
    }

    // Default to today
    return today.toISOString().split('T')[0];
  }

  /**
   * Calculate confidence score (0-1)
   */
  calculateConfidence(result) {
    let score = 0;

    // Amount found (40%)
    if (result.amount > 0) score += 0.4;

    // Items found (30%)
    if (result.items.length > 0 && result.items[0] !== 'Unknown') {
      score += 0.3;
    }

    // Category determined (30%)
    if (result.category && result.category !== 'Other') {
      score += 0.3;
    }

    return Math.min(score, 1.0);
  }

  /**
   * Add custom keyword mapping
   * Allows users to teach the system new words
   */
  addKeyword(item, category) {
    this.itemCategories[item.toLowerCase()] = category;
  }

  /**
   * Get all supported categories
   */
  getCategories() {
    return [...new Set(Object.values(this.itemCategories))];
  }
}

module.exports = new ExpenseParser();
