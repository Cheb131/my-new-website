const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { Pool } = require('pg');
const cloudinary = require('cloudinary').v2;
require('dotenv').config();

// Nhập mảng kỹ năng và bộ bài Tây
const skillDonThe = require('./skillDonThe');
const skillBacLam = require('./skillBacLam');
const skillNguHanh = require('./skillNguHanh');
const skillDiemMac = require('./skillDiemMac');
const skillLongTung = require('./skillLongTung');
const skillBinhTai = require('./skillBinhTai');
const skillThienThu = require('./skillThienThu');
const skillKhacDanh = require('./skillKhacDanh');
const pokerDeck = require('./pokerDeck');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());

const publicPath = __dirname.endsWith('src')
  ? path.join(__dirname, 'public')
  : path.join(__dirname, 'src', 'public');

const localUploadDir = path.join(publicPath, 'uploads');
if (!fs.existsSync(localUploadDir)) {
  fs.mkdirSync(localUploadDir, { recursive: true });
}

app.use(express.static(publicPath));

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
  limits: { fileSize: 5 * 1024 * 1024 }, // Giới hạn 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF)!'));
    }
  }
});

// ==========================================
// CẤU HÌNH LƯU LINK ẢNH (NEON DB + FALLBACK JSON)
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
// HEALTH CHECK & SEO (GOOGLE SEARCH)
// ==========================================
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: Math.floor(process.uptime()) });
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain');
  res.send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const today = new Date().toISOString().split('T')[0];
  res.type('application/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/deck</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`);
});

// ==========================================
// ROUTES CHÍNH & API UPLOAD ẢNH
// ==========================================
app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.get('/deck', (req, res) => {
  res.sendFile(path.join(publicPath, 'deck.html'));
});

app.get('/api/images', async (req, res) => {
  const images = await getAllCustomImages();
  res.json(images);
});

