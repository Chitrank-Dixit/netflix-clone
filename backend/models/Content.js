const mongoose = require('mongoose');

const ContentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: String,
  year: Number,
  duration: String, // "2h 15m" or "4 Seasons"
  type: { type: String, enum: ['movie', 'series'], required: true },
  genres: [String],
  cast: [String],
  director: String,
  rating: String, // "U/A 16+", "A", etc.
  matchScore: { type: Number, min: 0, max: 100 },
  thumbnailUrl: String, // served from /api/content/:id/thumbnail
  posterUrl: String, // served from /api/content/:id/poster
  featured: { type: Boolean, default: false },
  isTrending: { type: Boolean, default: false },
  isTopTen: { type: Boolean, default: false },
  isNew: { type: Boolean, default: false },
  categories: [String], // e.g. ["Trending Now", "Top 10 in India"]
  hlsPath: String, // GridFS file path to master.m3u8 (or simply custom name)
  gridfsFileId: { type: mongoose.Schema.Types.ObjectId }, // reference to original video file in GridFS
  hlsVariants: [{
    resolution: String, // "1080p", "720p", "480p", "360p"
    bandwidth: Number, // bits/s
    gridfsFileId: { type: mongoose.Schema.Types.ObjectId } // m3u8 file for this variant
  }],
  uploadStatus: { 
    type: String, 
    enum: ['pending', 'processing', 'ready', 'error'], 
    default: 'pending' 
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Content', ContentSchema);
