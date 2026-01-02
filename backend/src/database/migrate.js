const { sequelize } = require('../models');
const logger = require('../utils/logger');
const seedDatabase = require('./seed');

const runMigrations = async () => {
  try {
    logger.info('Starting database migrations...');

    // Test connection
    await sequelize.authenticate();
    logger.info('Database connection established');

    // Sync all models
    await sequelize.sync({ alter: true });
    logger.info('Database synchronized successfully');

    // Run seeders
    await seedDatabase();

    logger.info('Migrations completed successfully!');
  } catch (error) {
    logger.error('Migration failed:', error);
    throw error;
  }
};

// Run migrations if called directly
if (require.main === module) {
  runMigrations()
    .then(() => {
      logger.info('Migration process completed');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Migration process failed:', error);
      process.exit(1);
    });
}

module.exports = runMigrations;
