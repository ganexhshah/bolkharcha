const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

// Get user profile
router.get('/profile', auth, userController.getProfile);

// Update user profile
router.put('/profile',
  auth,
  [
    body('name').optional().isLength({ min: 2, max: 100 }),
    body('language').optional().isIn(['en', 'ne', 'hi', 'bn']),
    body('currency').optional().isIn(['NPR', 'INR', 'BDT', 'LKR']),
    body('theme').optional().isIn(['light', 'dark'])
  ],
  validate,
  userController.updateProfile
);

// Complete onboarding
router.post('/onboarding',
  auth,
  [
    body('name').notEmpty().isLength({ min: 2, max: 100 }),
    body('language').isIn(['en', 'ne', 'hi', 'bn']),
    body('currency').isIn(['NPR', 'INR', 'BDT', 'LKR']),
    body('microphoneEnabled').isBoolean()
  ],
  validate,
  userController.completeOnboarding
);

// Get budget settings
router.get('/budget', auth, userController.getBudget);

// Update budget settings
router.put('/budget',
  auth,
  [
    body('dailyLimit').optional().isFloat({ min: 0 }),
    body('monthlyBudget').optional().isFloat({ min: 0 })
  ],
  validate,
  userController.updateBudget
);

module.exports = router;
