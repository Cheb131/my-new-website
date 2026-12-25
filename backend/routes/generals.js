const express = require('express');
const path = require('path');
const router = express.Router();
const { publicPath, pool, requireAdmin, getAllCustomImages, escapeHtml } = require('../db');

// ==========================================
// TỪ ĐIỂN TỰ ĐỘNG GẮN LINK THUẬT NGỮ (AUTO-LINK)
// ==========================================
const GLOSSARY_TERMS = [
  // Lá bài (trỏ về trang chi tiết bài đánh)
  { term: '[Vô Giải Khả Kích]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết lá bài Vô Giải Khả Kích' },
  { term: '[Thanh Long Yển Nguyệt Đao]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết Thanh Long Yển Nguyệt Đao' },
  { term: '[Sát]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết lá bài Sát' },
  { term: '[Thiểm]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết lá bài Thiểm' },
  { term: '[Đào]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết lá bài Đào' },
  { term: '[Tửu]', href: '/bai-danh/chi-tiet', type: 'card', title: 'Xem chi tiết lá bài Tửu' },

  // Thuật ngữ & giai đoạn (trỏ về trang Thuật ngữ / Luật chơi)
  { term: 'Giai đoạn chuẩn bị', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn chuẩn bị' },
  { term: 'Giai đoạn phán định', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn phán định' },
  { term: 'Giai đoạn rút bài', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn rút bài' },
  { term: 'Giai đoạn hành động', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn hành động' },
  { term: 'Giai đoạn bỏ bài', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn bỏ bài' },
  { term: 'Giai đoạn kết thúc', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giai đoạn kết thúc' },
  { term: 'Giới hạn sinh lực', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Giới hạn sinh lực' },
  { term: 'Tỏa định kĩ', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Tỏa định kĩ' },
  { term: 'Tỏa định kỹ', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Tỏa định kỹ' },
  { term: 'chồng bài bỏ', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Chồng bài bỏ' },
  { term: 'Hấp hối', href: '/rule', type: 'rule', title: 'Xem thuật ngữ Hấp hối' }
].sort((a, b) => b.term.length - a.term.length);

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function linkifyTermsServer(rawText) {
  const safe = escapeHtml(rawText || '');
  if (!safe || !GLOSSARY_TERMS.length) return safe;
  const termMap = new Map(GLOSSARY_TERMS.map(t => [t.term.toLowerCase(), t]));
  const pattern = new RegExp(`(${GLOSSARY_TERMS.map(t => escapeRegex(escapeHtml(t.term))).join('|')})`, 'gi');
  return safe.replace(pattern, (match) => {
    const info = termMap.get(match.toLowerCase());
    if (!info) return match;
    const cls = info.type === 'card' ? 'wiki-term-link wiki-term-card' : 'wiki-term-link wiki-term-rule';
    return `<a href="${escapeHtml(info.href)}" class="${cls}" title="${escapeHtml(info.title)}">${match}</a>`;
  });
}

// ==========================================
// DỮ LIỆU & BẢNG GENERALS (NEON DB CRUD)
// ==========================================
const rollGenerals = [
  { id: "quan_ninh", name: "Quản Ninh", title: "Tích Cảnh Quy Nguyên", kingdom: "Quần", bg_color: "#4a4a4a", version: "", hp: 4, max_hp: 4, armor: 0, faq: [], skillPool: [{ name: "Độn Thế", showOnSkillPage: true, desc: "Mỗi lượt một lần, bạn có thể xem như sử dụng hoặc đánh ra một thẻ [Sát] phổ thông, [Thiểm], [Đào] hoặc [Tửu]. Sau đó khi người chơi đang có lượt gây sát thương lần tiếp theo, bạn lựa chọn hai hạng mục: \n1. Chặn sát thương này, lựa chọn một kỹ năng có chứa “Nhân, Nghĩa, Lễ, Trí, Tín” trong tên kỹ năng, lệnh người đó nhận lấy;\n2. Mất 1 giới hạn sinh lực đồng thời rút X thẻ bài (X là số lần bạn đã chọn mục số 3);\n3. Xóa bỏ tên thẻ bài mà bạn vừa xem như sử dụng." }] },
  { id: "chung_diem", name: "Chung Diễm", title: "Thông Tuệ Hoàng Nhã", kingdom: "Tấn", bg_color: "#5c2d91", version: "", hp: 3, max_hp: 3, armor: 0, faq: [], skillPool: [{ name: "Bác Lãm", showOnSkillPage: true, desc: "Khi bắt đầu giai đoạn hành động hoặc Một lần trong giai đoạn hành động của người khác, người chơi đang có lượt có thể mất 1 sinh lực (nếu người đang có lượt là bạn thì không cần mất sinh lực), lệnh bạn chọn 1 trong 3 kỹ năng có mô tả “Một lần trong giai đoạn hành động”, người đang có lượt xem như sở hữu kỹ năng này." }] },
  { id: "than_ton_quyen", name: "Thần Tôn Quyền", title: "Tọa Đoạn Đông Nam", kingdom: "Thần", bg_color: "#cc9900", version: "", hp: 4, max_hp: 4, armor: 0, faq: [], skillPool: [{ name: "Ngự Hành", showOnSkillPage: true, desc: "Tỏa định kĩ Đầu lượt bạn bỏ tùy ý bài có chất khác nhau, ngẫu nhiên thu được lượng kỹ năng tương ứng của thế lực Ngô. Kết thúc lượt, bạn mất toàn bộ kỹ năng đã nhận bằng cách này, sau đó rút lượng bài tương đương." }] },
  { id: "tran_tho", name: "Trần Thọ", title: "Uyên Văn Thành Chương", kingdom: "Thục", bg_color: "#b31d1d", version: "", hp: 3, max_hp: 3, armor: 0, faq: [], skillPool: [{ name: "Điểm Mặc", showOnSkillPage: true, desc: "Giai đoạn chuẩn bị hoặc sau khi bạn nhận sát thương lần đầu mỗi lượt, bạn có thể xem 2 kỹ năng cho phép chuyển hóa bài, lựa chọn thu lấy 1 trong số đó (tối đa sở hữu 4 kỹ năng) hoặc thay thế một kỹ năng đã thu bằng cách này, sau đó rút 4-X lá bài (X là số kỹ năng đang có bằng cách này)." }] },
  { id: "quan_ninh_thuc", name: "Quan Ninh", title: "Thừa Nghĩa Bỉnh Văn", kingdom: "Thục", bg_color: "#b31d1d", version: "", hp: 4, max_hp: 4, armor: 0, faq: [], skillPool: [{ name: "Long Tụng", showOnSkillPage: true, desc: "Khi mở đầu giai đoạn hành động, bạn có thể: \n1. Giao cho một người chơi khác một thẻ sắc Đỏ; \n2. Thu lấy của người chơi khác một thẻ sắc Đỏ. \nSau đó giai đoạn hiện tại bạn nhận được một kỹ năng có thời điểm phát động trong Giai đoạn hành động (ưu tiên nhận được kỹ năng của người này, chỉ được phát động một lần)." }] },
  { id: "hua_thieu", name: "Hứa Thiệu", title: "Thức Nhân Độc Tâm", kingdom: "Quần", bg_color: "#4a4a4a", version: "", hp: 3, max_hp: 3, armor: 0, faq: [], skillPool: [{ name: "Bình Tài", showOnSkillPage: true, desc: "Bạn có thể phát động “Bình Tài” vào những thời điểm sau: \nGiai đoạn hành động giới hạn một lần. \nKhi mở đầu giai đoạn kết thúc; \nSau khi bạn nhận sát thương;\nBạn có thể phát động kỹ năng của bài võ tướng xuất hiện ngẫu nhiên (3 lá trong những võ tướng bạn đã sở hữu) vào những thời điểm này, bạn lựa chọn một võ tướng trong đó và phát động kỹ năng của nó. Mỗi kỹ năng chỉ phát động một lần." }] },
  { id: "tu_ma_su", name: "Tư Mã Sư", title: "Duy Kỉ Thành Vụ", kingdom: "Ngụy", bg_color: "#1e3a8a", version: "", hp: 4, max_hp: 4, armor: 0, faq: [], skillPool: [{ name: "Tán Sĩ", showOnSkillPage: true, desc: "Khi mở đầu trò chơi, bạn đem ngẫu nhiên mỗi điểm số một thẻ bài trong chồng bài ký hiệu là [Tử Sĩ]. Khi kết thúc mỗi lượt, nếu lượt hiện tại có thẻ [Tử Sĩ] tiến vào chồng bài bỏ không phải do bạn sử dụng hoặc đánh ra, bạn thu lấy những thẻ bài này trong chồng bài bỏ. Bạn sử dụng [Tử Sĩ] không thể bị hưởng ứng." }] },
  { id: "nam_hoa_lao_tien", name: "Nam Hoa Lão Tiên", title: "Tiêu Diêu Tiên Du", kingdom: "Quần", bg_color: "#4a4a4a", version: "", hp: 3, max_hp: 3, armor: 0, faq: [], skillPool: [{ name: "Thiên Thư", showOnSkillPage: true, desc: "Tỏa định kĩ Khi bắt đầu trò chơi, giai đoạn hành động và giai đoạn kết thúc của bạn, bạn viết 1 cuốn [Thiên Thư] (mỗi [Thiên Thư] đều có 2 phần nguyên nhân và hệ quả đồng thời sau khi phát động 2 lần thì mất [Thiên Thư] đó)." }] },
  { id: "than_tao_phi", name: "Thần Tào Phi", title: "Nguyệt Hối Thư Luân Hồi", kingdom: "Thần", bg_color: "#cc9900", version: "", hp: 4, max_hp: 4, armor: 0, faq: [], skillPool: [{ name: "Khắc Danh", showOnSkillPage: true, desc: "Sau khi bạn nhận sát thương từ người khác, nếu trên võ tướng của họ có kỹ năng có thời điểm tương ứng, bạn có thể phát động kỹ năng này, nếu không bạn có thể phát động một kỹ năng ngẫu nhiên của một võ tướng họ Tào có thời điểm tương ứng. \nSau khi bạn gây sát thương cho người khác, sau khi họ phát động kỹ năng lần kế tiếp ở trong giai đoạn chuẩn bị, giai đoạn kết thúc hoặc giai đoạn hành động của họ, nếu họ vì những kỹ năng này mà rút hoặc sử dụng bài, bạn có thể rút lượng bài cùng tên tương đương (tối đa rút được 5 thẻ bài)." }] },
  { id: "tao_thuc", name: "Tào Thực", title: "Sấu Luật Thành Chương", kingdom: "Ngụy", bg_color: "#1e3a8a", version: "", hp: 3, max_hp: 3, armor: 0, faq: [], skillPool: [{ name: "Nhạc Phú", showOnSkillPage: true, desc: "Cứ sau mỗi lần bạn kết toán sử dụng hoặc đánh ra hai lá bài: Nếu là hai thẻ [Phú] có chứa tên bài giống nhau, bạn thu lấy từ chồng bài những tên bài có trong hai thẻ [Phú] này mỗi tên một thẻ bài, đồng thời đánh tiêu ký [Phú].\nNếu không, bạn lựa chọn tùy ý bài trên tay để thêm tiêu ký [Phú] hoặc thay thế tên bài thẻ [Phú] đã có." }] }
];

const STARTER_DEMO_IDS = new Set(rollGenerals.map(g => g.id));

function isSkillShownOnDemoPage(generalId, skill) {
  if (skill && typeof skill.showOnSkillPage === 'boolean') {
    return skill.showOnSkillPage;
  }
  return STARTER_DEMO_IDS.has(generalId);
}

function toSafeInt(val, fallback) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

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
      hp INTEGER DEFAULT 4,
      max_hp INTEGER DEFAULT 4,
      armor INTEGER DEFAULT 0,
      faq JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS version VARCHAR(100) DEFAULT '';`);
  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS hp INTEGER DEFAULT 4;`);
  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS max_hp INTEGER DEFAULT 4;`);
  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS armor INTEGER DEFAULT 0;`);
  await pool.query(`ALTER TABLE generals ADD COLUMN IF NOT EXISTS faq JSONB NOT NULL DEFAULT '[]'::jsonb;`);

  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM generals');
  if (countRes.rows[0].total === 0) {
    for (let i = 0; i < rollGenerals.length; i++) {
      const g = rollGenerals[i];
      await pool.query(
        `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order, version, hp, max_hp, armor, faq)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [g.id, g.name, g.title || '', g.kingdom, g.bg_color || '#4a4a4a', JSON.stringify(g.skillPool || []), i, g.version || '', g.hp ?? 4, g.max_hp ?? 4, g.armor ?? 0, JSON.stringify(g.faq || [])]
      );
    }
  }
}

function mapGeneralRow(row) {
  const skills = Array.isArray(row.skill_pool) ? row.skill_pool : [];
  const maxHp = Number.isFinite(row.max_hp) ? row.max_hp : 4;
  const hp = Number.isFinite(row.hp) ? row.hp : maxHp;
  const armor = Number.isFinite(row.armor) ? row.armor : 0;
  return {
    id: row.id,
    name: row.name,
    title: row.title || '',
    kingdom: row.kingdom,
    bg_color: row.bg_color || '#4a4a4a',
    skillPool: skills.map(s => ({
      name: s.name || '',
      desc: s.desc || '',
      showOnSkillPage: isSkillShownOnDemoPage(row.id, s)
    })),
    version: row.version || '',
    hp,
    max_hp: maxHp,
    armor,
    faq: Array.isArray(row.faq) ? row.faq : []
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

// Trang chi tiết từng tướng (SSR SEO + dark-gold + cập nhật ảnh kèm size guide + chỉ số HP/MaxHP/Armor + xóa tướng + auto-link + CRUD kỹ năng + bảng Q&A)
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
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Không tìm thấy tướng</title>
          <link rel="stylesheet" href="/style.css">
        </head>
        <body style="margin:0;text-align:center;">
          <div style="padding:60px 16px;">
            <h1>Không tìm thấy võ tướng</h1>
            <p><a href="/tuong/phien-ban" style="color:#ffcc00;">Xem danh sách Tướng</a> | <a href="/" style="color:#ffcc00;">Về Trang chủ</a></p>
          </div>
          <script src="/navbar.js"></script>
        </body>
        </html>
      `);
    }

    const images = await getAllCustomImages();
    const avatarUrl = (images.generals && images.generals[general.id]) || '';
    const related = allGenerals.filter(g => g.kingdom === general.kingdom && g.id !== general.id).slice(0, 6);
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pageUrl = `${baseUrl}/tuong/${encodeURIComponent(general.id)}`;
    const skillList = Array.isArray(general.skillPool) ? general.skillPool : [];
    const descText = skillList.map(s => `${s.name}: ${(s.desc || '').replace(/\s+/g, ' ')}`).join(' | ').slice(0, 160);
    const faqList = Array.isArray(general.faq) ? general.faq : [];

    const skillsHtml = skillList.length
      ? skillList.map((s, idx) => `
          <div class="gd-skill-card">
            <div class="gd-skill-head">
              <div class="gd-skill-title-wrap">
                <h3>${escapeHtml(s.name)}</h3>
                ${s.showOnSkillPage ? '<span class="demo-badge admin-only-inline" style="display:none;">🔮 Hiện ở /ky-nang</span>' : ''}
              </div>
              <div class="gd-skill-actions admin-only-flex" style="display:none;">
                <button type="button" class="qa-btn" onclick="openEditSkill(${idx})">Sửa</button>
                <button type="button" class="qa-btn qa-btn-del" onclick="deleteSkill(${idx})">Xóa</button>
              </div>
            </div>
            <p>${linkifyTermsServer(s.desc || 'Chưa có mô tả kỹ năng.')}</p>
          </div>
        `).join('')
      : '<p style="color:#9e8e80;">Chưa có kỹ năng.</p>';

    const relatedHtml = related.length
      ? related.map(r => `
          <a href="/tuong/${encodeURIComponent(r.id)}" class="gd-related-link">
            ${escapeHtml(r.name)}
          </a>
        `).join('')
      : '<p style="color:#9e8e80;margin:0;font-size:13px;">Chưa có tướng cùng thế lực khác.</p>';

    const faqRowsHtml = faqList.length
      ? faqList.map((item, idx) => `
          <tr>
            <td class="qa-col-q">${linkifyTermsServer(item.q)}</td>
            <td class="qa-col-a">${linkifyTermsServer(item.a)}</td>
            <td class="qa-col-actions admin-only-cell" style="display:none;">
              <button type="button" class="qa-btn qa-btn-del" onclick="deleteFaq(${idx})">Xóa</button>
            </td>
          </tr>
        `).join('')
      : `<tr><td colspan="3" class="qa-empty">Chưa có câu hỏi Q&amp;A nào cho tướng này.</td></tr>`;

    res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(general.name)} (${escapeHtml(general.kingdom)}) - Tam Quốc Sát Wiki</title>
  <meta name="description" content="${escapeHtml(descText || `${general.name} - ${general.title}`)}">
  <link rel="canonical" href="${escapeHtml(pageUrl)}">
  <link rel="icon" type="image/png" href="/favicon.png">
  <link rel="stylesheet" href="/style.css">
  <style>
    .gd-wrap {
      max-width: 900px;
      width: 100%;
      margin: 0 auto;
      padding: 8px 16px 48px;
      box-sizing: border-box;
      text-align: left;
    }

    .gd-card {
      background: #161211;
      border: 1px solid #382c26;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 8px 26px rgba(0, 0, 0, 0.55);
      margin-bottom: 20px;
    }

    .gd-banner {
      padding: 24px;
      display: flex;
      gap: 20px;
      align-items: center;
      flex-wrap: wrap;
      color: #fff;
      border-bottom: 1px solid rgba(255, 204, 0, 0.35);
    }

    .gd-banner-info {
      flex: 1;
      min-width: 220px;
    }

    .gd-avatar {
      width: 116px;
      height: 146px;
      object-fit: cover;
      object-position: center 20%;
      border-radius: 10px;
      border: 2px solid rgba(255, 255, 255, 0.75);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
      background: #120d0c;
      display: block;
    }

    .gd-avatar-placeholder {
      width: 116px;
      height: 146px;
      border-radius: 10px;
      border: 2px dashed rgba(255, 255, 255, 0.55);
      background: rgba(18, 13, 12, 0.6);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      color: rgba(255, 255, 255, 0.85);
      flex-shrink: 0;
    }

    .gd-avatar-placeholder .init-char {
      font-size: 36px;
      font-weight: 800;
      color: #ffcc00;
      line-height: 1;
    }

    .gd-avatar-placeholder .size-tag {
      font-size: 11px;
      opacity: 0.8;
    }

    .gd-badge {
      display: inline-block;
      background: rgba(0, 0, 0, 0.32);
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 12.5px;
      margin: 0 6px 8px 0;
    }

    .gd-stats-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
      align-items: center;
    }

    .gd-stat-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      background: rgba(15, 10, 9, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.35);
      color: #fff;
    }

    .gd-stat-pill.hp { border-color: rgba(248, 113, 113, 0.75); color: #fecaca; }
    .gd-stat-pill.armor { border-color: rgba(96, 165, 250, 0.75); color: #bfdbfe; }

    .gd-banner h1 {
      margin: 4px 0;
      font-size: 1.75rem;
      color: #fff;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
    }

    .gd-banner-title {
      margin: 0;
      opacity: 0.92;
      font-size: 15px;
    }

    .gd-banner-admin-actions {
      display: flex;
      gap: 8px;
      margin-top: 12px;
      flex-wrap: wrap;
    }

    /* Hộp hướng dẫn kích thước & xem trước ảnh */
    .img-size-guide {
      background: #140f0e;
      border: 1px solid #3d302a;
      border-left: 3px solid #38bdf8;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 12.5px;
      line-height: 1.6;
      color: #e5dbd0;
    }

    .img-size-guide strong {
      color: #ffe27a;
    }

    .img-size-guide ul {
      margin: 4px 0 0 0;
      padding-left: 18px;
    }

    .img-preview-row {
      display: flex;
      align-items: flex-end;
      gap: 20px;
      flex-wrap: wrap;
      margin: 12px 0;
    }

    .img-preview-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: #b8a89a;
    }

    .img-preview-card {
      width: 96px;
      height: 120px;
      border-radius: 8px;
      border: 1px solid #ffcc00;
      object-fit: cover;
      object-position: center 20%;
      background: #0d0a09;
    }

    .img-preview-circle {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      border: 2px solid #ffcc00;
      object-fit: cover;
      object-position: center 20%;
      background: #0d0a09;
    }

    .img-file-input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 7px;
      border: 1px dashed #ffcc00;
      background: #120d0c;
      color: #f0eae1;
      font-size: 12.5px;
      cursor: pointer;
    }

    .gd-section {
      padding: 20px;
    }

    .gd-section-title {
      margin: 0 0 14px 0;
      font-size: 1.12rem;
      color: #ffcc00;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .gd-skill-card {
      background: #1f1816;
      border: 1px solid #3d302a;
      border-left: 4px solid #ffcc00;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 12px;
    }

    .gd-skill-card:last-child {
      margin-bottom: 0;
    }

    .gd-skill-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }

    .gd-skill-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .gd-skill-head h3 {
      margin: 0;
      color: #ffcc00;
      font-size: 1.05rem;
    }

    .demo-badge {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(255, 204, 0, 0.14);
      border: 1px solid rgba(255, 204, 0, 0.45);
      color: #ffe27a;
      font-weight: 600;
    }

    .gd-skill-actions {
      display: flex;
      gap: 6px;
    }

    .gd-skill-card p {
      margin: 0;
      white-space: pre-line;
      line-height: 1.65;
      color: #ece4da;
      font-size: 14px;
    }

    /* Tự động gắn link thuật ngữ */
    .wiki-term-link {
      text-decoration: underline;
      text-decoration-style: dotted;
      text-underline-offset: 3px;
      font-weight: 600;
      transition: color 0.15s ease, background 0.15s ease;
      border-radius: 3px;
      padding: 0 2px;
    }

    .wiki-term-card { color: #fbbf24; }
    .wiki-term-card:hover { color: #fff; background: rgba(251, 191, 36, 0.22); }
    .wiki-term-rule { color: #38bdf8; }
    .wiki-term-rule:hover { color: #fff; background: rgba(56, 189, 248, 0.22); }

    .gd-panel {
      background: #161211;
      border: 1px solid #382c26;
      border-left: 4px solid #ffcc00;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 20px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    }

    .gd-related-link {
      display: inline-block;
      padding: 7px 14px;
      border-radius: 8px;
      background: #1f1816;
      border: 1px solid #4a3d36;
      color: #f0eae1;
      text-decoration: none;
      font-size: 13px;
      margin: 4px 6px 4px 0;
      transition: all 0.18s ease;
    }

    .gd-related-link:hover {
      border-color: #ffcc00;
      color: #ffcc00;
    }

    /* Form thêm / sửa dùng chung */
    .qa-add-form {
      display: none;
      margin-top: 14px;
      padding: 14px;
      background: #1f1816;
      border: 1px solid rgba(255, 204, 0, 0.45);
      border-radius: 10px;
    }

    .qa-add-form.open { display: block; }

    .stats-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }

    .stats-grid-3 label {
      display: block;
      font-size: 11.5px;
      color: #d6c5b5;
      margin-bottom: 4px;
    }

    .qa-form-label {
      font-size: 12.5px;
      font-weight: 600;
      color: #ffe27a;
      margin-bottom: 8px;
    }

    .qa-form-hint {
      font-size: 11.5px;
      color: #a69282;
      margin: -4px 0 10px 0;
      line-height: 1.45;
    }

    .demo-check-label {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 6px 0 12px 0;
      padding: 8px 10px;
      border-radius: 7px;
      background: #16110f;
      border: 1px solid #3d302a;
      color: #ffe27a;
      font-size: 13px;
      cursor: pointer;
      user-select: none;
    }

    .demo-check-label input[type="checkbox"] {
      width: auto;
      margin: 0;
      accent-color: #ffcc00;
      transform: scale(1.1);
    }

    .qa-add-form input[type="text"],
    .qa-add-form input[type="number"],
    .qa-add-form textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      margin-bottom: 10px;
      border-radius: 7px;
      border: 1px solid #4a3d36;
      background: #120d0c;
      color: #fff;
      font-size: 13px;
      font-family: inherit;
    }

    .qa-add-form textarea { min-height: 92px; resize: vertical; }

    /* Bảng Q&A */
    .qa-table-wrap { overflow-x: auto; }

    .qa-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
      background: #1c1513;
      border-radius: 10px;
      overflow: hidden;
    }

    .qa-table th {
      background: #271e1a;
      color: #ffcc00;
      font-weight: 700;
      text-align: left;
      padding: 11px 14px;
      border-bottom: 1px solid rgba(255, 204, 0, 0.35);
    }

    .qa-table td {
      padding: 12px 14px;
      border-bottom: 1px solid #322722;
      vertical-align: top;
      line-height: 1.6;
      color: #ece4da;
      white-space: pre-line;
    }

    .qa-table tr:last-child td { border-bottom: none; }
    .qa-col-q { width: 36%; font-weight: 600; color: #ffe27a !important; }
    .qa-col-actions { width: 72px; text-align: center; white-space: nowrap; }
    .qa-empty { text-align: center; color: #9e8e80 !important; padding: 18px !important; font-style: italic; }

    .qa-btn {
      padding: 5px 10px;
      border-radius: 6px;
      border: 1px solid #ffcc00;
      background: rgba(255, 204, 0, 0.14);
      color: #ffcc00;
      font-size: 12px;
      cursor: pointer;
    }

    .qa-btn:hover { background: rgba(255, 204, 0, 0.25); }
    .qa-btn-del { border-color: #ef4444; background: rgba(239, 68, 68, 0.16); color: #fecaca; }
    .qa-btn-del:hover { background: rgba(239, 68, 68, 0.3); }

    .qa-admin-footer { text-align: center; margin-top: 22px; }

    @media (max-width: 520px) {
      .stats-grid-3 { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="gd-wrap">
    <div class="gd-card">
      <div class="gd-banner" style="background:${escapeHtml(general.bg_color)};">
        <div id="avatarWrap">
          ${avatarUrl
            ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(general.name)}" class="gd-avatar">`
            : `<div class="gd-avatar-placeholder"><span class="init-char">${escapeHtml((general.name || '?').charAt(0))}</span><span class="size-tag">4:5 · 116×146</span></div>`
          }
        </div>
        <div class="gd-banner-info">
          <div>
            <span class="gd-badge">Thế lực: ${escapeHtml(general.kingdom)}</span>
            ${general.version ? `<span class="gd-badge">Phiên bản: ${escapeHtml(general.version)}</span>` : ''}
          </div>
          <h1>${escapeHtml(general.name)}</h1>
          <p class="gd-banner-title">${escapeHtml(general.title)}</p>
          <div class="gd-stats-row" id="generalStatsRow">
            <span class="gd-stat-pill hp" id="statHpPill">❤️ Sinh lực: ${general.hp} / ${general.max_hp}</span>
            <span class="gd-stat-pill armor" id="statArmorPill">🛡️ Hộ giáp: ${general.armor}</span>
          </div>
          <div class="gd-banner-admin-actions admin-only-flex" style="display:none;">
            <button type="button" class="qa-btn" style="background:rgba(0,0,0,0.45);" onclick="toggleImageForm()">🖼️ Cập nhật ảnh</button>
            <button type="button" class="qa-btn" style="background:rgba(0,0,0,0.45);" onclick="toggleStatsForm()">✏️ Sửa chỉ số</button>
            <button type="button" class="qa-btn qa-btn-del" style="background:rgba(127,29,29,0.75);" onclick="deleteCurrentGeneral()">🗑️ Xóa tướng</button>
          </div>
        </div>
      </div>

      <!-- Form Cập nhật hình ảnh tướng -->
      <form id="imageEditorForm" class="qa-add-form" style="margin:14px 20px 0;" onsubmit="submitGeneralImage(event)">
        <div class="qa-form-label">🖼️ Cập nhật hình ảnh võ tướng</div>
        <div class="img-size-guide">
          <strong>📏 Thông số kích thước để dễ thiết kế / cắt ảnh:</strong>
          <ul>
            <li>Khung hiển thị trang chi tiết: <strong>116 × 146 px</strong> (tỉ lệ dọc <strong>4:5</strong>)</li>
            <li>Kích thước file khuyên dùng (sắc nét trên mọi màn hình): <strong>464 × 584 px</strong> hoặc <strong>800 × 1000 px</strong></li>
            <li>Avatar tròn ở trang danh sách <code>/tuong/phien-ban</code>: tự cắt <strong>1:1 (60 × 60 px)</strong> → nên đặt khuôn mặt ở giữa, cách mép trên khoảng <strong>15–20%</strong></li>
            <li>Định dạng hỗ trợ: <strong>PNG, JPG, WEBP</strong> · Dung lượng tối đa: <strong>5 MB</strong></li>
          </ul>
        </div>
        <input type="file" id="generalImageInput" class="img-file-input" accept="image/*" onchange="previewSelectedImage(this)">
        <div class="img-preview-row" id="imgPreviewRow" style="display:${avatarUrl ? 'flex' : 'none'};">
          <div class="img-preview-box">
            <img id="previewCardImg" class="img-preview-card" src="${escapeHtml(avatarUrl)}" alt="Xem trước khung dọc 4:5">
            <span>Khung chi tiết (4:5)</span>
          </div>
          <div class="img-preview-box">
            <img id="previewCircleImg" class="img-preview-circle" src="${escapeHtml(avatarUrl)}" alt="Xem trước avatar tròn 1:1">
            <span>Avatar danh sách (1:1)</span>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-top:10px;">
          <button type="button" id="deleteImageBtn" class="qa-btn qa-btn-del" style="display:${avatarUrl ? 'inline-block' : 'none'};" onclick="deleteGeneralImage()">Xóa ảnh hiện tại</button>
          <div style="display:flex;gap:8px;margin-left:auto;">
            <button type="button" class="filter-btn" onclick="toggleImageForm(false)">Hủy</button>
            <button type="submit" id="saveImageBtn" class="qa-btn" style="font-weight:bold;">Tải ảnh lên</button>
          </div>
        </div>
      </form>

      <!-- Form Cập nhật chỉ số -->
      <form id="statsEditorForm" class="qa-add-form" style="margin:14px 20px 0;" onsubmit="submitStats(event)">
        <div class="qa-form-label">Cập nhật chỉ số võ tướng</div>
        <div class="stats-grid-3">
          <div>
            <label for="statHpInput">Sinh lực hiện tại</label>
            <input type="number" id="statHpInput" min="0" value="${general.hp}">
          </div>
          <div>
            <label for="statMaxHpInput">Giới hạn sinh lực</label>
            <input type="number" id="statMaxHpInput" min="1" value="${general.max_hp}">
          </div>
          <div>
            <label for="statArmorInput">Số hộ giáp</label>
            <input type="number" id="statArmorInput" min="0" value="${general.armor}">
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="filter-btn" onclick="toggleStatsForm(false)">Hủy</button>
          <button type="submit" class="qa-btn" style="font-weight:bold;">Lưu chỉ số</button>
        </div>
      </form>

      <div class="gd-section">
        <h2 class="gd-section-title">
          <span>🔮 Kỹ năng</span>
          <button type="button" id="addSkillBtn" class="qa-btn" style="display:none;" onclick="openAddSkill()">+ Kỹ năng</button>
        </h2>

        <div id="skillsListWrap">
          ${skillsHtml}
        </div>

        <form id="skillEditorForm" class="qa-add-form" onsubmit="submitSkill(event)">
          <div id="skillFormLabel" class="qa-form-label">Thêm kỹ năng mới</div>
          <input type="text" id="skillNameInput" required placeholder="Tên kỹ năng (VD: Ngự Hành)">
          <textarea id="skillDescInput" placeholder="Mô tả kỹ năng (có thể xuống dòng)..."></textarea>
          <p class="qa-form-hint">💡 Các thuật ngữ như <span style="color:#fbbf24;">[Sát], [Thiểm], [Đào], [Tửu], [Vô Giải Khả Kích]</span> hoặc <span style="color:#38bdf8;">Giai đoạn hành động, Tỏa định kĩ, Giới hạn sinh lực...</span> sẽ tự động biến thành đường link khi lưu.</p>
          <label class="demo-check-label">
            <input type="checkbox" id="skillShowOnDemoInput">
            <span>🔮 Hiển thị kỹ năng này bên trang Kỹ năng (demo)</span>
          </label>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="filter-btn" onclick="closeSkillForm()">Hủy</button>
            <button type="submit" id="saveSkillBtn" class="qa-btn" style="font-weight:bold;">Lưu kỹ năng</button>
          </div>
        </form>
      </div>
    </div>

    <div class="gd-panel">
      <h2 class="gd-section-title">
        <span>❓ Q&amp;A (Hỏi đáp thường gặp)</span>
        <button type="button" id="toggleFaqFormBtn" class="qa-btn" style="display:none;" onclick="toggleFaqForm()">+ Thêm Q&amp;A</button>
      </h2>

      <div class="qa-table-wrap">
        <table class="qa-table">
          <thead>
            <tr>
              <th>Câu hỏi</th>
              <th>Giải đáp</th>
              <th class="qa-col-actions admin-only-cell" style="display:none;">Xóa</th>
            </tr>
          </thead>
          <tbody id="qaTableBody">
            ${faqRowsHtml}
          </tbody>
        </table>
      </div>

      <form id="faqAddForm" class="qa-add-form" onsubmit="submitFaq(event)">
        <div class="qa-form-label">Thêm câu hỏi Q&amp;A</div>
        <input type="text" id="faqQuestionInput" required placeholder="Nhập câu hỏi (VD: Kỹ năng này có thể phát động khi...?)">
        <textarea id="faqAnswerInput" required placeholder="Nhập câu trả lời chi tiết..."></textarea>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="filter-btn" onclick="toggleFaqForm()">Hủy</button>
          <button type="submit" class="qa-btn" style="font-weight:bold;">Lưu Q&amp;A</button>
        </div>
      </form>
    </div>

    <div class="gd-panel">
      <h2 class="gd-section-title">🚩 Tướng cùng thế lực ${escapeHtml(general.kingdom)}</h2>
      <div>${relatedHtml}</div>
    </div>

    <div class="qa-admin-footer">
      <button type="button" id="adminAuthBtn" onclick="handleAdminAuth()" class="filter-btn" style="font-size:11px;opacity:0.7;">🔒 Đăng nhập Admin</button>
    </div>
  </div>

  <script>
    const GENERAL_ID = ${JSON.stringify(general.id)};
    const GENERAL_NAME = ${JSON.stringify(general.name)};
    const GLOSSARY_TERMS = ${JSON.stringify(GLOSSARY_TERMS)};
    let currentAvatarUrl = ${JSON.stringify(avatarUrl)};
    let currentStats = { hp: ${general.hp}, max_hp: ${general.max_hp}, armor: ${general.armor} };
    let currentSkills = ${JSON.stringify(skillList)};
    let currentFaq = ${JSON.stringify(faqList)};
    let editingSkillIndex = -1;
    let isAdmin = false;

    function esc(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeRegex(s) {
      return String(s).replace(/[.*+?^\\x24{}()|[\\]\\\\]/g, '\\\\$&');
    }

    function linkifyTerms(rawText) {
      const safe = esc(rawText || '');
      if (!safe || !GLOSSARY_TERMS.length) return safe;
      const termMap = new Map(GLOSSARY_TERMS.map(t => [t.term.toLowerCase(), t]));
      const pattern = new RegExp('(' + GLOSSARY_TERMS.map(t => escapeRegex(esc(t.term))).join('|') + ')', 'gi');
      return safe.replace(pattern, function(match) {
        const info = termMap.get(match.toLowerCase());
        if (!info) return match;
        const cls = info.type === 'card' ? 'wiki-term-link wiki-term-card' : 'wiki-term-link wiki-term-rule';
        return '<a href="' + esc(info.href) + '" class="' + cls + '" title="' + esc(info.title) + '">' + match + '</a>';
      });
    }

    function updateAdminUi() {
      const authBtn = document.getElementById('adminAuthBtn');
      if (authBtn) authBtn.innerText = isAdmin ? '🔓 Admin (Đăng xuất)' : '🔒 Đăng nhập Admin';
      const addSkillBtn = document.getElementById('addSkillBtn');
      if (addSkillBtn) addSkillBtn.style.display = isAdmin ? 'inline-block' : 'none';
      const addFaqBtn = document.getElementById('toggleFaqFormBtn');
      if (addFaqBtn) addFaqBtn.style.display = isAdmin ? 'inline-block' : 'none';
      document.querySelectorAll('.admin-only-cell').forEach(el => {
        el.style.display = isAdmin ? '' : 'none';
      });
      document.querySelectorAll('.admin-only-flex').forEach(el => {
        el.style.display = isAdmin ? 'flex' : 'none';
      });
      document.querySelectorAll('.admin-only-inline').forEach(el => {
        el.style.display = isAdmin ? 'inline-block' : 'none';
      });
      if (!isAdmin) {
        closeSkillForm();
        toggleStatsForm(false);
        toggleImageForm(false);
        const f = document.getElementById('faqAddForm');
        if (f) f.classList.remove('open');
      }
    }

    // Cập nhật / xem trước / xóa ảnh tướng
    function renderAvatar() {
      const wrap = document.getElementById('avatarWrap');
      if (wrap) {
        if (currentAvatarUrl) {
          wrap.innerHTML = '<img src="' + esc(currentAvatarUrl) + '" alt="' + esc(GENERAL_NAME) + '" class="gd-avatar">';
        } else {
          wrap.innerHTML = '<div class="gd-avatar-placeholder"><span class="init-char">' + esc((GENERAL_NAME || '?').charAt(0)) + '</span><span class="size-tag">4:5 · 116×146</span></div>';
        }
      }
      const previewRow = document.getElementById('imgPreviewRow');
      const cardPreview = document.getElementById('previewCardImg');
      const circlePreview = document.getElementById('previewCircleImg');
      const delBtn = document.getElementById('deleteImageBtn');
      if (currentAvatarUrl) {
        if (cardPreview) cardPreview.src = currentAvatarUrl;
        if (circlePreview) circlePreview.src = currentAvatarUrl;
        if (previewRow) previewRow.style.display = 'flex';
        if (delBtn) delBtn.style.display = 'inline-block';
      } else {
        if (previewRow) previewRow.style.display = 'none';
        if (delBtn) delBtn.style.display = 'none';
      }
    }

    function toggleImageForm(forceState) {
      const form = document.getElementById('imageEditorForm');
      if (!form) return;
      const open = typeof forceState === 'boolean' ? forceState : !form.classList.contains('open');
      if (open) {
        toggleStatsForm(false);
        const input = document.getElementById('generalImageInput');
        if (input) input.value = '';
        renderAvatar();
      }
      form.classList.toggle('open', open);
    }

    function previewSelectedImage(input) {
      const file = input && input.files && input.files[0];
      if (!file) {
        renderAvatar();
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert('⚠️ Ảnh vượt quá 5 MB! Vui lòng nén hoặc thu nhỏ trước khi tải lên.');
        input.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = function(ev) {
        const url = ev.target.result;
        document.getElementById('previewCardImg').src = url;
        document.getElementById('previewCircleImg').src = url;
        document.getElementById('imgPreviewRow').style.display = 'flex';
      };
      reader.readAsDataURL(file);
    }

    async function submitGeneralImage(e) {
      e.preventDefault();
      if (!isAdmin) return;
      const input = document.getElementById('generalImageInput');
      const file = input && input.files && input.files[0];
      if (!file) return alert('Vui lòng chọn một tệp hình ảnh!');

      const btn = document.getElementById('saveImageBtn');
      btn.disabled = true;
      btn.innerText = 'Đang tải lên...';
      try {
        const fd = new FormData();
        fd.append('image', file);
        fd.append('targetType', 'general');
        fd.append('targetId', GENERAL_ID);

        const res = await fetch('/api/upload-image', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '') },
          body: fd
        });
        const data = await res.json();
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Không thể tải ảnh lên!'));
        currentAvatarUrl = data.imageUrl;
        renderAvatar();
        toggleImageForm(false);
      } catch {
        alert('⚠️ Lỗi kết nối khi tải ảnh lên!');
      } finally {
        btn.disabled = false;
        btn.innerText = 'Tải ảnh lên';
      }
    }

    async function deleteGeneralImage() {
      if (!isAdmin || !currentAvatarUrl) return;
      if (!confirm('Xóa ảnh hiện tại của tướng "' + GENERAL_NAME + '"?')) return;
      try {
        const res = await fetch('/api/images/general/' + encodeURIComponent(GENERAL_ID), {
          method: 'DELETE',
          headers: { Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '') }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Không thể xóa ảnh!'));
        currentAvatarUrl = '';
        renderAvatar();
        toggleImageForm(false);
      } catch {
        alert('⚠️ Lỗi kết nối khi xóa ảnh!');
      }
    }

    function renderStats() {
      document.getElementById('statHpPill').textContent = '❤️ Sinh lực: ' + currentStats.hp + ' / ' + currentStats.max_hp;
      document.getElementById('statArmorPill').textContent = '🛡️ Hộ giáp: ' + currentStats.armor;
    }

    function toggleStatsForm(forceState) {
      const form = document.getElementById('statsEditorForm');
      if (!form) return;
      const open = typeof forceState === 'boolean' ? forceState : !form.classList.contains('open');
      if (open) {
        const imgForm = document.getElementById('imageEditorForm');
        if (imgForm) imgForm.classList.remove('open');
        document.getElementById('statHpInput').value = currentStats.hp;
        document.getElementById('statMaxHpInput').value = currentStats.max_hp;
        document.getElementById('statArmorInput').value = currentStats.armor;
      }
      form.classList.toggle('open', open);
    }

    async function submitStats(e) {
      e.preventDefault();
      if (!isAdmin) return;
      const hp = parseInt(document.getElementById('statHpInput').value, 10);
      const max_hp = parseInt(document.getElementById('statMaxHpInput').value, 10);
      const armor = parseInt(document.getElementById('statArmorInput').value, 10);
      try {
        const res = await fetch('/api/generals/' + encodeURIComponent(GENERAL_ID) + '/stats', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
          },
          body: JSON.stringify({ hp, max_hp, armor })
        });
        const data = await res.json();
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Không thể cập nhật chỉ số!'));
        currentStats = { hp: data.hp, max_hp: data.max_hp, armor: data.armor };
        renderStats();
        toggleStatsForm(false);
      } catch {
        alert('⚠️ Lỗi kết nối khi lưu chỉ số!');
      }
    }

    async function deleteCurrentGeneral() {
      if (!isAdmin) return;
      if (!confirm('Bạn có chắc muốn XÓA vĩnh viễn võ tướng "' + GENERAL_NAME + '"?')) return;
      try {
        const res = await fetch('/api/generals/' + encodeURIComponent(GENERAL_ID), {
          method: 'DELETE',
          headers: { Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '') }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Không thể xóa tướng!'));
        alert('Đã xóa tướng "' + GENERAL_NAME + '".');
        window.location.href = '/tuong/phien-ban';
      } catch {
        alert('⚠️ Lỗi kết nối khi xóa tướng!');
      }
    }

    function renderSkills() {
      const wrap = document.getElementById('skillsListWrap');
      if (!currentSkills.length) {
        wrap.innerHTML = '<p style="color:#9e8e80;">Chưa có kỹ năng.</p>';
        return;
      }
      wrap.innerHTML = currentSkills.map((s, idx) =>
        '<div class="gd-skill-card">' +
          '<div class="gd-skill-head">' +
            '<div class="gd-skill-title-wrap">' +
              '<h3>' + esc(s.name) + '</h3>' +
              (s.showOnSkillPage ? '<span class="demo-badge admin-only-inline" style="display:' + (isAdmin ? 'inline-block' : 'none') + ';">🔮 Hiện ở /ky-nang</span>' : '') +
            '</div>' +
            '<div class="gd-skill-actions admin-only-flex" style="display:' + (isAdmin ? 'flex' : 'none') + ';">' +
              '<button type="button" class="qa-btn" onclick="openEditSkill(' + idx + ')">Sửa</button>' +
              '<button type="button" class="qa-btn qa-btn-del" onclick="deleteSkill(' + idx + ')">Xóa</button>' +
            '</div>' +
          '</div>' +
          '<p>' + linkifyTerms(s.desc || 'Chưa có mô tả kỹ năng.') + '</p>' +
        '</div>'
      ).join('');
    }

    function renderFaqTable() {
      const tbody = document.getElementById('qaTableBody');
      if (!currentFaq.length) {
        tbody.innerHTML = '<tr><td colspan="3" class="qa-empty">Chưa có câu hỏi Q&amp;A nào cho tướng này.</td></tr>';
        return;
      }
      tbody.innerHTML = currentFaq.map((item, idx) =>
        '<tr>' +
          '<td class="qa-col-q">' + linkifyTerms(item.q) + '</td>' +
          '<td class="qa-col-a">' + linkifyTerms(item.a) + '</td>' +
          '<td class="qa-col-actions admin-only-cell" style="display:' + (isAdmin ? '' : 'none') + ';">' +
            '<button type="button" class="qa-btn qa-btn-del" onclick="deleteFaq(' + idx + ')">Xóa</button>' +
          '</td>' +
        '</tr>'
      ).join('');
    }

    async function checkAdminStatus() {
      const token = localStorage.getItem('adminToken') || '';
      try {
        const res = await fetch('/api/admin/status', {
          headers: { Authorization: 'Bearer ' + token }
        });
        const data = await res.json();
        isAdmin = Boolean(data.isAdmin);
      } catch {
        isAdmin = false;
      }
      updateAdminUi();
      renderSkills();
      renderFaqTable();
    }

    async function handleAdminAuth() {
      if (isAdmin) {
        localStorage.removeItem('adminToken');
        isAdmin = false;
        updateAdminUi();
        renderSkills();
        renderFaqTable();
        return;
      }
      const password = prompt('Nhập mật khẩu Admin:');
      if (!password) return;
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!res.ok) return alert(data.error || 'Sai mật khẩu!');
        localStorage.setItem('adminToken', data.token);
        await checkAdminStatus();
      } catch {
        alert('Lỗi kết nối khi đăng nhập!');
      }
    }

    // Thêm / Sửa / Xóa Kỹ năng
    function openAddSkill() {
      editingSkillIndex = -1;
      document.getElementById('skillFormLabel').innerText = 'Thêm kỹ năng mới';
      document.getElementById('skillNameInput').value = '';
      document.getElementById('skillDescInput').value = '';
      document.getElementById('skillShowOnDemoInput').checked = false;
      document.getElementById('skillEditorForm').classList.add('open');
      document.getElementById('skillNameInput').focus();
    }

    function openEditSkill(index) {
      const target = currentSkills[index];
      if (!target) return;
      editingSkillIndex = index;
      document.getElementById('skillFormLabel').innerText = 'Chỉnh sửa kỹ năng: ' + (target.name || '');
      document.getElementById('skillNameInput').value = target.name || '';
      document.getElementById('skillDescInput').value = target.desc || '';
      document.getElementById('skillShowOnDemoInput').checked = Boolean(target.showOnSkillPage);
      document.getElementById('skillEditorForm').classList.add('open');
      document.getElementById('skillNameInput').focus();
    }

    function closeSkillForm() {
      editingSkillIndex = -1;
      const f = document.getElementById('skillEditorForm');
      if (f) f.classList.remove('open');
    }

    async function saveSkillsList(nextSkills) {
      const res = await fetch('/api/generals/' + encodeURIComponent(GENERAL_ID) + '/skills', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
        },
        body: JSON.stringify({ skillPool: nextSkills })
      });
      const data = await res.json();
      if (!res.ok) {
        alert('⚠️ ' + (data.error || 'Không thể lưu kỹ năng!'));
        return false;
      }
      currentSkills = Array.isArray(data.skillPool) ? data.skillPool : nextSkills;
      renderSkills();
      return true;
    }

    async function submitSkill(e) {
      e.preventDefault();
      if (!isAdmin) return;
      const name = document.getElementById('skillNameInput').value.trim();
      const desc = document.getElementById('skillDescInput').value.trim();
      const showOnSkillPage = Boolean(document.getElementById('skillShowOnDemoInput').checked);
      if (!name) return;

      const btn = document.getElementById('saveSkillBtn');
      btn.disabled = true;
      btn.innerText = 'Đang lưu...';

      const nextSkills = currentSkills.slice();
      const payload = { name, desc, showOnSkillPage };
      if (editingSkillIndex >= 0 && editingSkillIndex < nextSkills.length) {
        nextSkills[editingSkillIndex] = payload;
      } else {
        nextSkills.push(payload);
      }

      const ok = await saveSkillsList(nextSkills);
      btn.disabled = false;
      btn.innerText = 'Lưu kỹ năng';
      if (ok) closeSkillForm();
    }

    async function deleteSkill(index) {
      if (!isAdmin) return;
      const target = currentSkills[index];
      if (!target || !confirm('Xóa kỹ năng "' + target.name + '"?')) return;
      const nextSkills = currentSkills.filter((_, i) => i !== index);
      await saveSkillsList(nextSkills);
    }

    // Thêm / Xóa Q&A
    function toggleFaqForm() {
      document.getElementById('faqAddForm').classList.toggle('open');
    }

    async function saveFaqList(nextList) {
      const res = await fetch('/api/generals/' + encodeURIComponent(GENERAL_ID) + '/faq', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
        },
        body: JSON.stringify({ faq: nextList })
      });
      const data = await res.json();
      if (!res.ok) {
        alert('⚠️ ' + (data.error || 'Không thể lưu Q&A!'));
        return false;
      }
      currentFaq = Array.isArray(data.faq) ? data.faq : nextList;
      renderFaqTable();
      return true;
    }

    async function submitFaq(e) {
      e.preventDefault();
      if (!isAdmin) return;
      const q = document.getElementById('faqQuestionInput').value.trim();
      const a = document.getElementById('faqAnswerInput').value.trim();
      if (!q || !a) return;
      const ok = await saveFaqList([...currentFaq, { q, a }]);
      if (ok) {
        document.getElementById('faqAddForm').reset();
        document.getElementById('faqAddForm').classList.remove('open');
      }
    }

    async function deleteFaq(index) {
      if (!isAdmin) return;
      if (!confirm('Xóa mục Q&A này?')) return;
      const nextList = currentFaq.filter((_, i) => i !== index);
      await saveFaqList(nextList);
    }

    document.addEventListener('DOMContentLoaded', checkAdminStatus);
  </script>
  <script src="/navbar.js"></script>
  <script src="/selected-dock.js"></script>
</body>
</html>`);
  } catch (err) {
    console.error('Lỗi render trang chi tiết tướng:', err);
    res.status(500).send('Lỗi máy chủ khi tải thông tin tướng.');
  }
});

// API CRUD tướng
router.get('/api/generals', async (req, res) => {
  const onlyDemo = req.query.demo === '1' || req.query.demo === 'true';

  function formatList(list) {
    if (!onlyDemo) return list;
    return list
      .map(g => ({
        ...g,
        skillPool: (g.skillPool || []).filter(s => Boolean(s.showOnSkillPage))
      }))
      .filter(g => g.skillPool.length > 0);
  }

  if (!pool) return res.json(formatList(rollGenerals));
  try {
    await ensureGeneralsTable();
    const result = await pool.query('SELECT * FROM generals ORDER BY sort_order ASC, name ASC');
    res.json(formatList(result.rows.map(mapGeneralRow)));
  } catch (err) {
    console.error('Lỗi tải danh sách tướng từ DB:', err.message);
    res.json(formatList(rollGenerals));
  }
});

router.post('/api/generals', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const { id, name, title, kingdom, bg_color, skillPool, version, hp, max_hp, armor } = req.body || {};
    if (!name || !kingdom) return res.status(400).json({ error: 'Vui lòng nhập Tên tướng và Thế lực!' });

    const finalMaxHp = Math.max(1, toSafeInt(max_hp, 4));
    const finalHp = toSafeInt(hp, finalMaxHp);
    const finalArmor = toSafeInt(armor, 0);

    const finalId = (id && slugifyGeneralId(id)) || `${slugifyGeneralId(name)}_${Date.now().toString().slice(-4)}`;
    const cleanSkills = Array.isArray(skillPool)
      ? skillPool.filter(s => s && s.name && s.name.trim()).map(s => ({
          name: s.name.trim(),
          desc: (s.desc || '').trim(),
          showOnSkillPage: Boolean(s.showOnSkillPage)
        }))
      : [];

    const maxOrderRes = await pool.query('SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM generals');
    const nextOrder = maxOrderRes.rows[0].max_order + 1;

    const result = await pool.query(
      `INSERT INTO generals (id, name, title, kingdom, bg_color, skill_pool, sort_order, version, hp, max_hp, armor, faq)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, '[]'::jsonb)
       RETURNING *`,
      [finalId, name.trim(), (title || '').trim(), kingdom.trim(), (bg_color || '#4a4a4a').trim(), JSON.stringify(cleanSkills), nextOrder, (version || '').trim(), finalHp, finalMaxHp, finalArmor]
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
    const { name, title, kingdom, bg_color, skillPool, version, hp, max_hp, armor } = req.body || {};
    if (!name || !kingdom) return res.status(400).json({ error: 'Vui lòng nhập Tên tướng và Thế lực!' });

    const cleanSkills = Array.isArray(skillPool)
      ? skillPool.filter(s => s && s.name && s.name.trim()).map(s => ({
          name: s.name.trim(),
          desc: (s.desc || '').trim(),
          showOnSkillPage: typeof s.showOnSkillPage === 'boolean' ? s.showOnSkillPage : STARTER_DEMO_IDS.has(targetId)
        }))
      : [];

    const hasHp = hp !== undefined && hp !== null && hp !== '';
    const hasMaxHp = max_hp !== undefined && max_hp !== null && max_hp !== '';
    const hasArmor = armor !== undefined && armor !== null && armor !== '';

    const result = await pool.query(
      `UPDATE generals
       SET name = $1, title = $2, kingdom = $3, bg_color = $4, skill_pool = $5::jsonb,
           version = COALESCE($6, version),
           hp = COALESCE($7, hp),
           max_hp = COALESCE($8, max_hp),
           armor = COALESCE($9, armor),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING *`,
      [
        name.trim(),
        (title || '').trim(),
        kingdom.trim(),
        (bg_color || '#4a4a4a').trim(),
        JSON.stringify(cleanSkills),
        typeof version === 'string' ? version.trim() : null,
        hasHp ? toSafeInt(hp, 4) : null,
        hasMaxHp ? Math.max(1, toSafeInt(max_hp, 4)) : null,
        hasArmor ? toSafeInt(armor, 0) : null,
        targetId
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng này!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật tướng: ' + err.message });
  }
});

router.patch('/api/generals/:id/stats', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const { hp, max_hp, armor } = req.body || {};
    const finalMaxHp = Math.max(1, toSafeInt(max_hp, 4));
    const finalHp = toSafeInt(hp, finalMaxHp);
    const finalArmor = toSafeInt(armor, 0);

    const result = await pool.query(
      `UPDATE generals SET hp = $1, max_hp = $2, armor = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 RETURNING *`,
      [finalHp, finalMaxHp, finalArmor, targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật chỉ số: ' + err.message });
  }
});

router.put('/api/generals/:id/skills', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const rawSkills = (req.body && req.body.skillPool) || [];
    const cleanSkills = Array.isArray(rawSkills)
      ? rawSkills
          .filter(s => s && s.name && String(s.name).trim())
          .map(s => ({
            name: String(s.name).trim(),
            desc: String(s.desc || '').trim(),
            showOnSkillPage: Boolean(s.showOnSkillPage)
          }))
      : [];

    const result = await pool.query(
      `UPDATE generals SET skill_pool = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [JSON.stringify(cleanSkills), targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể lưu kỹ năng: ' + err.message });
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

router.put('/api/generals/:id/faq', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureGeneralsTable();
    const targetId = req.params.id;
    const rawFaq = (req.body && req.body.faq) || [];
    const cleanFaq = Array.isArray(rawFaq)
      ? rawFaq
          .filter(item => item && item.q && item.a && String(item.q).trim() && String(item.a).trim())
          .map(item => ({ q: String(item.q).trim(), a: String(item.a).trim() }))
      : [];

    const result = await pool.query(
      `UPDATE generals SET faq = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [JSON.stringify(cleanFaq), targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy tướng!' });
    res.json(mapGeneralRow(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Không thể lưu Q&A: ' + err.message });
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