const { Transaction, Category, Account, Party } = require('../models');
const { Op } = require('sequelize');

// Search transactions
exports.searchTransactions = async (req, res, next) => {
  try {
    const { 
      q, 
      type, 
      minAmount, 
      maxAmount, 
      startDate, 
      endDate,
      page = 1,
      limit = 20
    } = req.query;

    const offset = (page - 1) * limit;
    const where = { userId: req.userId };

    // Text search in description
    if (q) {
      where.description = { [Op.iLike]: `%${q}%` };
    }

    // Type filter
    if (type && type !== 'all') {
      where.type = type;
    }

    // Amount range
    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount[Op.gte] = parseFloat(minAmount);
      if (maxAmount) where.amount[Op.lte] = parseFloat(maxAmount);
    }

    // Date range
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = startDate;
      if (endDate) where.date[Op.lte] = endDate;
    }

    const { count, rows } = await Transaction.findAndCountAll({
      where,
      include: [
        { model: Category, as: 'category', attributes: ['name', 'icon', 'color'] },
        { model: Account, as: 'account', attributes: ['name', 'type'] },
        { model: Party, as: 'party', attributes: ['name'], required: false }
      ],
      order: [['date', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      results: rows,
      count,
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
