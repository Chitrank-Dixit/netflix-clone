const fs = require('fs');
const path = require('path');
const gridfs = require('./gridfs');
const ffmpeg = require('fluent-ffmpeg');
const Content = require('../models/Content');

/**
 * Runs sequential transcode jobs for a video file in GridFS.
 * @param {string|ObjectId} contentId 
 * @param {string|ObjectId} gridfsFileId 
 */
async function transcodeVideo(contentId, gridfsFileId) {
  let contentDoc;
  try {
    contentDoc = await Content.findById(contentId);
    if (!contentDoc) {
      console.error(`Transcode job skipped: Content metadata ${contentId} not found.`);
      return;
    }
  } catch (dbErr) {
    console.error(`Transcode job aborted: Database lookup error for ${contentId}:`, dbErr.message);
    return;
  }

  const tempDir = path.join('/tmp', contentId.toString());
  const inputPath = path.join(tempDir, 'input.mp4');

  try {
    // 1. Mark status as processing
    contentDoc.uploadStatus = 'processing';
    await contentDoc.save();
    console.log(`Transcode job started for: ${contentDoc.title} (ID: ${contentId})`);

    // Create scratch directory
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // 2. Download original file from GridFS locally to /tmp
    console.log(`Downloading original video ${gridfsFileId} to ${inputPath}...`);
    const readStream = gridfs.createReadStream(gridfsFileId);
    const writeStream = fs.createWriteStream(inputPath);

    await new Promise((resolve, reject) => {
      readStream.pipe(writeStream)
        .on('finish', resolve)
        .on('error', (err) => {
          console.error('Download stream error:', err);
          reject(err);
        });
    });
    console.log('Original video downloaded successfully.');

    // 3. Define target variants for adaptive bitrate streaming
    const variants = [
      { resolution: '1920x1080', scale: '1920:1080', bandwidth: 5000000, label: '1080p' },
      { resolution: '1280x720',  scale: '1280:720',  bandwidth: 2800000, label: '720p'  },
      { resolution: '854x480',   scale: '854:480',   bandwidth: 1400000, label: '480p'  },
      { resolution: '640x360',   scale: '640:360',   bandwidth: 800000,  label: '360p'  }
    ];

    const hlsVariants = [];

    // Run transcoding sequentially to respect resource limits inside Alpine containers
    for (const variant of variants) {
      const variantDir = path.join(tempDir, variant.label);
      if (!fs.existsSync(variantDir)) {
        fs.mkdirSync(variantDir, { recursive: true });
      }

      const playlistPath = path.join(variantDir, 'playlist.m3u8');
      const segmentFilenamePattern = path.join(variantDir, 'seg%03d.ts');

      console.log(`[FFmpeg] Transcoding variant: ${variant.label} (${variant.resolution})...`);

      await new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .output(playlistPath)
          .videoCodec('libx264')
          .audioCodec('aac')
          .audioBitrate(128)
          .videoFilters(`scale=${variant.scale}`)
          .outputOptions([
            '-crf 22',
            '-preset fast',
            '-hls_time 6',
            '-hls_playlist_type vod',
            `-hls_segment_filename ${segmentFilenamePattern}`
          ])
          .on('end', () => {
            console.log(`[FFmpeg] Completed transcoding: ${variant.label}`);
            resolve();
          })
          .on('error', (err) => {
            console.error(`[FFmpeg] Failed transcoding for ${variant.label}:`, err.message);
            reject(err);
          })
          .run();
      });

      // 4. Upload all transcoded segments and playlist for this variant to GridFS
      console.log(`[GridFS] Uploading files for variant: ${variant.label}...`);
      const files = fs.readdirSync(variantDir);
      let playlistGridfsFileId = null;

      for (const file of files) {
        const filePath = path.join(variantDir, file);
        const isPlaylist = file.endsWith('.m3u8');
        const fileType = isPlaylist ? 'hls-playlist' : 'hls-segment';
        
        const metadata = {
          contentId: contentId.toString(),
          resolution: variant.label,
          type: fileType
        };

        const uploadStream = gridfs.createWriteStream(file, metadata);
        
        const fileId = await new Promise((resolveUpload, rejectUpload) => {
          fs.createReadStream(filePath)
            .pipe(uploadStream)
            .on('finish', () => resolveUpload(uploadStream.id))
            .on('error', rejectUpload);
        });

        if (isPlaylist) {
          playlistGridfsFileId = fileId;
        }
      }

      hlsVariants.push({
        resolution: variant.label,
        bandwidth: variant.bandwidth,
        gridfsFileId: playlistGridfsFileId
      });
    }

    // 5. Update DB Content Document upon transcode completion
    contentDoc.uploadStatus = 'ready';
    contentDoc.hlsVariants = hlsVariants;
    contentDoc.hlsPath = `/api/stream/${contentId}/master.m3u8`;
    await contentDoc.save();
    console.log(`[Success] Content ${contentDoc.title} is now READY and adaptive streams are online.`);

  } catch (error) {
    console.error(`[Error] Transcode pipeline failed for content ${contentId}:`, error.message);
    try {
      contentDoc.uploadStatus = 'error';
      await contentDoc.save();
    } catch (dbErr) {
      console.error('Failed to save error status to Content document:', dbErr.message);
    }
  } finally {
    // 6. Remove scratch directory
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log(`[Cleanup] Removed temporary scratch folder: ${tempDir}`);
      }
    } catch (cleanupErr) {
      console.error('Failed to remove temp transcode folder:', cleanupErr.message);
    }
  }
}

module.exports = {
  transcodeVideo
};
