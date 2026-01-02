const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const transactionController = require('../controllers/transaction.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

// Get all transactions
router.get('/', auth, transactionController.getTransactions);

// Summary endpoints (must be before /:id to avoid route conflict)
router.get('/summary/daily', auth, transactionController.getDailySummary);
router.get('/summary/monthly', auth, transactionController.getMonthlySummary);
router.get('/summary/weekly', auth, transactionController.getWeeklySummary);

// Alert endpoint (must be before /:id to avoid route conflict)
router.get('/spending-status', auth, transactionController.getSpendingStatus);

// Get single transaction
router.get('/:id', auth, transactionController.getTransaction);

// Create transaction
router.post('/',
  auth,
  [
    body('categoryId').isUUID().withMessage('Valid category ID required'),
    body('accountId').isUUID().withMessage('Valid account ID required'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be positive'),
    body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
    body('date').optional().isDate(),
    body('paymentMethod').optional().isIn(['cash', 'card', 'upi', 'bank', 'other'])
  ],
  validate,
  transactionController.createTransaction
);

// Update transaction
router.put('/:id',
  auth,
  [
    body('categoryId').optional().isUUID(),
    body('accountId').optional().isUUID(),
    body('amount').optional().isFloat({ min: 0 }),
    body('type').optional().isIn(['income', 'expense']),
    body('date').optional().isDate()
  ],
  validate,
  transactionController.updateTransaction
);

// Delete transaction
router.delete('/:id', auth, transactionController.deleteTransaction);

// Process voice input
router.post('/voice', auth, transactionController.processVoice);

// Process text input
router.post('/text',
  auth,
  [body('text').notEmpty().withMessage('Text is required')],
  validate,
  transactionController.processText
);

module.exports = router;
