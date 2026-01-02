const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const accountController = require('../controllers/account.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

// Get all accounts
router.get('/', auth, accountController.getAccounts);

// Get single account
router.get('/:id', auth, accountController.getAccount);

// Create account
router.post('/',
  auth,
  [
    body('name').notEmpty().isLength({ min: 2, max: 100 }),
    body('type').isIn(['cash', 'bank', 'card', 'wallet']),
    body('initialBalance').optional().isFloat({ min: 0 }),
    body('currency').optional().isIn(['NPR', 'INR', 'BDT', 'LKR'])
  ],
  validate,
  accountController.createAccount
);

// Update account
router.put('/:id',
  auth,
  [
    body('name').optional().isLength({ min: 2, max: 100 }),
    body('isDefault').optional().isBoolean()
  ],
  validate,
  accountController.updateAccount
);

// Delete account
router.delete('/:id', auth, accountController.deleteAccount);

// Get account transactions
router.get('/:id/transactions', auth, accountController.getAccountTransactions);

module.exports = router;
