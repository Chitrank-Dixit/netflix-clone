const https = require('https');
const Content = require('../models/Content');
const gridfs = require('./gridfs');
const { transcodeVideo } = require('./hls');

const SAMPLE_VIDEO_URL = 'https://www.w3schools.com/html/mov_bbb.mp4';
const TARGET_TITLES = ["Stranger Things", "Squid Game", "Extraction 2"];

/**
 * Iterates over target titles, downloads a sample video directly to GridFS, 
 * and sequentially runs the HLS transcoding pipeline for each pending title.
 */
async function seedSampleVideos() {
  console.log('[Seeder] Starting background video seeding check...');

  for (const title of TARGET_TITLES) {
    try {
      const content = await Content.findOne({ title });
      if (!content) {
        console.log(`[Seeder] Content item "${title}" not found in database. Skipping.`);
        continue;
      }

      if (content.uploadStatus !== 'pending') {
        console.log(`[Seeder] Content item "${title}" is already in "${content.uploadStatus}" status. Skipping.`);
        continue;
      }

      console.log(`[Seeder] Seeding video for "${title}"...`);

      // 1. Mark status as processing to indicate start of pipeline
      content.uploadStatus = 'processing';
      await content.save();

      console.log(`[Seeder] Downloading sample video from ${SAMPLE_VIDEO_URL} directly into GridFS...`);
      const filename = `${content.slug}-original.mp4`;

      const gridfsFileId = await new Promise((resolve, reject) => {
        https.get(SAMPLE_VIDEO_URL, (response) => {
          if (response.statusCode !== 200) {
            reject(new Error(`HTTP Status Code ${response.statusCode}`));
            return;
          }

          const uploadStream = gridfs.createWriteStream(filename, {
            contentId: content._id.toString(),
            type: 'original'
          });

          response.pipe(uploadStream)
            .on('finish', () => {
              console.log(`[Seeder] Finished uploading raw video for "${title}" to GridFS. ID: ${uploadStream.id}`);
              resolve(uploadStream.id);
            })
            .on('error', (err) => {
              console.error(`[Seeder] Upload stream error for "${title}":`, err);
              reject(err);
            });
        }).on('error', (err) => {
          console.error(`[Seeder] GET request error for "${title}":`, err);
          reject(err);
        });
      });

      content.gridfsFileId = gridfsFileId;
      await content.save();

      // 2. Sequentially transcode HLS streams (to avoid container CPU starvation)
      console.log(`[Seeder] Starting transcoding for "${title}"...`);
      await transcodeVideo(content._id, gridfsFileId);
      console.log(`[Seeder] Transcoding finished for "${title}".`);

    } catch (err) {
      console.error(`[Seeder] Failed to seed video for "${title}":`, err.message);
      try {
        const resetContent = await Content.findOne({ title });
        if (resetContent && resetContent.uploadStatus === 'processing') {
          resetContent.uploadStatus = 'error';
          await resetContent.save();
        }
      } catch (dbErr) {
        console.error(`[Seeder] Failed to reset status for "${title}":`, dbErr.message);
      }
    }
  }

  console.log('[Seeder] Background video seeding check completed.');
}

module.exports = {
  seedSampleVideos
};
