const { sequelize } = require('../../models');
const { QueryInterface } = require('sequelize');

/**
 * Migration to add password authentication fields
 */
async function up() {
  const queryInterface = sequelize.getQueryInterface();

  console.log('Adding password authentication fields to users table...');

  // Add password field
  await queryInterface.addColumn('users', 'password', {
    type: sequelize.Sequelize.STRING(255),
    allowNull: true,
    comment: 'Hashed password for password-based authentication'
  });

  // Add emailVerified field
  await queryInterface.addColumn('users', 'emailVerified', {
    type: sequelize.Sequelize.BOOLEAN,
    defaultValue: false,
    comment: 'Whether email has been verified'
  });

  // Add failedLoginAttempts field
  await queryInterface.addColumn('users', 'failedLoginAttempts', {
    type: sequelize.Sequelize.INTEGER,
    defaultValue: 0,
    comment: 'Number of consecutive failed login attempts'
  });

  // Add lockedUntil field
  await queryInterface.addColumn('users', 'lockedUntil', {
    type: sequelize.Sequelize.DATE,
    allowNull: true,
    comment: 'Account locked until this timestamp'
  });

  console.log('Creating password_reset_tokens table...');

  // Create password_reset_tokens table
  await queryInterface.createTable('password_reset_tokens', {
    id: {
      type: sequelize.Sequelize.UUID,
      defaultValue: sequelize.Sequelize.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: sequelize.Sequelize.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onDelete: 'CASCADE'
    },
    token: {
      type: sequelize.Sequelize.STRING(255),
      allowNull: false,
      unique: true
    },
    expiresAt: {
      type: sequelize.Sequelize.DATE,
      allowNull: false
    },
    used: {
      type: sequelize.Sequelize.BOOLEAN,
      defaultValue: false
    },
    createdAt: {
      type: sequelize.Sequelize.DATE,
      allowNull: false,
      defaultValue: sequelize.Sequelize.NOW
    },
    updatedAt: {
      type: sequelize.Sequelize.DATE,
      allowNull: false,
      defaultValue: sequelize.Sequelize.NOW
    }
  });

  // Add indexes
  await queryInterface.addIndex('password_reset_tokens', ['token']);
  await queryInterface.addIndex('password_reset_tokens', ['userId']);
  await queryInterface.addIndex('password_reset_tokens', ['expiresAt']);

  console.log('Password authentication migration completed successfully!');
}

/**
 * Rollback migration
 */
async function down() {
  const queryInterface = sequelize.getQueryInterface();

  console.log('Rolling back password authentication migration...');

  // Drop password_reset_tokens table
  await queryInterface.dropTable('password_reset_tokens');

  // Remove columns from users table
  await queryInterface.removeColumn('users', 'password');
  await queryInterface.removeColumn('users', 'emailVerified');
  await queryInterface.removeColumn('users', 'failedLoginAttempts');
  await queryInterface.removeColumn('users', 'lockedUntil');

  console.log('Password authentication migration rolled back successfully!');
}

// Run migration if called directly
if (require.main === module) {
  up()
    .then(() => {
      console.log('Migration completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = { up, down };
