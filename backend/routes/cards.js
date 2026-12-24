const express = require('express');
const path = require('path');
const router = express.Router();
const pokerDeck = require('../pokerDeck');
const { publicPath, pool, requireAdmin } = require('../db');

// ==========================================
// TRANG DANH SÁCH & CHI TIẾT BÀI ĐÁNH
// ==========================================
router.get('/deck', (req, res) => {
  res.sendFile(path.join(publicPath, 'deck.html'));
});

router.get('/bai-danh/chi-tiet', (req, res) => {
  res.sendFile(path.join(publicPath, 'card-detail.html'));
});

// ==========================================
// BẢNG CHI TIẾT BÀI ĐÁNH (CARD_DETAILS)
// ==========================================
const defaultCardDetails = [
  { id: 'sat', name: 'Sát', card_type: 'coban', equip_subtype: '', attack_range: '', source: 'Bản Cơ Bản', description: 'Trong giai đoạn hành động, bạn có thể sử dụng một lần lên người chơi khác trong tầm đánh. Mục tiêu cần đánh ra [Thiểm] để vô hiệu hóa, nếu không sẽ chịu 1 sát thương.' },
  { id: 'thiem', name: 'Thiểm', card_type: 'coban', equip_subtype: '', attack_range: '', source: 'Bản Cơ Bản', description: 'Khi [Sát] nhắm vào bạn sắp có hiệu lực, bạn có thể đánh ra [Thiểm] để vô hiệu hóa [Sát] đó.' },
  { id: 'dao', name: 'Đào', card_type: 'coban', equip_subtype: '', attack_range: '', source: 'Bản Cơ Bản', description: 'Trong giai đoạn hành động để hồi 1 sinh lực cho bản thân, hoặc khi có người chơi hấp hối để cứu 1 sinh lực.' },
  { id: 'tuu', name: 'Tửu', card_type: 'coban', equip_subtype: '', attack_range: '', source: 'Quân Tranh / Mở Rộng', description: 'Trong giai đoạn hành động (1 lần/lượt) giúp lá [Sát] tiếp theo gây +1 sát thương; hoặc khi bản thân hấp hối có thể dùng để hồi 1 sinh lực.' },
  { id: 'vo_giai_kha_kich', name: 'Vô Giải Khả Kích', card_type: 'congcu', equip_subtype: '', attack_range: '', source: 'Bản Cơ Bản', description: 'Trước khi một lá bài công cụ có hiệu lực, bạn có thể sử dụng để vô hiệu hóa hiệu quả của lá công cụ đó lên một mục tiêu.' },
  { id: 'thanh_long_yen_nguyet_dao', name: 'Thanh Long Yển Nguyệt Đao', card_type: 'trangbi', equip_subtype: 'vukhi', attack_range: '3', source: 'Bản Cơ Bản', description: 'Vũ khí (Tầm đánh 3). Khi [Sát] bạn sử dụng bị [Thiểm] vô hiệu hóa, bạn có thể tiếp tục sử dụng thêm một lá [Sát] lên cùng mục tiêu.' }
];

