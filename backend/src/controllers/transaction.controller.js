const { Transaction, Category, Account, Party, User } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const expenseParser = require('../services/expense-parser.service');
const alertService = require('../services/alert.service');
const summaryService = require('../services/summary.service');

/**
 * Detect if input is a conversation/greeting rather than a transaction
 * Returns a friendly response if it's a conversation, null if it's a transaction
 */
function detectConversation(text) {
  const lowerText = text.toLowerCase().trim();
  
  // Greetings - English
  const greetings = [
    'hello', 'hi', 'hey', 'hola', 'greetings', 'good morning', 'good afternoon', 
    'good evening', 'good night', 'howdy', 'sup', 'yo'
  ];
  
  // Greetings - Nepali/Hindi
  const nepaliGreetings = [
    'नमस्ते', 'नमस्कार', 'के छ', 'कस्तो छ', 'सुप्रभात', 'शुभ रात्रि',
    'namaste', 'namaskar', 'ke cha', 'kasto cha', 'suprabhat'
  ];
  
  // Questions about the bot
  const botQuestions = [
    'who are you', 'what are you', 'what can you do', 'help', 'how to use',
    'तपाईं को हो', 'तपाईं के गर्नुहुन्छ', 'मद्दत', 'help me'
  ];
  
  // Casual conversation
  const casualPhrases = [
    'how are you', 'what\'s up', 'whats up', 'wassup', 'how do you do',
    'nice to meet you', 'thank you', 'thanks', 'bye', 'goodbye', 'see you',
    'तपाईं कस्तो हुनुहुन्छ', 'धन्यवाद', 'अलविदा'
  ];
  
  // Check for greetings
  for (const greeting of [...greetings, ...nepaliGreetings]) {
    if (lowerText === greeting || lowerText.startsWith(greeting + ' ') || lowerText.endsWith(' ' + greeting)) {
      return getGreetingResponse();
    }
  }
  
  // Check for bot questions
  for (const question of botQuestions) {
    if (lowerText.includes(question)) {
      return getHelpResponse();
    }
  }
  
  // Check for casual conversation
  for (const phrase of casualPhrases) {
    if (lowerText.includes(phrase)) {
      return getCasualResponse(lowerText);
    }
  }
  
  // Check if text has no numbers (likely not a transaction)
  const hasNumbers = /\d|०|१|२|३|४|५|६|७|८|९/.test(text);
  const hasTransactionKeywords = /खर्च|खाना|किन|bought|spent|paid|purchase|खाएँ|लिएँ|दिएँ/.test(lowerText);
  
  // If no numbers and no transaction keywords, treat as conversation
  if (!hasNumbers && !hasTransactionKeywords && text.split(' ').length < 10) {
    return "I'm here to help you track your expenses! Just tell me what you spent, like '200 rupees for tea' or 'चिया को लागि 50 रुपैयाँ'. 😊";
  }
  
  return null; // It's a transaction
}

function getGreetingResponse() {
  const responses = [
    "Hello! 👋 I'm your expense tracking assistant. Tell me what you spent today!",
    "Hi there! 😊 Ready to track your expenses? Just tell me what you bought.",
    "Namaste! 🙏 I'm here to help you manage your money. What did you spend on?",
    "Hey! 👋 Let's track your expenses together. What did you buy today?"
  ];
  return responses[Math.floor(Math.random() * responses.length)];
}

function getHelpResponse() {
  return `I'm your personal expense tracker! 📊

Here's how to use me:
• Just tell me what you spent: "200 for tea" or "चिया को लागि 50"
• I understand Nepali, Hindi, and English
• I'll automatically categorize your expenses
• You can say things like:
  - "100 rupees for biscuits"
  - "पेट्रोल मा 500"
  - "खाना खाएँ 250 को"

Try it now! Tell me about your last expense. 💰`;
}

function getCasualResponse(text) {
  if (text.includes('how are you') || text.includes('कस्तो')) {
    return "I'm doing great, thank you! 😊 Ready to help you track your expenses. What did you spend on today?";
  }
  if (text.includes('thank') || text.includes('धन्यवाद')) {
    return "You're welcome! 😊 Happy to help you manage your finances!";
  }
  if (text.includes('bye') || text.includes('goodbye') || text.includes('अलविदा')) {
    return "Goodbye! 👋 Come back anytime to track your expenses. Take care!";
  }
  return "I'm here to help you track expenses! Tell me what you spent. 💰";
}

