const { Category } = require('../models');
const { Op } = require('sequelize');

// Get all categories
exports.getCategories = async (req, res, next) => {
  try {
    const { type } = req.query;
    const where = {
      [Op.or]: [
        { userId: req.userId },
        { isDefault: true }
      ],
      isActive: true
    };

    if (type && type !== 'all') {
      where.type = type;
    }

    const categories = await Category.findAll({
      where,
      order: [['isDefault', 'DESC'], ['name', 'ASC']]
    });

    res.json({
      success: true,
      categories
    });
  } catch (error) {
    next(error);
  }
};

// Create category
exports.createCategory = async (req, res, next) => {
  try {
    const { name, type, icon, color } = req.body;

    const category = await Category.create({
      userId: req.userId,
      name,
      type,
      icon: icon || 'folder',
      color: color || '#10B981',
      isDefault: false
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category
    });
  } catch (error) {
    next(error);
  }
};

// Update category
exports.updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found or cannot be modified'
      });
    }

    const { name, icon, color, isActive } = req.body;

    await category.update({
      name: name || category.name,
      icon: icon || category.icon,
      color: color || category.color,
      isActive: isActive !== undefined ? isActive : category.isActive
    });

    res.json({
      success: true,
      message: 'Category updated successfully',
      category
    });
  } catch (error) {
    next(error);
  }
};

// Delete category
exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      where: { id: req.params.id, userId: req.userId, isDefault: false }
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found or cannot be deleted'
      });
    }

    // Soft delete
    category.isActive = false;
    await category.save();

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
