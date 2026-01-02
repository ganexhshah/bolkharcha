const express = require('express');
const router = express.Router();
const searchController = require('../controllers/search.controller');
const auth = require('../middleware/auth');

// Search transactions
router.get('/transactions', auth, searchController.searchTransactions);

module.exports = router;
