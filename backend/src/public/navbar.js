(function () {
    // Tránh chèn trùng nếu trang đã có sẵn thanh menu
    if (document.querySelector('.site-nav')) return;

    const style = document.createElement('style');
    style.id = 'shared-navbar-style';
    style.textContent = `
        body.has-shared-nav {
            padding-top: 0 !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
            align-items: stretch !important;
            display: flex !important;
            flex-direction: column !important;
        }

        body.has-shared-nav > .container {
            margin-left: auto !important;
            margin-right: auto !important;
            padding-left: 16px;
            padding-right: 16px;
            box-sizing: border-box;
        }

        .site-nav {
            position: sticky;
            top: 0;
            z-index: 1000;
            background: rgba(18, 12, 11, 0.96);
            border-bottom: 1px solid rgba(255, 204, 0, 0.35);
            backdrop-filter: blur(8px);
            width: 100%;
            box-sizing: border-box;
            margin: 0 0 18px 0;
            font-family: system-ui, -apple-system, sans-serif;
        }

        .site-nav * {
            box-sizing: border-box;
        }

        .nav-inner {
            max-width: 1080px;
            margin: 0 auto;
            padding: 12px 18px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            flex-wrap: wrap;
        }

        .nav-brand {
            color: #ffcc00;
            font-weight: bold;
            font-size: 1.08rem;
            text-decoration: none;
            letter-spacing: 0.8px;
            white-space: nowrap;
        }

        .nav-menu {
            display: flex;
            align-items: center;
            gap: 8px;
            list-style: none;
            margin: 0;
            padding: 0;
            flex-wrap: wrap;
        }

        .nav-item {
            position: relative;
        }

        .nav-link,
        .dropdown-toggle {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 8px 14px;
            border-radius: 8px;
            color: #f0eae1;
            text-decoration: none;
            font-size: 13.5px;
            font-weight: 500;
            background: transparent;
            border: 1px solid transparent;
            cursor: pointer;
            font-family: inherit;
            transition: all 0.2s ease;
        }

        .nav-link:hover,
        .dropdown-toggle:hover,
        .nav-item.open > .dropdown-toggle,
        .nav-link.active,
        .dropdown-toggle.active {
            color: #ffcc00;
            border-color: rgba(255, 204, 0, 0.45);
            background: rgba(255, 204, 0, 0.08);
        }

        .dropdown-menu {
            display: none;
            position: absolute;
            top: calc(100% + 6px);
            left: 0;
            min-width: 195px;
            background: #1b1412;
            border: 1px solid rgba(255, 204, 0, 0.45);
            border-radius: 10px;
            padding: 6px;
            margin: 0;
            box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65);
            list-style: none;
            z-index: 1200;
        }

        .nav-item.open > .dropdown-menu {
            display: block;
        }

        @media (hover: hover) {
            .nav-item:hover > .dropdown-menu {
                display: block;
            }
        }

        .dropdown-menu a {
            display: block;
            padding: 9px 12px;
            border-radius: 6px;
            color: #e6dfd5;
            text-decoration: none;
            font-size: 13px;
            transition: all 0.18s ease;
        }

        .dropdown-menu a:hover,
        .dropdown-menu a.active {
            background: rgba(255, 204, 0, 0.14);
            color: #ffcc00;
        }

        @media (max-width: 640px) {
            .nav-inner {
                padding: 10px 12px;
            }
            .nav-link,
            .dropdown-toggle {
                padding: 7px 10px;
                font-size: 12.5px;
            }
        }
    `;
    document.head.appendChild(style);

    const path = window.location.pathname;
    const isCardsActive = path === '/deck' || path.startsWith('/bai-danh/');
    const isRuleActive = path === '/rule';
    const isGeneralsActive = path.startsWith('/tuong/');
    const isSkillsActive = path === '/ky-nang';

    const nav = document.createElement('nav');
    nav.className = 'site-nav';
    nav.innerHTML = `
        <div class="nav-inner">
            <a href="/" class="nav-brand">⚔️ WIKI TAM QUỐC SÁT</a>

            <ul class="nav-menu">
                <li class="nav-item dropdown">
                    <button type="button" class="dropdown-toggle ${isCardsActive ? 'active' : ''}">
                        🃏 Bài đánh ▾
                    </button>
                    <ul class="dropdown-menu">
                        <li><a href="/deck" class="${path === '/deck' ? 'active' : ''}">📋 Danh sách bài đánh</a></li>
                        <li><a href="/bai-danh/chi-tiet" class="${path === '/bai-danh/chi-tiet' ? 'active' : ''}">📖 Chi tiết bài đánh</a></li>
                    </ul>
                </li>

                <li class="nav-item">
                    <a href="/rule" class="nav-link ${isRuleActive ? 'active' : ''}">📜 Thuật ngữ</a>
                </li>

                <li class="nav-item dropdown">
                    <button type="button" class="dropdown-toggle ${isGeneralsActive ? 'active' : ''}">
                        🛡️ Tướng ▾
                    </button>
                    <ul class="dropdown-menu">
                        <li><a href="/ky-nang#the-luc">🚩 Thế lực</a></li>
                        <li><a href="/tuong/phien-ban" class="${path === '/tuong/phien-ban' ? 'active' : ''}">📦 Phiên bản</a></li>
                    </ul>
                </li>

                <li class="nav-item">
                    <a href="/ky-nang" class="nav-link ${isSkillsActive ? 'active' : ''}">🔮 Kỹ năng</a>
                </li>
            </ul>
        </div>
    `;

    function mount() {
        document.body.classList.add('has-shared-nav');
        document.body.insertBefore(nav, document.body.firstChild);

        nav.querySelectorAll('.dropdown-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const item = btn.closest('.nav-item');
                const isOpen = item.classList.contains('open');
                nav.querySelectorAll('.nav-item.open').forEach(el => el.classList.remove('open'));
                if (!isOpen) item.classList.add('open');
            });
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.site-nav .nav-item.dropdown')) {
                nav.querySelectorAll('.nav-item.open').forEach(el => el.classList.remove('open'));
            }
        });
    }

    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount);
})();