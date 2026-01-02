const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const auth = require('../middleware/auth');

// Get financial summary
router.get('/summary', auth, reportController.getSummary);

// Get income vs expense report
router.get('/income-expense', auth, reportController.getIncomeExpense);

// Get cash in hand
router.get('/cash-in-hand', auth, reportController.getCashInHand);

// Get parties list
router.get('/parties', auth, reportController.getParties);

// Get party statement
router.get('/party-statement/:partyId', auth, reportController.getPartyStatement);

module.exports = router;
