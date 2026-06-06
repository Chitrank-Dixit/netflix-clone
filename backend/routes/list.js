const express = require('express');
const router = express.Router();
const List = require('../models/List');
const { protect } = require('../middleware/auth');

/**
 * @route   GET /api/list
 * @desc    Get current user's list populated with catalog item details
 */
router.get('/', protect, async (req, res, next) => {
  try {
    const listItems = await List.find({ userId: req.user._id })
      .populate('contentId')
      .sort({ addedAt: -1 });

    // Expose populated content entries, filtering out null references if any
    const movies = listItems.map(item => item.contentId).filter(Boolean);
    res.json(movies);

  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/list
 * @desc    Add a content catalog item to user's list
 */
router.post('/', protect, async (req, res, next) => {
  const { contentId } = req.body;

  if (!contentId) {
    return res.status(400).json({ error: 'contentId parameter is required.' });
  }

  try {
    const existing = await List.findOne({ userId: req.user._id, contentId });
    if (existing) {
      return res.status(400).json({ error: 'Content already exists in user list.' });
    }

    const item = new List({
      userId: req.user._id,
      contentId
    });
    await item.save();

    // Return the updated list for client UI sync
    const listItems = await List.find({ userId: req.user._id })
      .populate('contentId')
      .sort({ addedAt: -1 });
    const movies = listItems.map(item => item.contentId).filter(Boolean);
    
    res.status(201).json(movies);

  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/list/:contentId
 * @desc    Remove content item from user list
 */
router.delete('/:contentId', protect, async (req, res, next) => {
  const { contentId } = req.params;

  try {
    await List.findOneAndDelete({ userId: req.user._id, contentId });

    // Return updated list
    const listItems = await List.find({ userId: req.user._id })
      .populate('contentId')
      .sort({ addedAt: -1 });
    const movies = listItems.map(item => item.contentId).filter(Boolean);

    res.json(movies);

  } catch (error) {
    next(error);
  }
});

module.exports = router;