async function ensureCardDetailsTable() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS card_details (
      id VARCHAR(120) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      card_type VARCHAR(30) NOT NULL DEFAULT 'coban',
      equip_subtype VARCHAR(50) DEFAULT '',
      attack_range VARCHAR(20) DEFAULT '',
      source VARCHAR(255) DEFAULT '',
      description TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Bổ sung 2 cột phân loại trang bị nếu bảng cũ chưa có
  await pool.query(`ALTER TABLE card_details ADD COLUMN IF NOT EXISTS equip_subtype VARCHAR(50) DEFAULT '';`);
  await pool.query(`ALTER TABLE card_details ADD COLUMN IF NOT EXISTS attack_range VARCHAR(20) DEFAULT '';`);

  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM card_details');
  if (countRes.rows[0].total === 0) {
    for (let i = 0; i < defaultCardDetails.length; i++) {
      const c = defaultCardDetails[i];
      await pool.query(
        `INSERT INTO card_details (id, name, card_type, equip_subtype, attack_range, source, description, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.name, c.card_type, c.equip_subtype || '', c.attack_range || '', c.source, c.description, i]
      );
    }
  }
}

function slugifyCardId(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

router.get('/api/card-details', async (req, res) => {
  if (!pool) return res.json(defaultCardDetails);
  try {
    await ensureCardDetailsTable();
    const result = await pool.query(
      'SELECT id, name, card_type, equip_subtype, attack_range, source, description, sort_order FROM card_details ORDER BY sort_order ASC, name ASC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Lỗi tải card_details:', err.message);
    res.json(defaultCardDetails);
  }
});

router.post('/api/card-details', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureCardDetailsTable();
    const { id, name, card_type, equip_subtype, attack_range, source, description } = req.body || {};
    if (!name) return res.status(400).json({ error: 'Vui lòng nhập Tên lá bài!' });
    const cleanType = (card_type || 'coban').trim();
    const finalSubtype = cleanType === 'trangbi' ? String(equip_subtype || '').trim() : '';
    const finalRange = cleanType === 'trangbi' ? String(attack_range || '').trim() : '';
    const finalId = (id && slugifyCardId(id)) || `${slugifyCardId(name)}_${Date.now().toString().slice(-4)}`;
    const maxOrderRes = await pool.query('SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM card_details');
    const nextOrder = maxOrderRes.rows[0].max_order + 1;

    const result = await pool.query(
      `INSERT INTO card_details (id, name, card_type, equip_subtype, attack_range, source, description, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name, card_type, equip_subtype, attack_range, source, description, sort_order`,
      [finalId, name.trim(), cleanType, finalSubtype, finalRange, (source || '').trim(), (description || '').trim(), nextOrder]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Mã lá bài đã tồn tại!' });
    res.status(500).json({ error: 'Không thể thêm lá bài: ' + err.message });
  }
});

router.put('/api/card-details/:id', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureCardDetailsTable();
    const targetId = req.params.id;
    const { name, card_type, equip_subtype, attack_range, source, description } = req.body || {};
    if (!name) return res.status(400).json({ error: 'Vui lòng nhập Tên lá bài!' });
    const cleanType = (card_type || 'coban').trim();
    const finalSubtype = cleanType === 'trangbi' ? String(equip_subtype || '').trim() : '';
    const finalRange = cleanType === 'trangbi' ? String(attack_range || '').trim() : '';

    const result = await pool.query(
      `UPDATE card_details
       SET name = $1, card_type = $2, equip_subtype = $3, attack_range = $4, source = $5, description = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING id, name, card_type, equip_subtype, attack_range, source, description, sort_order`,
      [name.trim(), cleanType, finalSubtype, finalRange, (source || '').trim(), (description || '').trim(), targetId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy lá bài!' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Không thể cập nhật lá bài: ' + err.message });
  }
});

router.delete('/api/card-details/:id', requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: 'Chưa cấu hình DATABASE_URL (Neon DB)!' });
  try {
    await ensureCardDetailsTable();
    const targetId = req.params.id;
    await pool.query('DELETE FROM custom_images WHERE target_type = $1 AND target_id = $2', ['card', `detail_${targetId}`]).catch(() => {});
    const result = await pool.query('DELETE FROM card_details WHERE id = $1', [targetId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Không tìm thấy lá bài để xóa!' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Không thể xóa lá bài: ' + err.message });
  }
});

// ==========================================
// API BỘ BÀI TÂY
// ==========================================
router.get('/api/poker-matrix', (req, res) => {
  try {
    res.json(pokerDeck);
  } catch (error) {
    res.status(500).json({ error: "Lỗi!" });
  }
});

router.get('/api/vohuu-cards', (req, res) => {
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

module.exports = router;