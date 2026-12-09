/**
 * পারসোনাল ম্যানেজার - Client Controller (manager.js)
 */

(() => {
  'use strict';

  const API_URL = (window.PM_CONFIG && window.PM_CONFIG.API_URL) || '';
  const SECRET_DELETE_CODE = '1136';
  const PAGE_SIZE = 10;

  // LocalStorage Keys
  const LS_KEYS = {
    AUTH_PASS: 'pm_vault_pass_v1',
    THEME: 'pm_theme_v1',
    PAGES: 'pm_pages_v1',
    ACTIVE_PAGE: 'pm_active_page_v1',
    NOTES_BY_PAGE: 'pm_notes_cache_v1',
    SYNC_QUEUE: 'pm_sync_queue_v1'
  };

  // Application State
  const state = {
    password: '',
    pages: [{ id: 'page_main', name: 'মূল নোটপ্যাড' }],
    activePageId: 'page_main',
    notesCache: {},
    syncQueue: [],
    isSyncing: false,
    pageSearchQuery: '',
    globalSearchQuery: '',
    globalSearchResults: null,
    pendingDeleteNoteId: null,
    currentViewingNote: null
  };

  const dom = {};

  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    initTheme();
    updateLiveDatePreview();
    setInterval(updateLiveDatePreview, 60000);
    bindEvents();
    restoreSession();
  });

  function cacheDom() {
    dom.authGate = document.getElementById('authGate');
    dom.authForm = document.getElementById('authForm');
    dom.appPasswordInput = document.getElementById('appPasswordInput');
    dom.authSubmitBtn = document.getElementById('authSubmitBtn');
    dom.authError = document.getElementById('authError');
    dom.appShell = document.getElementById('appShell');

    dom.mobileTopToggleBtn = document.getElementById('mobileTopToggleBtn');
    dom.navCollapsibleBody = document.getElementById('navCollapsibleBody');

    dom.hamButtons = document.querySelectorAll('.ham-btn');
    dom.drawers = document.querySelectorAll('.nav-drawer');
    dom.closeDrawerBtns = document.querySelectorAll('.close-drawer-btn');

    dom.globalSearchInput = document.getElementById('globalSearchInput');
    dom.clearGlobalSearchBtn = document.getElementById('clearGlobalSearchBtn');

    dom.syncStatusBadge = document.getElementById('syncStatusBadge');
    dom.manualSyncBtn = document.getElementById('manualSyncBtn');
    dom.syncSpinner = document.getElementById('syncSpinner');
    dom.themeToggleBtn = document.getElementById('themeToggleBtn');
    dom.lockAppBtn = document.getElementById('lockAppBtn');

    dom.slideLeftBtn = document.getElementById('slideLeftBtn');
    dom.slideRightBtn = document.getElementById('slideRightBtn');
    dom.mobileActivePageName = document.getElementById('mobileActivePageName');
    dom.mobilePageIndexBadge = document.getElementById('mobilePageIndexBadge');
    dom.pageTabsTrack = document.getElementById('pageTabsTrack');
    dom.pageDotsMenuBtn = document.getElementById('pageDotsMenuBtn');
    dom.pageDotsDropdown = document.getElementById('pageDotsDropdown');
    dom.addPageBtn = document.getElementById('addPageBtn');
    dom.renamePageBtn = document.getElementById('renamePageBtn');
    dom.deletePageBtn = document.getElementById('deletePageBtn');

    // Floating New Card Button & Slide-Up Drawer
    dom.openNewCardFab = document.getElementById('openNewCardFab');
    dom.newCardSheetBackdrop = document.getElementById('newCardSheetBackdrop');
    dom.newCardSlideSheet = document.getElementById('newCardSlideSheet');
    dom.closeNewCardSheetBtn = document.getElementById('closeNewCardSheetBtn');
    dom.closeSheetHandle = document.getElementById('closeSheetHandle');
    dom.sheetTargetPageBadge = document.getElementById('sheetTargetPageBadge');

    dom.noteTitleInput = document.getElementById('noteTitleInput');
    dom.liveDatePreview = document.getElementById('liveDatePreview');
    dom.noteContentInput = document.getElementById('noteContentInput');
    dom.clearNotepadBtn = document.getElementById('clearNotepadBtn');
    dom.saveNoteBtn = document.getElementById('saveNoteBtn');

    dom.activePageHeading = document.getElementById('activePageHeading');
    dom.noteCountBadge = document.getElementById('noteCountBadge');
    dom.pageSearchInput = document.getElementById('pageSearchInput');
    dom.clearPageSearchBtn = document.getElementById('clearPageSearchBtn');

    dom.notesGrid = document.getElementById('notesGrid');
    dom.emptyStateBox = document.getElementById('emptyStateBox');
    dom.loadMoreWrap = document.getElementById('loadMoreWrap');
    dom.loadMoreBtn = document.getElementById('loadMoreBtn');

    // Modals
    dom.viewModal = document.getElementById('viewModal');
    dom.viewModalTitle = document.getElementById('viewModalTitle');
    dom.viewModalMeta = document.getElementById('viewModalMeta');
    dom.viewModalContent = document.getElementById('viewModalContent');
    dom.viewCopyBtn = document.getElementById('viewCopyBtn');

    dom.editModal = document.getElementById('editModal');
    dom.editNoteId = document.getElementById('editNoteId');
    dom.editNoteTitle = document.getElementById('editNoteTitle');
    dom.editNoteContent = document.getElementById('editNoteContent');
    dom.updateNoteBtn = document.getElementById('updateNoteBtn');

    dom.deleteModal = document.getElementById('deleteModal');
    dom.deleteTargetLabel = document.getElementById('deleteTargetLabel');
    dom.secretCodeInput = document.getElementById('secretCodeInput');
    dom.deleteErrorMsg = document.getElementById('deleteErrorMsg');
    dom.confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

    dom.toast = document.getElementById('toastNotification');
  }

  // =========================================================
  // ১. থিম ও বাংলাদেশের তারিখ ফরম্যাটার
  // =========================================================
  function initTheme() {
    const savedTheme = localStorage.getItem(LS_KEYS.THEME) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(LS_KEYS.THEME, next);
  }

  function getBangladeshDateTitle() {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('bn-BD', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).formatToParts(now);

      const day = parts.find(p => p.type === 'day')?.value || '';
      const month = parts.find(p => p.type === 'month')?.value || '';
      const year = parts.find(p => p.type === 'year')?.value || '';
      return `${day} ${month}, ${year}`.trim();
    } catch (e) {
      return new Date().toLocaleDateString('bn-BD');
    }
  }

  function getBangladeshDateTimeString() {
    try {
      return new Intl.DateTimeFormat('bn-BD', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date());
    } catch (e) {
      return new Date().toLocaleString('bn-BD');
    }
  }

  function updateLiveDatePreview() {
    if (dom.liveDatePreview) {
      dom.liveDatePreview.textContent = `ডিফল্ট নাম: ${getBangladeshDateTitle()}`;
    }
  }

  function toBengaliDigits(num) {
    const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/\d/g, d => map[d]);
  }

  // =========================================================
  // ২. ইভেন্ট বাইন্ডিং
  // =========================================================
  function bindEvents() {
    dom.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pass = dom.appPasswordInput.value.trim();
      if (!pass) return;
      await unlockWithPassword(pass);
    });

    dom.lockAppBtn.addEventListener('click', () => {
      sessionStorage.removeItem(LS_KEYS.AUTH_PASS);
      localStorage.removeItem(LS_KEYS.AUTH_PASS);
      state.password = '';
      dom.appPasswordInput.value = '';
      closeNewCardSheet();
      dom.appShell.classList.add('hidden');
      dom.authGate.classList.remove('hidden');
    });

    dom.themeToggleBtn.addEventListener('click', toggleTheme);
    dom.manualSyncBtn.addEventListener('click', () => syncWithServer(true));

    // ৩টি হ্যামবার্গার ড্রয়ার
    dom.hamButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-drawer');
        const targetDrawer = document.getElementById(targetId);
        const isAlreadyOpen = !targetDrawer.classList.contains('hidden');

        dom.drawers.forEach(d => d.classList.add('hidden'));
        dom.hamButtons.forEach(b => b.setAttribute('aria-expanded', 'false'));

        if (!isAlreadyOpen) {
          targetDrawer.classList.remove('hidden');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });

    dom.closeDrawerBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-close');
        document.getElementById(id)?.classList.add('hidden');
        dom.hamButtons.forEach(b => b.setAttribute('aria-expanded', 'false'));
      });
    });

    // মোবাইল টপ বার টগল (▼ বাটনে চাপলে অতিরিক্ত অংশ বের হবে/বন্ধ হবে)
    if (dom.mobileTopToggleBtn && dom.navCollapsibleBody) {
      dom.mobileTopToggleBtn.addEventListener('click', () => {
        const isOpen = dom.navCollapsibleBody.classList.toggle('mobile-open');
        dom.mobileTopToggleBtn.setAttribute('aria-expanded', String(isOpen));
        if (!isOpen) {
          dom.drawers.forEach(d => d.classList.add('hidden'));
          dom.hamButtons.forEach(b => b.setAttribute('aria-expanded', 'false'));
        }
      });
    }

    // ৩ ডট মেনু টগল ও বাইরে ক্লিক করলে বন্ধ হওয়া
    if (dom.pageDotsMenuBtn && dom.pageDotsDropdown) {
      dom.pageDotsMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = dom.pageDotsDropdown.classList.toggle('hidden');
        dom.pageDotsMenuBtn.setAttribute('aria-expanded', String(!isHidden));
      });

      document.addEventListener('click', (e) => {
        if (!dom.pageDotsDropdown.contains(e.target) && e.target !== dom.pageDotsMenuBtn) {
          dom.pageDotsDropdown.classList.add('hidden');
          dom.pageDotsMenuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // ডানে-বামে স্লাইডার বাটনে ক্লিক করলে সরাসরি আগের/পরের শিট পাতা চেঞ্জ হবে
    dom.slideLeftBtn.addEventListener('click', () => stepPage(-1));
    dom.slideRightBtn.addEventListener('click', () => stepPage(1));

    // Page CRUD (অপশন ক্লিক করলে ড্রপডাউনও বন্ধ হবে)
    const closeDotsMenu = () => {
      dom.pageDotsDropdown?.classList.add('hidden');
      dom.pageDotsMenuBtn?.setAttribute('aria-expanded', 'false');
    };
    dom.addPageBtn.addEventListener('click', () => { closeDotsMenu(); handleAddPage(); });
    dom.renamePageBtn.addEventListener('click', () => { closeDotsMenu(); handleRenamePage(); });
    dom.deletePageBtn.addEventListener('click', () => { closeDotsMenu(); handleDeletePage(); });

    // Floating "+ নতুন কার্ড" বাটন ও স্লাইড-আপ ড্রয়ার কন্ট্রোল
    dom.openNewCardFab.addEventListener('click', openNewCardSheet);
    dom.closeNewCardSheetBtn.addEventListener('click', closeNewCardSheet);
    dom.closeSheetHandle.addEventListener('click', closeNewCardSheet);
    dom.newCardSheetBackdrop.addEventListener('click', closeNewCardSheet);

    // Notepad Actions
    dom.saveNoteBtn.addEventListener('click', handleCreateNote);
    dom.clearNotepadBtn.addEventListener('click', () => {
      dom.noteTitleInput.value = '';
      dom.noteContentInput.value = '';
      dom.noteContentInput.focus();
    });

    // Per-Page Search
    dom.pageSearchInput.addEventListener('input', (e) => {
      state.pageSearchQuery = e.target.value.trim().toLowerCase();
      dom.clearPageSearchBtn.classList.toggle('hidden', !state.pageSearchQuery);
      renderNotes();
    });
    dom.clearPageSearchBtn.addEventListener('click', () => {
      dom.pageSearchInput.value = '';
      state.pageSearchQuery = '';
      dom.clearPageSearchBtn.classList.add('hidden');
      renderNotes();
    });

    // Global Search
    let globalSearchTimer = null;
    dom.globalSearchInput.addEventListener('input', (e) => {
      const q = e.target.value.trim();
      state.globalSearchQuery = q.toLowerCase();
      dom.clearGlobalSearchBtn.classList.toggle('hidden', !q);

      clearTimeout(globalSearchTimer);
      if (!q) {
        state.globalSearchResults = null;
        renderNotes();
        return;
      }
      runLocalGlobalSearch(state.globalSearchQuery);
      globalSearchTimer = setTimeout(() => {
        runServerGlobalSearch(q);
      }, 450);
    });

    dom.clearGlobalSearchBtn.addEventListener('click', () => {
      dom.globalSearchInput.value = '';
      state.globalSearchQuery = '';
      state.globalSearchResults = null;
      dom.clearGlobalSearchBtn.classList.add('hidden');
      renderNotes();
    });

    // Load More
    dom.loadMoreBtn.addEventListener('click', handleLoadMore);

    // Modal Close Buttons
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const modalId = btn.getAttribute('data-close-modal');
        closeModal(modalId);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    // Escape Key closes Slide-up Sheet or Modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeNewCardSheet();
        closeModal('viewModal');
        closeModal('editModal');
        closeModal('deleteModal');
      }
    });

    dom.viewCopyBtn.addEventListener('click', () => {
      if (state.currentViewingNote) {
        copyTextToClipboard(state.currentViewingNote.content);
      }
    });

    dom.updateNoteBtn.addEventListener('click', handleUpdateNote);

    dom.confirmDeleteBtn.addEventListener('click', handleConfirmDelete);
    dom.secretCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirmDelete();
      }
    });

    window.addEventListener('online', () => {
      showToast('ইন্টারনেট সংযুক্ত হয়েছে। ব্যাকগ্রাউন্ডে সিংক হচ্ছে...');
      syncWithServer(false);
    });
    window.addEventListener('offline', () => {
      updateSyncBadge('offline', '● অফলাইন (লোকাল মোড)');
    });
  }

  // =========================================================
  // ৩. স্লাইড-আপ নতুন কার্ড ড্রয়ার Open/Close
  // =========================================================
  function openNewCardSheet() {
    const activeObj = state.pages.find(p => p.id === state.activePageId) || state.pages[0];
    if (dom.sheetTargetPageBadge && activeObj) {
      dom.sheetTargetPageBadge.textContent = activeObj.name;
    }
    updateLiveDatePreview();
    dom.newCardSheetBackdrop.classList.remove('hidden');
    requestAnimationFrame(() => {
      dom.newCardSheetBackdrop.classList.add('open');
      dom.newCardSlideSheet.classList.add('open');
      dom.newCardSlideSheet.setAttribute('aria-hidden', 'false');
    });
    setTimeout(() => dom.noteContentInput.focus(), 220);
  }

  function closeNewCardSheet() {
    dom.newCardSlideSheet.classList.remove('open');
    dom.newCardSlideSheet.setAttribute('aria-hidden', 'true');
    dom.newCardSheetBackdrop.classList.remove('open');
    setTimeout(() => {
      if (!dom.newCardSlideSheet.classList.contains('open')) {
        dom.newCardSheetBackdrop.classList.add('hidden');
      }
    }, 300);
  }

  // =========================================================
  // ৪. অথেনটিকেশন ও ইনিশিয়াল লোড
  // =========================================================
  function restoreSession() {
    loadFromLocalStorage();
    const savedPass = localStorage.getItem(LS_KEYS.AUTH_PASS);
    if (savedPass) {
      state.password = savedPass;
      showAppShell();
      renderPageTabs();
      renderNotes();
      syncWithServer(false);
    }
  }

  async function unlockWithPassword(password) {
    dom.authError.textContent = '';
    dom.authSubmitBtn.disabled = true;
    dom.authSubmitBtn.textContent = 'যাচাই করা হচ্ছে...';

    try {
      const res = await callApi({
        action: 'init',
        password: password,
        pageId: state.activePageId,
        offset: 0,
        limit: PAGE_SIZE
      });

      if (res.status === 'unauthorized') {
        dom.authError.textContent = res.message || 'ভুল পাসওয়ার্ড দিয়েছেন!';
        return;
      }
      if (res.status !== 'success') {
        dom.authError.textContent = res.message || 'সার্ভার ত্রুটি হয়েছে।';
        return;
      }

      state.password = password;
      localStorage.setItem(LS_KEYS.AUTH_PASS, password);

      if (res.pages && res.pages.length > 0) {
        state.pages = res.pages;
      }
      if (!state.pages.some(p => p.id === state.activePageId)) {
        state.activePageId = state.pages[0].id;
      }

      mergeServerNotesIntoPage(state.activePageId, res.notes || [], res.totalCount || 0, true);
      saveToLocalStorage();
      showAppShell();
      renderPageTabs();
      renderNotes();
      updateSyncBadge('synced', '● সিংকড');
      showToast('সফলভাবে আনলক হয়েছে!');
    } catch (err) {
      const cachedPass = localStorage.getItem(LS_KEYS.AUTH_PASS);
      if (cachedPass && cachedPass === password) {
        state.password = password;
        showAppShell();
        renderPageTabs();
        renderNotes();
        updateSyncBadge('offline', '● অফলাইন মোড');
      } else {
        dom.authError.textContent = 'ইন্টারনেট সংযোগ নেই অথবা URL সঠিক নয়।';
      }
    } finally {
      dom.authSubmitBtn.disabled = false;
      dom.authSubmitBtn.textContent = 'আনলক করুন';
    }
  }

  function showAppShell() {
    dom.authGate.classList.add('hidden');
    dom.appShell.classList.remove('hidden');
  }

  // =========================================================
  // ৫. মাল্টি-পেইজ ম্যানেজমেন্ট ও ডানে-বামে স্লাইডার সুইচ
  // =========================================================
  function stepPage(direction) {
    if (!state.pages || state.pages.length <= 1) {
      showToast('বর্তমানে ১টি পাতাই রয়েছে। নতুন পাতা যোগ করতে "+ নতুন পেইজ" চাপুন।');
      return;
    }
    const currentIdx = state.pages.findIndex(p => p.id === state.activePageId);
    const safeIdx = currentIdx === -1 ? 0 : currentIdx;
    const nextIdx = (safeIdx + direction + state.pages.length) % state.pages.length;
    switchPage(state.pages[nextIdx].id);
  }

  function renderPageTabs() {
    dom.pageTabsTrack.innerHTML = '';
    let activeBtnEl = null;

    state.pages.forEach(page => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = page.id === state.activePageId;
      btn.className = `page-tab-btn ${isActive ? 'active' : ''}`;
      btn.textContent = page.name;
      btn.addEventListener('click', () => switchPage(page.id));
      dom.pageTabsTrack.appendChild(btn);
      if (isActive) activeBtnEl = btn;
    });

    // ট্যাব ও পিসিতে সক্রিয় ট্যাবটি ভিউয়ের মধ্যে স্ক্রল করে আনা
    if (activeBtnEl && typeof activeBtnEl.scrollIntoView === 'function') {
      activeBtnEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }

    const activeIdx = Math.max(0, state.pages.findIndex(p => p.id === state.activePageId));
    const activeObj = state.pages[activeIdx] || state.pages[0];

    if (activeObj) {
      dom.activePageHeading.textContent = activeObj.name;
      if (dom.mobileActivePageName) {
        dom.mobileActivePageName.textContent = activeObj.name;
      }
      if (dom.mobilePageIndexBadge) {
        dom.mobilePageIndexBadge.textContent = `${toBengaliDigits(activeIdx + 1)}/${toBengaliDigits(state.pages.length)}`;
      }
      if (dom.sheetTargetPageBadge) {
        dom.sheetTargetPageBadge.textContent = activeObj.name;
      }
    }
  }

  async function switchPage(pageId) {
    if (pageId === state.activePageId) return;
    state.activePageId = pageId;
    state.pageSearchQuery = '';
    dom.pageSearchInput.value = '';
    dom.clearPageSearchBtn.classList.add('hidden');
    localStorage.setItem(LS_KEYS.ACTIVE_PAGE, pageId);

    renderPageTabs();
    renderNotes();

    if (navigator.onLine) {
      try {
        setSpinning(true);
        const res = await callApi({
          action: 'loadPage',
          password: state.password,
          pageId: pageId,
          offset: 0,
          limit: PAGE_SIZE
        });
        if (res.status === 'success') {
          mergeServerNotesIntoPage(pageId, res.notes || [], res.totalCount || 0, true);
          saveToLocalStorage();
          renderNotes();
          updateSyncBadge('synced', '● সিংকড');
        }
      } catch (e) {
        // অফলাইনে লোকাল ক্যাশই থাকবে
      } finally {
        setSpinning(false);
      }
    }
  }

  function handleAddPage() {
    const name = prompt('নতুন পেইজের নাম লিখুন (যেমন: ব্যক্তিগত হিসাব, প্রজেক্ট আইডিয়া):');
    if (!name || !name.trim()) return;

    const newPage = {
      id: 'page_' + Date.now(),
      name: name.trim()
    };
    state.pages.push(newPage);
    state.activePageId = newPage.id;
    state.notesCache[newPage.id] = { notes: [], totalCount: 0, hasMore: false };

    enqueueSync({ type: 'savePages', pages: state.pages });
    saveToLocalStorage();
    renderPageTabs();
    renderNotes();
    syncWithServer(false);
    showToast(`"${newPage.name}" পেইজ তৈরি হয়েছে`);
  }

  function handleRenamePage() {
    const current = state.pages.find(p => p.id === state.activePageId);
    if (!current) return;
    const newName = prompt('পেইজের নতুন নাম লিখুন:', current.name);
    if (!newName || !newName.trim() || newName.trim() === current.name) return;

    current.name = newName.trim();
    enqueueSync({ type: 'savePages', pages: state.pages });
    saveToLocalStorage();
    renderPageTabs();
    syncWithServer(false);
    showToast('পেইজের নাম আপডেট হয়েছে');
  }

  function handleDeletePage() {
    if (state.pages.length <= 1) {
      showToast('অন্তত একটি মূল পেইজ রাখতে হবে!');
      return;
    }
    const current = state.pages.find(p => p.id === state.activePageId);
    if (!current) return;

    const code = prompt(`"${current.name}" পেইজ এবং এর ভেতরের সব নোট মুছতে সিক্রেট কোড লিখুন:`);
    if (code === null) return;
    if (code.trim() !== SECRET_DELETE_CODE) {
      showToast('❌ ভুল সিক্রেট কোড! পেইজ ডিলিট বাতিল।');
      return;
    }

    const deletedId = current.id;
    state.pages = state.pages.filter(p => p.id !== deletedId);
    delete state.notesCache[deletedId];
    state.activePageId = state.pages[0].id;

    enqueueSync({
      type: 'savePages',
      pages: state.pages,
      deletePageId: deletedId,
      secretCode: SECRET_DELETE_CODE
    });
    saveToLocalStorage();
    renderPageTabs();
    renderNotes();
    syncWithServer(false);
    showToast('পেইজটি মুছে ফেলা হয়েছে');
  }

  // =========================================================
  // ৬. নোট তৈরি, এডিট, কপি ও সিক্রেট কোড (1136) ডিলিট
  // =========================================================
  function handleCreateNote() {
    const rawTitle = dom.noteTitleInput.value.trim();
    const content = dom.noteContentInput.value.trim();

    if (!content) {
      showToast('অনুগ্রহ করে নোটের ঘরে কিছু লিখুন!');
      dom.noteContentInput.focus();
      return;
    }

    const finalTitle = rawTitle || getBangladeshDateTitle();
    const nowTs = Date.now();
    const timeLabel = getBangladeshDateTimeString();

    const newNote = {
      id: 'note_' + nowTs + '_' + Math.random().toString(36).slice(2, 6),
      pageId: state.activePageId,
      timestamp: nowTs,
      title: finalTitle,
      content: content,
      createdAt: timeLabel,
      updatedAt: timeLabel,
      pendingSync: true
    };

    const bucket = ensurePageBucket(state.activePageId);
    bucket.notes.unshift(newNote);
    bucket.totalCount = (bucket.totalCount || 0) + 1;

    dom.noteTitleInput.value = '';
    dom.noteContentInput.value = '';

    enqueueSync({ type: 'saveNote', note: newNote });
    saveToLocalStorage();
    renderNotes();
    closeNewCardSheet();
    showToast('নোট সেইভ হয়েছে!');

    syncWithServer(false);
  }

  function openViewModal(note) {
    state.currentViewingNote = note;
    dom.viewModalTitle.textContent = note.title;
    const pageObj = state.pages.find(p => p.id === note.pageId);
    dom.viewModalMeta.textContent = `পেইজ: ${pageObj ? pageObj.name : 'মূল নোটপ্যাড'} • সময়: ${note.updatedAt || note.createdAt || ''}`;
    dom.viewModalContent.innerHTML = linkifySafeHtml(note.content);
    dom.viewModal.classList.remove('hidden');
  }

  function openEditModal(note) {
    dom.editNoteId.value = note.id;
    dom.editNoteTitle.value = note.title;
    dom.editNoteContent.value = note.content;
    dom.editModal.classList.remove('hidden');
    dom.editNoteContent.focus();
  }

  function handleUpdateNote() {
    const id = dom.editNoteId.value;
    const updatedTitle = dom.editNoteTitle.value.trim() || getBangladeshDateTitle();
    const updatedContent = dom.editNoteContent.value.trim();

    if (!updatedContent) {
      showToast('নোট খালি রাখা যাবে না!');
      return;
    }

    let targetNote = null;
    Object.keys(state.notesCache).forEach(pid => {
      const list = state.notesCache[pid].notes || [];
      const found = list.find(n => n.id === id);
      if (found) {
        found.title = updatedTitle;
        found.content = updatedContent;
        found.updatedAt = getBangladeshDateTimeString();
        found.pendingSync = true;
        targetNote = found;
      }
    });

    if (targetNote) {
      enqueueSync({ type: 'saveNote', note: { ...targetNote } });
      saveToLocalStorage();
      renderNotes();
      closeModal('editModal');
      showToast('নোট আপডেট হয়েছে!');
      syncWithServer(false);
    }
  }

  function openDeleteModal(note) {
    state.pendingDeleteNoteId = note.id;
    dom.deleteTargetLabel.textContent = `"${note.title}" কার্ডটি স্থায়ীভাবে ডিলিট করতে সিক্রেট কোড দিন:`;
    dom.secretCodeInput.value = '';
    dom.deleteErrorMsg.textContent = '';
    dom.deleteModal.classList.remove('hidden');
    setTimeout(() => dom.secretCodeInput.focus(), 80);
  }

  function handleConfirmDelete() {
    const enteredCode = dom.secretCodeInput.value.trim();
    if (enteredCode !== SECRET_DELETE_CODE) {
      dom.deleteErrorMsg.textContent = '❌ ভুল সিক্রেট কোড! ডিলিট করা সম্ভব নয়।';
      dom.secretCodeInput.select();
      return;
    }

    const noteId = state.pendingDeleteNoteId;
    if (!noteId) return;

    Object.keys(state.notesCache).forEach(pid => {
      const bucket = state.notesCache[pid];
      const beforeLen = bucket.notes.length;
      bucket.notes = bucket.notes.filter(n => n.id !== noteId);
      if (bucket.notes.length < beforeLen) {
        bucket.totalCount = Math.max(0, (bucket.totalCount || 1) - 1);
      }
    });

    if (state.globalSearchResults) {
      state.globalSearchResults = state.globalSearchResults.filter(n => n.id !== noteId);
    }

    enqueueSync({
      type: 'deleteNote',
      noteId: noteId,
      secretCode: SECRET_DELETE_CODE
    });

    saveToLocalStorage();
    renderNotes();
    closeModal('deleteModal');
    showToast('🗑️ কার্ডটি সফলভাবে ডিলিট করা হয়েছে');
    syncWithServer(false);
  }

  function closeModal(modalId) {
    document.getElementById(modalId)?.classList.add('hidden');
  }

  // =========================================================
  // ৭. কার্ড রেন্ডারিং, হাইপারলিংক ও Load More
  // =========================================================
  function renderNotes() {
    dom.notesGrid.innerHTML = '';

    if (state.globalSearchQuery) {
      const matches = state.globalSearchResults || [];
      dom.noteCountBadge.textContent = `সার্চ ফলাফল: ${toBengaliDigits(matches.length)}টি`;
      dom.loadMoreWrap.classList.add('hidden');

      if (matches.length === 0) {
        dom.emptyStateBox.classList.remove('hidden');
        dom.emptyStateBox.innerHTML = `<p>🔍 "${escapeHtml(state.globalSearchQuery)}" নামে কোনো পেইজে নোট পাওয়া যায়নি।</p>`;
        return;
      }
      dom.emptyStateBox.classList.add('hidden');
      matches.forEach(note => {
        dom.notesGrid.appendChild(buildNoteCardElement(note, true));
      });
      return;
    }

    const bucket = ensurePageBucket(state.activePageId);
    let list = bucket.notes || [];

    if (state.pageSearchQuery) {
      list = list.filter(n =>
        (n.title || '').toLowerCase().includes(state.pageSearchQuery) ||
        (n.content || '').toLowerCase().includes(state.pageSearchQuery)
      );
      dom.noteCountBadge.textContent = `পাওয়া গেছে: ${toBengaliDigits(list.length)}টি`;
    } else {
      const total = Math.max(bucket.totalCount || 0, list.length);
      dom.noteCountBadge.textContent = `${toBengaliDigits(total)}টি নোট`;
    }

    if (list.length === 0) {
      dom.emptyStateBox.classList.remove('hidden');
      dom.emptyStateBox.innerHTML = state.pageSearchQuery
        ? `<p>🔎 এই পেইজে "${escapeHtml(state.pageSearchQuery)}" দিয়ে কোনো নোট পাওয়া যায়নি।</p>`
        : `<p>📭 এই পেইজে এখনো কোনো নোট সেইভ করা নেই। নিচের <strong>"+ নতুন কার্ড"</strong> বাটনে চাপ দিয়ে নোট লিখুন!</p>`;
      dom.loadMoreWrap.classList.add('hidden');
      return;
    }

    dom.emptyStateBox.classList.add('hidden');
    list.forEach(note => {
      dom.notesGrid.appendChild(buildNoteCardElement(note, false));
    });

    const hasMoreNotes = !state.pageSearchQuery && (bucket.hasMore || bucket.notes.length < (bucket.totalCount || 0));
    dom.loadMoreWrap.classList.toggle('hidden', !hasMoreNotes);
  }

  function getCardColorIndex(noteId) {
    const str = String(noteId || '');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash % 8;
  }

  function buildNoteCardElement(note, showPageBadge) {
    const card = document.createElement('article');
    const toneIdx = getCardColorIndex(note.id);
    card.className = `note-card card-tone-${toneIdx}`;
    card.dataset.id = note.id;

    const pageObj = state.pages.find(p => p.id === note.pageId);
    const pageTagHtml = showPageBadge
      ? `<span class="page-origin-tag">${escapeHtml(pageObj ? pageObj.name : 'পেইজ')}</span>`
      : '';

    const syncIndicator = note.pendingSync ? ' • ⏳ লোকাল' : '';

    card.innerHTML = `
      <div>
        <div class="note-card-header">
          <h3 class="note-card-title">${escapeHtml(note.title)}</h3>
          ${pageTagHtml}
        </div>
        <div class="note-card-body">${linkifySafeHtml(note.content)}</div>
      </div>
      <div class="note-card-footer">
        <span class="note-meta-time">${escapeHtml(note.updatedAt || note.createdAt || '')}${syncIndicator}</span>
        <div class="card-actions">
          <button type="button" class="card-btn view-btn" title="বিস্তারিত দেখুন">👁 ভিউ</button>
          <button type="button" class="card-btn copy-btn" title="নোট কপি করুন">📋 কপি</button>
          <button type="button" class="card-btn edit-btn" title="এডিট করুন">✎ এডিট</button>
          <button type="button" class="card-btn delete delete-btn" title="ডিলিট করুন">🗑 ডিলিট</button>
        </div>
      </div>
    `;

    card.querySelector('.view-btn').addEventListener('click', () => openViewModal(note));
    card.querySelector('.copy-btn').addEventListener('click', () => copyTextToClipboard(note.content));
    card.querySelector('.edit-btn').addEventListener('click', () => openEditModal(note));
    card.querySelector('.delete-btn').addEventListener('click', () => openDeleteModal(note));

    return card;
  }

  async function handleLoadMore() {
    if (!navigator.onLine) {
      showToast('পুরনো নোট লোড করতে ইন্টারনেট সংযোগ প্রয়োজন।');
      return;
    }

    const bucket = ensurePageBucket(state.activePageId);
    const currentOffset = bucket.notes.length;

    dom.loadMoreBtn.disabled = true;
    dom.loadMoreBtn.textContent = 'লোড ও সিংক হচ্ছে...';

    try {
      const res = await callApi({
        action: 'loadPage',
        password: state.password,
        pageId: state.activePageId,
        offset: currentOffset,
        limit: PAGE_SIZE
      });

      if (res.status === 'success') {
        const incoming = res.notes || [];
        const existingIds = new Set(bucket.notes.map(n => n.id));
        incoming.forEach(n => {
          if (!existingIds.has(n.id)) {
            bucket.notes.push(n);
          }
        });
        bucket.totalCount = res.totalCount || bucket.notes.length;
        bucket.hasMore = Boolean(res.hasMore);

        saveToLocalStorage();
        renderNotes();
        showToast(`আরো ${toBengaliDigits(incoming.length)}টি পুরনো নোট লোড ও সিংক হয়েছে`);
      }
    } catch (e) {
      showToast('লোড করতে সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      dom.loadMoreBtn.disabled = false;
      dom.loadMoreBtn.textContent = 'আরো ১০টি পুরনো নোট দেখুন (Load More)';
    }
  }

  // =========================================================
  // ৮. সার্বজনীন সার্চ ও স্মার্ট সিংক ইঞ্জিন
  // =========================================================
  function runLocalGlobalSearch(q) {
    const results = [];
    const seen = new Set();
    Object.keys(state.notesCache).forEach(pid => {
      const notes = state.notesCache[pid].notes || [];
      notes.forEach(n => {
        if (!seen.has(n.id)) {
          const hay = ((n.title || '') + ' ' + (n.content || '')).toLowerCase();
          if (hay.includes(q)) {
            seen.add(n.id);
            results.push(n);
          }
        }
      });
    });
    state.globalSearchResults = results;
    renderNotes();
  }

  async function runServerGlobalSearch(rawQuery) {
    if (!navigator.onLine || !state.globalSearchQuery) return;
    try {
      const res = await callApi({
        action: 'globalSearch',
        password: state.password,
        query: rawQuery
      });
      if (res.status === 'success' && state.globalSearchQuery === rawQuery.toLowerCase()) {
        const map = new Map();
        (state.globalSearchResults || []).forEach(n => map.set(n.id, n));
        (res.notes || []).forEach(n => map.set(n.id, n));
        state.globalSearchResults = Array.from(map.values());
        renderNotes();
      }
    } catch (e) {}
  }

  function enqueueSync(job) {
    if (job.type === 'saveNote') {
      state.syncQueue = state.syncQueue.filter(
        item => !(item.type === 'saveNote' && item.note.id === job.note.id)
      );
    }
    state.syncQueue.push(job);
    updateSyncBadge('pending', `● পেন্ডিং (${toBengaliDigits(state.syncQueue.length)})`);
  }

  async function syncWithServer(isManual) {
    if (state.isSyncing) return;
    if (!navigator.onLine) {
      updateSyncBadge('offline', '● অফলাইন (লোকালে সেভ)');
      if (isManual) showToast('আপনি এখন অফলাইনে আছেন। অনলাইনে এলেই সিংক হবে।');
      return;
    }

    state.isSyncing = true;
    setSpinning(true);

    try {
      while (state.syncQueue.length > 0) {
        const job = state.syncQueue[0];

        if (job.type === 'saveNote') {
          const res = await callApi({
            action: 'saveNote',
            password: state.password,
            note: job.note
          });
          if (res.status !== 'success') throw new Error(res.message);
          markNoteAsSynced(job.note.id);
        } else if (job.type === 'deleteNote') {
          const res = await callApi({
            action: 'deleteNote',
            password: state.password,
            noteId: job.noteId,
            secretCode: job.secretCode
          });
          if (res.status !== 'success') throw new Error(res.message);
        } else if (job.type === 'savePages') {
          const res = await callApi({
            action: 'savePages',
            password: state.password,
            pages: job.pages,
            deletePageId: job.deletePageId || null,
            secretCode: job.secretCode || null
          });
          if (res.status !== 'success') throw new Error(res.message);
        }

        state.syncQueue.shift();
        saveToLocalStorage();
      }

      const res = await callApi({
        action: 'init',
        password: state.password,
        pageId: state.activePageId,
        offset: 0,
        limit: PAGE_SIZE
      });

      if (res.status === 'success') {
        if (res.pages && res.pages.length > 0) {
          state.pages = res.pages;
        }
        mergeServerNotesIntoPage(state.activePageId, res.notes || [], res.totalCount || 0, false);
        saveToLocalStorage();
        renderPageTabs();
        renderNotes();
        updateSyncBadge('synced', '● সিংকড');
        if (isManual) showToast('✅ গুগল শিটের সাথে সিংক সম্পন্ন হয়েছে!');
      }
    } catch (err) {
      updateSyncBadge('pending', '● সিংক অপেক্ষমাণ');
      if (isManual) showToast('⚠️ সিংক ব্যর্থ হয়েছে, পরে আবার চেষ্টা করুন।');
    } finally {
      state.isSyncing = false;
      setSpinning(false);
    }
  }

  function mergeServerNotesIntoPage(pageId, serverNotes, totalCount, resetOlder) {
    const bucket = ensurePageBucket(pageId);
    const serverMap = new Map(serverNotes.map(n => [n.id, n]));

    if (resetOlder) {
      const pendingLocal = bucket.notes.filter(n => n.pendingSync && !serverMap.has(n.id));
      bucket.notes = [...pendingLocal, ...serverNotes];
    } else {
      const olderLoaded = bucket.notes.slice(PAGE_SIZE).filter(n => !serverMap.has(n.id));
      const pendingTop = bucket.notes.slice(0, PAGE_SIZE).filter(n => n.pendingSync && !serverMap.has(n.id));
      bucket.notes = [...pendingTop, ...serverNotes, ...olderLoaded];
    }

    bucket.totalCount = Math.max(totalCount, bucket.notes.length);
    bucket.hasMore = bucket.notes.length < bucket.totalCount;
  }

  function markNoteAsSynced(noteId) {
    Object.keys(state.notesCache).forEach(pid => {
      const found = (state.notesCache[pid].notes || []).find(n => n.id === noteId);
      if (found) found.pendingSync = false;
    });
  }

  function ensurePageBucket(pageId) {
    if (!state.notesCache[pageId]) {
      state.notesCache[pageId] = { notes: [], totalCount: 0, hasMore: false };
    }
    return state.notesCache[pageId];
  }

  // =========================================================
  // ৯. LocalStorage ও ইউটিলিটি ফাংশন
  // =========================================================
  function saveToLocalStorage() {
    try {
      localStorage.setItem(LS_KEYS.PAGES, JSON.stringify(state.pages));
      localStorage.setItem(LS_KEYS.ACTIVE_PAGE, state.activePageId);
      localStorage.setItem(LS_KEYS.NOTES_BY_PAGE, JSON.stringify(state.notesCache));
      localStorage.setItem(LS_KEYS.SYNC_QUEUE, JSON.stringify(state.syncQueue));
    } catch (e) {}
  }

  function loadFromLocalStorage() {
    try {
      const pages = JSON.parse(localStorage.getItem(LS_KEYS.PAGES) || 'null');
      if (Array.isArray(pages) && pages.length > 0) state.pages = pages;

      const active = localStorage.getItem(LS_KEYS.ACTIVE_PAGE);
      if (active) state.activePageId = active;

      const cache = JSON.parse(localStorage.getItem(LS_KEYS.NOTES_BY_PAGE) || 'null');
      if (cache && typeof cache === 'object') state.notesCache = cache;

      const queue = JSON.parse(localStorage.getItem(LS_KEYS.SYNC_QUEUE) || 'null');
      if (Array.isArray(queue)) state.syncQueue = queue;

      if (state.syncQueue.length > 0) {
        updateSyncBadge('pending', `● পেন্ডিং (${toBengaliDigits(state.syncQueue.length)})`);
      }
    } catch (e) {}
  }

  async function callApi(payload) {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    });
    return await response.json();
  }

  function updateSyncBadge(statusClass, text) {
    dom.syncStatusBadge.className = `sync-badge ${statusClass}`;
    dom.syncStatusBadge.textContent = text;
  }

  function setSpinning(active) {
    dom.syncSpinner.classList.toggle('spinning', active);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function linkifySafeHtml(rawText) {
    const escaped = escapeHtml(rawText);
    const urlRegex = /(https?:\/\/[^\s<]+)/g;
    return escaped.replace(urlRegex, (url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="note-link">${url}</a>`;
    });
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('📋 ক্লিপবোর্ডে কপি হয়েছে!');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('📋 কপি হয়েছে!');
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 2800);
  }
})();
