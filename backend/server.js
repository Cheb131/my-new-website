const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { Pool } = require('pg');
const cloudinary = require('cloudinary').v2;
const crypto = require('crypto');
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
  limits: { fileSize: 5 * 1024 * 1024 },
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

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

app.get('/sitemap.xml', async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const today = new Date().toISOString().split('T')[0];

  let generals = rollGenerals;
  if (pool) {
    try {
      await ensureGeneralsTable();
      const result = await pool.query('SELECT id FROM generals ORDER BY sort_order ASC, name ASC');
      generals = result.rows;
    } catch (err) {
      console.error('Lỗi tạo sitemap từ DB:', err.message);
    }
  }

  const generalUrls = generals.map(g => `  <url>
    <loc>${baseUrl}/tuong/${encodeURIComponent(g.id)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`).join('\n');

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
      <url>
      <loc>${baseUrl}/luat-choi</loc>
      <lastmod>${today}</lastmod>
      <changefreq>monthly</changefreq>
      <priority>0.8</priority>
      </url>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
${generalUrls}
</urlset>`);
});

// ==========================================
// ROUTES CHÍNH & PHÂN QUYỀN ADMIN
// ==========================================
app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.get('/deck', (req, res) => {
  res.sendFile(path.join(publicPath, 'deck.html'));
});

app.get('/rule', (req, res) => {
  res.sendFile(path.join(publicPath, 'rule.html'));
});

app.get('/tuong/:id', async (req, res) => {
  try {
    const targetId = req.params.id;
    let generals = rollGenerals;

    if (pool) {
      try {
        await ensureGeneralsTable();
        const result = await pool.query('SELECT * FROM generals ORDER BY sort_order ASC, name ASC');
        generals = result.rows.map(mapGeneralRow);
      } catch (err) {
        console.error('Lỗi tải tướng cho trang chi tiết:', err.message);
      }
    }

    const gen = generals.find(g => g.id === targetId);
    if (!gen) {
      return res.status(404).send(`<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Không tìm thấy tướng</title><link rel="stylesheet" href="/style.css"></head>
<body><div class="container"><h1>⚠️ Không tìm thấy tướng</h1><p style="margin-bottom:20px;">Tướng này có thể đã bị xóa hoặc đổi mã ID.</p><a href="/" class="filter-btn active" style="text-decoration:none;">⬅ Quay về Wiki</a></div></body>
</html>`);
    }

    const images = await getAllCustomImages();
    const avatarUrl = images.generals && images.generals[gen.id];
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pageUrl = `${baseUrl}/tuong/${encodeURIComponent(gen.id)}`;
    const skillNames = (gen.skillPool || []).map(s => s.name).join(', ');
    const metaDesc = `${gen.name} (${gen.kingdom}) — Danh hiệu: ${gen.title || 'Chưa cập nhật'}. Kỹ năng: ${skillNames || 'Đang cập nhật'}. Xem chi tiết trên Wiki Tam Quốc Sát.`;

    const skillsHtml = (gen.skillPool || []).map(s => `
      <div class="skill-box" style="margin-bottom: 10px;">
        <span class="skill-name">【${escapeHtml(s.name)}】</span>
        ${s.desc ? `<div class="skill-desc">${escapeHtml(s.desc)}</div>` : '<div class="skill-desc">Chưa có mô tả chi tiết.</div>'}
      </div>
    `).join('') || '<p class="empty-msg">Chưa có kỹ năng nào.</p>';

    const related = generals.filter(g => g.kingdom === gen.kingdom && g.id !== gen.id).slice(0, 6);
    const relatedHtml = related.length > 0
      ? `<div class="detail-related">
           <h3>Tướng cùng thế lực ${escapeHtml(gen.kingdom)}</h3>
           <div class="related-links">
             ${related.map(r => `<a href="/tuong/${encodeURIComponent(r.id)}" class="filter-btn" style="text-decoration:none;">${escapeHtml(r.name)}</a>`).join('')}
           </div>
         </div>`
      : '';

    const avatarBlock = avatarUrl
      ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(gen.name)}" class="detail-avatar">`
      : `<div class="detail-avatar placeholder">${escapeHtml(gen.name.charAt(0))}</div>`;

    res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(gen.name)} – Kỹ năng & Thông tin | Wiki Tam Quốc Sát</title>
  <meta name="description" content="${escapeHtml(metaDesc)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(pageUrl)}">
  <meta property="og:title" content="${escapeHtml(gen.name)} – Wiki Tam Quốc Sát">
  <meta property="og:description" content="${escapeHtml(metaDesc)}">
  <meta property="og:type" content="article">
  ${avatarUrl ? `<meta property="og:image" content="${escapeHtml(avatarUrl)}">` : ''}
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <div class="container" style="max-width: 720px;">
    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-bottom:20px;">
      <a href="/" class="filter-btn" style="text-decoration:none;">⬅ Danh sách tướng</a>
      <a href="/deck" class="filter-btn" style="text-decoration:none; border-color:#ffcc00; color:#ffcc00;">📚 Thư viện bài đánh</a>
    </div>

    <article class="detail-card" style="--theme-color: ${escapeHtml(gen.bg_color || '#4a3525')};">
      <div class="detail-header">
        ${avatarBlock}
        <div>
          <span class="kingdom" style="position:static; display:inline-block; margin-bottom:6px;">${escapeHtml(gen.kingdom)}</span>
          <h1 style="margin:0; text-align:left; font-size:1.5rem;">${escapeHtml(gen.name)}</h1>
          <div class="title-tag" style="margin-top:4px;">Danh hiệu: ${escapeHtml(gen.title || 'Chưa cập nhật')}</div>
        </div>
      </div>

      <h2 style="color:#ffcc00; font-size:1.05rem; margin:18px 0 10px;">📜 Bộ kỹ năng</h2>
      ${skillsHtml}
    </article>

    ${relatedHtml}
  </div>
