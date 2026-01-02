const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');

// Send OTP
router.post('/send-otp',
  [
    body('type').isIn(['phone', 'email']).withMessage('Type must be phone or email'),
    body('value').notEmpty().withMessage('Phone or email is required')
  ],
  validate,
  authController.sendOTP
);

// Verify OTP
router.post('/verify-otp',
  [
    body('type').isIn(['phone', 'email']).withMessage('Type must be phone or email'),
    body('value').notEmpty().withMessage('Phone or email is required'),
    body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
  ],
  validate,
  authController.verifyOTP
);

// Resend OTP
router.post('/resend-otp',
  [
    body('type').isIn(['phone', 'email']).withMessage('Type must be phone or email'),
    body('value').notEmpty().withMessage('Phone or email is required')
  ],
  validate,
  authController.resendOTP
);

// Register with password
router.post('/register',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('name').notEmpty().withMessage('Name is required')
  ],
  validate,
  authController.register
);

// Verify registration OTP
router.post('/verify-registration',
  [
    body('tempToken').notEmpty().withMessage('Verification token is required'),
    body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
  ],
  validate,
  authController.verifyRegistration
);

// Login with password
router.post('/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
  ],
  validate,
  authController.login
);

// Forgot password
router.post('/forgot-password',
  [
    body('email').isEmail().withMessage('Valid email is required')
  ],
  validate,
  authController.forgotPassword
);

// Reset password
router.post('/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  ],
  validate,
  authController.resetPassword
);

// Change password (authenticated)
router.post('/change-password',
  auth,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
  ],
  validate,
  authController.changePassword
);

// Google OAuth routes
router.get('/google', authController.googleAuth);
router.get('/google/callback', authController.googleCallback);

module.exports = router;
