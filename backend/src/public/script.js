let currentSkillElement = null;
let currentSkillName = "";

let binhTaiPool = null;
let temporaryCauseName = "";

let isAdmin = false;
let customGeneralImages = {};
let pendingGeneralUploadId = null;

let allGenerals = [];
let currentKingdomFilter = 'all';

function moveChoicesPanelUnder(element) {
    const panel = document.getElementById('choicesPanel');
    if (!panel || !element) return;
    element.insertAdjacentElement('afterend', panel);
}

function rescueChoicesPanel() {
    const panel = document.getElementById('choicesPanel');
    const resultDiv = document.getElementById('result');
    if (panel && resultDiv && resultDiv.contains(panel)) {
        resultDiv.insertAdjacentElement('afterend', panel);
        panel.style.display = 'none';
    }
}

async function initBinhTaiPool() {
    if (!binhTaiPool) {
        try {
            const response = await fetch('/api/binhtai-pool');
            binhTaiPool = await response.json();
        } catch (err) {
            console.error("Không thể nạp kho bài Bình Tài:", err);
        }
    }
}

// ==========================================
// PHÂN QUYỀN ADMIN (ĐĂNG NHẬP / ĐĂNG XUẤT)
// ==========================================
async function checkAdminStatus() {
    const token = localStorage.getItem('adminToken') || '';
    try {
        const res = await fetch('/api/admin/status', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        isAdmin = Boolean(data.isAdmin);
    } catch {
        isAdmin = false;
    }

    const btn = document.getElementById('adminAuthBtn');
    if (btn) btn.innerText = isAdmin ? '🔓 Admin (Đăng xuất)' : '🔒 Đăng nhập Admin';

    const addBtn = document.getElementById('addGeneralBtn');
    if (addBtn) addBtn.style.display = isAdmin ? 'inline-block' : 'none';
}

async function handleAdminAuth() {
    if (isAdmin) {
        localStorage.removeItem('adminToken');
        isAdmin = false;
        await checkAdminStatus();
        applyGeneralFilters();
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
        applyGeneralFilters();
    } catch {
        alert('Lỗi kết nối khi đăng nhập!');
    }
}

// ==========================================
// CÁC HÀM KỸ NĂNG TƯỚNG
// ==========================================
async function trigger3pick1(element, originalName, apiUrl) {
    currentSkillElement = element; currentSkillName = originalName;
    const panel = document.getElementById('choicesPanel'); const list = document.getElementById('choicesList');
    const titleElement = panel.querySelector('.choices-title') || panel.querySelector('h3');
    if (titleElement) titleElement.innerText = `🔮 ${originalName}: Chọn 1 kỹ năng`;
    moveChoicesPanelUnder(element);
    panel.style.display = "block"; list.innerHTML = '<p class="status-msg">Đang bốc 3 quẻ bùa...</p>';
    setTimeout(() => { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
    try {
        const response = await fetch(apiUrl); const skills = await response.json();
        list.innerHTML = '';
        skills.forEach(skill => {
            const option = document.createElement('div'); option.className = 'choice-item';
            const descText = skill.desc ? ` - ${skill.desc}` : "";
            option.innerHTML = `<span class="skill-name" style="color:#ffcc00">【${skill.name}】</span>${descText}`;
            option.onclick = () => selectSkill(skill.name, skill.desc || ""); list.appendChild(option);
        });
    } catch (err) { list.innerHTML = '<p style="color:#ff4444;">Lỗi kết nối!</p>'; }
}

async function trigger4pick1(element, originalName, apiUrl) {
    currentSkillElement = element; currentSkillName = originalName;
    const panel = document.getElementById('choicesPanel'); const list = document.getElementById('choicesList');
    const titleElement = panel.querySelector('.choices-title') || panel.querySelector('h3');
    if (titleElement) titleElement.innerText = `🔮 ${originalName}: Chọn 1 kỹ năng`;
    moveChoicesPanelUnder(element);
    panel.style.display = "block"; list.innerHTML = '<p class="status-msg">Đang triệu gọi 4 quẻ thần bùa...</p>';
    setTimeout(() => { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
    try {
        const response = await fetch(apiUrl); const skills = await response.json();
        list.innerHTML = '';
        skills.forEach(skill => {
            const option = document.createElement('div'); option.className = 'choice-item';
            const descText = skill.desc ? ` - ${skill.desc}` : "";
            option.innerHTML = `<span class="skill-name" style="color:#ffcc00">【${skill.name}】</span>${descText}`;
            option.onclick = () => selectSkill(skill.name, skill.desc || ""); list.appendChild(option);
        });
    } catch (err) { list.innerHTML = '<p style="color:#ff4444;">Lỗi kết nối!</p>'; }
}

// Ngự Hành (Thần Tôn Quyền): Chọn tối đa 4 kỹ năng (tương ứng tối đa 4 chất bài khác nhau)
async function triggerNguHanh(element, originalName, apiUrl) {
    currentSkillElement = element; currentSkillName = originalName;
    const panel = document.getElementById('choicesPanel'); const list = document.getElementById('choicesList');
    const titleElement = panel.querySelector('.choices-title') || panel.querySelector('h3');
    if (titleElement) titleElement.innerText = `🔮 ${originalName}: Chọn tối đa 4 kỹ năng (0/4)`;
    moveChoicesPanelUnder(element);
    panel.style.display = "block"; list.innerHTML = '<p class="status-msg">Đang triệu gọi 4 kỹ năng thế lực Ngô...</p>';
    setTimeout(() => { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
    try {
        const response = await fetch(apiUrl);
        const skills = await response.json();
        list.innerHTML = '';

        const pickedIndices = new Set();
        const maxPick = Math.min(4, skills.length);

        const hint = document.createElement('p');
        hint.style.cssText = 'margin:0 0 8px 0; font-size:12px; color:#d6c5b5;';
        hint.textContent = `Nhấn để chọn/bỏ chọn từ 1 đến ${maxPick} kỹ năng (tương ứng số chất bài đã bỏ), rồi bấm Xác nhận.`;
        list.appendChild(hint);

        const actionsBar = document.createElement('div');
        actionsBar.style.cssText = 'display:flex; gap:8px; justify-content:flex-end; margin-top:10px; flex-wrap:wrap;';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'filter-btn';
        cancelBtn.textContent = 'Đóng';
        cancelBtn.onclick = () => { panel.style.display = 'none'; };

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'filter-btn active';
        confirmBtn.disabled = true;
        confirmBtn.style.opacity = '0.5';
        confirmBtn.textContent = 'Xác nhận chọn (0)';

        function syncConfirmUi() {
            const count = pickedIndices.size;
            if (titleElement) titleElement.innerText = `🔮 ${originalName}: Chọn tối đa ${maxPick} kỹ năng (${count}/${maxPick})`;
            confirmBtn.textContent = `Xác nhận chọn (${count})`;
            confirmBtn.disabled = count === 0;
            confirmBtn.style.opacity = count === 0 ? '0.5' : '1';
        }

        skills.forEach((skill, idx) => {
            const option = document.createElement('div');
            option.className = 'choice-item';
            option.style.cursor = 'pointer';
            option.style.transition = 'all 0.15s ease';
            const descText = skill.desc ? ` - ${skill.desc}` : "";

            function renderOptionContent(isSelected) {
                option.style.borderColor = isSelected ? '#ffcc00' : '';
                option.style.background = isSelected ? 'rgba(255, 204, 0, 0.18)' : '';
                const marker = isSelected
                    ? '<span style="color:#4ade80; font-weight:bold; margin-right:6px;">✅</span>'
                    : '<span style="color:#8c7a6b; margin-right:6px;">⬜</span>';
                option.innerHTML = `${marker}<span class="skill-name" style="color:#ffcc00">【${skill.name}】</span>${descText}`;
            }

            renderOptionContent(false);
            option.onclick = () => {
                if (pickedIndices.has(idx)) {
                    pickedIndices.delete(idx);
                    renderOptionContent(false);
                } else {
                    if (pickedIndices.size >= maxPick) return;
                    pickedIndices.add(idx);
                    renderOptionContent(true);
                }
                syncConfirmUi();
            };
            list.appendChild(option);
        });

        confirmBtn.onclick = () => {
            if (pickedIndices.size === 0) return;
            Array.from(pickedIndices).sort((a, b) => a - b).forEach(i => {
                const s = skills[i];
                appendSelectedSkill(s.name, s.desc || "");
            });
            panel.style.display = 'none';
        };

        actionsBar.appendChild(cancelBtn);
        actionsBar.appendChild(confirmBtn);
        list.appendChild(actionsBar);
    } catch (err) { list.innerHTML = '<p style="color:#ff4444;">Lỗi kết nối!</p>'; }
}

async function trigger1pick1(element, originalName, apiUrl) {
    currentSkillElement = element; currentSkillName = originalName;
    document.getElementById('choicesPanel').style.display = "none";
    try {
        const response = await fetch(apiUrl); const skill = await response.json();
        selectSkill(skill.name, skill.desc || "");
    } catch (err) { alert("Lỗi kết nối!"); }
}

async function triggerBinhTai(element, originalName) {
    currentSkillElement = element; currentSkillName = originalName;
    await initBinhTaiPool();
    const panel = document.getElementById('choicesPanel'); const list = document.getElementById('choicesList');
    const titleElement = panel.querySelector('.choices-title') || panel.querySelector('h3');
    if (titleElement) titleElement.innerText = `⚔️ ${originalName}: Chọn thời điểm`;
    moveChoicesPanelUnder(element);
    panel.style.display = "block";
    list.innerHTML = `
        <div class="choice-item" style="text-align:center; border-color:#ff4444;" onclick="fetchBinhTaiPool('actionphase')">
            <span style="color:#ff4444; font-weight:bold; font-size:14px;">⚔️ GIAI ĐOẠN HÀNH ĐỘNG</span>
        </div>
        <div class="choice-item" style="text-align:center; border-color:#34d399;" onclick="fetchBinhTaiPool('endphase')">
            <span style="color:#34d399; font-weight:bold; font-size:14px;">🛡️ GIAI ĐOẠN KẾT THÚC</span>
        </div>
        <div class="choice-item" style="text-align:center; border-color:#38bdf8;" onclick="fetchBinhTaiPool('takedame')">
            <span style="color:#38bdf8; font-weight:bold; font-size:14px;">🩸 SAU KHI NHẬN SÁT THƯƠNG</span>
        </div>
    `;
    setTimeout(() => { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
}

async function triggerThienThuCauses(element, originalName) {
    currentSkillElement = element; currentSkillName = originalName;
    const panel = document.getElementById('choicesPanel'); const list = document.getElementById('choicesList');
    const titleElement = panel.querySelector('.choices-title') || panel.querySelector('h3');
    moveChoicesPanelUnder(element);
    panel.style.display = "block"; list.innerHTML = '<p class="status-msg">🔮 Thiên Thư đang bốc toán Nguyên Nhân...</p>';
    setTimeout(() => { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
    try {
        const response = await fetch('/api/thienthu-causes'); const causes = await response.json();
        if (titleElement) titleElement.innerText = `📖 Thiên Thư: Chọn NGUYÊN NHÂN 📖`;
        list.innerHTML = '';
        causes.forEach(item => {
            const option = document.createElement('div'); option.className = 'choice-item';
            option.style.borderColor = "#ef4444";
            const descText = item.desc ? ` - ${item.desc}` : "";
            option.innerHTML = `<span class="skill-name" style="color:#ef4444">【${item.name}】</span>${descText}`;
            option.onclick = () => selectThienThuCause(item.name, item.desc || ""); list.appendChild(option);
        });
    } catch (err) { list.innerHTML = '<p style="color:#ff4444;">Lỗi kết nối!</p>'; }
}

async function selectThienThuCause(causeName, causeDesc) {
    temporaryCauseName = causeName;
    const list = document.getElementById('choicesList');
    const titleElement = document.getElementById('choicesPanel').querySelector('.choices-title') || document.getElementById('choicesPanel').querySelector('h3');
    list.innerHTML = '<p class="status-msg">⚡ Nguyên nhân đã định! Đang triệu gọi Hệ Quả...</p>';
    try {
        const response = await fetch('/api/thienthu-effects'); const effects = await response.json();
        if (titleElement) titleElement.innerText = `📜 Thiên Thư: Chọn HỆ QUẢ 📜`;
        list.innerHTML = '';
        effects.forEach(item => {
            const option = document.createElement('div'); option.className = 'choice-item';
            option.style.borderColor = "#34d399";
            const descText = item.desc ? ` - ${item.desc}` : "";
            option.innerHTML = `<span class="skill-name" style="color:#34d399">【${item.name}】</span>${descText}`;
            const combinedDesc = item.desc ? `Hệ quả: ${item.desc}` : "";
            option.onclick = () => selectSkill(`Nếu (${temporaryCauseName}) ➔ Sẽ (${item.name})`, combinedDesc);
            list.appendChild(option);
        });
    } catch (err) { list.innerHTML = '<p style="color:#ff4444;">Lỗi kết nối!</p>'; }
}

async function triggerTuMaSu() {
    try {
        const response = await fetch('/api/poker-matrix'); const fullDeck = await response.json();
        const suits = ["Cơ", "Rô", "Chuồn", "Bích"]; const autoMarkers = {};
        for (let num = 1; num <= 13; num++) {
            const randomSuit = suits[Math.floor(Math.random() * suits.length)];
            const cellData = fullDeck.find(c => c.number === num && c.suit === randomSuit);
            if (cellData && cellData.cards.length > 0) {
                const randomCardIndex = Math.floor(Math.random() * cellData.cards.length);
                const card = cellData.cards[randomCardIndex];
                const cardKey = `${num}_${randomSuit}_${card.name}_${randomCardIndex}`;
                autoMarkers[cardKey] = "Tán Sĩ";
            }
        }
        localStorage.setItem('tuMaSuMarkers', JSON.stringify(autoMarkers));
        const selectedList = document.getElementById('selectedList');
        const emptyMsg = selectedList.querySelector('.empty-msg'); if (emptyMsg) emptyMsg.remove();
        const item = document.createElement('div'); item.className = 'selected-item'; item.style.borderLeftColor = '#1e3a8a';
        item.innerHTML = `<span class="skill-name" style="color:#38bdf8">【Tán Sĩ ➔ Phát Động】</span> Đã bày trận găm 13 bài vãng lai. <button class="delete-btn" onclick="deleteSkill(this)">✖</button>`;
        selectedList.appendChild(item); alert("🔮 Kích hoạt Tán Sĩ thành công!");
    } catch (err) { alert("Lỗi!"); }
}

async function fetchBinhTaiPool(type) {
    const list = document.getElementById('choicesList');
    if (!binhTaiPool || !binhTaiPool[type] || binhTaiPool[type].length === 0) {
        list.innerHTML = '<p style="color:#ff4444; text-align:center;">⚠️ Giai đoạn này đã cạn kiệt kỹ năng!</p>'; return;
    }
    const targetPool = binhTaiPool[type]; const chosenSkills = [];
    const indices = Array.from({ length: targetPool.length }, (_, i) => i);
    const countToDraw = Math.min(3, targetPool.length);
    for (let i = 0; i < countToDraw; i++) {
        const randIdx = Math.floor(Math.random() * indices.length);
        const actualIndexInPool = indices.splice(randIdx, 1)[0];
        chosenSkills.push({ skill: targetPool[actualIndexInPool], originalIndex: actualIndexInPool });
    }
    list.innerHTML = '';
    chosenSkills.forEach(item => {
        const option = document.createElement('div'); option.className = 'choice-item';
        const descText = item.skill.desc ? ` - ${item.skill.desc}` : "";
        option.innerHTML = `<span class="skill-name" style="color:#ffcc00">【${item.skill.name}】</span>${descText}`;
        option.onclick = () => selectBinhTaiSkill(item.skill.name, item.skill.desc || "", type, item.originalIndex);
        list.appendChild(option);
    });
}

function selectBinhTaiSkill(name, desc, type, originalIndex) {
    selectSkill(name, desc); if (binhTaiPool && binhTaiPool[type]) binhTaiPool[type].splice(originalIndex, 1);
}

function appendSelectedSkill(name, desc) {
    const selectedList = document.getElementById('selectedList');
    const emptyMsg = selectedList.querySelector('.empty-msg'); if (emptyMsg) emptyMsg.remove();
    const item = document.createElement('div'); item.className = 'selected-item';
    const displayDesc = desc ? ` - <span style="color:#cccccc">${desc}</span>` : "";
    item.innerHTML = `
        <span class="skill-name" style="color:var(--theme-color)">【${currentSkillName} ➔ ${name}】</span>${displayDesc}
        <button class="delete-btn" onclick="deleteSkill(this)">✖</button>
    `;
    selectedList.appendChild(item);
}

function selectSkill(name, desc) {
    appendSelectedSkill(name, desc);
    document.getElementById('choicesPanel').style.display = "none";
}

function deleteSkill(btnElement) {
    btnElement.parentElement.remove(); const selectedList = document.getElementById('selectedList');
    if (selectedList.children.length === 0) selectedList.innerHTML = '<div class="empty-msg">Chưa có kỹ năng nào được chọn. Hãy nhấn vào ô phía trên.</div>';
}

// ==========================================
// UPLOAD / XÓA ẢNH ĐẠI DIỆN TƯỚNG (CHỈ ADMIN)
// ==========================================
function openGeneralImagePicker(generalId) {
    if (!isAdmin) return;
    pendingGeneralUploadId = generalId;
    const input = document.getElementById('generalAvatarInput');
    if (input) {
        input.value = '';
        input.click();
    }
}

async function removeGeneralImage(generalId) {
    if (!isAdmin) return;
    try {
        const res = await fetch(`/api/images/general/${encodeURIComponent(generalId)}`, {
            method: 'DELETE',
            headers: {
                Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
            }
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return alert('⚠️ ' + (data.error || 'Không thể xóa ảnh!'));
        }
        delete customGeneralImages[generalId];
        applyGeneralFilters();
    } catch (err) {
        alert('Không thể xóa ảnh!');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('generalAvatarInput');
    if (input) {
        input.addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file || !pendingGeneralUploadId) return;

            const formData = new FormData();
            formData.append('image', file);
            formData.append('targetType', 'general');
            formData.append('targetId', pendingGeneralUploadId);

            try {
                const res = await fetch('/api/upload-image', {
                    method: 'POST',
                    headers: {
                        Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
                    },
                    body: formData
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Upload thất bại');
                customGeneralImages[pendingGeneralUploadId] = data.imageUrl;
                applyGeneralFilters();
            } catch (err) {
                alert('⚠️ Lỗi tải ảnh: ' + err.message);
            } finally {
                pendingGeneralUploadId = null;
            }
        });
    }
});

// ==========================================
// TÌM KIẾM, LỌC THẾ LỰC & HIỂN THỊ TƯỚNG
// ==========================================
function setKingdomFilter(kingdom, btnEl) {
    currentKingdomFilter = kingdom;
    const buttons = document.querySelectorAll('#kingdomFilters .filter-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    applyGeneralFilters();
}

function applyGeneralFilters() {
    const input = document.getElementById('generalSearchInput');
    const keyword = (input ? input.value : '').trim().toLowerCase();

    const filtered = allGenerals.filter(gen => {
        const matchKingdom = currentKingdomFilter === 'all' || gen.kingdom === currentKingdomFilter;
        if (!matchKingdom) return false;
        if (!keyword) return true;

        const skillText = (gen.skillPool || [])
            .map(s => `${s.name || ''} ${s.desc || ''}`)
            .join(' ');
        const haystack = `${gen.name || ''} ${gen.title || ''} ${gen.kingdom || ''} ${skillText}`.toLowerCase();
        return haystack.includes(keyword);
    });

    renderGenerals(filtered);
}

function renderGenerals(generals) {
    const resultDiv = document.getElementById('result');
    const countDiv = document.getElementById('generalCount');
    if (countDiv) {
        countDiv.innerText = `Đang hiển thị ${generals.length} / ${allGenerals.length} tướng`;
    }

    rescueChoicesPanel();
    resultDiv.innerHTML = '';
    if (generals.length === 0) {
        resultDiv.innerHTML = '<div class="empty-msg" style="grid-column: 1 / -1; text-align: center; padding: 24px;">Không tìm thấy tướng nào phù hợp.</div>';
        return;
    }

    generals.forEach((gen, index) => {
        const card = document.createElement('div'); card.className = 'card';
        const baseColor = gen.bg_color || '#4a3525';
        card.style.setProperty('--theme-color', baseColor); card.style.zIndex = generals.length - index;
        const wrapper = document.createElement('div'); wrapper.className = 'skills-wrapper';

        (gen.skillPool || []).forEach(s => {
            const skillBox = document.createElement('div');
            if (s.name === "Độn Thế") skillBox.setAttribute('onclick', `trigger3pick1(this, '${s.name}', '/api/random-three-skills')`);
            else if (s.name === "Bác Lãm") skillBox.setAttribute('onclick', `trigger3pick1(this, '${s.name}', '/api/random-baclam-skills')`);
            else if (s.name === "Ngự Hành") skillBox.setAttribute('onclick', `triggerNguHanh(this, '${s.name}', '/api/random-nguhanh-skills')`);
            else if (s.name === "Điểm Mặc") skillBox.setAttribute('onclick', `trigger4pick1(this, '${s.name}', '/api/random-diemmac-skills')`);
            else if (s.name === "Long Tụng") skillBox.setAttribute('onclick', `trigger1pick1(this, '${s.name}', '/api/random-longtung-skill')`);
            else if (s.name === "Bình Tài") skillBox.setAttribute('onclick', `triggerBinhTai(this, '${s.name}')`);
            else if (s.name === "Tán Sĩ") skillBox.setAttribute('onclick', `triggerTuMaSu()`);
            else if (s.name === "Thiên Thư") skillBox.setAttribute('onclick', `triggerThienThuCauses(this, '${s.name}')`);
            else if (s.name === "Khắc Danh") skillBox.setAttribute('onclick', `trigger1pick1(this, '${s.name}', '/api/random-khacdanh-skill')`);
            else if (s.name === "Nhạc Phú") skillBox.setAttribute('onclick', `window.location.href='/deck'`);

            skillBox.className = 'skill-box clickable-donthe';
            const descHtml = s.desc ? `<div class="skill-desc">${s.desc}</div>` : '';
            skillBox.innerHTML = `<span class="skill-name">【${s.name}】</span>${descHtml}`;
            wrapper.appendChild(skillBox);
        });

        const avatarUrl = customGeneralImages[gen.id];
        const actionsHtml = isAdmin
            ? (avatarUrl
                ? `<div class="avatar-actions">
                     <button type="button" class="upload-avatar-btn" onclick="openGeneralImagePicker('${gen.id}')">📷 Đổi ảnh</button>
                     <button type="button" class="remove-avatar-btn" title="Xóa ảnh" onclick="removeGeneralImage('${gen.id}')">✖</button>
                   </div>`
                : `<div class="avatar-actions">
                     <button type="button" class="upload-avatar-btn" onclick="openGeneralImagePicker('${gen.id}')">📷 Thêm ảnh</button>
                   </div>`)
            : '';

        const avatarHtml = avatarUrl
            ? `<div class="general-avatar-wrap">
                 <img src="${avatarUrl}" alt="${gen.name}" class="general-avatar">
                 ${actionsHtml}
               </div>`
            : `<div class="general-avatar-wrap">
                 <div class="general-avatar placeholder">${gen.name.charAt(0)}</div>
                 ${actionsHtml}
               </div>`;

        const manageBtnsHtml = isAdmin
            ? `<div class="general-manage-actions">
                 <button type="button" class="mini-edit-btn" onclick="openGeneralModal('${gen.id}')">✏️ Sửa</button>
                 <button type="button" class="mini-delete-btn" onclick="deleteGeneral('${gen.id}', '${gen.name.replace(/'/g, "\\'")}')">🗑️ Xóa</button>
               </div>`
            : '';

        card.innerHTML = `${avatarHtml}<span class="kingdom">${gen.kingdom}</span><h2>${gen.name}</h2><span class="title-tag">Danh hiệu: ${gen.title}</span>${manageBtnsHtml}`;
        card.appendChild(wrapper); resultDiv.appendChild(card);
    });
}

async function loadGenerals() {
    await checkAdminStatus();
    const resultDiv = document.getElementById('result');
    try {
        const [genRes, imgRes] = await Promise.all([
            fetch('/api/generals?demo=1'),
            fetch('/api/images').catch(() => null)
        ]);
        allGenerals = await genRes.json();
        if (imgRes && imgRes.ok) {
            const imgData = await imgRes.json();
            customGeneralImages = imgData.generals || {};
        }
        applyGeneralFilters();
    } catch (error) {
        resultDiv.innerHTML = '<p style="color: #ff4444;">⚠️ Lỗi kết nối!</p>';
    }
}

// ==========================================
// FORM ADMIN THÊM / SỬA / XÓA TƯỚNG (NEON DB)
// ==========================================
function addSkillInputRow(name = '', desc = '') {
    const container = document.getElementById('genSkillsContainer');
    const row = document.createElement('div');
    row.className = 'skill-input-row';
    row.innerHTML = `
        <div class="skill-input-top">
            <input type="text" class="skill-name-input" placeholder="Tên chiêu thức" value="${String(name).replace(/"/g, '&quot;')}">
            <button type="button" class="remove-avatar-btn" onclick="this.closest('.skill-input-row').remove()">✖</button>
        </div>
        <textarea class="skill-desc-input" rows="2" placeholder="Mô tả chiêu thức (bấm Enter để xuống dòng)">${desc}</textarea>
    `;
    container.appendChild(row);
}

function openGeneralModal(generalId = null) {
    if (!isAdmin) return;
    const modal = document.getElementById('generalModal');
    const titleEl = document.getElementById('generalModalTitle');
    const editIdEl = document.getElementById('genEditModeId');
    const idInput = document.getElementById('genIdInput');
    const skillsContainer = document.getElementById('genSkillsContainer');
    skillsContainer.innerHTML = '';

    if (generalId) {
        const gen = allGenerals.find(g => g.id === generalId);
        if (!gen) return;
        titleEl.innerText = `✏️ Chỉnh sửa tướng: ${gen.name}`;
        editIdEl.value = gen.id;
        idInput.value = gen.id;
        idInput.disabled = true;
        document.getElementById('genNameInput').value = gen.name || '';
        document.getElementById('genTitleInput').value = gen.title || '';
        document.getElementById('genKingdomInput').value = gen.kingdom || 'Quần';
        document.getElementById('genColorInput').value = gen.bg_color || '#4a4a4a';
        (gen.skillPool || []).forEach(s => addSkillInputRow(s.name, s.desc || ''));
        if ((gen.skillPool || []).length === 0) addSkillInputRow();
    } else {
        titleEl.innerText = '➕ Thêm tướng mới';
        editIdEl.value = '';
        idInput.value = '';
        idInput.disabled = false;
        document.getElementById('generalForm').reset();
        document.getElementById('genColorInput').value = '#b31d1d';
        addSkillInputRow();
    }
    modal.style.display = 'flex';
}

function closeGeneralModal() {
    document.getElementById('generalModal').style.display = 'none';
}

async function submitGeneralForm(event) {
    event.preventDefault();
    const editId = document.getElementById('genEditModeId').value;
    const skillRows = document.querySelectorAll('#genSkillsContainer .skill-input-row');
    const skillPool = Array.from(skillRows)
        .map(row => ({
            name: row.querySelector('.skill-name-input').value.trim(),
            desc: row.querySelector('.skill-desc-input').value.trim()
        }))
        .filter(s => s.name);

    const payload = {
        id: document.getElementById('genIdInput').value.trim(),
        name: document.getElementById('genNameInput').value.trim(),
        title: document.getElementById('genTitleInput').value.trim(),
        kingdom: document.getElementById('genKingdomInput').value,
        bg_color: document.getElementById('genColorInput').value,
        skillPool
    };

    const url = editId ? `/api/generals/${encodeURIComponent(editId)}` : '/api/generals';
    const method = editId ? 'PUT' : 'POST';

    try {
        const res = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
            },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Lưu thất bại!'));
        closeGeneralModal();
        loadGenerals();
    } catch {
        alert('⚠️ Lỗi kết nối khi lưu tướng!');
    }
}

async function deleteGeneral(generalId, generalName) {
    if (!confirm(`Bạn có chắc muốn xóa tướng "${generalName}"?`)) return;
    try {
        const res = await fetch(`/api/generals/${encodeURIComponent(generalId)}`, {
            method: 'DELETE',
            headers: {
                Authorization: 'Bearer ' + (localStorage.getItem('adminToken') || '')
            }
        });
        const data = await res.json();
        if (!res.ok) return alert('⚠️ ' + (data.error || 'Xóa thất bại!'));
        loadGenerals();
    } catch {
        alert('⚠️ Lỗi kết nối khi xóa tướng!');
    }
}

document.addEventListener('DOMContentLoaded', loadGenerals);