</body>
</html>`);
  } catch (err) {
    console.error('Lỗi render trang chi tiết tướng:', err);
    res.status(500).send('Lỗi máy chủ khi tải trang chi tiết tướng.');
  }
});

app.get('/api/images', async (req, res) => {
  const images = await getAllCustomImages();
  res.json(images);
});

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
// DỮ LIỆU & BẢNG GENERALS (NEON DB CRUD)
// ==========================================
const rollGenerals = [
  { id: "quan_ninh", name: "Quản Ninh", title: "Tích Cảnh Quy Nguyên", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [{ name: "Độn Thế", desc: "Mỗi lượt một lần, bạn có thể xem như sử dụng hoặc đánh ra một thẻ [Sát] phổ thông, [Thiểm], [Đào] hoặc [Tửu]. Sau đó khi người chơi đang có lượt gây sát thương lần tiếp theo, bạn lựa chọn hai hạng mục: \n1. Chặn sát thương này, lựa chọn một kỹ năng có chứa “Nhân, Nghĩa, Lễ, Trí, Tín” trong tên kỹ năng, lệnh người đó nhận lấy;\n2. Mất 1 giới hạn sinh lực đồng thời rút X thẻ bài (X là số lần bạn đã chọn mục số 3);\n3. Xóa bỏ tên thẻ bài mà bạn vừa xem như sử dụng." }] },
  { id: "chung_diem", name: "Chung Diễm", title: "Thông Tuệ Hoàng Nhã", kingdom: "Tấn", bg_color: "#5c2d91", skillPool: [{ name: "Bác Lãm", desc: "Khi bắt đầu giai đoạn hành động hoặc Một lần trong giai đoạn hành động của người khác, người chơi đang có lượt có thể mất 1 sinh lực (nếu người đang có lượt là bạn thì không cần mất sinh lực), lệnh bạn chọn 1 trong 3 kỹ năng có mô tả “Một lần trong giai đoạn hành động”, người đang có lượt xem như sở hữu kỹ năng này." }] },
  { id: "than_ton_quyen", name: "Thần Tôn Quyền", title: "Tọa Đoạn Đông Nam", kingdom: "Thần", bg_color: "#cc9900", skillPool: [{ name: "Ngự Hành", desc: "Tỏa định kĩ Đầu lượt bạn bỏ tùy ý bài có chất khác nhau, ngẫu nhiên thu được lượng kỹ năng tương ứng của thế lực Ngô. Kết thúc lượt, bạn mất toàn bộ kỹ năng đã nhận bằng cách này, sau đó rút lượng bài tương đương." }] },
  { id: "tran_tho", name: "Trần Thọ", title: "Uyên Văn Thành Chương", kingdom: "Thục", bg_color: "#b31d1d", skillPool: [{ name: "Điểm Mặc", desc: "Giai đoạn chuẩn bị hoặc sau khi bạn nhận sát thương lần đầu mỗi lượt, bạn có thể xem 2 kỹ năng cho phép chuyển hóa bài, lựa chọn thu lấy 1 trong số đó (tối đa sở hữu 4 kỹ năng) hoặc thay thế một kỹ năng đã thu bằng cách này, sau đó rút 4-X lá bài (X là số kỹ năng đang có bằng cách này)." }] },
  { id: "quan_ninh_thuc", name: "Quan Ninh", title: "Thừa Nghĩa Bỉnh Văn", kingdom: "Thục", bg_color: "#b31d1d", skillPool: [{ name: "Long Tụng", desc: "Khi mở đầu giai đoạn hành động, bạn có thể: \n1. Giao cho một người chơi khác một thẻ sắc Đỏ; \n2. Thu lấy của người chơi khác một thẻ sắc Đỏ. \nSau đó giai đoạn hiện tại bạn nhận được một kỹ năng có thời điểm phát động trong Giai đoạn hành động (ưu tiên nhận được kỹ năng của người này, chỉ được phát động một lần)." }] },
  { id: "hua_thieu", name: "Hứa Thiệu", title: "Thức Nhân Độc Tâm", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [{ name: "Bình Tài", desc: "Bạn có thể phát động “Bình Tài” vào những thời điểm sau: \nGiai đoạn hành động giới hạn một lần. \nKhi mở đầu giai đoạn kết thúc; \nSau khi bạn nhận sát thương;\nBạn có thể phát động kỹ năng của bài võ tướng xuất hiện ngẫu nhiên (3 lá trong những võ tướng bạn đã sở hữu) vào những thời điểm này, bạn lựa chọn một võ tướng trong đó và phát động kỹ năng của nó. Mỗi kỹ năng chỉ phát động một lần." }] },
  { id: "tu_ma_su", name: "Tư Mã Sư", title: "Duy Kỉ Thành Vụ", kingdom: "Ngụy", bg_color: "#1e3a8a", skillPool: [{ name: "Tán Sĩ", desc: "Khi mở đầu trò chơi, bạn đem ngẫu nhiên mỗi điểm số một thẻ bài trong chồng bài ký hiệu là [Tử Sĩ]. Khi kết thúc mỗi lượt, nếu lượt hiện tại có thẻ [Tử Sĩ] tiến vào chồng bài bỏ không phải do bạn sử dụng hoặc đánh ra, bạn thu lấy những thẻ bài này trong chồng bài bỏ. Bạn sử dụng [Tử Sĩ] không thể bị hưởng ứng." }] },
  { id: "nam_hoa_lao_tien", name: "Nam Hoa Lão Tiên", title: "Tiêu Diêu Tiên Du", kingdom: "Quần", bg_color: "#4a4a4a", skillPool: [{ name: "Thiên Thư", desc: "Tỏa định kĩ Khi bắt đầu trò chơi, giai đoạn hành động và giai đoạn kết thúc của bạn, bạn viết 1 cuốn [Thiên Thư] (mỗi [Thiên Thư] đều có 2 phần nguyên nhân và hệ quả đồng thời sau khi phát động 2 lần thì mất [Thiên Thư] đó)." }] },
  { id: "than_tao_phi", name: "Thần Tào Phi", title: "Nguyệt Hối Thư Luân Hồi", kingdom: "Thần", bg_color: "#cc9900", skillPool: [{ name: "Khắc Danh", desc: "Sau khi bạn nhận sát thương từ người khác, nếu trên võ tướng của họ có kỹ năng có thời điểm tương ứng, bạn có thể phát động kỹ năng này, nếu không bạn có thể phát động một kỹ năng ngẫu nhiên của một võ tướng họ Tào có thời điểm tương ứng. \nSau khi bạn gây sát thương cho người khác, sau khi họ phát động kỹ năng lần kế tiếp ở trong giai đoạn chuẩn bị, giai đoạn kết thúc hoặc giai đoạn hành động của họ, nếu họ vì những kỹ năng này mà rút hoặc sử dụng bài, bạn có thể rút lượng bài cùng tên tương đương (tối đa rút được 5 thẻ bài)." }] },
  { id: "tao_thuc", name: "Tào Thực", title: "Sấu Luật Thành Chương", kingdom: "Ngụy", bg_color: "#1e3a8a", skillPool: [{ name: "Nhạc Phú", desc: "Cứ sau mỗi lần bạn kết toán sử dụng hoặc đánh ra hai lá bài: Nếu là hai thẻ [Phú] có chứa tên bài giống nhau, bạn thu lấy từ chồng bài những tên bài có trong hai thẻ [Phú] này mỗi tên một thẻ bài, đồng thời đánh tiêu ký [Phú].\nNếu không, bạn lựa chọn tùy ý bài trên tay để thêm tiêu ký [Phú] hoặc thay thế tên bài thẻ [Phú] đã có." }] }
];

async function ensureGeneralsTable() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS generals (
      id VARCHAR(120) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      title VARCHAR(255) DEFAULT '',
      kingdom VARCHAR(50) NOT NULL,
      bg_color VARCHAR(30) DEFAULT '#4a4a4a',
      skill_pool JSONB NOT NULL DEFAULT '[]'::jsonb,
      sort_order INTEGER DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM generals');
  if (countRes.rows[0].total === 0) {
    for (let i = 0; i < rollGenerals.length; i++) {
      const g = rollGenerals[i];
      await pool.query(
        `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (id) DO NOTHING`,
        [g.id, g.name, g.title || '', g.kingdom, g.bg_color || '#4a4a4a', JSON.stringify(g.skillPool || []), i]
      );
    }
  }
}

function mapGeneralRow(row) {
  return {
    id: row.id,
    name: row.name,
    title: row.title || '',
    kingdom: row.kingdom,
    bg_color: row.bg_color || '#4a4a4a',
    skillPool: Array.isArray(row.skill_pool) ? row.skill_pool : []
  };
}

function slugifyGeneralId(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

app.get('/api/generals', async (req, res) => {
  if (!pool) return res.json(rollGenerals);
  try {
    await ensureGeneralsTable();
    const result = await pool.query('SELECT * FROM generals ORDER BY sort_order ASC, name ASC');
    res.json(result.rows.map(mapGeneralRow));
  } catch (err) {
    console.error('Lỗi tải danh sách tướng từ DB:', err.message);
    res.json(rollGenerals);
  }
});

app.post('/api/generals', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const { id, name, title, kingdom, bg_color, skillPool } = req.body || {};
    if (!name || !kingdom) return res.status(400).json({ error: 'Vui lòng nhập Tên tướng và Thế lực!' });

    const finalId = (id && slugifyGeneralId(id)) || `${slugifyGeneralId(name)}_${Date.now().toString().slice(-4)}`;
    const cleanSkills = Array.isArray(skillPool)
      ? skillPool.filter(s => s && s.name && s.name.trim()).map(s => ({
          name: s.name.trim(),
          desc: (s.desc || '').trim()
        }))
      : [];

    const maxOrderRes = await pool.query('SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM generals');
    const nextOrder = maxOrderRes.rows[0].max_order + 1;

    const result = await pool.query(
      `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING *`,
      [finalId, name.trim(), (title || '').trim(), kingdom.trim(), (bg_color || '#4a4a4a').trim(), JSON.stringify(cleanSkills), nextOrder]
    );
    res.status(201).json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Mã tướng (id) này đã tồn tại!' });
    res.status(500).json({ error: 'Không thể thêm tướng: ' + err.message });
  }
});

app.put('/api/generals/:id', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const { name, title, kingdom, bg_color, skillPool } = req.body || {};
    if (!name || !kingdom) return res.status(400).json({ error: 'Vui lòng nhập Tên tướng và Thế lực!' });

    const cleanSkills = Array.isArray(skillPool)
      ? skillPool.filter(s => s && s.name && s.name.trim()).map(s => ({
          name: s.name.trim(),
          desc: (s.desc || '').trim()
        }))
      : [];

    const result = await pool.query(
      `UPDATE generals
       SET name = $1, title = $2, kingdom = $3, bg_color = $4, skill_pool = $5::jsonb, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [name.trim(), (title || '').trim(), kingdom.trim(), (bg_color || '#4a4a4a').trim(), JSON.stringify(cleanSkills), targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng này!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật tướng: ' + err.message });
  }
});

app.delete('/api/generals/:id', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    await pool.query('DELETE FROM custom_images WHERE target_type = $1 AND target_id = $2', ['general', targetId]).catch(() => {});
    const result = await pool.query('DELETE FROM generals WHERE id = $1', [targetId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng để xóa!' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Không thể xóa tướng: ' + err.message });
  }
});

// ==========================================
// API KỸ NĂNG & BỘ BÀI (GIỮ NGUYÊN)
// ==========================================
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