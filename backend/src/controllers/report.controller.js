const { Transaction, Category, Account, Party, sequelize } = require('../models');
const { Op } = require('sequelize');

// Get financial summary
exports.getSummary = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const where = { userId: req.userId };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = startDate;
      if (endDate) where.date[Op.lte] = endDate;
    }

    // Get totals
    const income = await Transaction.sum('amount', {
      where: { ...where, type: 'income' }
    }) || 0;

    const expense = await Transaction.sum('amount', {
      where: { ...where, type: 'expense' }
    }) || 0;

    // Get transaction count
    const transactionCount = await Transaction.count({ where });

    // Get top categories
    const topCategories = await Transaction.findAll({
      where: { ...where, type: 'expense' },
      attributes: [
        'categoryId',
        [sequelize.fn('SUM', sequelize.col('amount')), 'total'],
        [sequelize.fn('COUNT', sequelize.col('Transaction.id')), 'count']
      ],
      include: [{
        model: Category,
        as: 'category',
        attributes: ['name', 'icon', 'color']
      }],
      group: ['categoryId', 'category.id'],
      order: [[sequelize.fn('SUM', sequelize.col('amount')), 'DESC']],
      limit: 5
    });

    const formattedCategories = topCategories.map(cat => ({
      category: cat.category.name,
      icon: cat.category.icon,
      color: cat.category.color,
      amount: parseFloat(cat.dataValues.total),
      count: parseInt(cat.dataValues.count),
      percentage: expense > 0 ? ((parseFloat(cat.dataValues.total) / expense) * 100).toFixed(1) : 0
    }));

    // Calculate daily average
    const days = startDate && endDate 
      ? Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1
      : 30;
    const dailyAverage = expense / days;

    // Get total balance from all active accounts
    const accounts = await Account.findAll({
      where: { 
        userId: req.userId,
        isActive: true 
      },
      attributes: ['balance']
    });
    const totalAccountBalance = accounts.reduce((sum, acc) => sum + parseFloat(acc.balance || 0), 0);

    res.json({
      success: true,
      summary: {
        totalIncome: parseFloat(income).toFixed(2),
        totalExpense: parseFloat(expense).toFixed(2),
        balance: totalAccountBalance.toFixed(2), // Use actual account balance instead of income - expense
        transactionCount,
        dailyAverage: dailyAverage.toFixed(2),
        topCategories: formattedCategories
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get income vs expense report
exports.getIncomeExpense = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    // Get monthly data
    const transactions = await Transaction.findAll({
      where: {
        userId: req.userId,
        ...(startDate && { date: { [Op.gte]: startDate } }),
        ...(endDate && { date: { [Op.lte]: endDate } })
      },
      attributes: [
        [sequelize.fn('DATE_TRUNC', 'month', sequelize.col('date')), 'month'],
        'type',
        [sequelize.fn('SUM', sequelize.col('amount')), 'total']
      ],
      group: [sequelize.fn('DATE_TRUNC', 'month', sequelize.col('date')), 'type'],
      order: [[sequelize.fn('DATE_TRUNC', 'month', sequelize.col('date')), 'ASC']]
    });

    // Format monthly data
    const monthlyData = {};
    transactions.forEach(t => {
      const month = t.dataValues.month;
      if (!monthlyData[month]) {
        monthlyData[month] = { month, income: 0, expense: 0, balance: 0 };
      }
      if (t.type === 'income') {
        monthlyData[month].income = parseFloat(t.dataValues.total);
      } else {
        monthlyData[month].expense = parseFloat(t.dataValues.total);
      }
      monthlyData[month].balance = monthlyData[month].income - monthlyData[month].expense;
    });

    // Get category breakdown
    const categoryBreakdown = await Transaction.findAll({
      where: {
        userId: req.userId,
        ...(startDate && { date: { [Op.gte]: startDate } }),
        ...(endDate && { date: { [Op.lte]: endDate } })
      },
      attributes: [
        [sequelize.col('Transaction.type'), 'type'],
        'categoryId',
        [sequelize.fn('SUM', sequelize.col('amount')), 'total']
      ],
      include: [{
        model: Category,
        as: 'category',
        attributes: ['name', 'icon', 'color']
      }],
      group: ['Transaction.type', 'Transaction.categoryId', 'category.id', 'category.name', 'category.icon', 'category.color'],
      order: [[sequelize.fn('SUM', sequelize.col('amount')), 'DESC']]
    });

    const breakdown = {
      income: [],
      expense: []
    };

    categoryBreakdown.forEach(item => {
      const transactionType = item.dataValues.type || item.type;
      const data = {
        category: item.category.name,
        icon: item.category.icon,
        color: item.category.color,
        amount: parseFloat(item.dataValues.total)
      };
      if (breakdown[transactionType]) {
        breakdown[transactionType].push(data);
      }
    });

    res.json({
      success: true,
      monthly: Object.values(monthlyData),
      categoryBreakdown: breakdown
    });
  } catch (error) {
    next(error);
  }
};

// Get cash in hand
exports.getCashInHand = async (req, res, next) => {
  try {
    const accounts = await Account.findAll({
      where: { 
        userId: req.userId, 
        type: 'cash',
        isActive: true 
      },
      attributes: ['id', 'name', 'balance']
    });

    const totalCash = accounts.reduce((sum, acc) => sum + parseFloat(acc.balance), 0);

    res.json({
      success: true,
      totalCash: totalCash.toFixed(2),
      accounts: accounts.map(acc => ({
        id: acc.id,
        name: acc.name,
        balance: parseFloat(acc.balance).toFixed(2)
      }))
    });
  } catch (error) {
    next(error);
  }
};

// Get parties list
exports.getParties = async (req, res, next) => {
  try {
    const parties = await Party.findAll({
      where: { userId: req.userId },
      attributes: [
        'id',
        'name',
        'phone',
        'email'
      ]
    });

    // Get transaction summary for each party
    const partiesWithTransactions = await Promise.all(
      parties.map(async (party) => {
        const transactions = await Transaction.findAll({
          where: { partyId: party.id, userId: req.userId },
          attributes: [
            [sequelize.fn('SUM', sequelize.col('Transaction.amount')), 'totalAmount'],
            [sequelize.fn('COUNT', sequelize.col('Transaction.id')), 'transactionCount'],
            [sequelize.fn('MAX', sequelize.col('Transaction.date')), 'lastTransaction']
          ]
        });

        return {
          id: party.id,
          name: party.name,
          phone: party.phone,
          email: party.email,
          totalAmount: parseFloat(transactions[0]?.dataValues.totalAmount || 0).toFixed(2),
          transactionCount: parseInt(transactions[0]?.dataValues.transactionCount || 0),
          lastTransaction: transactions[0]?.dataValues.lastTransaction
        };
      })
    );

    res.json({
      success: true,
      parties: partiesWithTransactions
    });
  } catch (error) {
    next(error);
  }
};

// Get party statement
exports.getPartyStatement = async (req, res, next) => {
  try {
    const party = await Party.findOne({
      where: { id: req.params.partyId, userId: req.userId }
    });

    if (!party) {
      return res.status(404).json({
        success: false,
        message: 'Party not found'
      });
    }

    const transactions = await Transaction.findAll({
      where: { partyId: party.id, userId: req.userId },
      include: [
        { model: Category, as: 'category', attributes: ['name', 'icon', 'color'] },
        { model: Account, as: 'account', attributes: ['name'] }
      ],
      order: [['date', 'DESC']]
    });

    const totalAmount = transactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);

    res.json({
      success: true,
      party: {
        id: party.id,
        name: party.name,
        phone: party.phone,
        email: party.email,
        address: party.address
      },
      totalAmount: totalAmount.toFixed(2),
      transactionCount: transactions.length,
      transactions
    });
  } catch (error) {
    next(error);
  }
};
