const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Account = sequelize.define('Account', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    type: {
      type: DataTypes.ENUM('cash', 'bank', 'card', 'wallet'),
      allowNull: false
    },
    balance: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0,
      allowNull: false
    },
    currency: {
      type: DataTypes.STRING(3),
      defaultValue: 'NPR'
    },
    isDefault: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    bankName: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    accountNumber: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    tableName: 'accounts',
    timestamps: true,
    indexes: [
      { fields: ['userId'] },
      { fields: ['type'] },
      { fields: ['isDefault'] }
    ]
  });

  return Account;
};