app.post('/api/upload-image', upload.single('image'), async (req, res) => {
  try {
    const { targetType, targetId } = req.body;
    if (!req.file) {
      return res.status(400).json({ error: 'Vui lòng chọn một tệp hình ảnh!' });
    }
    if (!['general', 'card'].includes(targetType) || !targetId) {
      return res.status(400).json({ error: 'Thiếu thông tin Tướng hoặc Lá bài!' });
    }

    let imageUrl = '';
    let storageMode = 'local';

    if (hasCloudinary) {
      const safeId = `${targetType}_${targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tam-quoc-sat', safeId);
      imageUrl = uploaded.secure_url;
      storageMode = 'cloudinary';
    } else {
      const ext = path.extname(req.file.originalname || '.png') || '.png';
      const safeFileName = `${targetType}_${targetId}_${Date.now()}${ext}`.replace(/[^a-zA-Z0-9._-]/g, '_');
      fs.writeFileSync(path.join(localUploadDir, safeFileName), req.file.buffer);
      imageUrl = `/uploads/${safeFileName}`;
    }

    await saveCustomImage(targetType, targetId, imageUrl);
    res.json({ success: true, imageUrl, storage: storageMode });
  } catch (err) {
    console.error('Lỗi upload ảnh:', err);
    res.status(500).json({ error: err.message || 'Không thể tải ảnh lên!' });
  }
});

app.delete('/api/images/:targetType/:targetId', async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    if (!['general', 'card'].includes(targetType) || !targetId) {
      return res.status(400).json({ error: 'Tham số không hợp lệ!' });
    }
    await deleteCustomImage(targetType, decodeURIComponent(targetId));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Không thể xóa ảnh!' });
  }
});

// ==========================================
// DỮ LIỆU & API GAME TAM QUỐC SÁT (GIỮ NGUYÊN)
// ==========================================
const rollGenerals = [
  { id: "quan_ninh", name: "Quản Ninh", title: "Tích Cảnh Quy Nguyên", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [{ name: "Độn Thế" }] },
  { id: "chung_diem", name: "Chung Diễm", title: "Thông Tuệ Hoàng Nhã", kingdom: "Tấn", bg_color: "#5c2d91", skillPool: [{ name: "Bác Lãm" }] },
  { id: "than_ton_quyen", name: "Thần Tôn Quyền", title: "Tọa Đoạn Đông Nam", kingdom: "Thần", bg_color: "#cc9900", skillPool: [{ name: "Ngự Hành" }] },
  { id: "tran_tho", name: "Trần Thọ", title: "Uyên Văn Thành Chương", kingdom: "Thục", bg_color: "#b31d1d", skillPool: [{ name: "Điểm Mặc" }] },
  { id: "quan_ninh_thuc", name: "Quản Ninh", title: "Thừa Nghĩa Bỉnh Văn", kingdom: "Thục", bg_color: "#b31d1d", skillPool: [{ name: "Long Tụng" }] },
  { id: "hua_thieu", name: "Hứa Thiệu", title: "Thức Nhân Độc Tâm", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [{ name: "Bình Tài" }] },
  { id: "tu_ma_su", name: "Tư Mã Sư", title: "Duy Kỉ Thành Vụ", kingdom: "Ngụy", bg_color: "#1e3a8a", skillPool: [{ name: "Tán Sĩ"}] },
  { id: "nam_hoa_lao_tien", name: "Nam Hoa Lão Tiên", title: "Tiêu Diêu Tiên Du", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [  { name: "Thiên Thư", desc: "Giai đoạn chuẩn bị, bạn có thể kích hoạt [Thiên Thư] để rút ngẫu nhiên 3 Nguyên nhân không trùng tên, chọn lấy 1; sau đó rút ngẫu nhiên 3 Hệ quả, chọn lấy 1 để tạo thành quẻ mệnh thực thi trong lượt." } ]},
  { id: "than_tao_phi", name: "Thần Tào Phi", title: "Nguyệt Hối Thư Luân Hồi", kingdom: "Thần", bg_color: "#cc9900", skillPool: [{ name: "Khắc Danh" }]},
  { id: "tao_thuc", name: "Tào Thực", title: "Sấu Luật Thành Chương", kingdom: "Ngụy", bg_color: "#1e3a8a", skillPool: [{ name: "Nhạc Phú" }]},
];

app.get('/api/generals', (req, res) => { res.json(rollGenerals); });

app.get('/api/random-three-skills', (req, res) => {
  const chosen = []; const pool = skillDonThe.slice(0);
  while (chosen.length < 3 && pool.length > 0) chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  res.json(chosen);
});

app.get('/api/random-baclam-skills', (req, res) => {
  const chosen = []; const pool = skillBacLam.slice(0);
  while (chosen.length < 3 && pool.length > 0) chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  res.json(chosen);
});

app.get('/api/random-nguhanh-skills', (req, res) => {
  const chosen = []; const pool = skillNguHanh.slice(0);
  while (chosen.length < 4 && pool.length > 0) chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  res.json(chosen);
});

app.get('/api/random-diemmac-skills', (req, res) => {
  const chosen = []; const pool = skillDiemMac.slice(0);
  while (chosen.length < 4 && pool.length > 0) chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  res.json(chosen);
});

app.get('/api/random-longtung-skill', (req, res) => {
  res.json(skillLongTung[Math.floor(Math.random() * skillLongTung.length)]);
});

app.get('/api/binhtai-pool', (req, res) => { res.json(skillBinhTai); });

app.get('/api/poker-matrix', (req, res) => {
  try { res.json(pokerDeck); } catch (error) { res.status(500).json({ error: "Lỗi!" }); }
});

app.get('/api/thienthu-causes', (req, res) => {
  try {
    const uniqueCausesPool = Array.from(new Map(skillThienThu.causes.map(item => [item.name, item])).values());
    if (uniqueCausesPool.length < 3) {
      return res.status(500).json({ error: "Kho Nguyên nhân sau khi lọc trùng không đủ 3 phần tử!" });
    }
    const chosenCauses = [];
    const poolCopy = uniqueCausesPool.slice(0);
    while (chosenCauses.length < 3 && poolCopy.length > 0) {
      const randomIndex = Math.floor(Math.random() * poolCopy.length);
      chosenCauses.push(poolCopy.splice(randomIndex, 1)[0]);
    }
    res.json(chosenCauses);
  } catch (error) {
    res.status(500).json({ error: "Lỗi Backend bốc Nguyên nhân!" });
  }
});

app.get('/api/thienthu-effects', (req, res) => {
  try {
    if (!skillThienThu.effects || skillThienThu.effects.length < 3) {
      return res.status(500).json({ error: "Kho Hệ quả không đủ dữ liệu!" });
    }
    const chosenEffects = [];
    const poolCopy = skillThienThu.effects.slice(0);
    while (chosenEffects.length < 3 && poolCopy.length > 0) {
      const randomIndex = Math.floor(Math.random() * poolCopy.length);
      chosenEffects.push(poolCopy.splice(randomIndex, 1)[0]);
    }
    res.json(chosenEffects);
  } catch (error) {
    res.status(500).json({ error: "Lỗi Backend bốc Hệ quả!" });
  }
});

app.get('/api/random-khacdanh-skill', (req, res) => {
  try {
    if (!skillKhacDanh || skillKhacDanh.length === 0) return res.status(500).json({ error: "Kho Khắc Danh trống!" });
    const randomIndex = Math.floor(Math.random() * skillKhacDanh.length);
    res.json(skillKhacDanh[randomIndex]);
  } catch (error) {
    res.status(500).json({ error: "Lỗi Backend!" });
  }
});

app.get('/api/vohuu-cards', (req, res) => {
  try {
    const nonEquipmentPool = [];
    pokerDeck.forEach(cell => {
      if (cell.cards && cell.cards.length > 0) {
        cell.cards.forEach((card, cardIndex) => {
          if (card.type !== 'trangbi' && card.name !== 'Độc') {
            nonEquipmentPool.push({
              number: cell.number,
              suit: cell.suit,
              name: card.name,
              type: card.type,
              cardKey: `${cell.number}_${cell.suit}_${card.name}_${cardIndex}`
            });
          }
        });
      }
    });

    if (nonEquipmentPool.length < 5) {
      return res.status(500).json({ error: "Không đủ bài phi trang bị hợp lệ!" });
    }

    const chosenCards = [];
    const poolCopy = nonEquipmentPool.slice(0);
    while (chosenCards.length < 5 && poolCopy.length > 0) {
      const randomIndex = Math.floor(Math.random() * poolCopy.length);
      chosenCards.push(poolCopy.splice(randomIndex, 1)[0]);
    }
    res.json(chosenCards);
  } catch (error) {
    res.status(500).json({ error: "Lỗi Backend bốc bài Võ Hữu!" });
  }
});

app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ error: err.message || 'Yêu cầu không hợp lệ!' });
  }
  next();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => { console.log(`Server chạy tại: http://localhost:${PORT}`); });
