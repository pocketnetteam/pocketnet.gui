(function () {
	'use strict';

	var REPO = 'pocketnetteam/pocketnet.gui';
	var DOWNLOAD_BASE = 'https://github.com/' + REPO + '/releases/latest/download/';
	var API_LATEST = 'https://api.github.com/repos/' + REPO + '/releases/latest';
	var CACHE_KEY = 'bastyon-download-release';
	var LANG_KEY = 'bastyon-download-lang';
	var CACHE_TTL = 10 * 60 * 1000;

	var texts = {
		en: {
			title: 'Install Bastyon',
			lead: 'A social network on a blockchain. Posts are moderated by the people who use it, not removed by a company.',
			choose: 'Choose your platform',
			downloadFor: 'Download for {os}',
			openStore: 'Get it on {store}',
			also: 'Other options: ',
			version: 'Version {v}, released {d}',
			allPlatforms: 'All platforms',
			yourSystem: 'Your system',
			installer: 'Installer',
			win7: 'Windows 7 and 8',
			dmg: 'Disk image',
			windowsNote: 'Windows 10 and 11, 64-bit. A separate build for older systems.',
			macosNote: 'Open the disk image and drag Bastyon into Applications.',
			linuxNote: 'AppImage runs on most distributions. Packages for Debian, Ubuntu and Fedora.',
			androidNote: 'Google Play updates the app for you. The APK files install without the store.',
			apkGf: 'APK without Google services',
			iosNote: 'Install from the App Store, or open the web version and add it to the home screen.',
			web: 'Web version',
			checksums: 'Check a file with SHA-256',
			allReleases: 'All releases',
			source: 'Source code'
		},
		ru: {
			title: 'Установите Bastyon',
			lead: 'Социальная сеть на блокчейне. Публикации модерируют сами пользователи, а не удаляет компания.',
			choose: 'Выберите платформу',
			downloadFor: 'Скачать для {os}',
			openStore: 'Установить из {store}',
			also: 'Другие варианты: ',
			version: 'Версия {v} от {d}',
			allPlatforms: 'Все платформы',
			yourSystem: 'Ваша система',
			installer: 'Установщик',
			win7: 'Windows 7 и 8',
			dmg: 'Образ диска',
			windowsNote: 'Windows 10 и 11, 64-бит. Для старых систем есть отдельная сборка.',
			macosNote: 'Откройте образ диска и перетащите Bastyon в Программы.',
			linuxNote: 'AppImage работает в большинстве дистрибутивов. Есть пакеты для Debian, Ubuntu и Fedora.',
			androidNote: 'Google Play обновляет приложение сам. Файлы APK ставятся без магазина.',
			apkGf: 'APK без сервисов Google',
			iosNote: 'Установите из App Store или откройте веб-версию и добавьте её на экран «Домой».',
			web: 'Веб-версия',
			checksums: 'Проверить файл по SHA-256',
			allReleases: 'Все релизы',
			source: 'Исходный код'
		}
	};

	var osNames = {
		windows: 'Windows',
		macos: 'macOS',
		linux: 'Linux',
		android: 'Android',
		ios: 'iOS'
	};

	var lang = pickLang();
	var currentOs = detectOs();
	var release = null;

	function pickLang() {
		var saved = null;

		try { saved = localStorage.getItem(LANG_KEY); } catch (e) {}

		if (saved && texts[saved]) return saved;

		var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';

		return /^(ru|uk|be|kk)/i.test(nav) ? 'ru' : 'en';
	}

	function t(key, vars) {
		var s = texts[lang][key] || texts.en[key] || key;

		if (!vars) return s;

		return s.replace(/\{(\w+)\}/g, function (m, k) {
			return vars[k] !== undefined ? vars[k] : m;
		});
	}

	function detectOs() {
		var ua = navigator.userAgent || '';
		var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';

		if (/android/i.test(ua)) return 'android';
		if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
		if (/mac/i.test(platform) && navigator.maxTouchPoints > 1) return 'ios';
		if (/win/i.test(platform) || /windows/i.test(ua)) return 'windows';
		if (/mac/i.test(platform) || /mac os/i.test(ua)) return 'macos';
		if (/linux|x11/i.test(platform) || /linux/i.test(ua)) return 'linux';

		return null;
	}

	function formatSize(bytes) {
		if (!bytes) return '';

		return Math.round(bytes / 1048576) + ' MB';
	}

	function formatDate(iso) {
		var d = new Date(iso);

		if (!iso || isNaN(d.getTime())) return '';

		try {
			return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
		} catch (e) {
			return iso.slice(0, 10);
		}
	}

	function findAsset(name) {
		if (!name || !release || !release.assets) return null;

		for (var i = 0; i < release.assets.length; i++) {
			if (release.assets[i].name === name) return release.assets[i];
		}

		return null;
	}

	function linkLabel(a) {
		var label = a.querySelector('.label');

		return (label || a).textContent;
	}

	function each(selector, fn, root) {
		var nodes = (root || document).querySelectorAll(selector);

		for (var i = 0; i < nodes.length; i++) fn(nodes[i], i);
	}

	function applyTexts() {
		document.documentElement.lang = lang;
		document.title = t('title');

		each('[data-i18n]', function (node) {
			var target = node.querySelector('.label') || node;

			target.textContent = t(node.getAttribute('data-i18n'));
		});

		each('.lang button', function (b) {
			b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
		});
	}

	// Wrap link text in .label so sizes can be added next to it without losing the text.
	function setupFileLinks() {
		each('a.file', function (a) {
			var label = document.createElement('span');

			label.className = 'label';
			label.textContent = a.textContent;
			a.textContent = '';
			a.appendChild(label);

			var file = a.getAttribute('data-file');

			if (file) a.href = DOWNLOAD_BASE + encodeURIComponent(file);
			a.rel = 'noopener';
		});
	}

	function renderSizes() {
		each('a[data-file]', function (a) {
			var asset = findAsset(a.getAttribute('data-file'));
			var size = a.querySelector('.size');

			if (!asset) return;

			if (!size) {
				size = document.createElement('span');
				size.className = 'size';
				a.appendChild(size);
			}

			size.textContent = formatSize(asset.size);
		});
	}

	function renderRelease() {
		var el = document.getElementById('release');
		var date = release && formatDate(release.published_at);

		if (!release || !release.tag_name || !date) {
			el.hidden = true;
			return;
		}

		el.textContent = t('version', { v: release.tag_name, d: date });
		el.hidden = false;
	}

	function renderChecksums() {
		var details = document.getElementById('checksums');
		var body = document.getElementById('checksum-rows');
		var count = 0;

		body.textContent = '';

		each('a[data-file]', function (a) {
			var asset = findAsset(a.getAttribute('data-file'));
			var digest = asset && typeof asset.digest === 'string' ? asset.digest.replace(/^sha256:/, '') : '';

			if (!/^[0-9a-f]{64}$/i.test(digest)) return;

			var row = document.createElement('tr');
			var name = document.createElement('td');
			var hash = document.createElement('td');
			var code = document.createElement('code');

			name.textContent = asset.name;
			code.textContent = digest;
			hash.appendChild(code);
			row.appendChild(name);
			row.appendChild(hash);
			body.appendChild(row);
			count++;
		});

		details.hidden = count === 0;
	}

	function markCurrentRow() {
		var row = currentOs && document.querySelector('.row[data-os="' + currentOs + '"]');

		if (!row) return null;

		row.classList.add('current');
		row.querySelector('.here').hidden = false;
		row.parentNode.insertBefore(row, row.parentNode.firstChild);

		return row;
	}

	function renderAlso(links) {
		var also = document.getElementById('also');

		also.textContent = '';

		if (links.length < 2) {
			also.hidden = true;
			return;
		}

		also.appendChild(document.createTextNode(t('also')));

		for (var i = 1; i < links.length; i++) {
			var a = document.createElement('a');

			a.href = links[i].href;
			a.rel = 'noopener';
			a.textContent = linkLabel(links[i]);

			if (i > 1) also.appendChild(document.createTextNode(', '));
			also.appendChild(a);
		}

		also.hidden = false;
	}

	function renderPrimary() {
		var primary = document.getElementById('primary');
		var label = document.getElementById('primary-label');
		var size = document.getElementById('primary-size');
		var row = currentOs && document.querySelector('.row[data-os="' + currentOs + '"]');
		var links = row ? row.querySelectorAll('a.file') : [];
		var first = links[0];

		size.textContent = '';

		if (!first) {
			label.textContent = t('choose');
			primary.href = '#platforms';
			primary.removeAttribute('rel');
			renderAlso([]);
			return;
		}

		var file = first.getAttribute('data-file');
		var asset = findAsset(file);

		label.textContent = file
			? t('downloadFor', { os: osNames[currentOs] })
			: t('openStore', { store: linkLabel(first) });

		size.textContent = asset ? formatSize(asset.size) : '';
		primary.href = first.href;
		primary.rel = 'noopener';

		renderAlso(links);
	}

	function render() {
		applyTexts();
		renderSizes();
		renderPrimary();
		renderRelease();
		renderChecksums();
	}

	function readCache() {
		try {
			var raw = sessionStorage.getItem(CACHE_KEY);
			var cached = raw && JSON.parse(raw);

			if (cached && cached.time && Date.now() - cached.time < CACHE_TTL) return cached.data;
		} catch (e) {}

		return null;
	}

	function writeCache(data) {
		try {
			sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), data: data }));
		} catch (e) {}
	}

	function pickReleaseFields(d) {
		var assets = [];
		var list = (d && d.assets) || [];

		for (var i = 0; i < list.length; i++) {
			assets.push({ name: list[i].name, size: list[i].size, digest: list[i].digest });
		}

		return { tag_name: d.tag_name, published_at: d.published_at, assets: assets };
	}

	// Release metadata is optional: download links work without the API,
	// so any failure (rate limit, network block) only leaves version and sizes hidden.
	function loadRelease() {
		var cached = readCache();

		if (cached) {
			release = cached;
			render();
			return;
		}

		if (!window.fetch) return;

		fetch(API_LATEST, { headers: { Accept: 'application/vnd.github+json' } })
			.then(function (r) {
				if (!r.ok) throw new Error('status ' + r.status);
				return r.json();
			})
			.then(function (d) {
				release = pickReleaseFields(d);
				writeCache(release);
				render();
			})
			.catch(function () {});
	}

	function bindLang() {
		each('.lang button', function (b) {
			b.addEventListener('click', function () {
				var next = b.getAttribute('data-lang');

				if (!texts[next] || next === lang) return;

				lang = next;

				try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}

				render();
			});
		});
	}

	setupFileLinks();
	markCurrentRow();
	bindLang();
	render();
	loadRelease();
})();
