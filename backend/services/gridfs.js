const { getBucket } = require('../config/db');
const mongoose = require('mongoose');

/**
 * Open a download stream for a GridFS file by its ObjectId.
 * @param {string|ObjectId} fileId
 * @returns {GridFSBucketReadStream}
 */
function createReadStream(fileId) {
  const bucket = getBucket();
  const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
  return bucket.openDownloadStream(objectId);
}

/**
 * Open a download stream for a GridFS file by its filename and options.
 * Useful if we want to stream by query/name.
 * @param {string} filename
 * @param {object} options
 * @returns {GridFSBucketReadStream}
 */
function createReadStreamByName(filename, options) {
  const bucket = getBucket();
  return bucket.openDownloadStreamByName(filename, options);
}

/**
 * Open an upload stream to GridFS.
 * @param {string} filename
 * @param {object} metadata
 * @returns {GridFSBucketWriteStream}
 */
function createWriteStream(filename, metadata = {}) {
  const bucket = getBucket();
  return bucket.openUploadStream(filename, { metadata });
}

/**
 * Delete a GridFS file by its ObjectId.
 * @param {string|ObjectId} fileId
 */
async function deleteFile(fileId) {
  const bucket = getBucket();
  const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
  await bucket.delete(objectId);
}

/**
 * Find file metadata using a custom query on the files collection.
 * @param {object} query
 * @returns {Promise<object|null>}
 */
async function findFile(query) {
  // Access the files collection under the 'videos' bucket namespace
  const filesCollection = mongoose.connection.db.collection('videos.files');
  return await filesCollection.findOne(query);
}

/**
 * Find files metadata matching a query.
 * @param {object} query
 * @returns {Promise<Array>}
 */
async function findFiles(query) {
  const filesCollection = mongoose.connection.db.collection('videos.files');
  return await filesCollection.find(query).toArray();
}

module.exports = {
  createReadStream,
  createReadStreamByName,
  createWriteStream,
  deleteFile,
  findFile,
  findFiles
};
