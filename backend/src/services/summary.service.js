/**
 * Summary Service
 * Generates daily and monthly spending summaries
 */

const { Transaction, Category, User } = require('../models');
const { Op } = require('sequelize');

class SummaryService {
  /**
   * Get daily spending summary
   */
  async getDailySummary(userId) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const transactions = await Transaction.findAll({
      where: {
        userId,
        date: { [Op.gte]: today }
      },
      include: [{ model: Category, as: 'category' }]
    });

    const expenses = transactions.filter(t => t.type === 'expense');
    const income = transactions.filter(t => t.type === 'income');

    const totalExpense = expenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const totalIncome = income.reduce((sum, t) => sum + parseFloat(t.amount), 0);

    // Calculate category totals
    const categoryTotals = {};
    expenses.forEach(t => {
      const cat = t.category?.name || 'Other';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + parseFloat(t.amount);
    });

    // Get top category
    const topCategory = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])[0];

    const user = await User.findByPk(userId);

    return {
      date: today.toISOString().split('T')[0],
      totalExpense,
      totalIncome,
      netAmount: totalIncome - totalExpense,
      transactionCount: transactions.length,
      expenseCount: expenses.length,
      incomeCount: income.length,
      topCategory: topCategory ? {
        name: topCategory[0],
        amount: topCategory[1]
      } : null,
      categoryBreakdown: categoryTotals,
      dailyLimit: user?.dailyLimit || null,
      remaining: user?.dailyLimit ? user.dailyLimit - totalExpense : null,
      currency: user?.currency || 'NPR'
    };
  }

  /**
   * Get monthly spending summary
   */
  async getMonthlySummary(userId) {
    const today = new Date();
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const transactions = await Transaction.findAll({
      where: {
        userId,
        date: { 
          [Op.gte]: monthStart,
          [Op.lte]: monthEnd
        }
      },
      include: [{ model: Category, as: 'category' }]
    });

    const expenses = transactions.filter(t => t.type === 'expense');
    const income = transactions.filter(t => t.type === 'income');

    const totalExpense = expenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const totalIncome = income.reduce((sum, t) => sum + parseFloat(t.amount), 0);

    // Calculate category totals
    const categoryTotals = {};
    expenses.forEach(t => {
      const cat = t.category?.name || 'Other';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + parseFloat(t.amount);
    });

    // Get top 3 categories
    const topCategories = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amount]) => ({ name, amount }));

    // Calculate daily average
    const daysInMonth = today.getDate();
    const dailyAverage = totalExpense / daysInMonth;

    const user = await User.findByPk(userId);

    return {
      month: monthStart.toISOString().split('T')[0].substring(0, 7),
      totalExpense,
      totalIncome,
      netAmount: totalIncome - totalExpense,
      transactionCount: transactions.length,
      expenseCount: expenses.length,
      incomeCount: income.length,
      topCategories,
      categoryBreakdown: categoryTotals,
      dailyAverage,
      monthlyBudget: user?.monthlyBudget || null,
      remaining: user?.monthlyBudget ? user.monthlyBudget - totalExpense : null,
      budgetUsedPercentage: user?.monthlyBudget ? 
        ((totalExpense / user.monthlyBudget) * 100).toFixed(1) : null,
      currency: user?.currency || 'NPR'
    };
  }

  /**
   * Get weekly summary
   */
  async getWeeklySummary(userId) {
    const today = new Date();
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 7);

    const transactions = await Transaction.findAll({
      where: {
        userId,
        date: { [Op.gte]: weekStart }
      },
      include: [{ model: Category, as: 'category' }]
    });

    const expenses = transactions.filter(t => t.type === 'expense');
    const totalExpense = expenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const user = await User.findByPk(userId);

    return {
      period: 'Last 7 days',
      totalExpense,
      transactionCount: transactions.length,
      dailyAverage: totalExpense / 7,
      currency: user?.currency || 'NPR'
    };
  }

  /**
   * Get category-wise spending for a period
   */
  async getCategorySpending(userId, startDate, endDate) {
    const transactions = await Transaction.findAll({
      where: {
        userId,
        type: 'expense',
        date: {
          [Op.gte]: startDate,
          [Op.lte]: endDate
        }
      },
      include: [{ model: Category, as: 'category' }]
    });

    const categoryTotals = {};
    transactions.forEach(t => {
      const cat = t.category?.name || 'Other';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = {
          name: cat,
          amount: 0,
          count: 0,
          icon: t.category?.icon || '📦',
          color: t.category?.color || '#6B7280'
        };
      }
      categoryTotals[cat].amount += parseFloat(t.amount);
      categoryTotals[cat].count += 1;
    });

    const total = Object.values(categoryTotals)
      .reduce((sum, cat) => sum + cat.amount, 0);

    // Add percentage
    Object.values(categoryTotals).forEach(cat => {
      cat.percentage = total > 0 ? ((cat.amount / total) * 100).toFixed(1) : 0;
    });

    return {
      categories: Object.values(categoryTotals)
        .sort((a, b) => b.amount - a.amount),
      total
    };
  }
}

module.exports = new SummaryService();
