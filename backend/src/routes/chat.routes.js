const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const chatController = require('../controllers/chat.controller');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');

// Process chat message
router.post('/message',
  auth,
  [
    body('message').notEmpty().withMessage('Message is required'),
    body('language').optional().isString()
  ],
  validate,
  chatController.processMessage.bind(chatController)
);

module.exports = router;
