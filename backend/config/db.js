const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

let bucket;

async function connectDB() {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://mongo:27017/netflix');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    // Initialize GridFS bucket for streaming video components
    bucket = new GridFSBucket(mongoose.connection.db, {
      bucketName: 'videos'
    });
    console.log('GridFS Bucket initialized successfully');
  } catch (error) {
    console.error(`Database connection error: ${error.message}`);
    process.exit(1);
  }
}

function getBucket() {
  if (!bucket) {
    throw new Error('GridFS Bucket not initialized. Connect to the database first.');
  }
  return bucket;
}

module.exports = {
  connectDB,
  getBucket,
  mongoose
};