// Get all transactions
exports.getTransactions = async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      type, 
      startDate, 
      endDate, 
      category, 
      account 
    } = req.query;

    const offset = (page - 1) * limit;
    const where = { userId: req.userId };

    if (type && type !== 'all') where.type = type;
    if (category) where.categoryId = category;
    if (account) where.accountId = account;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = startDate;
      if (endDate) where.date[Op.lte] = endDate;
    }

    const { count, rows } = await Transaction.findAndCountAll({
      where,
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name', 'icon', 'color'] },
        { model: Account, as: 'account', attributes: ['id', 'name', 'type'] },
        { model: Party, as: 'party', attributes: ['id', 'name'], required: false }
      ],
      order: [['date', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      transactions: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get single transaction
exports.getTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, userId: req.userId },
      include: [
        { model: Category, as: 'category' },
        { model: Account, as: 'account' },
        { model: Party, as: 'party', required: false }
      ]
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      transaction
    });
  } catch (error) {
    next(error);
  }
};

// Create transaction
exports.createTransaction = async (req, res, next) => {
  try {
    const { 
      categoryId, 
      accountId, 
      partyId, 
      amount, 
      type, 
      description, 
      date, 
      paymentMethod, 
      notes, 
      tags 
    } = req.body;

    // Verify category and account belong to user
    const category = await Category.findOne({
      where: { id: categoryId, [Op.or]: [{ userId: req.userId }, { isDefault: true }] }
    });
    
    const account = await Account.findOne({
      where: { id: accountId, userId: req.userId }
    });

    if (!category || !account) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category or account'
      });
    }

    // Create transaction
    const transaction = await Transaction.create({
      userId: req.userId,
      categoryId,
      accountId,
      partyId: partyId || null,
      amount,
      type,
      description,
      date: date || new Date(),
      paymentMethod: paymentMethod || 'cash',
      notes,
      tags: tags || []
    });

    // Update account balance
    if (type === 'income') {
      account.balance = parseFloat(account.balance) + parseFloat(amount);
    } else {
      account.balance = parseFloat(account.balance) - parseFloat(amount);
    }
    await account.save();

    // Fetch complete transaction with relations
    const completeTransaction = await Transaction.findByPk(transaction.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Account, as: 'account' },
        { model: Party, as: 'party', required: false }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully',
      transaction: completeTransaction
    });
  } catch (error) {
    next(error);
  }
};

// Update transaction
exports.updateTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    const oldAmount = parseFloat(transaction.amount);
    const oldType = transaction.type;
    const oldAccountId = transaction.accountId;

    const { 
      categoryId, 
      accountId, 
      partyId, 
      amount, 
      type, 
      description, 
      date, 
      paymentMethod, 
      notes, 
      tags 
    } = req.body;

    // Update transaction
    await transaction.update({
      categoryId: categoryId || transaction.categoryId,
      accountId: accountId || transaction.accountId,
      partyId: partyId !== undefined ? partyId : transaction.partyId,
      amount: amount || transaction.amount,
      type: type || transaction.type,
      description: description !== undefined ? description : transaction.description,
      date: date || transaction.date,
      paymentMethod: paymentMethod || transaction.paymentMethod,
      notes: notes !== undefined ? notes : transaction.notes,
      tags: tags || transaction.tags
    });

    // Update account balances
    const oldAccount = await Account.findByPk(oldAccountId);
    const newAccount = await Account.findByPk(transaction.accountId);

    // Reverse old transaction
    if (oldType === 'income') {
      oldAccount.balance = parseFloat(oldAccount.balance) - oldAmount;
    } else {
      oldAccount.balance = parseFloat(oldAccount.balance) + oldAmount;
    }
    await oldAccount.save();

    // Apply new transaction
    if (transaction.type === 'income') {
      newAccount.balance = parseFloat(newAccount.balance) + parseFloat(transaction.amount);
    } else {
      newAccount.balance = parseFloat(newAccount.balance) - parseFloat(transaction.amount);
    }
    await newAccount.save();

    // Fetch updated transaction
    const updatedTransaction = await Transaction.findByPk(transaction.id, {
      include: [
        { model: Category, as: 'category' },
        { model: Account, as: 'account' },
        { model: Party, as: 'party', required: false }
      ]
    });

    res.json({
      success: true,
      message: 'Transaction updated successfully',
      transaction: updatedTransaction
    });
  } catch (error) {
    next(error);
  }
};

// Delete transaction
exports.deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    // Update account balance
    const account = await Account.findByPk(transaction.accountId);
    if (transaction.type === 'income') {
      account.balance = parseFloat(account.balance) - parseFloat(transaction.amount);
    } else {
      account.balance = parseFloat(account.balance) + parseFloat(transaction.amount);
    }
    await account.save();

    await transaction.destroy();

    res.json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Process voice input
