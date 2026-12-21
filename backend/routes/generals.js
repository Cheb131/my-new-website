const express = require('express');
const path = require('path');
const router = express.Router();
const { publicPath, pool, requireAdmin, getAllCustomImages, escapeHtml } = require('../db');

// ==========================================
// DỮ LIỆU & BẢNG GENERALS (NEON DB CRUD)
// ==========================================
const rollGenerals = [
  { id: "quan_ninh", name: "Quản Ninh", title: "Tích Cảnh Quy Nguyên", kingdom: "Quần", bg_color: "#4a4a4a", version: "", skillPool: [{ name: "Độn Thế", desc: "Mỗi lượt một lần, bạn có thể xem như sử dụng hoặc đánh ra một thẻ [Sát] phổ thông, [Thiểm], [Đào] hoặc [Tửu]. Sau đó khi người chơi đang có lượt gây sát thương lần tiếp theo, bạn lựa chọn hai hạng mục: \n1. Chặn sát thương này, lựa chọn một kỹ năng có chứa “Nhân, Nghĩa, Lễ, Trí, Tín” trong tên kỹ năng, lệnh người đó nhận lấy;\n2. Mất 1 giới hạn sinh lực đồng thời rút X thẻ bài (X là số lần bạn đã chọn mục số 3);\n3. Xóa bỏ tên thẻ bài mà bạn vừa xem như sử dụng." }] },
  { id: "chung_diem", name: "Chung Diễm", title: "Thông Tuệ Hoàng Nhã", kingdom: "Tấn", bg_color: "#5c2d91", version: "", skillPool: [{ name: "Bác Lãm", desc: "Khi bắt đầu giai đoạn hành động hoặc Một lần trong giai đoạn hành động của người khác, người chơi đang có lượt có thể mất 1 sinh lực (nếu người đang có lượt là bạn thì không cần mất sinh lực), lệnh bạn chọn 1 trong 3 kỹ năng có mô tả “Một lần trong giai đoạn hành động”, người đang có lượt xem như sở hữu kỹ năng này." }] },
  { id: "than_ton_quyen", name: "Thần Tôn Quyền", title: "Tọa Đoạn Đông Nam", kingdom: "Thần", bg_color: "#cc9900", version: "", skillPool: [{ name: "Ngự Hành", desc: "Tỏa định kĩ Đầu lượt bạn bỏ tùy ý bài có chất khác nhau, ngẫu nhiên thu được lượng kỹ năng tương ứng của thế lực Ngô. Kết thúc lượt, bạn mất toàn bộ kỹ năng đã nhận bằng cách này, sau đó rút lượng bài tương đương." }] },
  { id: "tran_tho", name: "Trần Thọ", title: "Uyên Văn Thành Chương", kingdom: "Thục", bg_color: "#b31d1d", version: "", skillPool: [{ name: "Điểm Mặc", desc: "Giai đoạn chuẩn bị hoặc sau khi bạn nhận sát thương lần đầu mỗi lượt, bạn có thể xem 2 kỹ năng cho phép chuyển hóa bài, lựa chọn thu lấy 1 trong số đó (tối đa sở hữu 4 kỹ năng) hoặc thay thế một kỹ năng đã thu bằng cách này, sau đó rút 4-X lá bài (X là số kỹ năng đang có bằng cách này)." }] },
  { id: "quan_ninh_thuc", name: "Quan Ninh", title: "Thừa Nghĩa Bỉnh Văn", kingdom: "Thục", bg_color: "#b31d1d", version: "", skillPool: [{ name: "Long Tụng", desc: "Khi mở đầu giai đoạn hành động, bạn có thể: \n1. Giao cho một người chơi khác một thẻ sắc Đỏ; \n2. Thu lấy của người chơi khác một thẻ sắc Đỏ. \nSau đó giai đoạn hiện tại bạn nhận được một kỹ năng có thời điểm phát động trong Giai đoạn hành động (ưu tiên nhận được kỹ năng của người này, chỉ được phát động một lần)." }] },
  { id: "hua_thieu", name: "Hứa Thiệu", title: "Thức Nhân Độc Tâm", kingdom: "Quần", bg_color: "#4a4a4a", version: "", skillPool: [{ name: "Bình Tài", desc: "Bạn có thể phát động “Bình Tài” vào những thời điểm sau: \nGiai đoạn hành động giới hạn một lần. \nKhi mở đầu giai đoạn kết thúc; \nSau khi bạn nhận sát thương;\nBạn có thể phát động kỹ năng của bài võ tướng xuất hiện ngẫu nhiên (3 lá trong những võ tướng bạn đã sở hữu) vào những thời điểm này, bạn lựa chọn một võ tướng trong đó và phát động kỹ năng của nó. Mỗi kỹ năng chỉ phát động một lần." }] },
  { id: "tu_ma_su", name: "Tư Mã Sư", title: "Duy Kỉ Thành Vụ", kingdom: "Ngụy", bg_color: "#1e3a8a", version: "", skillPool: [{ name: "Tán Sĩ", desc: "Khi mở đầu trò chơi, bạn đem ngẫu nhiên mỗi điểm số một thẻ bài trong chồng bài ký hiệu là [Tử Sĩ]. Khi kết thúc mỗi lượt, nếu lượt hiện tại có thẻ [Tử Sĩ] tiến vào chồng bài bỏ không phải do bạn sử dụng hoặc đánh ra, bạn thu lấy những thẻ bài này trong chồng bài bỏ. Bạn sử dụng [Tử Sĩ] không thể bị hưởng ứng." }] },
  { id: "nam_hoa_lao_tien", name: "Nam Hoa Lão Tiên", title: "Tiêu Diêu Tiên Du", kingdom: "Quần", bg_color: "#4a4a4a", version: "", skillPool: [{ name: "Thiên Thư", desc: "Tỏa định kĩ Khi bắt đầu trò chơi, giai đoạn hành động và giai đoạn kết thúc của bạn, bạn viết 1 cuốn [Thiên Thư] (mỗi [Thiên Thư] đều có 2 phần nguyên nhân và hệ quả đồng thời sau khi phát động 2 lần thì mất [Thiên Thư] đó)." }] },
  { id: "than_tao_phi", name: "Thần Tào Phi", title: "Nguyệt Hối Thư Luân Hồi", kingdom: "Thần", bg_color: "#cc9900", version: "", skillPool: [{ name: "Khắc Danh", desc: "Sau khi bạn nhận sát thương từ người khác, nếu trên võ tướng của họ có kỹ năng có thời điểm tương ứng, bạn có thể phát động kỹ năng này, nếu không bạn có thể phát động một kỹ năng ngẫu nhiên của một võ tướng họ Tào có thời điểm tương ứng. \nSau khi bạn gây sát thương cho người khác, sau khi họ phát động kỹ năng lần kế tiếp ở trong giai đoạn chuẩn bị, giai đoạn kết thúc hoặc giai đoạn hành động của họ, nếu họ vì những kỹ năng này mà rút hoặc sử dụng bài, bạn có thể rút lượng bài cùng tên tương đương (tối đa rút được 5 thẻ bài)." }] },
  { id: "tao_thuc", name: "Tào Thực", title: "Sấu Luật Thành Chương", kingdom: "Ngụy", bg_color: "#1e3a8a", version: "", skillPool: [{ name: "Nhạc Phú", desc: "Cứ sau mỗi lần bạn kết toán sử dụng hoặc đánh ra hai lá bài: Nếu là hai thẻ [Phú] có chứa tên bài giống nhau, bạn thu lấy từ chồng bài những tên bài có trong hai thẻ [Phú] này mỗi tên một thẻ bài, đồng thời đánh tiêu ký [Phú].\nNếu không, bạn lựa chọn tùy ý bài trên tay để thêm tiêu ký [Phú] hoặc thay thế tên bài thẻ [Phú] đã có." }] }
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
      version VARCHAR(100) DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Bổ sung cột version nếu bảng cũ chưa có
  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS version VARCHAR(100) DEFAULT '';`);

  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM generals');
  if (countRes.rows[0].total === 0) {
    for (let i = 0; i < rollGenerals.length; i++) {
      const g = rollGenerals[i];
      await pool.query(
        `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order, version)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [g.id, g.name, g.title || '', g.kingdom, g.bg_color || '#4a4a4a', JSON.stringify(g.skillPool || []), i, g.version || '']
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
    skillPool: Array.isArray(row.skill_pool) ? row.skill_pool : [],
    version: row.version || ''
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

