const express = require('express');
const router = express.Router();
const Content = require('../models/Content');
const gridfs = require('../services/gridfs');
const { protect } = require('../middleware/auth');
const { getBucket } = require('../config/db');

/**
 * @route   GET /api/stream/:contentId/master.m3u8
 * @desc    Generate HLS master playlist dynamically based on catalog DB variant indexes
 */
router.get('/:contentId/master.m3u8', protect, async (req, res, next) => {
  const { contentId } = req.params;

  try {
    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ error: 'Catalog content item not found.' });
    }

    if (content.uploadStatus !== 'ready' || !content.hlsVariants || content.hlsVariants.length === 0) {
      return res.status(404).json({ 
        error: 'Streaming source not ready. Video needs to be uploaded and transcoded first.' 
      });
    }

    // Construct master manifest content
    let masterContent = `#EXTM3U\n#EXT-X-VERSION:3\n`;
    
    for (const variant of content.hlsVariants) {
      let resolutionText = '1280x720';
      if (variant.resolution === '1080p') resolutionText = '1920x1080';
      if (variant.resolution === '720p') resolutionText = '1280x720';
      if (variant.resolution === '480p') resolutionText = '854x480';
      if (variant.resolution === '360p') resolutionText = '640x360';

      masterContent += `#EXT-X-STREAM-INF:BANDWIDTH=${variant.bandwidth},RESOLUTION=${resolutionText}\n`;
      masterContent += `/api/stream/${contentId}/${variant.resolution}/playlist.m3u8\n`;
    }

    res.setHeader('Content-Type', 'application/x-mpegURL');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(masterContent);

  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/stream/:contentId/:resolution/playlist.m3u8
 * @desc    Fetch HLS sub-playlist manifest file out of GridFS bucket
 */
router.get('/:contentId/:resolution/playlist.m3u8', protect, async (req, res, next) => {
  const { contentId, resolution } = req.params;

  try {
    const file = await gridfs.findFile({
      'metadata.contentId': contentId,
      'metadata.resolution': resolution,
      'metadata.type': 'hls-playlist'
    });

    if (!file) {
      return res.status(404).json({ error: `HLS playlist not found for resolution: ${resolution}` });
    }

    res.setHeader('Content-Type', 'application/x-mpegURL');
    res.setHeader('Cache-Control', 'no-cache');

    const downloadStream = gridfs.createReadStream(file._id);
    downloadStream.pipe(res);

  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/stream/:contentId/:resolution/:segment.ts
 * @desc    Pipe TS video segment chunk out of GridFS supporting range byte offsets
 */
router.get('/:contentId/:resolution/:segment.ts', protect, async (req, res, next) => {
  const { contentId, resolution, segment } = req.params;

  try {
    const file = await gridfs.findFile({
      filename: `${segment}.ts`,
      'metadata.contentId': contentId,
      'metadata.resolution': resolution,
      'metadata.type': 'hls-segment'
    });

    if (!file) {
      return res.status(404).json({ error: `Segment ${segment} not found in database.` });
    }

    const range = req.headers.range;
    const bucket = getBucket();

    // Stream with Range Seek boundaries if requested
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : file.length - 1;
      const chunksize = (end - start) + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${file.length}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/MP2T',
        'Cache-Control': 'public, max-age=3600'
      });

      // GridFS download stream is exclusive at end bounds (requires end + 1 offset)
      const downloadStream = bucket.openDownloadStream(file._id, {
        start,
        end: end + 1
      });

      downloadStream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': file.length,
        'Content-Type': 'video/MP2T',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600'
      });

      const downloadStream = bucket.openDownloadStream(file._id);
      downloadStream.pipe(res);
    }

  } catch (error) {
    next(error);
  }
});

module.exports = router;