exports.processVoice = async (req, res, next) => {
  try {
    const { audioData, language = 'ne' } = req.body;

    // TODO: Integrate faster-whisper for speech-to-text
    // For now, expect text from frontend (frontend will handle speech-to-text)
    
    res.json({
      success: true,
      message: 'Voice processing - Use processText endpoint with transcribed text',
      note: 'Frontend should transcribe audio and send text to /api/v1/transactions/process-text'
    });
  } catch (error) {
    next(error);
  }
};

// Process text input (Rule-based AI parser)
exports.processText = async (req, res, next) => {
  try {
    const { text, language = 'ne' } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Text is required'
      });
    }

    // Check if this is a conversation/greeting rather than a transaction
    const conversationResponse = detectConversation(text);
    if (conversationResponse) {
      return res.json({
        success: true,
        isConversation: true,
        message: conversationResponse,
        originalText: text
      });
    }

    // Parse expense using rule-based parser
    const parsed = expenseParser.parse(text);

    // Find matching category
    let category = await Category.findOne({
      where: { 
        name: parsed.category,
        [Op.or]: [{ userId: req.userId }, { isDefault: true }]
      }
    });

    // Fallback to Other category
    if (!category) {
      category = await Category.findOne({
        where: { name: 'Other', isDefault: true }
      });
    }

    // Get default account or create one if it doesn't exist
    let account = await Account.findOne({
      where: { userId: req.userId, isDefault: true }
    });

    if (!account) {
      // Auto-create a default Cash account
      account = await Account.create({
        userId: req.userId,
        name: 'Cash',
        type: 'cash',
        balance: 0,
        currency: 'NPR',
        isDefault: true,
        isActive: true
      });
      
      logger.info(`Auto-created default Cash account for user: ${req.userId}`);
    }

    // Check spending limits
    const limitCheck = await alertService.checkLimits(req.userId, parsed.amount);

    // Get current spending status
    const dailySummary = await summaryService.getDailySummary(req.userId);
    const monthlySummary = await summaryService.getMonthlySummary(req.userId);

    res.json({
      success: true,
      parsed: {
        amount: parsed.amount,
        items: parsed.items,
        category: parsed.category,
        date: parsed.date,
        confidence: parsed.confidence,
        originalText: parsed.originalText
      },
      transaction: {
        amount: parsed.amount,
        categoryId: category?.id,
        categoryName: category?.name,
        categoryIcon: category?.icon,
        categoryColor: category?.color,
        accountId: account?.id,
        accountName: account?.name,
        description: parsed.items.join(', '),
        date: parsed.date,
        type: 'expense',
        notes: parsed.originalText
      },
      alerts: limitCheck.alerts,
      summary: {
        today: {
          spent: limitCheck.todaySpent,
          limit: limitCheck.dailyLimit,
          remaining: limitCheck.dailyLimit ? limitCheck.dailyLimit - limitCheck.todaySpent : null
        },
        month: {
          spent: limitCheck.monthSpent,
          budget: limitCheck.monthlyBudget,
          remaining: limitCheck.monthlyBudget ? limitCheck.monthlyBudget - limitCheck.monthSpent : null,
          percentage: limitCheck.monthlyBudget ? 
            ((limitCheck.monthSpent / limitCheck.monthlyBudget) * 100).toFixed(1) : null
        }
      },
      needsConfirmation: parsed.confidence < 0.8
    });
  } catch (error) {
    logger.error('Error processing text:', error);
    next(error);
  }
};

// Get daily summary
exports.getDailySummary = async (req, res, next) => {
  try {
    const summary = await summaryService.getDailySummary(req.userId);
    
    res.json({
      success: true,
      summary
    });
  } catch (error) {
    logger.error('Error getting daily summary:', error);
    next(error);
  }
};

// Get monthly summary
exports.getMonthlySummary = async (req, res, next) => {
  try {
    const summary = await summaryService.getMonthlySummary(req.userId);
    
    res.json({
      success: true,
      summary
    });
  } catch (error) {
    logger.error('Error getting monthly summary:', error);
    next(error);
  }
};

// Get weekly summary
exports.getWeeklySummary = async (req, res, next) => {
  try {
    const summary = await summaryService.getWeeklySummary(req.userId);
    
    res.json({
      success: true,
      summary
    });
  } catch (error) {
    logger.error('Error getting weekly summary:', error);
    next(error);
  }
};

// Get spending status
exports.getSpendingStatus = async (req, res, next) => {
  try {
    const status = await alertService.getSpendingStatus(req.userId);
    
    if (!status) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.json({
      success: true,
      status
    });
  } catch (error) {
    logger.error('Error getting spending status:', error);
    next(error);
  }
};
