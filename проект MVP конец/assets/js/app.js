const { titles, filmPosters, genres, genreLabels, translations } = window.FRAME_CATALOG;
const storageKey = "seans-watchlist-v1";
    const progressKey = "seans-progress-v1";
    const imageUrl = (id, width = 560) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82`;
    let activeView = "home";
    let activeGenre = "Все";
    let searchQuery = "";
    const storedWatchlist = loadArray(storageKey);
    let watchlist = storedWatchlist.filter(id => titles.some(title => title.id === id));
    if (watchlist.length !== storedWatchlist.length) {
      try { localStorage.setItem(storageKey, JSON.stringify(watchlist)); } catch {}
    }
    let progress = loadObject(progressKey);
    let language = loadLanguage();
    let profile = loadProfile();
    let selectedTitle = null;
    let previewTimer = null;
    let previewStep = 0;
    let toastTimer = null;

    function loadLanguage() {
      try { return localStorage.getItem("frame-language") === "en" ? "en" : "ru"; }
      catch { return "ru"; }
    }
    function loadProfile() {
      try {
        const saved = JSON.parse(localStorage.getItem("frame-profile") || "null");
        return saved && typeof saved.name === "string" ? saved : null;
      } catch { return null; }
    }
    function text(key) {
      return translations[language][key] || translations.ru[key] || key;
    }
    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      })[character]);
    }
    function titleName(title) {
      return language === "en" ? title.titleEn : title.title;
    }
    function titleDescription(title) {
      return language === "en" ? title.descriptionEn : title.description;
    }
    function titleGenre(title) {
      return language === "en" ? title.genreEn : title.genre;
    }
    function titleBadge(title) {
      return language === "en" ? title.badgeEn : title.badge;
    }
    function renderLanguage() {
      document.documentElement.lang = language;
      document.title = text("pageTitle");
      document.querySelectorAll("[data-i18n]").forEach(element => { element.textContent = text(element.dataset.i18n); });
      document.querySelectorAll("[data-i18n-placeholder]").forEach(element => { element.placeholder = text(element.dataset.i18nPlaceholder); });
      document.querySelectorAll("[data-i18n-aria]").forEach(element => { element.setAttribute("aria-label", text(element.dataset.i18nAria)); });
      document.querySelector("#search").setAttribute("aria-label", text("searchLabel"));
      document.querySelector("#profile-open").setAttribute("aria-label", text("registerAria"));
      document.querySelector(".main-nav").setAttribute("aria-label", text("catalogNav"));
      document.querySelectorAll(".language-button").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.language === language)));
      const heroTitle = titles.find(title => title.id === "interstellar");
      document.querySelector("#hero-title").textContent = titleName(heroTitle);
      document.querySelector("#hero-description").textContent = titleDescription(heroTitle);
      document.querySelector("#hero-year").textContent = String(heroTitle.year);
      document.querySelector("#hero-genre").textContent = titleGenre(heroTitle);
      document.querySelector("#hero-match").textContent = `${heroTitle.match}% ${text("heroMatch")}`;
      document.querySelector(".hero-side-note").textContent = text("heroTrending");
      document.querySelector("#category-bar").setAttribute("aria-label", text("genreFilters"));
      document.querySelector("#detail-dialog").setAttribute("aria-label", text("detailKicker"));
      if (previewTimer) {
        document.querySelector("#preview-title").textContent = `${text("previewCaption")} · ${titleName(selectedTitle)}`;
      }
      document.querySelector("#profile-open").textContent = profile?.name ? profile.name.charAt(0).toLocaleUpperCase(language) : "A";
      renderGenres();
      renderCatalog();
      if (selectedTitle && document.querySelector("#detail-dialog").open) openDetails(selectedTitle);
    }

    function loadArray(key) {
      try { const data = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(data) ? data : []; }
      catch { return []; }
    }
    function loadObject(key) {
      try { const data = JSON.parse(localStorage.getItem(key) || "{}"); return data && typeof data === "object" ? data : {}; }
      catch { return {}; }
    }
    function saveStorage(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); }
      catch { showToast(text("saveError")); }
    }
    function showToast(message) {
      const toast = document.querySelector("#toast");
      toast.textContent = message;
      toast.classList.add("visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("visible"), 2100);
    }
    function renderGenres() {
      document.querySelector("#category-bar").innerHTML = genres.map(genre => {
        const label = genre === "Все" ? text("all") : genreLabels[genre][language];
        return `<button class="category-button" type="button" data-genre="${genre}" aria-pressed="${String(activeGenre === genre)}">${label}</button>`;
      }).join("");
    }
    function matchesTitle(title) {
      const matchesView = activeView === "home" || (activeView === "series" && title.type === "series") || (activeView === "films" && title.type === "film") || (activeView === "saved" && watchlist.includes(title.id));
      const matchesGenre = activeGenre === "Все" || title.genre === activeGenre;
      const searchable = `${title.title} ${title.titleEn} ${title.genre} ${title.genreEn} ${title.description} ${title.descriptionEn}`.toLocaleLowerCase(language);
      return matchesView && matchesGenre && searchable.includes(searchQuery.toLocaleLowerCase(language));
    }
    function posterMarkup(title) {
      const saved = watchlist.includes(title.id);
      const watched = Number(progress[title.id]) || title.progress || 0;
      const name = titleName(title);
      const typeLabel = title.type === "series" ? text("seriesItem") : text("film");
      const favoriteLabel = saved ? text("removeFavorite") : text("addFavorite");
      const coverLabel = filmPosters[title.id] ? text("coverAlt") : text("seriesCoverAlt");
      return `<article class="poster-card" data-open="${title.id}" tabindex="0" role="button" aria-label="${text("moreDetails")}: ${name}">
        <img class="poster-image" src="${filmPosters[title.id] || imageUrl(title.image)}" alt="${coverLabel}: ${name}" loading="lazy">
        ${title.badge ? `<span class="poster-badge">${titleBadge(title)}</span>` : ""}
        <button class="favorite" type="button" data-favorite="${title.id}" aria-label="${favoriteLabel}: ${name}" aria-pressed="${saved}">${saved ? "♥" : "＋"}</button>
        <div class="poster-copy"><h3 class="poster-title">${name}</h3><div class="poster-meta"><span class="poster-rating">★ ${title.rating}</span><span>${title.year}</span><span>${typeLabel}</span></div>${watched ? `<div class="progress-track" aria-label="${text("watched")}: ${watched}%"><div class="progress-value" style="width:${watched}%"></div></div>` : ""}</div>
      </article>`;
    }
    function renderCatalog() {
      const sectionRoot = document.querySelector("#catalog-sections");
      const filtered = titles.filter(matchesTitle);
      if (searchQuery || activeView !== "home" || activeGenre !== "Все") {
        const label = searchQuery ? `${text("searchResults")}: «${escapeHtml(searchQuery)}»` : activeView === "saved" ? text("myList") : activeView === "series" ? text("series") : activeView === "films" ? text("films") : (language === "en" ? genreLabels[activeGenre]?.en : activeGenre);
        const resultCount = `${filtered.length} ${filtered.length === 1 ? text("resultsOne") : text("resultsMany")}`;
        sectionRoot.innerHTML = filtered.length
          ? `<section class="catalog-section"><div class="row-heading"><h2>${label}</h2><span>${resultCount}</span></div><div class="poster-row">${filtered.map(posterMarkup).join("")}</div></section>`
          : `<div class="empty-state">${text("empty")}</div>`;
        return;
      }
      const sections = [
        { title: text("continueWatching"), items: titles.filter(title => (Number(progress[title.id]) || title.progress) > 0) },
        { title: text("popular"), items: titles.slice(0, 7) },
        { title: text("seriesForEvening"), items: titles.filter(title => title.type === "series") },
        { title: text("filmsForToday"), items: titles.filter(title => title.type === "film") }
      ].filter(section => section.items.length);
      sectionRoot.innerHTML = sections.map(section => `<section class="catalog-section"><div class="row-heading"><h2>${section.title}</h2><span>${text("seeAll")}</span></div><div class="poster-row">${section.items.map(posterMarkup).join("")}</div></section>`).join("");
    }
    function toggleFavorite(id) {
      watchlist = watchlist.includes(id) ? watchlist.filter(item => item !== id) : [...watchlist, id];
      saveStorage(storageKey, watchlist);
      renderCatalog();
      if (selectedTitle?.id === id) updateDetailFavorite();
      showToast(watchlist.includes(id) ? text("addToast") : text("removeToast"));
    }
    function updateDetailFavorite() {
      if (!selectedTitle) return;
      const saved = watchlist.includes(selectedTitle.id);
      document.querySelector("#detail-save").textContent = saved ? `✓ ${text("inMyList")}` : `＋ ${text("addToList")}`;
    }
    function openDetails(title) {
      selectedTitle = title;
      document.querySelector("#detail-backdrop").style.backgroundImage = `url("${imageUrl(title.backdrop, 1200)}")`;
      document.querySelector("#detail-title").textContent = titleName(title);
      document.querySelector("#detail-description").textContent = titleDescription(title);
      document.querySelector("#detail-kicker").textContent = `${text("detailKicker")} · ${title.type === "series" ? text("seriesItem") : text("film")}`;
      document.querySelector("#detail-info").innerHTML = `<span class="poster-rating">★ ${title.rating}</span><span>${title.year}</span><span>${titleGenre(title)}</span><span>${language === "en" ? (title.type === "series" ? title.seasonsEn : title.durationEn) : (title.type === "series" ? title.seasons : title.duration)}</span><span>12+</span>`;
      updateDetailFavorite();
      if (!document.querySelector("#detail-dialog").open) document.querySelector("#detail-dialog").showModal();
    }
    function closePreview() {
      clearInterval(previewTimer);
      previewTimer = null;
      previewStep = 0;
      document.querySelector("#preview-progress").style.width = "0%";
      document.querySelector("#preview-toggle").textContent = "▶";
      document.querySelector("#preview-toggle").setAttribute("aria-label", text("previewPlay"));
      document.querySelector("#preview-dialog").close();
    }
    function openPreview(title) {
      selectedTitle = title;
      document.querySelector("#detail-dialog").close();
      const windowElement = document.querySelector("#preview-window");
      windowElement.style.backgroundImage = `url("${imageUrl(title.backdrop, 1400)}")`;
      document.querySelector("#preview-title").textContent = `${text("previewCaption")} · ${titleName(title)}`;
      previewStep = 0;
      document.querySelector("#preview-toggle").textContent = "▶";
      document.querySelector("#preview-toggle").setAttribute("aria-label", text("previewPlay"));
      document.querySelector("#preview-progress").style.width = "0%";
      document.querySelector("#preview-dialog").showModal();
      progress[title.id] = Math.max(Number(progress[title.id]) || 0, 5);
      saveStorage(progressKey, progress);
      renderCatalog();
    }
    function togglePreview() {
      const button = document.querySelector("#preview-toggle");
      if (previewTimer) {
        clearInterval(previewTimer);
        previewTimer = null;
        button.textContent = "▶";
        button.setAttribute("aria-label", text("previewResume"));
        return;
      }
      button.textContent = "Ⅱ";
      button.setAttribute("aria-label", "Пауза превью");
      previewTimer = setInterval(() => {
        previewStep += 1;
        const percent = Math.min(100, previewStep * 5);
        document.querySelector("#preview-progress").style.width = `${percent}%`;
        if (percent >= 100) {
          clearInterval(previewTimer);
          previewTimer = null;
          button.textContent = "↻";
          button.setAttribute("aria-label", text("previewRestart"));
          progress[selectedTitle.id] = 100;
          saveStorage(progressKey, progress);
          renderCatalog();
        } else {
          progress[selectedTitle.id] = Math.max(Number(progress[selectedTitle.id]) || 0, percent);
          saveStorage(progressKey, progress);
        }
      }, 1000);
    }

    document.querySelector("#category-bar").addEventListener("click", event => {
      const button = event.target.closest("[data-genre]");
      if (!button) return;
      activeGenre = button.dataset.genre;
      searchQuery = document.querySelector("#search").value.trim();
      renderGenres();
      renderCatalog();
    });
    document.querySelector(".main-nav").addEventListener("click", event => {
      const button = event.target.closest("[data-view]");
      if (!button) return;
      activeView = button.dataset.view;
      searchQuery = "";
      document.querySelector("#search").value = "";
      document.querySelectorAll(".nav-button").forEach(item => item.setAttribute("aria-current", String(item === button ? "page" : "false")));
      renderCatalog();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.querySelector("#search").addEventListener("input", event => {
      searchQuery = event.target.value.trim();
      renderCatalog();
    });
    document.querySelector("#catalog-sections").addEventListener("click", event => {
      const favorite = event.target.closest("[data-favorite]");
      if (favorite) {
        event.stopPropagation();
        toggleFavorite(favorite.dataset.favorite);
        return;
      }
      const card = event.target.closest("[data-open]");
      if (card) openDetails(titles.find(title => title.id === card.dataset.open));
    });
    document.querySelector("#catalog-sections").addEventListener("keydown", event => {
      const card = event.target.closest("[data-open]");
      if (card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        openDetails(titles.find(title => title.id === card.dataset.open));
      }
    });
    document.querySelector("#detail-close").addEventListener("click", () => document.querySelector("#detail-dialog").close());
    document.querySelector("#detail-save").addEventListener("click", () => selectedTitle && toggleFavorite(selectedTitle.id));
    document.querySelector("#detail-preview").addEventListener("click", () => selectedTitle && openPreview(selectedTitle));
    document.querySelector("#preview-close").addEventListener("click", closePreview);
    document.querySelector("#preview-toggle").addEventListener("click", togglePreview);
    document.querySelector("#preview-dialog").addEventListener("close", () => { clearInterval(previewTimer); previewTimer = null; });

    function openRegister() {
      document.querySelector("#register-name").value = profile?.name || "";
      document.querySelector("#register-password").value = "";
      document.querySelector("#register-status").textContent = "";
      document.querySelector("#register-dialog").showModal();
      document.querySelector("#register-name").focus();
    }

    document.querySelectorAll(".language-button").forEach(button => button.addEventListener("click", () => {
      language = button.dataset.language;
      try { localStorage.setItem("frame-language", language); } catch {}
      renderLanguage();
    }));
    document.querySelector("#register-open").addEventListener("click", openRegister);
    document.querySelector("#profile-open").addEventListener("click", openRegister);
    document.querySelector("#register-close").addEventListener("click", () => document.querySelector("#register-dialog").close());
    document.querySelector("#register-name").addEventListener("input", event => event.currentTarget.setCustomValidity(""));
    document.querySelector("#register-form").addEventListener("submit", event => {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      const nameInput = document.querySelector("#register-name");
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.setCustomValidity(text("nameRequired"));
        nameInput.reportValidity();
        return;
      }
      profile = { name };
      try { localStorage.setItem("frame-profile", JSON.stringify(profile)); }
      catch { showToast(text("saveError")); }
      document.querySelector("#profile-open").textContent = profile.name.charAt(0).toLocaleUpperCase(language);
      document.querySelector("#register-password").value = "";
      document.querySelector("#register-dialog").close();
      showToast(text("profileCreated"));
    });

    document.querySelector("#hero-details").addEventListener("click", () => openDetails(titles.find(title => title.id === "interstellar")));
    document.querySelector("#hero-watch").addEventListener("click", () => openPreview(titles.find(title => title.id === "interstellar")));
    renderLanguage();

