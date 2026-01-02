const { User } = require('../models');

// Get user profile
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.userId, {
      attributes: { exclude: ['createdAt', 'updatedAt'] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        language: user.language,
        currency: user.currency,
        theme: user.theme,
        microphoneEnabled: user.microphoneEnabled,
        isVerified: user.isVerified,
        lastLoginAt: user.lastLoginAt,
        dailyLimit: user.dailyLimit,
        monthlyBudget: user.monthlyBudget
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update user profile
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, language, currency, theme, microphoneEnabled } = req.body;

    const user = await User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update fields
    if (name !== undefined) user.name = name;
    if (language !== undefined) user.language = language;
    if (currency !== undefined) user.currency = currency;
    if (theme !== undefined) user.theme = theme;
    if (microphoneEnabled !== undefined) user.microphoneEnabled = microphoneEnabled;

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        language: user.language,
        currency: user.currency,
        theme: user.theme,
        microphoneEnabled: user.microphoneEnabled
      }
    });
  } catch (error) {
    next(error);
  }
};

// Complete onboarding
exports.completeOnboarding = async (req, res, next) => {
  try {
    const { name, language, currency, microphoneEnabled } = req.body;

    const user = await User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update user with onboarding data
    user.name = name;
    user.language = language;
    user.currency = currency;
    user.microphoneEnabled = microphoneEnabled;

    await user.save();

    res.json({
      success: true,
      message: 'Onboarding completed successfully',
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        language: user.language,
        currency: user.currency,
        microphoneEnabled: user.microphoneEnabled
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update budget settings
exports.updateBudget = async (req, res, next) => {
  try {
    const { dailyLimit, monthlyBudget } = req.body;

    const user = await User.findByPk(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update budget fields
    if (dailyLimit !== undefined) user.dailyLimit = dailyLimit;
    if (monthlyBudget !== undefined) user.monthlyBudget = monthlyBudget;

    await user.save();

    res.json({
      success: true,
      message: 'Budget settings updated successfully',
      budget: {
        dailyLimit: user.dailyLimit,
        monthlyBudget: user.monthlyBudget,
        currency: user.currency
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get budget settings
exports.getBudget = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.userId, {
      attributes: ['dailyLimit', 'monthlyBudget', 'currency']
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      budget: {
        dailyLimit: user.dailyLimit,
        monthlyBudget: user.monthlyBudget,
        currency: user.currency
      }
    });
  } catch (error) {
    next(error);
  }
};
