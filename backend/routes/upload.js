const express = require('express');
const router = express.Router();
const multer = require('multer');
const stream = require('stream');
const Content = require('../models/Content');
const gridfs = require('../services/gridfs');
const { transcodeVideo } = require('../services/hls');
const { protect, adminOnly } = require('../middleware/auth');

// Configure multer storage inside memory buffers for direct piping to GridFS
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB video file limit (adjust as needed)
  }
});

// Helper function to safely parse arrays from multipart fields
const parseField = (field) => {
  if (!field) return [];
  if (Array.isArray(field)) return field;
  try {
    const parsed = JSON.parse(field);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {}
  return field.split(',').map(s => s.trim()).filter(Boolean);
};

/**
 * @route   POST /api/upload/video
 * @desc    Submit metadata & raw files for HLS transcoding (protected, admin only)
 */
router.post('/video', protect, adminOnly, upload.fields([
  { name: 'video', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
  { name: 'poster', maxCount: 1 }
]), async (req, res, next) => {
  
  const videoFile = req.files && req.files.video ? req.files.video[0] : null;
  const thumbnailFile = req.files && req.files.thumbnail ? req.files.thumbnail[0] : null;
  const posterFile = req.files && req.files.poster ? req.files.poster[0] : null;

  if (!videoFile) {
    return res.status(400).json({ error: 'Video file is required.' });
  }

  try {
    const slug = (req.body.title || 'untitled').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // 1. Create a Content document in the database
    const content = new Content({
      title: req.body.title || 'Untitled Movie',
      slug: `${slug}-${Date.now()}`, // Unique slug suffix
      description: req.body.description || '',
      year: parseInt(req.body.year, 10) || new Date().getFullYear(),
      duration: req.body.duration || '2h',
      type: req.body.type || 'movie',
      genres: parseField(req.body.genres),
      cast: parseField(req.body.cast),
      director: req.body.director || '',
      rating: req.body.rating || 'U/A 16+',
      matchScore: parseInt(req.body.matchScore, 10) || Math.floor(Math.random() * 30) + 70,
      featured: req.body.featured === 'true' || req.body.featured === true,
      isTrending: req.body.isTrending === 'true' || req.body.isTrending === true,
      isTopTen: req.body.isTopTen === 'true' || req.body.isTopTen === true,
      isNew: req.body.isNew === 'true' || req.body.isNew === true,
      categories: parseField(req.body.categories),
      uploadStatus: 'pending'
    });

    await content.save();

    // 2. Upload raw original video file to GridFS
    console.log(`[Upload] Uploading raw video: ${videoFile.originalname} to GridFS...`);
    const videoUploadStream = gridfs.createWriteStream(videoFile.originalname, {
      contentId: content._id.toString(),
      type: 'original'
    });

    const videoGridfsFileId = await new Promise((resolve, reject) => {
      const bufferStream = new stream.PassThrough();
      bufferStream.end(videoFile.buffer);

      bufferStream.pipe(videoUploadStream)
        .on('finish', () => resolve(videoUploadStream.id))
        .on('error', reject);
    });

    content.gridfsFileId = videoGridfsFileId;

    // 3. Upload thumbnail file to GridFS if submitted
    if (thumbnailFile) {
      console.log(`[Upload] Uploading thumbnail: ${thumbnailFile.originalname} to GridFS...`);
      const thumbnailUploadStream = gridfs.createWriteStream(thumbnailFile.originalname, {
        contentId: content._id.toString(),
        type: 'thumbnail'
      });

      await new Promise((resolve, reject) => {
        const bufferStream = new stream.PassThrough();
        bufferStream.end(thumbnailFile.buffer);

        bufferStream.pipe(thumbnailUploadStream)
          .on('finish', resolve)
          .on('error', reject);
      });

      content.thumbnailUrl = `/api/content/${content._id}/thumbnail`;
    }

    // 4. Upload poster file to GridFS if submitted
    if (posterFile) {
      console.log(`[Upload] Uploading poster: ${posterFile.originalname} to GridFS...`);
      const posterUploadStream = gridfs.createWriteStream(posterFile.originalname, {
        contentId: content._id.toString(),
        type: 'poster'
      });

      await new Promise((resolve, reject) => {
        const bufferStream = new stream.PassThrough();
        bufferStream.end(posterFile.buffer);

        bufferStream.pipe(posterUploadStream)
          .on('finish', resolve)
          .on('error', reject);
      });

      content.posterUrl = `/api/content/${content._id}/poster`;
    }

    await content.save();

    // 5. Trigger sequential HLS Transcoder worker asynchronously
    transcodeVideo(content._id, videoGridfsFileId).catch(err => {
      console.error(`[Transcode Trigger Failed] contentId: ${content._id}. Error:`, err);
    });

    res.status(202).json({
      contentId: content._id,
      uploadStatus: 'processing'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/upload/status/:contentId
 * @desc    Query the current upload and transcoding status of a video
 */
router.get('/status/:contentId', protect, async (req, res, next) => {
  try {
    const content = await Content.findById(req.params.contentId);
    if (!content) {
      return res.status(404).json({ error: 'Content record not found.' });
    }

    res.json({
      contentId: content._id,
      uploadStatus: content.uploadStatus,
      hlsVariants: content.hlsVariants || []
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
