/**
 * Advanced AI Intent Detection Service
 * Handles complex Nepali/Hindi/English sentences with conversational follow-ups
 */

const logger = require('../utils/logger');

class AIIntentService {
  constructor() {
    // Intent patterns
    this.intents = {
      add_expense: ['खर्च', 'खाएँ', 'खाएको', 'खाको', 'spent', 'paid', 'bought', 'किने', 'लिएँ'],
      lend_money: ['दिए', 'दिएको', 'loan', 'lend', 'दियो', 'help gare', 'तिरे'],
      borrow_money: ['लिए', 'लिएको', 'borrow', 'सापटी', 'उधारो', 'लिएँ', 'बाट'],
      settle_balance: ['फिर्ता', 'return', 'settle', 'clear', 'paid back'],
      add_income: ['आम्दानी', 'income', 'earned', 'कमाएँ', 'पाएँ', 'salary'],
      query_summary: ['balance', 'बाँकी', 'summary', 'total', 'कति छ'],
      add_account: ['add', 'create', 'बनाउ', 'गरिदेऊ', 'setup']
    };

    // Account type keywords
    this.accountTypes = {
      'bank': ['bank', 'बैंक', 'account'],
      'esewa': ['esewa', 'eSewa', 'e-sewa', 'इसेवा'],
      'khalti': ['khalti', 'खल्ती'],
      'ime': ['ime', 'ime pay', 'आइएमई'],
      'cash': ['cash', 'नगद', 'nagad'],
      'wallet': ['wallet', 'वालेट']
    };

    // Date patterns
    this.datePatterns = {
      'आज': 'today',
      'today': 'today',
      'aaj': 'today',
      'हिजो': 'yesterday',
      'yesterday': 'yesterday',
      'hijo': 'yesterday',
      'अस्ति': '2 days ago',
      'asti': '2 days ago',
      'परसों': '3 days ago',
      'parso': '3 days ago',
      'last week': '7 days ago',
      'last sunday': 'last sunday',
      'two days ago': '2 days ago'
    };

    // Nepali numbers
    this.nepaliNumbers = {
      '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
      '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
    };

    // Party indicators
    this.partyIndicators = {
      lend: ['लाई', 'lai', 'को', 'ko', 'सँग', 'sanga'],
      borrow: ['बाट', 'bata', 'ले', 'le']
    };
  }

  /**
   * Main intent detection function
   * Returns structured JSON with intent, amount, party, date, etc.
   */
  detectIntent(text) {
    const normalized = this.normalizeText(text);
    const lowerText = text.toLowerCase();

    // Detect user's language style
    const userLanguage = this.detectLanguageStyle(text);

    // Check for multiple transactions in one sentence
    if (this.hasMultipleTransactions(lowerText)) {
      return this.parseMultipleTransactions(text, userLanguage);
    }

    // Detect primary intent
    const intent = this.classifyIntent(lowerText);
    
    // Handle account setup (Mode 3)
    if (intent === 'add_account') {
      const accountInfo = this.extractAccountInfo(text);
      const missingData = this.getMissingAccountData(accountInfo);
      
      return {
        intent: 'add_account',
        accountType: accountInfo.accountType,
        accountName: accountInfo.accountName,
        balance: accountInfo.balance,
        userLanguage,
        missingData,
        needsMoreInfo: missingData.length > 0,
        followUpQuestion: this.getAccountSetupQuestion(accountInfo, missingData, userLanguage)
      };
    }
    
    // Extract entities
    const amount = this.extractAmount(normalized);
    const party = this.extractParty(text, intent);
    const date = this.extractDate(lowerText);
    const category = this.extractCategory(lowerText, intent);
    const note = this.extractNote(text);
    
    // Check if account is mentioned in the text
    const accountInfo = this.extractAccountInfo(text);
    const hasAccountInText = accountInfo.accountType !== '';

    // Build response
    const response = {
      intent,
      amount,
      currency: 'NPR',
      category,
      party,
      date,
      note,
      userLanguage,
      accountMentioned: hasAccountInText ? accountInfo.accountType : null,
      needsAccountSelection: this.needsAccountInfo(intent) && !hasAccountInText,
      followUpQuestion: this.getFollowUpQuestion(intent, party, amount, userLanguage, hasAccountInText)
    };

    return response;
  }

