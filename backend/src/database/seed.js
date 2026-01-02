const { Category, sequelize } = require('../models');
const logger = require('../utils/logger');

const defaultCategories = [
  // Expense Categories
  { name: 'Food & Dining', type: 'expense', icon: 'restaurant', color: '#FF6B6B', isDefault: true },
  { name: 'Transportation', type: 'expense', icon: 'car', color: '#4ECDC4', isDefault: true },
  { name: 'Shopping', type: 'expense', icon: 'cart', color: '#45B7D1', isDefault: true },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#96CEB4', isDefault: true },
  { name: 'Bills & Utilities', type: 'expense', icon: 'receipt', color: '#FFEAA7', isDefault: true },
  { name: 'Healthcare', type: 'expense', icon: 'medical', color: '#DFE6E9', isDefault: true },
  { name: 'Education', type: 'expense', icon: 'school', color: '#74B9FF', isDefault: true },
  { name: 'Personal Care', type: 'expense', icon: 'person', color: '#FD79A8', isDefault: true },
  { name: 'Travel', type: 'expense', icon: 'airplane', color: '#A29BFE', isDefault: true },
  { name: 'Groceries', type: 'expense', icon: 'basket', color: '#55EFC4', isDefault: true },
  { name: 'Rent', type: 'expense', icon: 'home', color: '#FAB1A0', isDefault: true },
  { name: 'Insurance', type: 'expense', icon: 'shield-checkmark', color: '#636E72', isDefault: true },
  { name: 'Gifts & Donations', type: 'expense', icon: 'gift', color: '#FD79A8', isDefault: true },
  { name: 'Other', type: 'expense', icon: 'ellipsis-horizontal', color: '#B2BEC3', isDefault: true },

  // Income Categories
  { name: 'Salary', type: 'income', icon: 'cash', color: '#00B894', isDefault: true },
  { name: 'Business', type: 'income', icon: 'briefcase', color: '#0984E3', isDefault: true },
  { name: 'Investments', type: 'income', icon: 'trending-up', color: '#6C5CE7', isDefault: true },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#FDCB6E', isDefault: true },
  { name: 'Rental Income', type: 'income', icon: 'key', color: '#E17055', isDefault: true },
  { name: 'Gifts Received', type: 'income', icon: 'gift', color: '#FD79A8', isDefault: true },
  { name: 'Refunds', type: 'income', icon: 'return-up-back', color: '#74B9FF', isDefault: true },
  { name: 'Other Income', type: 'income', icon: 'add-circle', color: '#55EFC4', isDefault: true }
];

const seedDatabase = async () => {
  try {
    logger.info('Starting database seeding...');

    // Check if categories already exist
    const existingCategories = await Category.count({ where: { isDefault: true } });
    
    if (existingCategories > 0) {
      logger.info(`Database already seeded with ${existingCategories} default categories`);
      return;
    }

    // Insert default categories
    await Category.bulkCreate(defaultCategories);
    
    logger.info(`Successfully seeded ${defaultCategories.length} default categories`);
    logger.info('Database seeding completed!');
  } catch (error) {
    logger.error('Error seeding database:', error);
    throw error;
  }
};

// Run seeder if called directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      logger.info('Seeding process completed');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Seeding process failed:', error);
      process.exit(1);
    });
}

module.exports = seedDatabase;
