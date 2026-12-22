const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { Pool } = require('pg');
const cloudinary = require('cloudinary').v2;
const crypto = require('crypto');

// Đường dẫn thư mục public và uploads
const publicPath = __dirname.endsWith('src')
  ? path.join(__dirname, 'public')
  : path.join(__dirname, 'src', 'public');

const localUploadDir = path.join(publicPath, 'uploads');
if (!fs.existsSync(localUploadDir)) {
  fs.mkdirSync(localUploadDir, { recursive: true });
}

// ==========================================
// CẤU HÌNH LƯU TRỮ ẢNH (CLOUDINARY + FALLBACK LOCAL)
// ==========================================
const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF)!'));
    }
  }
});

// ==========================================
// CẤU HÌNH DATABASE (NEON DB + FALLBACK JSON)
// ==========================================
const hasDatabase = Boolean(process.env.DATABASE_URL);
const pool = hasDatabase
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    })
  : null;

const localDbPath = path.join(__dirname, 'custom-images.json');

async function ensureImagesTable() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS custom_images (
      target_type VARCHAR(20) NOT NULL,
      target_id VARCHAR(255) NOT NULL,
      image_url TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (target_type, target_id)
    );
  `);
}

function readLocalImages() {
  try {
    if (fs.existsSync(localDbPath)) {
      return JSON.parse(fs.readFileSync(localDbPath, 'utf8'));
    }
  } catch (err) {
    console.error('Lỗi đọc custom-images.json:', err);
  }
  return { generals: {}, cards: {} };
}

function writeLocalImages(data) {
  fs.writeFileSync(localDbPath, JSON.stringify(data, null, 2), 'utf8');
}

async function getAllCustomImages() {
  if (pool) {
    try {
      await ensureImagesTable();
      const result = await pool.query('SELECT target_type, target_id, image_url FROM custom_images');
      const mapped = { generals: {}, cards: {} };
      result.rows.forEach(row => {
        if (row.target_type === 'general') mapped.generals[row.target_id] = row.image_url;
        if (row.target_type === 'card') mapped.cards[row.target_id] = row.image_url;
      });
      return mapped;
    } catch (err) {
      console.error('Lỗi truy vấn DB ảnh, dùng fallback JSON:', err.message);
    }
  }
  return readLocalImages();
}

async function saveCustomImage(targetType, targetId, imageUrl) {
  if (pool) {
    try {
      await ensureImagesTable();
      await pool.query(
        `INSERT INTO custom_images (target_type, target_id, image_url, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (target_type, target_id)
         DO UPDATE SET image_url = EXCLUDED.image_url, updated_at = CURRENT_TIMESTAMP`,
        [targetType, targetId, imageUrl]
      );
      return;
    } catch (err) {
      console.error('Lỗi lưu DB ảnh, dùng fallback JSON:', err.message);
    }
  }
  const data = readLocalImages();
  const bucket = targetType === 'general' ? 'generals' : 'cards';
  if (!data[bucket]) data[bucket] = {};
  data[bucket][targetId] = imageUrl;
  writeLocalImages(data);
}

async function deleteCustomImage(targetType, targetId) {
  if (pool) {
    try {
      await ensureImagesTable();
      await pool.query(
        'DELETE FROM custom_images WHERE target_type = $1 AND target_id = $2',
        [targetType, targetId]
      );
      return;
    } catch (err) {
      console.error('Lỗi xóa DB ảnh, dùng fallback JSON:', err.message);
    }
  }
  const data = readLocalImages();
  const bucket = targetType === 'general' ? 'generals' : 'cards';
  if (data[bucket]) {
    delete data[bucket][targetId];
    writeLocalImages(data);
  }
}

function uploadBufferToCloudinary(buffer, folder, publicId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        overwrite: true,
        resource_type: 'image'
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(buffer);
  });
}

// ==========================================
// PHÂN QUYỀN ADMIN & TIỆN ÍCH
// ==========================================
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

function createAdminToken() {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const sig = crypto.createHmac('sha256', ADMIN_PASSWORD).update(String(exp)).digest('hex');
  return `${exp}.${sig}`;
}

function isValidAdminToken(token) {
  if (!token || !token.includes('.')) return false;
  const [exp, sig] = token.split('.');
  if (Date.now() > Number(exp)) return false;
  const expected = crypto.createHmac('sha256', ADMIN_PASSWORD).update(String(exp)).digest('hex');
  return sig === expected;
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!isValidAdminToken(token)) {
    return res.status(401).json({ error: 'Chỉ Admin mới có quyền chỉnh sửa!' });
  }
  next();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  publicPath,
  localUploadDir,
  hasCloudinary,
  upload,
  pool,
  ensureImagesTable,
  getAllCustomImages,
  saveCustomImage,
  deleteCustomImage,
  uploadBufferToCloudinary,
  ADMIN_PASSWORD,
  createAdminToken,
  isValidAdminToken,
  requireAdmin,
  escapeHtml
};