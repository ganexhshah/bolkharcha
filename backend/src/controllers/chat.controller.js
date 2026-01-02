const { Transaction, Category, Account, Party, User } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const expenseParser = require('../services/expense-parser.service');
const ollamaService = require('../services/ollama.service');
const aiIntentService = require('../services/ai-intent.service');

/**
 * AI Chat Controller
 * Handles natural language commands for all app features
 */

class ChatController {
  /**
   * Main chat endpoint - processes any user message
   */
  async processMessage(req, res, next) {
    try {
      const { message, language = 'en', accountId = null, pendingTransaction = null } = req.body;
      const userId = req.userId;

      if (!message || message.trim().length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Message is required'
        });
      }

      logger.info('Processing chat message', { message, userId, accountId, pendingTransaction });

      // Check if user is selecting an account (follow-up response)
      if (!accountId && pendingTransaction) {
        const selectedAccount = await this.detectAccountSelection(message, userId);
        if (selectedAccount) {
          // Process the pending transaction with selected account
          return this.processPendingTransaction(req, res, next, pendingTransaction, selectedAccount.id);
        }
      }

      // Check if message is just an account name (Cash, Bank, etc.)
      const accountMatch = await this.detectAccountSelection(message, userId);
      if (accountMatch && message.trim().split(' ').length <= 2) {
        // User is trying to select account but we don't have pending transaction
        return res.json({
          success: true,
          message: "कुन transaction को लागि? पहिले transaction भन्नुहोस्।\n\nExample: मैले 500 को coffee खाको",
          type: 'need_transaction_first'
        });
      }

      // Use advanced AI intent detection
      const intentData = aiIntentService.detectIntent(message);
      
      logger.info('Detected intent', { intentData });

      // Route to appropriate handler
      let response;
      switch (intentData.intent) {
        case 'select_account':
          // User is selecting an account - check if we have pending transaction
          const selectedAccount = await this.detectAccountSelection(message, userId);
          if (selectedAccount && pendingTransaction) {
            return this.processPendingTransaction(req, res, next, pendingTransaction, selectedAccount.id);
          } else if (selectedAccount) {
            response = {
              message: "कुन transaction को लागि? पहिले transaction भन्नुहोस्।\n\nExample: मैले 500 को coffee खाको",
              type: 'need_transaction_first'
            };
          } else {
            response = {
              message: "Account भेटिएन। कुन account चाहिन्छ?",
              type: 'account_not_found'
            };
          }
          break;
        case 'add_account':
          response = await this.handleAddAccount(intentData, userId);
          break;
        case 'add_expense':
          response = await this.handleAddExpenseAdvanced(intentData, userId, accountId);
          break;
        case 'lend_money':
          response = await this.handleLendMoney(intentData, userId, accountId);
          break;
        case 'borrow_money':
          response = await this.handleBorrowMoney(intentData, userId, accountId);
          break;
        case 'settle_balance':
          response = await this.handleSettleBalance(intentData, userId, accountId);
          break;
        case 'add_income':
          response = await this.handleAddIncomeAdvanced(intentData, userId, accountId);
          break;
        case 'query_summary':
          response = await this.handleCheckBalance(userId);
          break;
        case 'multiple_transactions':
          response = await this.handleMultipleTransactions(intentData, userId);
          break;
        case 'check_balance':
          response = await this.handleCheckBalance(userId);
          break;
        case 'get_summary':
          response = await this.handleGetSummary(userId, intentData.params || {});
          break;
        case 'list_transactions':
          response = await this.handleListTransactions(userId, intentData.params || {});
          break;
        case 'help':
          response = this.handleHelp();
          break;
        default:
          // Check if it's a greeting
          if (this.isGreeting(message.toLowerCase())) {
            response = this.handleGreeting();
          } 
          // Check if asking for help
          else if (this.isHelp(message.toLowerCase())) {
            response = this.handleHelp();
          }
          // Handle as general conversation using AI
          else {
            response = await this.handleGeneralConversation(message, userId);
          }
      }

