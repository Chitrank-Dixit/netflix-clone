const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  avatar: String, // initials fallback
  plan: { 
    type: String, 
    enum: ['basic', 'standard', 'premium'], 
    default: 'standard' 
  },
  refreshToken: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
