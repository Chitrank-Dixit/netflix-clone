# Full-Stack HLS Adaptive Streaming Netflix Clone

This project is a high-scale, containerized Netflix clone built from scratch. It features dynamic Adaptive Bitrate HLS streaming, database storage inside a MongoDB GridFS bucket, and an Express 5 backend with a responsive vanilla JavaScript Single Page Application (SPA) frontend.

---

## Architecture Overview

```
netflix-clone/
├── backend/
│   ├── server.js              # Express app entry point & seeders
│   ├── config/
│   │   └── db.js              # Mongoose database & GridFSBucket config
│   ├── models/
│   │   ├── Content.js         # Video metadata Mongoose schema
│   │   ├── User.js            # User accounts Mongoose schema
│   │   └── List.js            # User bookmarks Mongoose schema
│   ├── routes/
│   │   ├── auth.js            # User auth endpoints (login, register, refresh)
│   │   ├── content.js         # Content browsing, search, and image endpoints
│   │   ├── stream.js          # Dynamic HLS manifest & range segment streams
│   │   ├── upload.js          # Admin upload endpoints
│   │   └── list.js            # User listCRUD operations
│   ├── middleware/
│   │   ├── auth.js            # JWT access token & admin checkers
│   │   └── errorHandler.js    # Unhandled server errors formatting
│   ├── services/
│   │   ├── gridfs.js          # MongoDB GridFS read/write streams helpers
│   │   └── hls.js             # Sequential FFmpeg transcode pipeline
│   └── Dockerfile             # Alpine Node 20 runtime installing FFmpeg
├── frontend/
│   └── index.html             # HTML5 SPA client with HLS.js custom player & Admin panel
└── docker-compose.yml         # Container coordinator (db, backend, web server)
```

---

## Tech Stack

* **Backend**: Node.js 20, Express 5, Mongoose 8, MongoDB 7, JWT authentication, `fluent-ffmpeg` for adaptive encoding.
* **Frontend**: Vanilla JavaScript (SPA), inline CSS layout, HLS.js, Lucide SVG inline icons.
* **Infrastructure**: Docker Compose, running MongoDB, Node backend, and Nginx serving client files on port `3000`.

---

## Getting Started

### Prerequisites

* [Docker](https://www.docker.com/) and Docker Compose installed on your system.

### Running the Application

1. Open your terminal in the project root folder.
2. Build and launch the containerized application:
   ```bash
   docker-compose up --build
   ```
3. The server will automatically connect to MongoDB and seed **30 mock content documents** into the catalog database if empty.
4. Open your web browser and navigate to:
   **[http://localhost:3000](http://localhost:3000)**

---

## Seeding & Authentication

* **Automatic Seed**: Seeding creates 30 shows and movies mapping popular Netflix originals across categories (Sci-Fi, Crime, Action, etc.).
* **Admin Login**:
  - Email: `admin@netflix.local`
  - Password: `admin` (Or register a new admin/user using the tab switchers).

---

## Administrative Video Uploads

Admins can upload video files and trigger the transcoding pipeline:

### 1. Via Frontend UI Panel
1. Log in to the application.
2. Search for `/admin` in the search bar (or append `?admin=1` to the URL).
3. Fill out the catalog metadata, select a local `.mp4` video file, a poster, and a thumbnail.
4. Click **Upload and Transcode Video**.
5. The panel will upload the files to GridFS and start polling the backend transcode worker status every 3 seconds, showing:
   - `Uploading...` -> `Transcoding 1080p...` -> `Transcoding 720p...` -> `Ready ✓`

### 2. Via REST API (POST Request)
* Endpoint: `POST http://localhost:5001/api/upload/video`
* Authorization: `Bearer <accessToken>`
* Body (`multipart/form-data`):
  - `video` (file)
  - `thumbnail` (file, optional)
  - `poster` (file, optional)
  - `title`, `description`, `year`, `duration`, `genres`, `cast`, `director`, `rating`, `categories`

Once uploaded, the backend pipes the video to `/tmp/`, transcodes it sequentially to 4 HLS qualities (1080p, 720p, 480p, 360p) using FFmpeg, uploads manifests and chunks to GridFS, and cleans up local scratch spaces.

---

## Key Features & Quality Controls

* **Adaptive Playback**: Custom HTML5 video controls with a dropdown for forcing resolutions (1080p, 720p, 480p, 360p) or enabling "Auto" quality.
* **Buffered Ranges**: Tracks Hls.js segment loaded bytes and visualizes buffered timeline track colors.
* **HTTP Byte Range Seek**: The `/api/stream` endpoint supports range-header seeking on GridFS streams to allow instant timeline scrub play.
* **Security Guards**: JWT access tokens are validated on all streaming manifest and segment requests. HLS.js uses `xhrSetup` to attach Bearer header tokens to all chunk requests.
