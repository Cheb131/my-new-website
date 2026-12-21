const express = require('express');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const {
  publicPath,
  localUploadDir,
  hasCloudinary,
  upload,
  pool,
  getAllCustomImages,
  saveCustomImage,
  deleteCustomImage,
  uploadBufferToCloudinary,
  ADMIN_PASSWORD,
  createAdminToken,
  isValidAdminToken,
  requireAdmin
} = require('./db');

const { router: generalsRouter, rollGenerals, ensureGeneralsTable } = require('./routes/generals');
const cardsRouter = require('./routes/cards');
const skillsRouter = require('./routes/skills');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
// Tắt auto-index để '/' luôn trả về home.html thay vì index.html
app.use(express.static(publicPath, { index: false }));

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

app.get('/sitemap.xml', async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const today = new Date().toISOString().split('T')[0];

  let generalIds = rollGenerals.map(g => g.id);
  if (pool) {
    try {
      await ensureGeneralsTable();
      const result = await pool.query('SELECT id FROM generals ORDER BY sort_order ASC, name ASC');
      generalIds = result.rows.map(r => r.id);
    } catch (err) {
      console.error('Lỗi tạo sitemap từ DB:', err.message);
    }
  }

  const generalUrls = generalIds.map(id => `
  <url>
    <loc>${baseUrl}/tuong/${encodeURIComponent(id)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`).join('');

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
    <loc>${baseUrl}/ky-nang</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/deck</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/bai-danh/chi-tiet</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/rule</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/tuong/phien-ban</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>${generalUrls}
</urlset>`);
});

// ==========================================
// CÁC TRANG CHÍNH
// ==========================================
app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'home.html'));
});

app.get('/ky-nang', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.get('/rule', (req, res) => {
  res.sendFile(path.join(publicPath, 'rule.html'));
});

// ==========================================
// ADMIN & QUẢN LÝ ẢNH
// ==========================================
app.get('/api/images', async (req, res) => {
  const images = await getAllCustomImages();
  res.json(images);
});

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Sai mật khẩu Admin!' });
  }
  res.json({ success: true, token: createAdminToken() });
});

app.get('/api/admin/status', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  res.json({ isAdmin: isValidAdminToken(token) });
});

app.post('/api/upload-image', requireAdmin, upload.single('image'), async (req, res) => {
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

app.delete('/api/images/:targetType/:targetId', requireAdmin, async (req, res) => {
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
// GẮN CÁC ROUTER CON
// ==========================================
app.use(generalsRouter);
app.use(cardsRouter);
app.use(skillsRouter);

// Xử lý lỗi chung
app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ error: err.message || 'Yêu cầu không hợp lệ!' });
  }
  next();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server chạy tại: http://localhost:${PORT}`);
});