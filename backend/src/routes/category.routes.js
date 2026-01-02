const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const categoryController = require('../controllers/category.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

// Get all categories
router.get('/', auth, categoryController.getCategories);

// Create category
router.post('/',
  auth,
  [
    body('name').notEmpty().isLength({ min: 2, max: 100 }),
    body('type').isIn(['income', 'expense']),
    body('icon').optional().isString(),
    body('color').optional().matches(/^#[0-9A-F]{6}$/i)
  ],
  validate,
  categoryController.createCategory
);

// Update category
router.put('/:id',
  auth,
  [
    body('name').optional().isLength({ min: 2, max: 100 }),
    body('icon').optional().isString(),
    body('color').optional().matches(/^#[0-9A-F]{6}$/i)
  ],
  validate,
  categoryController.updateCategory
);

// Delete category
router.delete('/:id', auth, categoryController.deleteCategory);

module.exports = router;