  /**
   * Detect user's language style (Nepali, English, or Mixed)
   */
  detectLanguageStyle(text) {
    // Count Nepali characters
    const nepaliChars = (text.match(/[\u0900-\u097F]/g) || []).length;
    const totalChars = text.length;
    
    // If more than 30% Nepali characters, it's Nepali style
    if (nepaliChars / totalChars > 0.3) {
      return 'ne';
    }
    
    // Check for common Nepali/Hinglish words
    const hinglishWords = ['lai', 'bata', 'ma', 'ko', 'xa', 'cha', 'bhayo', 'deko', 'lieko', 'gare'];
    const hasHinglish = hinglishWords.some(word => text.toLowerCase().includes(word));
    
    if (hasHinglish) {
      return 'mixed';
    }
    
    return 'en';
  }

  /**
   * Normalize text (convert Nepali numbers to English)
   */
  normalizeText(text) {
    let normalized = text;
    for (const [nepali, english] of Object.entries(this.nepaliNumbers)) {
      normalized = normalized.replace(new RegExp(nepali, 'g'), english);
    }
    return normalized;
  }

  /**
   * Classify intent from text
   */
  classifyIntent(text) {
    const lowerText = text.toLowerCase();
    
    // Check for ACCOUNT SETUP (Mode 3) - HIGHEST PRIORITY
    if (lowerText.match(/(?:add|create|setup|बनाउ|गरिदेऊ|gardau|gara|गर).*(?:account|bank|esewa|khalti|ime|wallet|बैंक|इसेवा)/i) ||
        lowerText.match(/(?:account|bank|esewa|khalti|ime|wallet|बैंक|इसेवा).*(?:add|create|setup|बनाउ|गरिदेऊ|gardau|gara|गर)/i) ||
        lowerText.match(/मेरो\s+(?:bank|esewa|khalti|ime|बैंक|इसेवा).*(?:add|गरिदेऊ|gardau)/i)) {
      return 'add_account';
    }
    
    // Check if it's just an account name (Cash, Bank, etc.)
    const accountKeywords = ['cash', 'bank', 'wallet', 'esewa', 'khalti', 'ime', 'नगद', 'बैंक', 'वालेट', 'इसेवा'];
    const words = text.trim().split(/\s+/);
    if (words.length <= 2 && accountKeywords.some(kw => lowerText.includes(kw))) {
      return 'select_account';
    }

    // IMPORTANT: Check for INCOME first (salary, payment received, etc.)
    // "got salary", "received payment", "paisa aayo", "salary paaye"
    if (lowerText.match(/(?:got|received|paaye|पाएँ|आयो|aayo).*(?:salary|payment|income|तलब|पैसा|paisa|money)/i) ||
        lowerText.match(/(?:salary|payment|income|तलब|पैसा|paisa|money).*(?:got|received|paaye|पाएँ|आयो|aayo)/i) ||
        lowerText.match(/आम्दानी|income|earned|कमाएँ|salary.*(?:credit|received)/i) ||
        lowerText.match(/(?:मेरो|my).*(?:esewa|bank|account|बैंक|इसेवा).*(?:मा|ma).*(?:पैसा|paisa|money).*(?:आयो|aayo|came)/i)) {
      return 'add_income';
    }

    // Check for EXPENSE with "got" (bought something)
    // "got phone", "got laptop", "got clothes", "phone lieko", "kine"
    if (lowerText.match(/(?:got|bought|purchased|किने|लिएँ|lieko|liye).*(?:phone|laptop|clothes|shoes|bike|car|watch|फोन|कपडा|जुत्ता)/i) ||
        lowerText.match(/(?:phone|laptop|clothes|shoes|bike|car|watch|फोन|कपडा|जुत्ता).*(?:got|bought|purchased|किने|लिएँ|lieko|liye)/i)) {
      return 'add_expense';
    }

    // Check for lend money (you gave)
    if (lowerText.match(/दिए|दिएको|loan.*(?:gave|deko)|lend|दियो|help gare|तिरे|paid by me|gave.*money/i) ||
        lowerText.match(/(?:मैले|maile|i).*(?:esewa|bank|account).*(?:बाट|bata|from).*(?:दिए|deko|gave)/i)) {
      return 'lend_money';
    }

    // Check for borrow money (you took)
    if (lowerText.match(/लिए|लिएको|borrow|सापटी|उधारो|बाट.*लिए|emergency paisa|took.*loan|borrowed/i)) {
      return 'borrow_money';
    }

    // Check for settle balance
    if (lowerText.match(/फिर्ता|return.*garyo|paid back|settle|cleared.*debt/i)) {
      return 'settle_balance';
    }

    // Check for query
    if (lowerText.match(/balance|बाँकी|summary|total|कति छ|how much|kitna/i)) {
      return 'query_summary';
    }

    // Default to expense if amount found
    if (/\d+/.test(text)) {
      return 'add_expense';
    }

    return 'unknown';
  }

