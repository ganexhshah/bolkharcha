const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
      unique: true,
      validate: {
        is: /^[+]?[0-9]{10,15}$/
      }
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true,
      unique: true,
      validate: {
        isEmail: true
      }
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: 'Hashed password for password-based authentication'
    },
    emailVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Whether email has been verified'
    },
    failedLoginAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Number of consecutive failed login attempts'
    },
    lockedUntil: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Account locked until this timestamp'
    },
    language: {
      type: DataTypes.ENUM('en', 'ne', 'hi', 'bn'),
      defaultValue: 'en'
    },
    currency: {
      type: DataTypes.ENUM('NPR', 'INR', 'BDT', 'LKR'),
      defaultValue: 'NPR'
    },
    theme: {
      type: DataTypes.ENUM('light', 'dark'),
      defaultValue: 'dark'
    },
    microphoneEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    isVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    lastLoginAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    dailyLimit: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: null,
      comment: 'Daily spending limit'
    },
    monthlyBudget: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: null,
      comment: 'Monthly spending budget'
    }
  }, {
    tableName: 'users',
    timestamps: true,
    indexes: [
      { fields: ['phone'] },
      { fields: ['email'] },
      { fields: ['isActive'] }
    ]
  });

  return User;
};
