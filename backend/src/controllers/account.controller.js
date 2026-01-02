const { Account, Transaction } = require('../models');
const { Op } = require('sequelize');

// Get all accounts
exports.getAccounts = async (req, res, next) => {
  try {
    const accounts = await Account.findAll({
      where: { userId: req.userId, isActive: true },
      order: [['isDefault', 'DESC'], ['name', 'ASC']]
    });

    res.json({
      success: true,
      accounts
    });
  } catch (error) {
    next(error);
  }
};

// Get single account
exports.getAccount = async (req, res, next) => {
  try {
    const account = await Account.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    res.json({
      success: true,
      account
    });
  } catch (error) {
    next(error);
  }
};

// Create account
exports.createAccount = async (req, res, next) => {
  try {
    const { name, type, initialBalance, currency, bankName, accountNumber } = req.body;

    // If this is the first account, make it default
    const accountCount = await Account.count({
      where: { userId: req.userId }
    });

    const account = await Account.create({
      userId: req.userId,
      name,
      type,
      balance: initialBalance || 0,
      currency: currency || 'NPR',
      isDefault: accountCount === 0,
      bankName,
      accountNumber
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      account
    });
  } catch (error) {
    next(error);
  }
};

// Update account
exports.updateAccount = async (req, res, next) => {
  try {
    const account = await Account.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const { name, bankName, accountNumber, isDefault } = req.body;

    // If setting as default, unset other defaults
    if (isDefault) {
      await Account.update(
        { isDefault: false },
        { where: { userId: req.userId, id: { [Op.ne]: account.id } } }
      );
    }

    await account.update({
      name: name || account.name,
      bankName: bankName !== undefined ? bankName : account.bankName,
      accountNumber: accountNumber !== undefined ? accountNumber : account.accountNumber,
      isDefault: isDefault !== undefined ? isDefault : account.isDefault
    });

    res.json({
      success: true,
      message: 'Account updated successfully',
      account
    });
  } catch (error) {
    next(error);
  }
};

// Delete account
exports.deleteAccount = async (req, res, next) => {
  try {
    const account = await Account.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    // Check if account has transactions
    const transactionCount = await Transaction.count({
      where: { accountId: account.id }
    });

    if (transactionCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete account with existing transactions'
      });
    }

    // Soft delete
    account.isActive = false;
    await account.save();

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Get account transactions
exports.getAccountTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const account = await Account.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found'
      });
    }

    const { count, rows } = await Transaction.findAndCountAll({
      where: { accountId: account.id, userId: req.userId },
      order: [['date', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      account: {
        id: account.id,
        name: account.name,
        balance: account.balance
      },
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
