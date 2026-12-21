const express = require('express');
const router = express.Router();

// Nhập mảng kỹ năng
const skillDonThe = require('../skillDonThe');
const skillBacLam = require('../skillBacLam');
const skillNguHanh = require('../skillNguHanh');
const skillDiemMac = require('../skillDiemMac');
const skillLongTung = require('../skillLongTung');
const skillBinhTai = require('../skillBinhTai');
const skillThienThu = require('../skillThienThu');
const skillKhacDanh = require('../skillKhacDanh');

// ==========================================
// API KỸ NĂNG NGẪU NHIÊN
// ==========================================
router.get('/api/random-three-skills', (req, res) => {
  const chosen = [];
  const pool = skillDonThe.slice(0);
  while (chosen.length < 3 && pool.length > 0) {
    chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  res.json(chosen);
});

router.get('/api/random-baclam-skills', (req, res) => {
  const chosen = [];
  const pool = skillBacLam.slice(0);
  while (chosen.length < 3 && pool.length > 0) {
    chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  res.json(chosen);
});

router.get('/api/random-nguhanh-skills', (req, res) => {
  const chosen = [];
  const pool = skillNguHanh.slice(0);
  while (chosen.length < 4 && pool.length > 0) {
    chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  res.json(chosen);
});

router.get('/api/random-diemmac-skills', (req, res) => {
  const chosen = [];
  const pool = skillDiemMac.slice(0);
  while (chosen.length < 4 && pool.length > 0) {
    chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  res.json(chosen);
});

router.get('/api/random-longtung-skill', (req, res) => {
  res.json(skillLongTung[Math.floor(Math.random() * skillLongTung.length)]);
});

router.get('/api/binhtai-pool', (req, res) => {
  res.json(skillBinhTai);
});

router.get('/api/thienthu-causes', (req, res) => {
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

router.get('/api/thienthu-effects', (req, res) => {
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

router.get('/api/random-khacdanh-skill', (req, res) => {
  try {
    if (!skillKhacDanh || skillKhacDanh.length === 0) {
      return res.status(500).json({ error: "Kho Khắc Danh trống!" });
    }
    const randomIndex = Math.floor(Math.random() * skillKhacDanh.length);
    res.json(skillKhacDanh[randomIndex]);
  } catch (error) {
    res.status(500).json({ error: "Lỗi Backend!" });
  }
});

module.exports = router;