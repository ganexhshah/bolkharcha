/**
 * Alert Service
 * Checks spending limits and generates warnings
 */

const { Transaction, User } = require('../models');
const { Op } = require('sequelize');

class AlertService {
  /**
   * Check daily and monthly spending limits
   * @param {string} userId - User ID
   * @param {number} amount - New transaction amount
   * @returns {Object} Alerts and spending summary
   */
  async checkLimits(userId, amount) {
    const user = await User.findByPk(userId);
    
    if (!user) {
      return { alerts: [], todaySpent: 0, monthSpent: 0 };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get today's spending
    const todaySpent = await Transaction.sum('amount', {
      where: {
        userId,
        type: 'expense',
        date: { [Op.gte]: today }
      }
    }) || 0;

    // Get month's spending
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthSpent = await Transaction.sum('amount', {
      where: {
        userId,
        type: 'expense',
        date: { [Op.gte]: monthStart }
      }
    }) || 0;

    const alerts = [];
    const newTodaySpent = parseFloat(todaySpent) + parseFloat(amount);
    const newMonthSpent = parseFloat(monthSpent) + parseFloat(amount);

    // Daily limit check
    if (user.dailyLimit && newTodaySpent > user.dailyLimit) {
      alerts.push({
        type: 'warning',
        level: 'high',
        message: `⚠️ Daily limit exceeded! You spent ${user.currency} ${newTodaySpent.toFixed(2)} (limit: ${user.currency} ${user.dailyLimit})`
      });
    } else if (user.dailyLimit && newTodaySpent > (user.dailyLimit * 0.8)) {
      alerts.push({
        type: 'info',
        level: 'medium',
        message: `📊 You've used ${((newTodaySpent / user.dailyLimit) * 100).toFixed(0)}% of your daily limit`
      });
    }

    // Monthly budget check
    if (user.monthlyBudget && newMonthSpent > user.monthlyBudget) {
      alerts.push({
        type: 'warning',
        level: 'high',
        message: `⚠️ Monthly budget exceeded! You spent ${user.currency} ${newMonthSpent.toFixed(2)} (budget: ${user.currency} ${user.monthlyBudget})`
      });
    } else if (user.monthlyBudget && newMonthSpent > (user.monthlyBudget * 0.8)) {
      const percentage = ((newMonthSpent / user.monthlyBudget) * 100).toFixed(0);
      alerts.push({
        type: 'info',
        level: 'medium',
        message: `📊 Monthly spending: ${percentage}% of budget (${user.currency} ${newMonthSpent.toFixed(2)} / ${user.currency} ${user.monthlyBudget})`
      });
    }

    return {
      alerts,
      todaySpent: newTodaySpent,
      monthSpent: newMonthSpent,
      dailyLimit: user.dailyLimit,
      monthlyBudget: user.monthlyBudget,
      currency: user.currency
    };
  }

  /**
   * Get spending status without adding new transaction
   */
  async getSpendingStatus(userId) {
    const user = await User.findByPk(userId);
    
    if (!user) {
      return null;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todaySpent = await Transaction.sum('amount', {
      where: {
        userId,
        type: 'expense',
        date: { [Op.gte]: today }
      }
    }) || 0;

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthSpent = await Transaction.sum('amount', {
      where: {
        userId,
        type: 'expense',
        date: { [Op.gte]: monthStart }
      }
    }) || 0;

    return {
      todaySpent: parseFloat(todaySpent),
      monthSpent: parseFloat(monthSpent),
      dailyLimit: user.dailyLimit,
      monthlyBudget: user.monthlyBudget,
      dailyRemaining: user.dailyLimit ? user.dailyLimit - todaySpent : null,
      monthlyRemaining: user.monthlyBudget ? user.monthlyBudget - monthSpent : null,
      currency: user.currency
    };
  }
}

module.exports = new AlertService();
