const mongoose = require('mongoose');

const ListSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  contentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Content', 
    required: true 
  },
  addedAt: { type: Date, default: Date.now }
});

// Compound index to ensure uniqueness for (userId, contentId) pairs
ListSchema.index({ userId: 1, contentId: 1 }, { unique: true });

module.exports = mongoose.model('List', ListSchema);
