const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const transactionRoutes = require('./transaction.routes');
const categoryRoutes = require('./category.routes');
const accountRoutes = require('./account.routes');
const reportRoutes = require('./report.routes');
const notificationRoutes = require('./notification.routes');
const searchRoutes = require('./search.routes');
const chatRoutes = require('./chat.routes');

// Mount routes
router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/transactions', transactionRoutes);
router.use('/categories', categoryRoutes);
router.use('/accounts', accountRoutes);
router.use('/reports', reportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/search', searchRoutes);
router.use('/chat', chatRoutes);

module.exports = router;
