const express = require('express');
const router = express.Router();
const Content = require('../models/Content');
const gridfs = require('../services/gridfs');
const { protect } = require('../middleware/auth');

/**
 * @route   GET /api/content
 * @desc    Fetch contents optionally filtered by category query
 */
router.get('/', protect, async (req, res, next) => {
  const { category, limit = 20, skip = 0 } = req.query;

  try {
    const filter = {};
    if (category) {
      filter.categories = category;
    }

    const items = await Content.find(filter)
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    res.json(items);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/featured
 * @desc    Get the single featured catalog item (public/protected)
 */
router.get('/featured', async (req, res, next) => {
  try {
    const item = await Content.findOne({ featured: true });
    if (!item) {
      // Fallback to latest item if no item is marked featured
      const fallback = await Content.findOne().sort({ createdAt: -1 });
      return res.json(fallback);
    }
    res.json(item);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/categories
 * @desc    Get standard homepage categories mapping with first 6 items each
 */
router.get('/categories', protect, async (req, res, next) => {
  const categoryNames = [
    "Trending Now",
    "Top 10 in India",
    "New Releases",
    "Award-Winning TV",
    "Action & Adventure",
    "Drama Series"
  ];

  try {
    const categorizedMap = {};
    
    for (const category of categoryNames) {
      categorizedMap[category] = await Content.find({ categories: category })
        .limit(6)
        .sort({ createdAt: -1 });
    }

    res.json(categorizedMap);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/search
 * @desc    Perform case-insensitive fuzzy text title query
 */
router.get('/search', protect, async (req, res, next) => {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Search query q parameter is required.' });
  }

  try {
    const results = await Content.find({
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { genres: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } }
      ]
    });
    res.json(results);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/:id
 * @desc    Get details for a single video item
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    const item = await Content.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Content item not found.' });
    }
    res.json(item);
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/:id/thumbnail
 * @desc    Serve thumbnail graphic directly from GridFS or redirect for external mock seed URLs
 */
router.get('/:id/thumbnail', async (req, res, next) => {
  try {
    const item = await Content.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Content item not found.' });
    }

    // Redirect to mock external URL if seeded
    if (item.thumbnailUrl && item.thumbnailUrl.startsWith('http')) {
      return res.redirect(item.thumbnailUrl);
    }

    // Retrieve file info from GridFS
    const file = await gridfs.findFile({
      'metadata.contentId': req.params.id,
      'metadata.type': 'thumbnail'
    });

    if (!file) {
      return res.status(404).json({ error: 'Thumbnail graphic file not found in GridFS.' });
    }

    // Set correct headers and stream binary image
    res.setHeader('Content-Type', file.contentType || 'image/jpeg');
    const downloadStream = gridfs.createReadStream(file._id);
    downloadStream.pipe(res);

  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/:id/poster
 * @desc    Serve poster graphic directly from GridFS or redirect for external mock seed URLs
 */
router.get('/:id/poster', async (req, res, next) => {
  try {
    const item = await Content.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Content item not found.' });
    }

    // Redirect to mock external URL if seeded
    if (item.posterUrl && item.posterUrl.startsWith('http')) {
      return res.redirect(item.posterUrl);
    }

    // Retrieve file info from GridFS
    const file = await gridfs.findFile({
      'metadata.contentId': req.params.id,
      'metadata.type': 'poster'
    });

    if (!file) {
      return res.status(404).json({ error: 'Poster graphic file not found in GridFS.' });
    }

    // Set correct headers and stream binary image
    res.setHeader('Content-Type', file.contentType || 'image/jpeg');
    const downloadStream = gridfs.createReadStream(file._id);
    downloadStream.pipe(res);

  } catch (error) {
    next(error);
  }
});

module.exports = router;