      res.json({
        success: true,
        ...response,
        intent: intentData.intent,
        parsedData: intentData
      });

    } catch (error) {
      logger.error('Chat processing error', { error: error.message });
      next(error);
    }
  }

  /**
   * Detect if user is selecting an account
   */
  async detectAccountSelection(message, userId) {
    const lowerMessage = message.toLowerCase().trim();
    
    // Common account keywords
    const accountKeywords = {
      'cash': ['cash', 'नगद', 'nagad'],
      'bank': ['bank', 'बैंक', 'account'],
      'wallet': ['wallet', 'वालेट']
    };

    // Check for keyword match
    for (const [type, keywords] of Object.entries(accountKeywords)) {
      if (keywords.some(kw => lowerMessage.includes(kw))) {
        // Find matching account
        const account = await Account.findOne({
          where: {
            userId,
            isActive: true,
            [Op.or]: [
              { name: { [Op.iLike]: `%${type}%` } },
              { type: type }
            ]
          }
        });
        
        if (account) {
          return account;
        }
      }
    }

    // Try exact name match
    const accounts = await Account.findAll({
      where: { userId, isActive: true }
    });

    for (const account of accounts) {
      if (account.name.toLowerCase() === lowerMessage || 
          lowerMessage.includes(account.name.toLowerCase())) {
        return account;
      }
    }

    return null;
  }

  /**
   * Process pending transaction with selected account
   */
  async processPendingTransaction(req, res, next, pendingTransaction, accountId) {
    try {
      const userId = req.userId;
      
      logger.info('Processing pending transaction', { pendingTransaction, accountId });

      let response;
      switch (pendingTransaction.intent) {
        case 'add_expense':
          response = await this.handleAddExpenseAdvanced(pendingTransaction, userId, accountId);
          break;
        case 'lend_money':
          response = await this.handleLendMoney(pendingTransaction, userId, accountId);
          break;
        case 'borrow_money':
          response = await this.handleBorrowMoney(pendingTransaction, userId, accountId);
          break;
        case 'add_income':
          response = await this.handleAddIncomeAdvanced(pendingTransaction, userId, accountId);
          break;
        default:
          response = {
            message: 'Sorry, could not process that transaction.',
            type: 'error'
          };
      }

      return res.json({
        success: true,
        ...response
      });

    } catch (error) {
      logger.error('Pending transaction error', { error: error.message });
      next(error);
    }
  }

  /**
   * Detect user intent using AI (Ollama)
   */
  async detectIntent(message, language) {
    try {
      const lowerMessage = message.toLowerCase().trim();

      // Quick pattern matching for common intents
      if (this.isGreeting(lowerMessage)) {
        return { type: 'greeting', confidence: 1.0 };
      }

      if (this.isHelp(lowerMessage)) {
        return { type: 'help', confidence: 1.0 };
      }

      // Check for balance queries
      if (lowerMessage.match(/balance|बाँकी|remaining|कति छ|how much/i)) {
        return { type: 'check_balance', confidence: 0.9 };
      }

      // Check for summary/report requests
      if (lowerMessage.match(/summary|report|total|खर्च|आम्दानी|spending/i)) {
        const period = this.extractPeriod(lowerMessage);
        return { type: 'get_summary', params: { period }, confidence: 0.9 };
      }

      // Check for transaction listing
      if (lowerMessage.match(/show|list|recent|last|transactions|लेनदेन/i)) {
        const limit = this.extractNumber(lowerMessage) || 10;
        return { type: 'list_transactions', params: { limit }, confidence: 0.9 };
      }

      // Check for account creation
      if (lowerMessage.match(/create account|new account|add account|खाता बनाउ/i)) {
        const accountName = this.extractAccountName(lowerMessage);
        return { type: 'create_account', params: { name: accountName }, confidence: 0.8 };
      }

      // Check for account update
      if (lowerMessage.match(/update account|change account|खाता अपडेट/i)) {
        return { type: 'update_account', params: {}, confidence: 0.7 };
      }

      // Check for delete transaction
      if (lowerMessage.match(/delete|remove|cancel|हटाउ/i)) {
        return { type: 'delete_transaction', params: {}, confidence: 0.7 };
      }

      // Check if it's an expense (has amount)
      const hasAmount = /\d+|०|१|२|३|४|५|६|७|८|९/.test(message);
      const hasExpenseKeywords = /spent|paid|bought|खर्च|खाएँ|किन|लिएँ|दिएँ/i.test(lowerMessage);
      
      if (hasAmount && (hasExpenseKeywords || message.split(' ').length <= 15)) {
        return { type: 'add_expense', confidence: 0.8 };
      }

      // Check if it's income
      if (lowerMessage.match(/income|earned|received|salary|आम्दानी|पाएँ|कमाएँ/i)) {
        return { type: 'add_income', confidence: 0.8 };
      }

      return { type: 'unknown', confidence: 0.5 };

    } catch (error) {
      logger.error('Intent detection error', { error: error.message });
      return { type: 'unknown', confidence: 0 };
    }
  }

  /**
   * Helper: Check if message is a greeting
   */
  isGreeting(message) {
    const greetings = [
      'hello', 'hi', 'hey', 'namaste', 'नमस्ते', 'नमस्कार',
      'good morning', 'good evening', 'good night', 'sup', 'yo'
    ];
    return greetings.some(g => message === g || message.startsWith(g + ' '));
  }

  /**
   * Helper: Check if message is asking for help
   */
  isHelp(message) {
    return message.match(/help|मद्दत|what can you do|how to use/i);
  }

  /**
   * Helper: Extract period from message
   */
  extractPeriod(message) {
    if (message.match(/today|आज/i)) return 'today';
    if (message.match(/week|हप्ता/i)) return 'week';
    if (message.match(/month|महिना/i)) return 'month';
    if (message.match(/year|वर्ष/i)) return 'year';
    return 'month';
  }

  /**
   * Helper: Extract number from message
   */
  extractNumber(message) {
    const match = message.match(/\d+/);
    return match ? parseInt(match[0]) : null;
  }

  /**
   * Helper: Extract account name from message
   */
  extractAccountName(message) {
    const match = message.match(/account\s+["']?([^"']+)["']?|["']([^"']+)["']\s+account/i);
    return match ? (match[1] || match[2]) : 'New Account';
  }

  /**
   * Handle greeting
   */
  handleGreeting() {
    const greetings = [
      "Hey! 👋 How can I help?",
      "Hi there! 😊",
      "Namaste! 🙏",
      "Hello! What's up?"
    ];
    return {
      message: greetings[Math.floor(Math.random() * greetings.length)],
      type: 'greeting'
    };
  }

  /**
   * Handle help request
   */
  handleHelp() {
    return {
      message: `I can help you with:

💰 Track expenses & income
📊 Check balance & summary
📝 View transactions
🏦 Manage accounts

Just tell me what you need!`,
      type: 'help'
    };
  }

  /**
   * Handle general conversation using AI
   */
  async handleGeneralConversation(message, userId) {
    try {
      // Use Ollama for general conversation
      const aiResponse = await ollamaService.chat(message, []);
      
      return {
        message: aiResponse,
        type: 'general_conversation'
      };
    } catch (error) {
      logger.error('General conversation error', { error: error.message });
      
      // Fallback responses for common questions
      const lowerMessage = message.toLowerCase();
      
      if (lowerMessage.includes('how are you') || lowerMessage.includes('kasto cha')) {
        return {
          message: "I'm doing great! Thanks for asking. 😊 How can I help you today?",
          type: 'general_conversation'
        };
      }
      
      if (lowerMessage.includes('your name') || lowerMessage.includes('timro naam')) {
        return {
          message: "I'm your expense tracking assistant! You can call me Kharcha Bot. 🤖",
          type: 'general_conversation'
        };
      }
      
      if (lowerMessage.includes('thank') || lowerMessage.includes('धन्यवाद')) {
        return {
          message: "You're welcome! 😊 Anything else I can help with?",
          type: 'general_conversation'
        };
      }
      
      // Default friendly response
      return {
        message: "I'm here to help! What would you like to know?",
        type: 'general_conversation'
      };
    }
  }

  /**
   * Handle add expense
   */
  async handleAddExpense(message, userId, language) {
    try {
      // Parse expense
      const parsed = expenseParser.parse(message);

      // Find category
      let category = await Category.findOne({
        where: { 
          name: parsed.category,
          [Op.or]: [{ userId }, { isDefault: true }]
        }
      });

      if (!category) {
        category = await Category.findOne({
          where: { name: 'Other', isDefault: true }
        });
      }

      // Get or create default account
      let account = await Account.findOne({
        where: { userId, isDefault: true }
      });

      if (!account) {
        account = await Account.create({
          userId,
          name: 'Cash',
          type: 'cash',
          balance: 0,
          currency: 'NPR',
          isDefault: true,
          isActive: true
        });
      }

      // Create transaction
      const transaction = await Transaction.create({
        userId,
        categoryId: category.id,
        accountId: account.id,
        amount: parsed.amount,
        type: 'expense',
        description: parsed.items.join(', '),
        date: parsed.date,
        notes: message
      });

      // Update account balance
      account.balance = parseFloat(account.balance) - parseFloat(parsed.amount);
      await account.save();

      return {
        message: `✅ Expense recorded!\n\n💰 Amount: रू ${parsed.amount}\n📁 Category: ${category.name}\n📅 Date: ${new Date(parsed.date).toLocaleDateString()}\n💳 Account: ${account.name}\n\nNew balance: रू ${account.balance}`,
        type: 'transaction_created',
        data: {
          transaction,
          account: { name: account.name, balance: account.balance }
        }
      };
    } catch (error) {
      logger.error('Add expense error', { error: error.message });
      return {
        message: `Sorry, I couldn't add that expense. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle add income
   */
  async handleAddIncome(message, userId, language) {
    try {
      const parsed = expenseParser.parse(message);

      let category = await Category.findOne({
        where: { name: 'Other Income', isDefault: true }
      });

      let account = await Account.findOne({
        where: { userId, isDefault: true }
      });

      if (!account) {
        account = await Account.create({
          userId,
          name: 'Cash',
          type: 'cash',
          balance: 0,
          currency: 'NPR',
          isDefault: true,
          isActive: true
        });
      }

      const transaction = await Transaction.create({
        userId,
        categoryId: category.id,
        accountId: account.id,
        amount: parsed.amount,
        type: 'income',
        description: parsed.items.join(', ') || 'Income',
        date: parsed.date,
        notes: message
      });

      account.balance = parseFloat(account.balance) + parseFloat(parsed.amount);
      await account.save();

      return {
        message: `✅ Income recorded!\n\n💰 Amount: रू ${parsed.amount}\n📁 Category: ${category.name}\n📅 Date: ${new Date(parsed.date).toLocaleDateString()}\n💳 Account: ${account.name}\n\nNew balance: रू ${account.balance}`,
        type: 'transaction_created',
        data: {
          transaction,
          account: { name: account.name, balance: account.balance }
        }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't add that income. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle check balance
   */
  async handleCheckBalance(userId) {
    try {
      const accounts = await Account.findAll({
        where: { userId, isActive: true }
      });

      if (accounts.length === 0) {
        return {
          message: "You don't have any accounts yet. Would you like me to create one?",
          type: 'no_accounts'
        };
      }

      const totalBalance = accounts.reduce((sum, acc) => sum + parseFloat(acc.balance), 0);
      
      let message = `💰 **Your Balance**\n\n`;
      message += `**Total:** रू ${totalBalance.toFixed(2)}\n\n`;
      message += `**Accounts:**\n`;
      accounts.forEach(acc => {
        message += `• ${acc.name}: रू ${parseFloat(acc.balance).toFixed(2)}\n`;
      });

      return {
        message,
        type: 'balance',
        data: { totalBalance, accounts }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't fetch your balance. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle get summary
   */
  async handleGetSummary(userId, params = {}) {
    try {
      const period = params.period || 'month';
      const now = new Date();
      let startDate;

      switch (period) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0));
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'year':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      const transactions = await Transaction.findAll({
        where: {
          userId,
          date: { [Op.gte]: startDate }
        },
        include: [{ model: Category, as: 'category' }]
      });

      const totalIncome = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      const totalExpense = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      const balance = totalIncome - totalExpense;

      // Top categories
      const categoryTotals = {};
      transactions.filter(t => t.type === 'expense').forEach(t => {
        const catName = t.category?.name || 'Other';
        categoryTotals[catName] = (categoryTotals[catName] || 0) + parseFloat(t.amount);
      });

      const topCategories = Object.entries(categoryTotals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

      let message = `📊 **${period.charAt(0).toUpperCase() + period.slice(1)} Summary**\n\n`;
      message += `💰 Income: रू ${totalIncome.toFixed(2)}\n`;
      message += `💸 Expenses: रू ${totalExpense.toFixed(2)}\n`;
      message += `📈 Balance: रू ${balance.toFixed(2)}\n`;
      message += `📝 Transactions: ${transactions.length}\n\n`;

      if (topCategories.length > 0) {
        message += `**Top Spending:**\n`;
        topCategories.forEach(([cat, amount]) => {
          message += `• ${cat}: रू ${amount.toFixed(2)}\n`;
        });
      }

      return {
        message,
        type: 'summary',
        data: { totalIncome, totalExpense, balance, transactionCount: transactions.length, topCategories }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't generate the summary. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle list transactions
   */
  async handleListTransactions(userId, params = {}) {
    try {
      const limit = params.limit || 10;

      const transactions = await Transaction.findAll({
        where: { userId },
        include: [
          { model: Category, as: 'category' },
          { model: Account, as: 'account' }
        ],
        order: [['date', 'DESC'], ['createdAt', 'DESC']],
        limit
      });

      if (transactions.length === 0) {
        return {
          message: "You don't have any transactions yet. Start by telling me what you spent!",
          type: 'no_transactions'
        };
      }

      let message = `📝 **Recent Transactions** (Last ${transactions.length})\n\n`;
      transactions.forEach((t, i) => {
        const icon = t.type === 'income' ? '💰' : '💸';
        const sign = t.type === 'income' ? '+' : '-';
        message += `${i + 1}. ${icon} ${sign}रू ${t.amount} - ${t.category?.name || 'Other'}\n`;
        message += `   ${t.description} (${new Date(t.date).toLocaleDateString()})\n\n`;
      });

      return {
        message,
        type: 'transactions',
        data: { transactions }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't fetch transactions. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle create account
   */
  async handleCreateAccount(userId, params = {}) {
    try {
      const accountName = params.name || 'New Account';

      const account = await Account.create({
        userId,
        name: accountName,
        type: 'cash',
        balance: 0,
        currency: 'NPR',
        isDefault: false,
        isActive: true
      });

      return {
        message: `✅ Account created!\n\n🏦 Name: ${accountName}\n💰 Balance: रू 0\n\nYou can now use this account for transactions!`,
        type: 'account_created',
        data: { account }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't create the account. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle update account
   */
  async handleUpdateAccount(userId, params = {}) {
    try {
      const accounts = await Account.findAll({
        where: { userId, isActive: true }
      });

      if (accounts.length === 0) {
        return {
          message: "You don't have any accounts to update.",
          type: 'no_accounts'
        };
      }

      let message = `🏦 **Your Accounts:**\n\n`;
      accounts.forEach((acc, i) => {
        message += `${i + 1}. ${acc.name} - रू ${parseFloat(acc.balance).toFixed(2)}\n`;
      });
      message += `\nTo update an account, go to Settings > Cash & Accounts`;

      return {
        message,
        type: 'accounts_list',
        data: { accounts }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't fetch accounts. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle delete transaction
   */
  async handleDeleteTransaction(userId, params = {}) {
    try {
      const lastTransaction = await Transaction.findOne({
        where: { userId },
        order: [['createdAt', 'DESC']],
        include: [{ model: Category, as: 'category' }]
      });

      if (!lastTransaction) {
        return {
          message: "You don't have any transactions to delete.",
          type: 'no_transactions'
        };
      }

      return {
        message: `Do you want to delete this transaction?\n\n💸 रू ${lastTransaction.amount} - ${lastTransaction.category?.name}\n${lastTransaction.description}\n\nTo confirm, go to your transaction history and delete it from there.`,
        type: 'delete_confirmation',
        data: { transaction: lastTransaction }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't process that. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle get report
   */
  async handleGetReport(userId, params = {}) {
    // Redirect to summary for now
    return this.handleGetSummary(userId, { period: 'month' });
  }

  /**
   * Handle add expense with advanced intent data
   */
  async handleAddExpenseAdvanced(intentData, userId, accountId = null) {
    try {
      const { amount, category, date, note, needsAccountSelection, followUpQuestion } = intentData;

      // If no account specified, ask user
      if (!accountId && needsAccountSelection) {
        const accounts = await Account.findAll({
          where: { userId, isActive: true },
          attributes: ['id', 'name', 'type', 'balance']
        });

        return {
          message: followUpQuestion,
          type: 'needs_account',
          data: {
            accounts,
            pendingTransaction: intentData
          }
        };
      }

      // Find category
      let categoryObj = await Category.findOne({
        where: { 
          name: category,
          [Op.or]: [{ userId }, { isDefault: true }]
        }
      });

      if (!categoryObj) {
        categoryObj = await Category.findOne({
          where: { name: 'Other', isDefault: true }
        });
      }

      // Get account
      let account;
      if (accountId) {
        account = await Account.findOne({
          where: { id: accountId, userId }
        });
      } else {
        account = await Account.findOne({
          where: { userId, isDefault: true }
        });
      }

      if (!account) {
        account = await Account.create({
          userId,
          name: 'Cash',
          type: 'cash',
          balance: 0,
          currency: 'NPR',
          isDefault: true,
          isActive: true
        });
      }

      // Create transaction
      const transaction = await Transaction.create({
        userId,
        categoryId: categoryObj.id,
        accountId: account.id,
        amount,
        type: 'expense',
        description: category,
        date,
        notes: note
      });

      // Update account balance
      account.balance = parseFloat(account.balance) - parseFloat(amount);
      await account.save();

      return {
        message: `✅ ${intentData.userLanguage === 'ne' ? 'खर्च रेकर्ड भयो!' : 'Expense recorded!'}\n\n💰 रू ${amount}\n📁 ${category}\n📅 ${new Date(date).toLocaleDateString()}\n💳 ${account.name}\n\n${intentData.userLanguage === 'ne' ? 'नयाँ balance:' : 'New balance:'} रू ${account.balance.toFixed(2)}`,
        type: 'transaction_created',
        data: {
          transaction,
          account: { name: account.name, balance: account.balance }
        }
      };
    } catch (error) {
      logger.error('Add expense error', { error: error.message });
      return {
        message: `Sorry, I couldn't add that expense. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle lend money (you gave money to someone)
   */
  async handleLendMoney(intentData, userId, accountId = null) {
    try {
      const { amount, party, date, note, needsAccountSelection, followUpQuestion } = intentData;

      // If no account specified, ask user
      if (!accountId && needsAccountSelection) {
        const accounts = await Account.findAll({
          where: { userId, isActive: true },
          attributes: ['id', 'name', 'type', 'balance']
        });

        return {
          message: followUpQuestion,
          type: 'needs_account',
          data: {
            accounts,
            pendingTransaction: intentData
          }
        };
      }

      // Find or create party
      let partyObj = null;
      if (party) {
        [partyObj] = await Party.findOrCreate({
          where: { userId, name: party },
          defaults: { type: 'customer' }
        });
      }

      // Get account
      let account = accountId 
        ? await Account.findOne({ where: { id: accountId, userId } })
        : await Account.findOne({ where: { userId, isDefault: true } });

      if (!account) {
        return {
          message: 'Please create an account first.',
          type: 'error'
        };
      }

      // Find loan category
      let category = await Category.findOne({
        where: { name: 'Loan Given', isDefault: true }
      });

      if (!category) {
        category = await Category.findOne({
          where: { name: 'Other', isDefault: true }
        });
      }

      // Create transaction
      const transaction = await Transaction.create({
        userId,
        categoryId: category.id,
        accountId: account.id,
        partyId: partyObj?.id,
        amount,
        type: 'expense',
        description: `Lent to ${party || 'someone'}`,
        date,
        notes: note
      });

      // Update account balance
      account.balance = parseFloat(account.balance) - parseFloat(amount);
      await account.save();

      return {
        message: `✅ ${intentData.userLanguage === 'ne' ? 'लोन रेकर्ड भयो!' : 'Loan recorded!'}\n\n💸 ${party || 'kasai'} लाई रू ${amount}\n📅 ${new Date(date).toLocaleDateString()}\n💳 ${account.name}\n\n${intentData.userLanguage === 'ne' ? 'नयाँ balance:' : 'New balance:'} रू ${account.balance.toFixed(2)}`,
        type: 'transaction_created',
        data: { transaction, account, party: partyObj }
      };
    } catch (error) {
      logger.error('Lend money error', { error: error.message });
      return {
        message: `Sorry, I couldn't record that. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle borrow money (you took money from someone)
   */
  async handleBorrowMoney(intentData, userId, accountId = null) {
    try {
      const { amount, party, date, note, needsAccountSelection, followUpQuestion } = intentData;

      // If no account specified, ask user
      if (!accountId && needsAccountSelection) {
        const accounts = await Account.findAll({
          where: { userId, isActive: true },
          attributes: ['id', 'name', 'type', 'balance']
        });

        return {
          message: followUpQuestion || `Which account did you receive it in?`,
          type: 'needs_account',
          data: {
            accounts,
            pendingTransaction: intentData
          }
        };
      }

      // Find or create party
      let partyObj = null;
      if (party) {
        [partyObj] = await Party.findOrCreate({
          where: { userId, name: party },
          defaults: { type: 'supplier' }
        });
      }

      // Get account
      let account = accountId 
        ? await Account.findOne({ where: { id: accountId, userId } })
        : await Account.findOne({ where: { userId, isDefault: true } });

      if (!account) {
        return {
          message: 'Please create an account first.',
          type: 'error'
        };
      }

      // Find loan category
      let category = await Category.findOne({
        where: { name: 'Loan Taken', isDefault: true }
      });

      if (!category) {
        category = await Category.findOne({
          where: { name: 'Other Income', isDefault: true }
        });
      }

      // Create transaction
      const transaction = await Transaction.create({
        userId,
        categoryId: category.id,
        accountId: account.id,
        partyId: partyObj?.id,
        amount,
        type: 'income',
        description: `Borrowed from ${party || 'someone'}`,
        date,
        notes: note
      });

      // Update account balance
      account.balance = parseFloat(account.balance) + parseFloat(amount);
      await account.save();

      return {
        message: `✅ ${intentData.userLanguage === 'ne' ? 'लोन रेकर्ड भयो!' : 'Loan recorded!'}\n\n💰 ${party || 'kasbata'} बाट रू ${amount}\n📅 ${new Date(date).toLocaleDateString()}\n💳 ${account.name}\n\n${intentData.userLanguage === 'ne' ? 'नयाँ balance:' : 'New balance:'} रू ${account.balance.toFixed(2)}`,
        type: 'transaction_created',
        data: { transaction, account, party: partyObj }
      };
    } catch (error) {
      logger.error('Borrow money error', { error: error.message });
      return {
        message: `Sorry, I couldn't record that. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle settle balance
   */
  async handleSettleBalance(intentData, userId, accountId = null) {
    try {
      const { amount, party, date } = intentData;

      return {
        message: `To settle रू ${amount} with ${party || 'someone'}, please use the Parties section in Reports.`,
        type: 'info'
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't process that. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle add income with advanced intent data
   */
  async handleAddIncomeAdvanced(intentData, userId, accountId = null) {
    try {
      const { amount, category, date, note, needsAccountSelection, followUpQuestion } = intentData;

      // If no account specified, ask user
      if (!accountId && needsAccountSelection) {
        const accounts = await Account.findAll({
          where: { userId, isActive: true },
          attributes: ['id', 'name', 'type', 'balance']
        });

        return {
          message: followUpQuestion || `Which account did you receive it in?`,
          type: 'needs_account',
          data: {
            accounts,
            pendingTransaction: intentData
          }
        };
      }

      // Find category
      let categoryObj = await Category.findOne({
        where: { name: 'Other Income', isDefault: true }
      });

      // Get account
      let account = accountId 
        ? await Account.findOne({ where: { id: accountId, userId } })
        : await Account.findOne({ where: { userId, isDefault: true } });

      if (!account) {
        account = await Account.create({
          userId,
          name: 'Cash',
          type: 'cash',
          balance: 0,
          currency: 'NPR',
          isDefault: true,
          isActive: true
        });
      }

      // Create transaction
      const transaction = await Transaction.create({
        userId,
        categoryId: categoryObj.id,
        accountId: account.id,
        amount,
        type: 'income',
        description: category || 'Income',
        date,
        notes: note
      });

      // Update account balance
      account.balance = parseFloat(account.balance) + parseFloat(amount);
      await account.save();

      return {
        message: `✅ ${intentData.userLanguage === 'ne' ? 'आम्दानी रेकर्ड भयो!' : 'Income recorded!'}\n\n💰 रू ${amount}\n📅 ${new Date(date).toLocaleDateString()}\n💳 ${account.name}\n\n${intentData.userLanguage === 'ne' ? 'नयाँ balance:' : 'New balance:'} रू ${account.balance.toFixed(2)}`,
        type: 'transaction_created',
        data: {
          transaction,
          account: { name: account.name, balance: account.balance }
        }
      };
    } catch (error) {
      logger.error('Add income error', { error: error.message });
      return {
        message: `Sorry, I couldn't add that income. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle multiple transactions
   */
  async handleMultipleTransactions(intentData, userId) {
    try {
      const { transactions } = intentData;

      const accounts = await Account.findAll({
        where: { userId, isActive: true },
        attributes: ['id', 'name', 'type', 'balance']
      });

      let message = `I found ${transactions.length} transactions:\n\n`;
      transactions.forEach((t, i) => {
        message += `${i + 1}. ${t.intent === 'add_expense' ? '💸' : '💰'} रू ${t.amount} - ${t.category}\n`;
      });
      message += `\nWhich account should I use for these?`;

      return {
        message,
        type: 'needs_account',
        data: {
          accounts,
          pendingTransactions: transactions
        }
      };
    } catch (error) {
      return {
        message: `Sorry, I couldn't process multiple transactions. ${error.message}`,
        type: 'error'
      };
    }
  }

  /**
   * Handle add account (MODE 3)
   */
  async handleAddAccount(intentData, userId) {
    try {
      const { accountType, accountName, balance, needsMoreInfo, followUpQuestion, missingData } = intentData;

      // If we need more information, ask the user
      if (needsMoreInfo && followUpQuestion) {
        return {
          message: followUpQuestion,
          type: 'needs_more_info',
          data: {
            pendingAccount: intentData,
            missingData
          }
        };
      }

      // We have all the information, create the account
      const account = await Account.create({
        userId,
        name: accountName || accountType,
        type: accountType || 'cash',
        balance: balance || 0,
        currency: 'NPR',
        isDefault: false,
        isActive: true
      });

      const isNepaliStyle = intentData.userLanguage === 'ne' || intentData.userLanguage === 'mixed';
      
      return {
        message: isNepaliStyle 
          ? `ठीक छ 👍 ${accountName} ${balance ? balance + ' balance सहित' : ''} add गरियो`
          : `Thik cha 👍 ${accountName} ${balance ? balance + ' balance sahit' : ''} added`,
        type: 'account_created',
        data: { account }
      };
    } catch (error) {
      logger.error('Add account error', { error: error.message });
      return {
        message: `Sorry, I couldn't add that account. ${error.message}`,
        type: 'error'
      };
    }
  }
}

module.exports = new ChatController();