// Trang Tướng theo Phiên bản (PHẢI đặt TRƯỚC /tuong/:id)
router.get('/tuong/phien-ban', (req, res) => {
  res.sendFile(path.join(publicPath, 'versions.html'));
});

// Trang chi tiết từng tướng (SSR SEO)
router.get('/tuong/:id', async (req, res) => {
  const targetId = req.params.id;
  try {
    let allGenerals = rollGenerals;
    if (pool) {
      await ensureGeneralsTable();
      const result = await pool.query('SELECT * FROM generals ORDER BY sort_order ASC, name ASC');
      allGenerals = result.rows.map(mapGeneralRow);
    }

    const general = allGenerals.find(g => g.id === targetId);
    if (!general) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html lang="vi">
        <head><meta charset="UTF-8"><title>Không tìm thấy tướng</title></head>
        <body style="font-family:sans-serif;text-align:center;padding:60px;">
          <h1>Không tìm thấy võ tướng</h1>
          <p><a href="/ky-nang">Quay lại trang Kỹ năng</a> | <a href="/">Về Trang chủ</a></p>
        </body>
        </html>
      `);
    }

    const images = await getAllCustomImages();
    const avatarUrl = (images.generals && images.generals[general.id]) || '';
    const related = allGenerals.filter(g => g.kingdom === general.kingdom && g.id !== general.id).slice(0, 6);
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pageUrl = `${baseUrl}/tuong/${encodeURIComponent(general.id)}`;
    const descText = general.skillPool.map(s => `${s.name}: ${(s.desc || '').replace(/\s+/g, ' ')}`).join(' | ').slice(0, 160);

    const skillsHtml = (general.skillPool || []).map(s => `
      <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-bottom:12px;">
        <h3 style="margin:0 0 8px 0;color:${escapeHtml(general.bg_color)};">${escapeHtml(s.name)}</h3>
        <p style="margin:0;white-space:pre-line;line-height:1.65;color:#1f2937;">${escapeHtml(s.desc || 'Chưa có mô tả kỹ năng.')}</p>
      </div>
    `).join('');

    const relatedHtml = related.length
      ? related.map(r => `
          <a href="/tuong/${encodeURIComponent(r.id)}" style="display:inline-block;padding:8px 14px;border-radius:8px;background:#fff;border:1px solid #d1d5db;color:#111827;text-decoration:none;margin:4px;">
            ${escapeHtml(r.name)}
          </a>
        `).join('')
      : '<p style="color:#6b7280;">Chưa có tướng cùng thế lực khác.</p>';

    res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(general.name)} (${escapeHtml(general.kingdom)}) - Tam Quốc Sát Wiki</title>
  <meta name="description" content="${escapeHtml(descText || `${general.name} - ${general.title}`)}">
  <link rel="canonical" href="${escapeHtml(pageUrl)}">
</head>
<body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#f3f4f6;color:#111827;">
  <div style="max-width:860px;margin:0 auto;padding:24px 16px;">
    <nav style="margin-bottom:20px;display:flex;gap:12px;flex-wrap:wrap;">
      <a href="/" style="color:#1d4ed8;text-decoration:none;font-weight:600;">← Trang chủ</a>
      <a href="/ky-nang" style="color:#1d4ed8;text-decoration:none;">Trang Kỹ năng</a>
      <a href="/tuong/phien-ban" style="color:#1d4ed8;text-decoration:none;">Tướng theo Phiên bản</a>
    </nav>

    <div style="background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.06);margin-bottom:24px;">
      <div style="background:${escapeHtml(general.bg_color)};color:#fff;padding:24px;display:flex;gap:20px;align-items:center;flex-wrap:wrap;">
        ${avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(general.name)}" style="width:120px;height:150px;object-fit:cover;border-radius:10px;border:2px solid rgba(255,255,255,0.6);">` : ''}
        <div>
          <span style="display:inline-block;background:rgba(255,255,255,0.2);padding:4px 10px;border-radius:999px;font-size:13px;margin-bottom:8px;">
            Thế lực: ${escapeHtml(general.kingdom)}
          </span>
          ${general.version ? `<span style="display:inline-block;background:rgba(0,0,0,0.25);padding:4px 10px;border-radius:999px;font-size:13px;margin-left:6px;margin-bottom:8px;">Phiên bản: ${escapeHtml(general.version)}</span>` : ''}
          <h1 style="margin:4px 0;">${escapeHtml(general.name)}</h1>
          <p style="margin:0;opacity:0.9;font-size:16px;">${escapeHtml(general.title)}</p>
        </div>
      </div>

      <div style="padding:20px;">
        <h2 style="margin-top:0;">Kỹ năng</h2>
        ${skillsHtml || '<p>Chưa có kỹ năng.</p>'}
      </div>
    </div>

    <div style="background:#eef2ff;padding:16px;border-radius:12px;">
      <h3 style="margin-top:0;">Tướng cùng thế lực ${escapeHtml(general.kingdom)}</h3>
      <div>${relatedHtml}</div>
    </div>
  </div>
</body>
</html>`);
  } catch (err) {
    console.error('Lỗi render trang chi tiết tướng:', err);
    res.status(500).send('Lỗi máy chủ khi tải thông tin tướng.');
  }
});

// API CRUD tướng
router.get('/api/generals', async (req, res) => {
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

router.post('/api/generals', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const { id, name, title, kingdom, bg_color, skillPool, version } = req.body || {};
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
      `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order, version)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
       RETURNING *`,
      [finalId, name.trim(), (title || '').trim(), kingdom.trim(), (bg_color || '#4a4a4a').trim(), JSON.stringify(cleanSkills), nextOrder, (version || '').trim()]
    );
    res.status(201).json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Mã tướng (id) này đã tồn tại!' });
    res.status(500).json({ error: 'Không thể thêm tướng: ' + err.message });
  }
});

router.put('/api/generals/:id', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const { name, title, kingdom, bg_color, skillPool, version } = req.body || {};
    if (!name || !kingdom) return res.status(400).json({ error: 'Vui lòng nhập Tên tướng và Thế lực!' });

    const cleanSkills = Array.isArray(skillPool)
      ? skillPool.filter(s => s && s.name && s.name.trim()).map(s => ({
          name: s.name.trim(),
          desc: (s.desc || '').trim()
        }))
      : [];

    const result = await pool.query(
      `UPDATE generals
       SET name = $1, title = $2, kingdom = $3, bg_color = $4, skill_pool = $5::jsonb, version = COALESCE($6, version), updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [
        name.trim(),
        (title || '').trim(),
        kingdom.trim(),
        (bg_color || '#4a4a4a').trim(),
        JSON.stringify(cleanSkills),
        typeof version === 'string' ? version.trim() : null,
        targetId
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng này!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật tướng: ' + err.message });
  }
});

router.patch('/api/generals/:id/version', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const version = String((req.body && req.body.version) || '').trim();
    const result = await pool.query(
      `UPDATE generals SET version = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [version, targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật phiên bản: ' + err.message });
  }
});

router.delete('/api/generals/:id', requireAdmin, async (req, res) => {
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

module.exports = {
  router,
  rollGenerals,
  ensureGeneralsTable,
  mapGeneralRow
};