  /**
   * Extract amount from text
   */
  extractAmount(text) {
    // Patterns for amount extraction
    const patterns = [
      /(\d+)\s*(?:रुपैयाँ|रुपिया|rupees?|rs\.?|npr|को)/i,
      /(?:रु\.?|rs\.?)\s*(\d+)/i,
      /(\d+)/
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return parseInt(match[1]);
      }
    }

    return 0;
  }

  /**
   * Extract party name from text
   */
  extractParty(text, intent) {
    const lowerText = text.toLowerCase();

    // Common party patterns
    const patterns = [
      // Nepali patterns
      /(?:मेरो\s+)?(\w+)(?:लाई|बाट|सँग|ले)/,
      // English patterns
      /(?:to|from|with)\s+(\w+)/i,
      // Mixed patterns
      /(\w+)\s+(?:lai|bata|sanga|le|ko)/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const party = match[1];
        // Filter out common words
        if (!['मैले', 'आज', 'office', 'friend', 'साथी'].includes(party)) {
          return this.translatePartyName(party);
        }
      }
    }

    // Check for specific names
    const nameMatch = text.match(/(?:रमेश|सुमन|cousin|roommate|भाई|साथी)/i);
    if (nameMatch) {
      return this.translatePartyName(nameMatch[0]);
    }

    // Default party names based on intent
    if (intent === 'lend_money' || intent === 'borrow_money') {
      if (lowerText.includes('friend') || lowerText.includes('साथी')) return 'Friend';
      if (lowerText.includes('cousin')) return 'Cousin';
      if (lowerText.includes('roommate')) return 'Roommate';
      if (lowerText.includes('भाई')) return 'Brother';
    }

    return '';
  }

  /**
   * Extract account name/type from text
   */
  extractAccountInfo(text) {
    const lowerText = text.toLowerCase();
    let accountType = '';
    let accountName = '';
    let balance = 0;

    // Detect account type
    for (const [type, keywords] of Object.entries(this.accountTypes)) {
      if (keywords.some(kw => lowerText.includes(kw))) {
        accountType = type;
        break;
      }
    }

    // Extract specific account name (e.g., "NIMB", "NIC Asia")
    const bankNames = ['nimb', 'nic asia', 'nic', 'nabil', 'global ime', 'prabhu', 'sanima', 'everest'];
    for (const bankName of bankNames) {
      if (lowerText.includes(bankName)) {
        accountName = bankName.toUpperCase();
        break;
      }
    }

    // Extract balance if mentioned
    const balanceMatch = text.match(/balance\s*(?:कति\s*छ|kati\s*cha|is)?\s*(\d+)/i) ||
                         text.match(/(\d+)\s*(?:balance|छ|cha)/i) ||
                         text.match(/अहिले\s*(\d+)/i);
    if (balanceMatch) {
      balance = parseInt(balanceMatch[1]);
    }

    return {
      accountType,
      accountName: accountName || accountType,
      balance,
      hasBalance: balance > 0
    };
  }

  /**
   * Translate party name to English
   */
  translatePartyName(name) {
    const translations = {
      'साथी': 'Friend',
      'sathi': 'Friend',
      'भाई': 'Brother',
      'bhai': 'Brother',
      'दिदी': 'Sister',
      'didi': 'Sister',
      'आमा': 'Mother',
      'ama': 'Mother',
      'बुबा': 'Father',
      'buba': 'Father',
      'रमेश': 'Ramesh',
      'ramesh': 'Ramesh',
      'सुमन': 'Suman',
      'suman': 'Suman'
    };

    return translations[name.toLowerCase()] || name;
  }

  /**
   * Extract date from text
   */
  extractDate(text) {
    const today = new Date();

    // Check for date keywords
    for (const [keyword, value] of Object.entries(this.datePatterns)) {
      if (text.includes(keyword)) {
        return this.calculateDate(value, today);
      }
    }

    return today.toISOString().split('T')[0];
  }

  /**
   * Calculate date from relative string
   */
  calculateDate(dateStr, baseDate) {
    const date = new Date(baseDate);

    if (dateStr === 'today') {
      return date.toISOString().split('T')[0];
    }
    if (dateStr === 'yesterday') {
      date.setDate(date.getDate() - 1);
      return date.toISOString().split('T')[0];
    }
    if (dateStr.includes('days ago')) {
      const days = parseInt(dateStr);
      date.setDate(date.getDate() - days);
      return date.toISOString().split('T')[0];
    }
    if (dateStr === 'last sunday') {
      const day = date.getDay();
      const diff = day === 0 ? 7 : day;
      date.setDate(date.getDate() - diff);
      return date.toISOString().split('T')[0];
    }

    return date.toISOString().split('T')[0];
  }

  /**
   * Extract category from text
   */
  extractCategory(text, intent) {
    const lowerText = text.toLowerCase();
    
    if (intent === 'lend_money' || intent === 'borrow_money') {
      return 'Loan';
    }

    // Income categories
    if (intent === 'add_income') {
      if (lowerText.match(/salary|तलब|पगार|pagar/i)) return 'Salary';
      if (lowerText.match(/freelance|project|काम/i)) return 'Freelance';
      if (lowerText.match(/business|व्यापार/i)) return 'Business';
      if (lowerText.match(/gift|उपहार/i)) return 'Gift';
      return 'Other Income';
    }

    // Electronics & Gadgets (when "got" is used with items)
    if (lowerText.match(/(?:got|bought|purchased|किने|लिएँ|lieko).*(?:phone|mobile|laptop|computer|tablet|headphone|charger|फोन|ल्यापटप)/i) ||
        lowerText.match(/(?:phone|mobile|laptop|computer|tablet|headphone|charger|फोन|ल्यापटप).*(?:got|bought|purchased|किने|लिएँ|lieko)/i)) {
      return 'Electronics';
    }

    // Clothing & Accessories
    if (lowerText.match(/(?:got|bought|purchased|किने|लिएँ).*(?:clothes|shirt|pant|shoes|watch|bag|कपडा|जुत्ता|झोला)/i) ||
        lowerText.match(/(?:clothes|shirt|pant|shoes|watch|bag|कपडा|जुत्ता|झोला).*(?:got|bought|purchased|किने|लिएँ)/i)) {
      return 'Shopping';
    }

    // Vehicles
    if (lowerText.match(/(?:got|bought|purchased|किने).*(?:bike|car|scooter|cycle|बाइक|कार)/i) ||
        lowerText.match(/(?:bike|car|scooter|cycle|बाइक|कार).*(?:got|bought|purchased|किने)/i)) {
      return 'Vehicle';
    }

    // Food & Dining
    if (lowerText.match(/बिस्कुट|biscuit|चिया|tea|chai|coffee|खाना|food|lunch|dinner|momo|juice|breakfast|खाएँ|खाएको|खाको|khaeko/i)) {
      return 'Food & Dining';
    }

    // Transportation
    if (lowerText.match(/पेट्रोल|petrol|भाडा|taxi|bus|transport|fare|ticket|यातायात/i)) {
      return 'Transportation';
    }

    // Groceries
    if (lowerText.match(/grocery|market|तरकारी|किराना|vegetables|चामल|rice|दाल|तेल|oil/i)) {
      return 'Groceries';
    }

    // Entertainment
    if (lowerText.match(/movie|cinema|सिनेमा|ticket|game|खेल|party|पार्टी/i)) {
      return 'Entertainment';
    }

    // Bills & Utilities
    if (lowerText.match(/recharge|bill|electricity|water|internet|बिजुली|पानी|इन्टरनेट|रिचार्ज/i)) {
      return 'Bills & Utilities';
    }

    // Healthcare
    if (lowerText.match(/medicine|doctor|hospital|दवाई|डाक्टर|अस्पताल/i)) {
      return 'Healthcare';
    }

    // Education
    if (lowerText.match(/book|course|tuition|fee|किताब|शुल्क/i)) {
      return 'Education';
    }

    return 'Other';
  }

  /**
   * Extract note from text
   */
  extractNote(text) {
    // Return original text as note
    return text.substring(0, 200);
  }

  /**
   * Check if multiple transactions in one sentence
   */
  hasMultipleTransactions(text) {
    return text.match(/अनि|र|and|chai|,/i) && 
           (text.match(/\d+/g) || []).length >= 2;
  }

  /**
   * Parse multiple transactions
   */
  parseMultipleTransactions(text, userLanguage = 'mixed') {
    // Split by common separators
    const parts = text.split(/अनि|र|and|chai|,/i);
    
    const transactions = parts
      .filter(part => /\d+/.test(part))
      .map(part => this.detectIntent(part.trim()));

    const followUp = userLanguage === 'ne' 
      ? `${transactions.length} ओटा transaction भेटियो। कुन account बाट गर्ने?`
      : `${transactions.length} ota transaction bhettyo. Kun account bata?`;

    return {
      intent: 'multiple_transactions',
      transactions,
      userLanguage,
      needsAccountSelection: true,
      followUpQuestion: followUp
    };
  }

  /**
   * Check if account selection is needed
   */
  needsAccountInfo(intent) {
    return ['add_expense', 'lend_money', 'borrow_money', 'add_income'].includes(intent);
  }

  /**
   * Get missing data for account setup
   */
  getMissingAccountData(accountInfo) {
    const missing = [];
    
    if (!accountInfo.accountType) {
      missing.push('accountType');
    }
    if (!accountInfo.accountName || accountInfo.accountName === accountInfo.accountType) {
      if (accountInfo.accountType === 'bank') {
        missing.push('bankName');
      }
    }
    if (!accountInfo.hasBalance) {
      missing.push('balance');
    }
    
    return missing;
  }

  /**
   * Generate follow-up question for account setup (ONE question at a time)
   */
  getAccountSetupQuestion(accountInfo, missingData, userLanguage = 'mixed') {
    const isNepaliStyle = userLanguage === 'ne' || userLanguage === 'mixed';
    
    // Ask for account type first
    if (missingData.includes('accountType')) {
      return isNepaliStyle 
        ? 'कुन account add गर्ने?' 
        : 'Kun account add garne?';
    }
    
    // Ask for bank name if it's a bank
    if (missingData.includes('bankName')) {
      return isNepaliStyle 
        ? 'कुन बैंक हो?' 
        : 'Kun bank ho?';
    }
    
    // Ask for balance
    if (missingData.includes('balance')) {
      return isNepaliStyle 
        ? 'अहिले balance कति छ?' 
        : 'Ahile balance kati cha?';
    }
    
    // All data collected
    return null;
  }

  /**
   * Generate follow-up question (natural, conversational, SHORT - max 6-8 words)
   */
  getFollowUpQuestion(intent, party, amount, userLanguage = 'mixed', hasAccount = false) {
    // If account already mentioned, no need to ask
    if (hasAccount) {
      return null;
    }
    
    // Detect if user is using more Nepali or English
    const isNepaliStyle = userLanguage === 'ne' || userLanguage === 'mixed';
    
    switch (intent) {
      case 'add_expense':
        // SHORT: max 6-8 words
        return isNepaliStyle 
          ? 'कुन account बाट?' 
          : 'Kun account bata?';
      
      case 'lend_money':
        if (!party) {
          return isNepaliStyle 
            ? 'कसलाई दिएको?' 
            : 'Kasai lai deko?';
        }
        return isNepaliStyle 
          ? 'कुन account बाट?' 
          : 'Kun account bata?';
      
      case 'borrow_money':
        if (!party) {
          return isNepaliStyle 
            ? 'कसबाट लिएको?' 
            : 'Kasbata lieko?';
        }
        return isNepaliStyle 
          ? 'कुन account मा?' 
          : 'Kun account ma?';
      
      case 'add_income':
        if (!party && !amount) {
          return isNepaliStyle 
            ? 'कति पैसा आएको?' 
            : 'Kati paisa aako?';
        }
        return isNepaliStyle 
          ? 'कुन account मा?' 
          : 'Kun account ma?';
      
      case 'settle_balance':
        return isNepaliStyle 
          ? 'कुन account बाट?' 
          : 'Kun account bata?';
      
      default:
        return null;
    }
  }

  /**
   * Format response for chat (natural language, SHORT)
   */
  formatChatResponse(intentData) {
    const { intent, amount, party, category, date, userLanguage } = intentData;
    const isNepaliStyle = userLanguage === 'ne';

    let message = '';

    switch (intent) {
      case 'add_expense':
        // SHORT confirmation
        message = isNepaliStyle 
          ? `✅ रू ${amount} खर्च save भयो`
          : `✅ रू ${amount} expense saved`;
        break;
      
      case 'lend_money':
        message = isNepaliStyle 
          ? `✅ ${party || 'kasai'} लाई रू ${amount} save भयो`
          : `✅ ${party || 'kasai'} lai रू ${amount} saved`;
        break;
      
      case 'borrow_money':
        message = isNepaliStyle 
          ? `✅ ${party || 'kasbata'} बाट रू ${amount} save भयो`
          : `✅ ${party || 'kasbata'} bata रू ${amount} saved`;
        break;
      
      case 'add_income':
        message = isNepaliStyle 
          ? `✅ रू ${amount} income save भयो`
          : `✅ रू ${amount} income saved`;
        break;
      
      case 'add_account':
        message = isNepaliStyle 
          ? `✅ Account add भयो`
          : `✅ Account added`;
        break;
      
      default:
        message = isNepaliStyle ? 'ठीक छ 👍' : 'Thik cha 👍';
    }

    return message;
  }
}

module.exports = new AIIntentService();
