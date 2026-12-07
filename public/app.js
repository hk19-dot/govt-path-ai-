const API = '';

const state = {
  user: null,
  token: localStorage.getItem('govtpath_token') || null,
  categories: [],
  exams: [],
  myExams: [],
  progress: { totalAttempts: 0, correctAttempts: 0, accuracy: 0, completedTopics: 0, myExamCount: 0 },
  filters: { q: '', category: 'All categories', region: 'All regions' },
  showCustomForm: false,
  dashboardTab: 'my-exams',
  activePracticeExamId: null,
  practiceQuestions: [],
  practiceResults: {},
  diagAnswers: {},
  diagTaking: false,
  mockState: { active: false, questions: [], currentIdx: 0, answers: {}, marked: {}, secondsLeft: 300, totalSec: 300, timerId: null, scorecard: null }
};

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  const dot = document.getElementById('toast-dot');
  const text = document.getElementById('toast-msg');
  dot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${isError ? 'bg-rose-400' : 'bg-emerald-400'}`;
  text.textContent = msg;
  el.classList.remove('hidden');
  el.classList.add('flex');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.classList.add('hidden');
    el.classList.remove('flex');
  }, 3000);
}

async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(`${API}${url}`, { ...options, headers });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch {}
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}: ${text.slice(0, 100) || 'Request failed'}`);
  return data;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderNav() {
  const nav = document.getElementById('top-nav');
  if (state.user) {
    const dashLink = state.user.role === 'admin' ? '#/admin' : '#/dashboard';
    const dashLabel = state.user.role === 'admin' ? 'Admin Console' : 'My Dashboard';
    nav.innerHTML = `
      <a href="#/exams" class="text-sm font-medium text-slate-600 hover:text-indigo-600 px-3 py-2 rounded-lg">Explore exams</a>
      <a href="${dashLink}" class="inline-flex items-center gap-1.5 text-sm font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3.5 py-2 rounded-lg">${dashLabel}</a>
      <span class="hidden sm:inline text-xs font-medium text-slate-500 px-2">${escapeHtml(state.user.name)}</span>
      <button id="logout-btn" class="text-sm font-medium text-slate-600 hover:text-rose-600 px-3 py-2 rounded-lg border border-slate-200">Log out</button>
    `;
    document.getElementById('logout-btn').onclick = () => {
      state.token = null;
      state.user = null;
      state.myExams = [];
      localStorage.removeItem('govtpath_token');
      showToast('Logged out successfully');
      renderNav();
      navigate('#/');
    };
  } else {
    nav.innerHTML = `
      <a href="#/exams" class="text-sm font-medium text-slate-600 hover:text-indigo-600 px-2.5 py-2 rounded-lg">Explore exams</a>
      <a href="#/login?tab=admin" class="inline-flex items-center gap-1.5 text-sm font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-full">
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        Admin Portal
      </a>
      <a href="#/login" class="text-sm font-medium text-slate-700 hover:text-indigo-600 px-3 py-2 rounded-lg">Log in</a>
      <a href="#/register" class="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm">Start preparing</a>
    `;
  }
}

function navigate(hash) {
  window.location.hash = hash;
}

async function initAuth() {
  if (!state.token) return;
  try {
    const data = await apiFetch('/api/auth/me');
    state.user = data.user;
    if (state.user.role === 'student') {
      await loadStudentData();
    }
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem('govtpath_token');
  }
}

async function loadStudentData() {
  if (!state.token) return;
  const [myRes, progRes] = await Promise.all([apiFetch('/api/my-exams'), apiFetch('/api/progress')]);
  state.myExams = myRes.myExams || [];
  state.progress = progRes;
}

async function loadCategories() {
  const data = await apiFetch('/api/categories');
  state.categories = data.categories || [];
}

async function renderHome() {
  if (state.categories.length === 0) await loadCategories();
  const root = document.getElementById('app-root');
  const popular = [
    { name: 'JEE Main', slug: 'jee-main' },
    { name: 'NEET UG', slug: 'neet-ug' },
    { name: 'UPSC Civil Services Exam', slug: 'upsc-civil-services-exam' },
    { name: 'SSC CGL', slug: 'ssc-cgl' },
    { name: 'IBPS PO', slug: 'ibps-po' },
    { name: 'RRB NTPC', slug: 'rrb-ntpc' },
    { name: 'GATE', slug: 'gate' },
    { name: 'CAT', slug: 'cat' }
  ];

  root.innerHTML = `
    <section class="bg-white border-b border-slate-200">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 mb-5">
          Centralized Competitive Exam Platform
        </span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
          Every Exam. One Platform.<br class="hidden sm:inline" /> Your Personalized Path to Success.
        </h1>
        <p class="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
          Discover competitive examinations, build your personalized study roadmap, practice daily, and track your progress with AI-powered preparation.
        </p>

        <form id="hero-search-form" class="mt-8 max-w-2xl mx-auto flex flex-col sm:flex-row gap-2.5">
          <input id="hero-search-input" type="text" placeholder="Search JEE, SSC CGL, IBPS PO, UPSC..." class="flex-1 px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm" />
          <button type="submit" class="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shrink-0">Search</button>
        </form>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href="#/exams" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm">Explore exams</a>
          <a href="${state.user ? '#/dashboard' : '#/register'}" class="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm border border-slate-300">Start preparing</a>
        </div>
      </div>
    </section>

    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-bold text-slate-900">Browse by Category</h2>
        <a href="#/exams" class="text-sm font-semibold text-indigo-600 hover:text-indigo-700">View all 141 exams →</a>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        ${state.categories
          .map(
            (c) => `
          <button data-cat="${escapeHtml(c.name)}" class="cat-card card-hover text-left bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <div class="font-semibold text-slate-900 text-sm">${escapeHtml(c.name)}</div>
              <div class="text-xs text-slate-500 mt-1">${c.exam_count} exams</div>
            </div>
            <span class="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs font-bold shrink-0">${c.exam_count}</span>
          </button>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
      <h2 class="text-xl font-bold text-slate-900 mb-4">Popular Examinations</h2>
      <div class="flex flex-wrap gap-2.5">
        ${popular
          .map(
            (p) => `
          <a href="#/exams/${p.slug}" class="px-4 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-medium border border-indigo-100 transition">
            ${escapeHtml(p.name)}
          </a>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-4">01</div>
          <h3 class="font-bold text-slate-900 text-base">Rule-based study roadmap</h3>
          <p class="mt-2 text-sm text-slate-600 leading-relaxed">Topics are split across weeks from your exam syllabus, daily hours and level. Demo logic – not a live AI model.</p>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-4">02</div>
          <h3 class="font-bold text-slate-900 text-base">Daily practice</h3>
          <p class="mt-2 text-sm text-slate-600 leading-relaxed">Pick your exam and answer questions with instant explanations.</p>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-4">03</div>
          <h3 class="font-bold text-slate-900 text-base">Progress tracking</h3>
          <p class="mt-2 text-sm text-slate-600 leading-relaxed">Your topic completion and accuracy update everywhere, and persist after refresh.</p>
        </div>
      </div>
    </section>
  `;

  document.getElementById('hero-search-form').onsubmit = (e) => {
    e.preventDefault();
    const q = document.getElementById('hero-search-input').value.trim();
    state.filters.q = q;
    state.filters.category = 'All categories';
    state.filters.region = 'All regions';
    navigate(`#/exams${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  };

  document.querySelectorAll('.add-exam-btn').forEach((btn) => {
    btn.onclick = async () => {
      if (!state.user) {
        showToast('Please log in as a student to add exams', true);
        navigate('#/login');
        return;
      }
      const examId = Number(btn.getAttribute('data-add-id'));
      const name = btn.getAttribute('data-add-name');
      btn.disabled = true;
      btn.textContent = 'Adding...';
      try {
        await apiFetch('/api/my-exams', { method: 'POST', body: JSON.stringify({ examId }) });
        if (!state.myExams.some((m) => m.id === examId)) {
          state.myExams.push({ id: examId, name });
        }
        btn.className = 'add-exam-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
        btn.textContent = '✓ Added';
        showToast(`${name} added to My Exams`);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '+ Add';
        showToast(err.message, true);
      }
    };
  });
}

async function renderExams(queryStr = '') {
  if (state.categories.length === 0) await loadCategories();
  const params = new URLSearchParams(queryStr);
  if (params.has('q')) state.filters.q = params.get('q') || '';
  if (params.has('category')) state.filters.category = params.get('category') || 'All categories';

  const apiParams = new URLSearchParams();
  if (state.filters.q) apiParams.set('q', state.filters.q);
  if (state.filters.category && state.filters.category !== 'All categories') apiParams.set('category', state.filters.category);
  if (state.filters.region && state.filters.region !== 'All regions') apiParams.set('region', state.filters.region);

  const data = await apiFetch(`/api/exams?${apiParams.toString()}`);
  state.exams = data.exams || [];

  const myIds = new Set(state.myExams.map((m) => m.id));
  const root = document.getElementById('app-root');

  root.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-slate-900">Explore exams</h1>
          <p class="text-sm text-slate-500 mt-1">${state.exams.length} results · catalogue data is demo and unverified</p>
        </div>
        <button id="toggle-custom-exam-btn" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm shrink-0">
          + Add custom exam
        </button>
      </div>

      <!-- Inline Add Custom Exam Form -->
      <div id="custom-exam-panel" class="${state.showCustomForm ? '' : 'hidden'} bg-white border border-indigo-200 rounded-2xl p-6 mb-6 shadow-sm">
        <h2 class="text-lg font-bold text-slate-900 mb-4">Add Custom Examination</h2>
        <form id="custom-exam-form" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Examination name *</label>
            <input name="name" required placeholder="e.g. AP Grama Sachivalayam" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select name="category" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              ${state.categories.map((c) => `<option value="${escapeHtml(c.name)}" ${c.name === 'Other Govt & Professional' ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Conducting organization *</label>
            <input name="organization" required placeholder="e.g. Govt of Andhra Pradesh" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Qualification</label>
            <input name="qualification" placeholder="e.g. Graduate" value="Graduate" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Examination level</label>
            <select name="level" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              <option>Secondary</option>
              <option>Intermediate</option>
              <option selected>Graduate</option>
              <option>Postgraduate</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Official website (optional)</label>
            <input name="official_website" placeholder="https://" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Subjects (comma-separated)</label>
            <input name="subjectsText" placeholder="e.g. Mathematics, Physics, Chemistry" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea name="description" rows="3" placeholder="Brief overview of the exam..." class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Syllabus topics (one per line)</label>
            <textarea name="topicsText" rows="3" placeholder="Indian Polity&#10;Quantitative Aptitude&#10;Current Affairs" class="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"></textarea>
          </div>
          <div class="md:col-span-2 flex items-center gap-3 pt-2">
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Add exam</button>
            <button type="button" id="cancel-custom-btn" class="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      </div>

      <!-- Search & Filter Bar -->
      <div class="bg-white border border-slate-200 rounded-2xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input id="filter-q" type="text" value="${escapeHtml(state.filters.q)}" placeholder="Search exams or organizations" class="md:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <select id="filter-category" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
          <option value="All categories">All categories</option>
          ${state.categories.map((c) => `<option value="${escapeHtml(c.name)}" ${state.filters.category === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
        </select>
        <select id="filter-region" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
          ${['All regions', 'All India', 'Andhra Pradesh', 'Telangana'].map((r) => `<option value="${r}" ${state.filters.region === r ? 'selected' : ''}>${r}</option>`).join('')}
        </select>
      </div>

      <!-- Exam Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        ${state.exams
          .map((e) => {
            const added = myIds.has(e.id);
            return `
            <div class="card-hover bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div class="flex items-start justify-between gap-2 mb-3">
                  <span class="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">${escapeHtml(e.category)}</span>
                  <span class="text-amber-600 text-[11px] font-medium shrink-0">Demo info / Unverified</span>
                </div>
                <h3 class="text-lg font-bold text-slate-900">${escapeHtml(e.name)}</h3>
                <p class="text-xs text-slate-500 mt-1">${escapeHtml(e.organization)} · ${escapeHtml(e.level)} · ${escapeHtml(e.region)}</p>
                <p class="text-sm text-slate-600 mt-3 line-clamp-2">${escapeHtml(e.description)}</p>
              </div>
              <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <a href="#/exams/${e.slug}" class="text-sm font-semibold text-indigo-600 hover:text-indigo-700">View details</a>
                <button data-add-id="${e.id}" data-add-name="${escapeHtml(e.name)}" class="add-exam-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              added ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }">
                  ${added ? '✓ Added' : '+ Add'}
                </button>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>
    </div>
  `;

  document.getElementById('toggle-custom-exam-btn').onclick = () => {
    state.showCustomForm = !state.showCustomForm;
    renderExams();
  };
  document.getElementById('cancel-custom-btn').onclick = () => {
    state.showCustomForm = false;
    renderExams();
  };

  document.getElementById('custom-exam-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = Object.fromEntries(fd.entries());
    try {
      const created = await apiFetch('/api/exams', { method: 'POST', body: JSON.stringify(payload) });
      state.showCustomForm = false;
      await loadCategories();
      showToast(`${created.exam.name} added to catalogue`);
      renderExams();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  let searchTimer;
  document.getElementById('filter-q').oninput = (ev) => {
    state.filters.q = ev.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderExams(), 220);
  };
  document.getElementById('filter-category').onchange = (ev) => {
    state.filters.category = ev.target.value;
    renderExams();
  };
  document.getElementById('filter-region').onchange = (ev) => {
    state.filters.region = ev.target.value;
    renderExams();
  };

  document.querySelectorAll('.add-exam-btn').forEach((btn) => {
    btn.onclick = async () => {
      if (!state.user) {
        showToast('Please log in as a student to add exams', true);
        navigate('#/login');
        return;
      }
      const examId = Number(btn.getAttribute('data-add-id'));
      const name = btn.getAttribute('data-add-name');
      try {
        await apiFetch('/api/my-exams', { method: 'POST', body: JSON.stringify({ examId }) });
        await loadStudentData();
        showToast(`${name} added to My Exams`);
        renderExams();
      } catch (err) {
        showToast(err.message, true);
      }
    };
  });
}

async function renderExamDetail(slug) {
  const root = document.getElementById('app-root');
  try {
    const { exam, relatedExams } = await apiFetch(`/api/exams/${slug}`);
    const added = state.myExams.some((m) => m.id === exam.id);

    root.innerHTML = `
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <a href="#/exams" class="text-sm font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 mb-5">← Back to Explore exams</a>

        <div class="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <span class="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 mb-3">${escapeHtml(exam.category)}</span>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900">${escapeHtml(exam.name)}</h1>
              <p class="text-sm text-slate-500 mt-1.5">${escapeHtml(exam.organization)} · ${escapeHtml(exam.region)} · Qualification: ${escapeHtml(exam.qualification)}</p>
            </div>
            <button id="detail-add-btn" class="px-5 py-2.5 rounded-xl font-semibold text-sm shrink-0 ${
              added ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
            }">
              ${added ? '✓ Added to My Exams' : 'Add to My Exams'}
            </button>
          </div>

          <div class="mt-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm">
            Demo content – not officially verified. Check the official notification for eligibility, pattern and dates.
          </div>

          <p class="mt-5 text-slate-700 text-sm sm:text-base leading-relaxed">${escapeHtml(exam.description)}</p>

          <h2 class="text-lg font-bold text-slate-900 mt-8 mb-4">Subjects &amp; syllabus (illustrative)</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${(exam.subjects || [])
              .map(
                (s) => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h3 class="font-bold text-slate-900 text-sm mb-2.5">${escapeHtml(s.name)}</h3>
                <ul class="space-y-1.5 text-xs text-slate-600">
                  ${(s.topics || []).map((t) => `<li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>${escapeHtml(t)}</li>`).join('')}
                </ul>
              </div>
            `
              )
              .join('')}
          </div>

          ${
            relatedExams.length > 0
              ? `
            <h2 class="text-lg font-bold text-slate-900 mt-8 mb-3">Related exams</h2>
            <div class="flex flex-wrap gap-2">
              ${relatedExams
                .map(
                  (r) => `<a href="#/exams/${r.slug}" class="px-3.5 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold">${escapeHtml(r.name)}</a>`
                )
                .join('')}
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;

    document.getElementById('detail-add-btn').onclick = async () => {
      if (!state.user) {
        showToast('Please log in to add exams', true);
        navigate('#/login');
        return;
      }
      await apiFetch('/api/my-exams', { method: 'POST', body: JSON.stringify({ examId: exam.id }) });
      await loadStudentData();
      showToast(`${exam.name} added to My Exams`);
      renderExamDetail(slug);
    };
  } catch {
    root.innerHTML = `<div class="max-w-3xl mx-auto p-10 text-center"><h2 class="text-xl font-bold">Exam not found</h2><a href="#/exams" class="text-indigo-600 mt-3 inline-block">Back to catalogue</a></div>`;
  }
}

function renderAuth(mode = 'login', queryStr = '') {
  const params = new URLSearchParams(queryStr);
  const activeTab = mode === 'register' ? 'register' : params.get('tab') === 'admin' ? 'admin' : 'student';
  const root = document.getElementById('app-root');

  root.innerHTML = `
    <div class="max-w-md mx-auto px-4 py-12">
      <div class="text-center mb-6">
        <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        </div>
        <h1 class="text-2xl font-extrabold text-slate-900">GovtPath AI Portal</h1>
        <p class="text-sm text-slate-500 mt-1">Unified portal for students, aspirants, and administrators</p>
      </div>

      <div class="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        ${
          activeTab !== 'register'
            ? `
          <div class="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-6">
            <a href="#/login" class="text-center py-2 rounded-lg text-xs font-semibold ${activeTab === 'student' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}">Student Login</a>
            <a href="#/login?tab=admin" class="text-center py-2 rounded-lg text-xs font-semibold ${activeTab === 'admin' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}">Admin Portal</a>
          </div>
        `
            : ''
        }

        ${
          activeTab === 'admin'
            ? `
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-bold text-slate-900">Administrator Sign In</h2>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Restricted</span>
          </div>
          <form id="auth-form" class="space-y-4">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Admin Email Address</label>
              <input name="email" type="email" required value="admin@govtpath.ai" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Admin Password</label>
              <input name="password" type="password" required placeholder="Enter password (demo: admin123)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm">Sign In as Administrator →</button>
          </form>
          <p class="mt-4 text-xs text-slate-500">Admin access is restricted to authorized administrative personnel. Public registration is disabled. (Demo: <code class="text-indigo-600">admin@govtpath.ai</code> / <code class="text-indigo-600">admin123</code>)</p>
        `
            : activeTab === 'student'
            ? `
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-bold text-slate-900">Student &amp; Aspirant Sign In</h2>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">Student Portal</span>
          </div>
          <form id="auth-form" class="space-y-4">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Email Address</label>
              <input name="email" type="email" required value="aspirant@gmail.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Password</label>
              <input name="password" type="password" required placeholder="At least 6 characters (demo: student123)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm">Log In to Student Dashboard →</button>
          </form>
          <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <a href="#/register" class="font-semibold text-indigo-600 hover:text-indigo-700">New here? Create account</a>
            <span class="text-slate-400">Demo: aspirant@gmail.com / student123</span>
          </div>
        `
            : `
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-bold text-slate-900">Create Student Account</h2>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">Student Portal</span>
          </div>
          <form id="auth-form" class="space-y-4">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Full Name</label>
              <input name="name" required placeholder="e.g. Rahul Sharma" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Email Address</label>
              <input name="email" type="email" required placeholder="aspirant@gmail.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">Password</label>
              <input name="password" type="password" required minlength="6" placeholder="At least 6 characters" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm">Register &amp; Begin Journey →</button>
          </form>
          <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <a href="#/login" class="font-semibold text-indigo-600 hover:text-indigo-700">Already registered? Log in here</a>
            <span class="text-slate-400">Demo Auth</span>
          </div>
        `
        }
      </div>
    </div>
  `;

  document.getElementById('auth-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const payload = Object.fromEntries(fd.entries());
    try {
      const endpoint = activeTab === 'register' ? '/api/auth/register' : '/api/auth/login';
      if (activeTab === 'admin') payload.portal = 'admin';
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem('govtpath_token', data.token);
      if (state.user.role === 'student') await loadStudentData();
      renderNav();
      showToast(`Welcome, ${state.user.name}`);
      navigate(state.user.role === 'admin' ? '#/admin' : '#/dashboard');
    } catch (err) {
      showToast(err.message, true);
    }
  };
}

async function renderDashboard() {
  if (!state.user) {
    navigate('#/login');
    return;
  }
  await loadStudentData();
  const root = document.getElementById('app-root');

  const selectedExam = state.myExams.find((e) => e.id === state.activePracticeExamId) || state.myExams[0] || null;
  if (selectedExam) state.activePracticeExamId = selectedExam.id;

  root.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Student Dashboard</h1>
          <p class="text-sm text-slate-500">Welcome back, ${escapeHtml(state.user.name)} · Track your exams, roadmap &amp; daily practice</p>
        </div>
        <a href="#/exams" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold self-start">+ Add Exam</a>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <div class="text-xs font-medium text-slate-500">My Exams</div>
          <div class="text-2xl font-extrabold text-slate-900 mt-1">${state.progress.myExamCount}</div>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <div class="text-xs font-medium text-slate-500">Completed Topics</div>
          <div class="text-2xl font-extrabold text-indigo-600 mt-1">${state.progress.completedTopics}</div>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <div class="text-xs font-medium text-slate-500">Practice Accuracy</div>
          <div class="text-2xl font-extrabold text-emerald-600 mt-1">${state.progress.accuracy}%</div>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <div class="text-xs font-medium text-slate-500">Questions Attempted</div>
          <div class="text-2xl font-extrabold text-slate-900 mt-1">${state.progress.totalAttempts}</div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 mb-6">
        <button data-tab="my-exams" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'my-exams' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">My Exams</button>
        <button data-tab="diagnostic" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'diagnostic' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Diagnostic &amp; Weak Areas</button>
        <button data-tab="roadmap" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'roadmap' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Study Roadmap</button>
        <button data-tab="practice" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'practice' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Daily Practice</button>
        <button data-tab="mock" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'mock' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Timed Mock Test</button>
      </div>

      <div id="dash-content"></div>
    </div>
  `;

  document.querySelectorAll('.dash-tab').forEach((b) => {
    b.onclick = () => {
      if (state.mockState.timerId) {
        clearInterval(state.mockState.timerId);
        state.mockState.timerId = null;
      }
      state.dashboardTab = b.getAttribute('data-tab');
      renderDashboard();
    };
  });

  const content = document.getElementById('dash-content');

  if (state.myExams.length === 0) {
    content.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-10 text-center">
        <h3 class="text-lg font-bold text-slate-900">No exams added yet</h3>
        <p class="text-sm text-slate-500 mt-1">Explore the 141-exam catalogue and add an exam to generate your study roadmap and start practicing.</p>
        <a href="#/exams" class="mt-4 inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Explore exams</a>
      </div>
    `;
    return;
  }

  if (state.dashboardTab === 'my-exams') {
    content.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${state.myExams
          .map(
            (e) => `
          <div class="bg-white border border-slate-200 rounded-2xl p-5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">${escapeHtml(e.category)}</span>
                <h3 class="text-lg font-bold text-slate-900 mt-2">${escapeHtml(e.name)}</h3>
                <p class="text-xs text-slate-500">${escapeHtml(e.organization)} · ${e.completedCount}/${e.totalTopics} topics completed</p>
              </div>
              <span class="text-sm font-bold text-indigo-600">${e.progressPct}%</span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
              <div class="h-full bg-indigo-600 rounded-full" style="width: ${e.progressPct}%"></div>
            </div>
            <div class="mt-4 flex flex-wrap items-center gap-2">
              <button data-go-roadmap="${e.id}" class="px-3.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold">Study Roadmap</button>
              <button data-go-practice="${e.id}" class="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Practice Now</button>
              <a href="#/exams/${e.slug}" class="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold">Syllabus</a>
              <button data-remove-exam="${e.id}" class="ml-auto text-xs text-rose-600 hover:underline">Remove</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    document.querySelectorAll('[data-go-roadmap]').forEach((b) => {
      b.onclick = () => {
        state.activePracticeExamId = Number(b.getAttribute('data-go-roadmap'));
        state.dashboardTab = 'roadmap';
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-go-practice]').forEach((b) => {
      b.onclick = () => {
        state.activePracticeExamId = Number(b.getAttribute('data-go-practice'));
        state.dashboardTab = 'practice';
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-remove-exam]').forEach((b) => {
      b.onclick = async () => {
        await apiFetch(`/api/my-exams/${b.getAttribute('data-remove-exam')}`, { method: 'DELETE' });
        showToast('Exam removed from My Exams');
        renderDashboard();
      };
    });
  } else if (state.dashboardTab === 'roadmap') {
    const completedSet = new Set(selectedExam.completedTopics || []);
    content.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-6 mb-6">
        <h2 class="text-lg font-bold text-slate-900 mb-3">Rule-Based Study Roadmap Generator</h2>
        <form id="roadmap-form" class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Exam</label>
            <select id="rm-exam" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              ${state.myExams.map((e) => `<option value="${e.id}" ${e.id === selectedExam.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Daily Study Hours</label>
            <input id="rm-hours" type="number" min="1" max="14" value="${selectedExam.roadmap ? selectedExam.roadmap.daily_hours : 4}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Preparation Level</label>
            <select id="rm-level" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              ${['Beginner', 'Intermediate', 'Advanced'].map((l) => `<option ${selectedExam.roadmap && selectedExam.roadmap.level === l ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Generate Roadmap</button>
        </form>
      </div>

      ${
        selectedExam.roadmap && selectedExam.roadmap.weeks.length > 0
          ? `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${selectedExam.roadmap.weeks
            .map(
              (w) => `
            <div class="bg-white border border-slate-200 rounded-2xl p-5">
              <div class="flex items-center justify-between mb-3">
                <h3 class="font-bold text-slate-900">Week ${w.week}</h3>
                <span class="text-xs font-medium text-slate-500">${w.recommendedHours} hrs/week</span>
              </div>
              <div class="space-y-2">
                ${(w.items || [])
                  .map((item) => {
                    const key = `${item.subject}::${item.topic}`;
                    const checked = completedSet.has(key);
                    return `
                    <label class="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer p-2 rounded-lg hover:bg-slate-50">
                      <input type="checkbox" class="topic-chk w-4 h-4 accent-indigo-600" data-exam="${selectedExam.id}" data-subject="${escapeHtml(item.subject)}" data-topic="${escapeHtml(item.topic)}" ${checked ? 'checked' : ''} />
                      <span class="${checked ? 'line-through text-slate-400' : ''}"><strong>${escapeHtml(item.subject)}:</strong> ${escapeHtml(item.topic)}</span>
                    </label>
                  `;
                  })
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : `<div class="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">Click "Generate Roadmap" above to split ${escapeHtml(selectedExam.name)} syllabus topics into weekly milestones.</div>`
      }
    `;

    document.getElementById('rm-exam').onchange = (ev) => {
      state.activePracticeExamId = Number(ev.target.value);
      renderDashboard();
    };

    document.getElementById('roadmap-form').onsubmit = async (ev) => {
      ev.preventDefault();
      await apiFetch('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({
          examId: Number(document.getElementById('rm-exam').value),
          dailyHours: Number(document.getElementById('rm-hours').value),
          level: document.getElementById('rm-level').value
        })
      });
      showToast('Study roadmap generated');
      renderDashboard();
    };

    document.querySelectorAll('.topic-chk').forEach((chk) => {
      chk.onchange = async () => {
        await apiFetch('/api/progress/toggle', {
          method: 'POST',
          body: JSON.stringify({
            examId: Number(chk.getAttribute('data-exam')),
            subject: chk.getAttribute('data-subject'),
            topic: chk.getAttribute('data-topic'),
            completed: chk.checked
          })
        });
        showToast('Progress updated');
        renderDashboard();
      };
    });
  } else if (state.dashboardTab === 'practice') {
    const qRes = await apiFetch(`/api/practice/${selectedExam.id}`);
    state.practiceQuestions = qRes.questions || [];

    content.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Daily Practice</h2>
          <p class="text-xs text-slate-500">Answer questions with instant explanations. Your accuracy updates in real time.</p>
        </div>
        <select id="prac-exam-sel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
          ${state.myExams.map((e) => `<option value="${e.id}" ${e.id === selectedExam.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
        </select>
      </div>

      <div class="space-y-4">
        ${state.practiceQuestions
          .map((q, idx) => {
            const res = state.practiceResults[q.id];
            return `
            <div class="bg-white border border-slate-200 rounded-2xl p-5">
              <div class="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span class="font-semibold text-indigo-600">${escapeHtml(q.subject)} · ${escapeHtml(q.topic)}</span>
                <span>${escapeHtml(q.difficulty)}</span>
              </div>
              <p class="font-semibold text-slate-900 text-sm sm:text-base mb-4">${idx + 1}. ${escapeHtml(q.question_text)}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${q.options
                  .map((opt, optIdx) => {
                    let cls = 'border-slate-200 hover:border-indigo-400 bg-white text-slate-700';
                    if (res) {
                      if (optIdx === res.correctIndex) cls = 'border-emerald-500 bg-emerald-50 text-emerald-800 font-semibold';
                      else if (optIdx === res.selectedIndex && !res.isCorrect) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                    }
                    return `<button data-qid="${q.id}" data-opt="${optIdx}" class="prac-opt text-left px-4 py-2.5 rounded-xl border text-sm transition ${cls}">${escapeHtml(opt)}</button>`;
                  })
                  .join('')}
              </div>
              ${
                res
                  ? `<div class="mt-4 p-3.5 rounded-xl text-xs sm:text-sm ${
                      res.isCorrect ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }">
                      <strong>${res.isCorrect ? 'Correct!' : 'Incorrect.'}</strong> ${escapeHtml(res.explanation)}
                    </div>`
                  : ''
              }
            </div>
          `;
          })
          .join('')}
      </div>
    `;

    document.getElementById('prac-exam-sel').onchange = (ev) => {
      state.activePracticeExamId = Number(ev.target.value);
      renderDashboard();
    };

    document.querySelectorAll('.prac-opt').forEach((btn) => {
      btn.onclick = async () => {
        const questionId = Number(btn.getAttribute('data-qid'));
        const selectedIndex = Number(btn.getAttribute('data-opt'));
        const result = await apiFetch('/api/practice/submit', {
          method: 'POST',
          body: JSON.stringify({ questionId, selectedIndex })
        });
        state.practiceResults[questionId] = { ...result, selectedIndex };
        await loadStudentData();
        renderDashboard();
      };
    });
  } else if (state.dashboardTab === 'diagnostic') {
    const diagData = await apiFetch(`/api/diagnostic/${selectedExam.id}`);
    const diagQs = diagData.questions || [];
    const diagRes = diagData.results || [];

    content.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Diagnostic Test &amp; Lagging-Subject Analyzer</h2>
          <p class="text-xs text-slate-500">Identify which subjects you are lagging in and automatically adapt your study roadmap.</p>
        </div>
        <div class="flex items-center gap-2">
          <select id="diag-exam-sel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${state.myExams.map((e) => `<option value="${e.id}" ${e.id === selectedExam.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
          </select>
          <button id="start-diag-btn" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shrink-0">
            ${diagRes.length > 0 ? 'Retake Diagnostic' : 'Start Diagnostic'}
          </button>
        </div>
      </div>

      ${
        !state.diagTaking && diagRes.length > 0
          ? `
        <div class="bg-white border border-slate-200 rounded-2xl p-6 mb-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <h3 class="font-bold text-slate-900 text-base">Subject Performance Heatmap</h3>
            <button id="adapt-rm-btn" class="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold">Adapt Roadmap to Weak Areas →</button>
          </div>
          <div class="space-y-4">
            ${diagRes
              .map((r) => {
                const barCls = r.status === 'Lagging' ? 'bg-rose-500' : r.status === 'Needs Work' ? 'bg-amber-500' : 'bg-emerald-500';
                const badgeCls = r.status === 'Lagging' ? 'bg-rose-50 text-rose-700 border-rose-200' : r.status === 'Needs Work' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                return `
                <div>
                  <div class="flex items-center justify-between text-sm mb-1.5">
                    <span class="font-semibold text-slate-800">${escapeHtml(r.subject)}</span>
                    <div class="flex items-center gap-2">
                      <span class="text-xs text-slate-500">${r.correct}/${r.total} (${r.accuracy}%)</span>
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}">${escapeHtml(r.status)}</span>
                    </div>
                  </div>
                  <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full ${barCls} rounded-full" style="width: ${Math.max(6, r.accuracy)}%"></div>
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
        </div>
      `
          : !state.diagTaking
          ? `<div class="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">Click <strong>Start Diagnostic</strong> above to test your baseline across all subjects of ${escapeHtml(selectedExam.name)}.</div>`
          : `
        <form id="diag-quiz-form" class="space-y-4">
          ${diagQs
            .map(
              (q, idx) => `
            <div class="bg-white border border-slate-200 rounded-2xl p-5">
              <div class="text-xs font-semibold text-indigo-600 mb-1.5">${escapeHtml(q.subject)} · ${escapeHtml(q.topic)}</div>
              <p class="font-semibold text-slate-900 text-sm mb-3">${idx + 1}. ${escapeHtml(q.question_text)}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${q.options
                  .map(
                    (opt, oi) => `
                  <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:border-indigo-400 cursor-pointer text-sm">
                    <input type="radio" name="dq_${q.id}" value="${oi}" class="accent-indigo-600" />
                    <span>${escapeHtml(opt)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
          <div class="flex items-center gap-3">
            <button type="submit" class="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Analyze My Weak Subjects</button>
            <button type="button" id="cancel-diag-btn" class="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      `
      }
    `;

    document.getElementById('diag-exam-sel').onchange = (ev) => {
      state.activePracticeExamId = Number(ev.target.value);
      state.diagTaking = false;
      renderDashboard();
    };
    document.getElementById('start-diag-btn').onclick = () => {
      state.diagTaking = true;
      renderDashboard();
    };
    const adaptBtn = document.getElementById('adapt-rm-btn');
    if (adaptBtn) {
      adaptBtn.onclick = async () => {
        await apiFetch('/api/roadmap/generate', {
          method: 'POST',
          body: JSON.stringify({ examId: selectedExam.id, dailyHours: 4, level: 'Intermediate' })
        });
        showToast('Roadmap adapted to prioritize lagging subjects');
        state.dashboardTab = 'roadmap';
        renderDashboard();
      };
    }
    const cancelDiag = document.getElementById('cancel-diag-btn');
    if (cancelDiag) {
      cancelDiag.onclick = () => {
        state.diagTaking = false;
        renderDashboard();
      };
    }
    const diagForm = document.getElementById('diag-quiz-form');
    if (diagForm) {
      diagForm.onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(diagForm);
        const answers = {};
        for (const [k, v] of fd.entries()) {
          if (k.startsWith('dq_')) answers[k.replace('dq_', '')] = Number(v);
        }
        await apiFetch('/api/diagnostic/submit', {
          method: 'POST',
          body: JSON.stringify({ examId: selectedExam.id, answers })
        });
        state.diagTaking = false;
        showToast('Diagnostic complete! Weak areas identified.');
        renderDashboard();
      };
    }
  } else if (state.dashboardTab === 'mock') {
    const ms = state.mockState;
    if (!ms.active && !ms.scorecard) {
      const histRes = await apiFetch(`/api/mock/history/${selectedExam.id}`);
      const history = histRes.history || [];
      content.innerHTML = `
        <div class="bg-white border border-slate-200 rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-slate-900">Timed Mock Test Simulator</h2>
            <p class="text-xs text-slate-500 mt-1">Real exam environment: countdown timer, question palette &amp; negative marking (+2.0 correct / -0.5 wrong).</p>
          </div>
          <div class="flex items-center gap-2">
            <select id="mock-exam-sel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              ${state.myExams.map((e) => `<option value="${e.id}" ${e.id === selectedExam.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
            </select>
            <button id="launch-mock-btn" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shrink-0">Start Timed Mock</button>
          </div>
        </div>
        ${
          history.length > 0
            ? `
          <div class="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 class="font-bold text-slate-900 text-sm mb-3">Recent Mock Attempts</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left">
                <thead><tr class="border-b border-slate-200 text-xs text-slate-500"><th class="py-2">Score</th><th>Correct</th><th>Wrong</th><th>Unattempted</th><th>Time</th></tr></thead>
                <tbody>
                  ${history.map((h) => `<tr class="border-b border-slate-100"><td class="py-2 font-bold text-indigo-600">${h.score} / ${h.max_score}</td><td class="text-emerald-600">${h.correct_count}</td><td class="text-rose-600">${h.wrong_count}</td><td class="text-slate-500">${h.unattempted_count}</td><td class="text-slate-600">${h.time_spent_sec}s</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : ''
        }
      `;
      document.getElementById('mock-exam-sel').onchange = (ev) => {
        state.activePracticeExamId = Number(ev.target.value);
        renderDashboard();
      };
      document.getElementById('launch-mock-btn').onclick = async () => {
        const qRes = await apiFetch(`/api/practice/${selectedExam.id}`);
        const qs = qRes.questions || [];
        if (qs.length === 0) {
          showToast('No questions available for this exam yet', true);
          return;
        }
        const totalSec = Math.max(120, qs.length * 60);
        state.mockState = { active: true, questions: qs, currentIdx: 0, answers: {}, marked: {}, secondsLeft: totalSec, totalSec, timerId: null, scorecard: null };
        renderDashboard();
      };
    } else if (ms.scorecard) {
      const sc = ms.scorecard;
      content.innerHTML = `
        <div class="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">Mock Test Scorecard</span>
              <h2 class="text-2xl font-extrabold text-slate-900 mt-2">Score: ${sc.score} / ${sc.maxScore}</h2>
            </div>
            <button id="mock-done-btn" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Back to Mock Home</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200"><div class="text-xs text-emerald-700">Correct (+2)</div><div class="text-xl font-bold text-emerald-800">${sc.correctCount}</div></div>
            <div class="p-4 rounded-xl bg-rose-50 border border-rose-200"><div class="text-xs text-rose-700">Wrong (-0.5)</div><div class="text-xl font-bold text-rose-800">${sc.wrongCount}</div></div>
            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200"><div class="text-xs text-slate-600">Unattempted</div><div class="text-xl font-bold text-slate-800">${sc.unattemptedCount}</div></div>
            <div class="p-4 rounded-xl bg-indigo-50 border border-indigo-200"><div class="text-xs text-indigo-700">Time Spent</div><div class="text-xl font-bold text-indigo-800">${sc.timeSpentSec}s</div></div>
          </div>
          <h3 class="font-bold text-slate-900 text-sm mb-3">Subject Breakdown</h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${Object.entries(sc.subjectBreakdown || {})
              .map(
                ([subj, st]) => `
              <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <div class="font-semibold text-sm text-slate-900">${escapeHtml(subj)}</div>
                <div class="text-xs text-slate-600 mt-1">Correct: ${st.correct} · Wrong: ${st.wrong} · Skipped: ${st.unattempted}</div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
      document.getElementById('mock-done-btn').onclick = () => {
        state.mockState.scorecard = null;
        renderDashboard();
      };
    } else {
      const q = ms.questions[ms.currentIdx];
      const fmtTime = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      content.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <span class="text-xs font-semibold text-indigo-600">${escapeHtml(q.subject)} · Question ${ms.currentIdx + 1} of ${ms.questions.length}</span>
              <span id="mock-timer" class="px-3 py-1 rounded-full bg-rose-50 text-rose-700 font-mono font-bold text-sm">${fmtTime(ms.secondsLeft)}</span>
            </div>
            <p class="font-semibold text-slate-900 text-base mb-4">${escapeHtml(q.question_text)}</p>
            <div class="space-y-2.5">
              ${q.options
                .map((opt, oi) => {
                  const isSel = ms.answers[q.id] === oi;
                  return `<button data-mopt="${oi}" class="mock-opt w-full text-left px-4 py-3 rounded-xl border text-sm ${isSel ? 'border-indigo-600 bg-indigo-50 text-indigo-800 font-semibold' : 'border-slate-200 hover:border-indigo-300'}">${escapeHtml(opt)}</button>`;
                })
                .join('')}
            </div>
            <div class="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <button id="mock-prev" class="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold" ${ms.currentIdx === 0 ? 'disabled' : ''}>Previous</button>
              <button id="mock-mark" class="px-4 py-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-sm font-semibold">${ms.marked[q.id] ? 'Unmark Review' : 'Mark for Review'}</button>
              <button id="mock-next" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold ml-auto">${ms.currentIdx === ms.questions.length - 1 ? 'Stay' : 'Save & Next'}</button>
            </div>
          </div>

          <div class="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <h3 class="font-bold text-slate-900 text-sm mb-3">Question Palette</h3>
              <div class="grid grid-cols-5 gap-2 mb-4">
                ${ms.questions
                  .map((item, idx) => {
                    let cls = 'bg-slate-100 text-slate-700';
                    if (ms.marked[item.id]) cls = 'bg-amber-400 text-white';
                    else if (ms.answers[item.id] !== undefined) cls = 'bg-emerald-500 text-white';
                    if (idx === ms.currentIdx) cls += ' ring-2 ring-indigo-600';
                    return `<button data-midx="${idx}" class="mock-pal h-9 rounded-lg text-xs font-bold ${cls}">${idx + 1}</button>`;
                  })
                  .join('')}
              </div>
              <div class="text-[11px] text-slate-500 space-y-1">
                <div><span class="inline-block w-2.5 h-2.5 rounded bg-emerald-500 mr-1.5"></span>Answered</div>
                <div><span class="inline-block w-2.5 h-2.5 rounded bg-amber-400 mr-1.5"></span>Marked for Review</div>
                <div><span class="inline-block w-2.5 h-2.5 rounded bg-slate-200 mr-1.5"></span>Not Visited</div>
              </div>
            </div>
            <button id="submit-mock-btn" class="mt-6 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm">Submit Mock Test</button>
          </div>
        </div>
      `;

      const submitMock = async () => {
        if (ms.timerId) {
          clearInterval(ms.timerId);
          ms.timerId = null;
        }
        const timeSpentSec = ms.totalSec - ms.secondsLeft;
        const res = await apiFetch('/api/mock/submit', {
          method: 'POST',
          body: JSON.stringify({ examId: selectedExam.id, answers: ms.answers, timeSpentSec })
        });
        ms.active = false;
        ms.scorecard = res.scorecard;
        showToast('Mock test submitted!');
        renderDashboard();
      };

      if (!ms.timerId) {
        ms.timerId = setInterval(() => {
          ms.secondsLeft -= 1;
          const el = document.getElementById('mock-timer');
          if (el) el.textContent = fmtTime(Math.max(0, ms.secondsLeft));
          if (ms.secondsLeft <= 0) submitMock();
        }, 1000);
      }

      document.querySelectorAll('.mock-opt').forEach((b) => {
        b.onclick = () => {
          ms.answers[q.id] = Number(b.getAttribute('data-mopt'));
          renderDashboard();
        };
      });
      document.querySelectorAll('.mock-pal').forEach((b) => {
        b.onclick = () => {
          ms.currentIdx = Number(b.getAttribute('data-midx'));
          renderDashboard();
        };
      });
      document.getElementById('mock-prev').onclick = () => {
        if (ms.currentIdx > 0) { ms.currentIdx -= 1; renderDashboard(); }
      };
      document.getElementById('mock-next').onclick = () => {
        if (ms.currentIdx < ms.questions.length - 1) { ms.currentIdx += 1; renderDashboard(); }
      };
      document.getElementById('mock-mark').onclick = () => {
        ms.marked[q.id] = !ms.marked[q.id];
        renderDashboard();
      };
      document.getElementById('submit-mock-btn').onclick = submitMock;
    }
  }
}

async function renderAdmin() {
  if (!state.user || state.user.role !== 'admin') {
    navigate('#/login?tab=admin');
    return;
  }
  const [{ stats, users, settings = {} }, examsData] = await Promise.all([apiFetch('/api/admin/stats'), apiFetch('/api/exams')]);
  const root = document.getElementById('app-root');
  const regEnabled = settings.allow_registration !== 'false';

  root.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Main Admin Control Center (ID #${state.user.id})</span>
          <h1 class="text-2xl font-bold text-slate-900 mt-2">Platform Management, IDs &amp; App Control</h1>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Users / IDs</div><div class="text-2xl font-extrabold mt-1">${stats.users}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Total Exams</div><div class="text-2xl font-extrabold text-indigo-600 mt-1">${stats.exams}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Custom Exams</div><div class="text-2xl font-extrabold mt-1">${stats.customExams}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Questions</div><div class="text-2xl font-extrabold mt-1">${stats.questions}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Attempts</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${stats.attempts}</div></div>
      </div>

      <!-- Create User ID & Password + Application Control -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 class="text-lg font-bold text-slate-900 mb-4">Create New ID &amp; Password</h2>
          <form id="admin-create-user-form" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input name="name" placeholder="Full Name" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <select name="role" class="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="student">Role: Student</option>
                <option value="admin">Role: Admin</option>
              </select>
            </div>
            <input name="email" type="email" placeholder="User Email / Login ID" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="password" type="password" minlength="6" placeholder="Password (min 6 characters)" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Create ID &amp; Password</button>
          </form>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 class="text-lg font-bold text-slate-900 mb-4">Application Control Panel</h2>
          <form id="admin-settings-form" class="space-y-4">
            <label class="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div>
                <div class="text-sm font-semibold text-slate-900">Allow Public Student Registration</div>
                <div class="text-xs text-slate-500">Turn off to restrict account creation strictly to Main Admin.</div>
              </div>
              <input type="checkbox" name="allow_registration" class="w-5 h-5 accent-indigo-600" ${regEnabled ? 'checked' : ''} />
            </label>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Global Announcement Banner (optional)</label>
              <input name="announcement_banner" value="${escapeHtml(settings.announcement_banner || '')}" placeholder="e.g. UPSC Prelims Mock Test live now!" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Save App Controls</button>
          </form>
          <div class="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
            <select id="admin-del-exam-sel" class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              ${examsData.exams.map((e) => `<option value="${e.id}">${escapeHtml(e.name)} (${escapeHtml(e.category)})</option>`).join('')}
            </select>
            <button id="admin-del-exam-btn" class="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold shrink-0">Delete Exam</button>
          </div>
        </div>
      </div>

      <!-- Manage All User IDs & Passwords -->
      <div class="bg-white border border-slate-200 rounded-2xl p-6 mb-6">
        <h2 class="text-lg font-bold text-slate-900 mb-4">Manage All IDs &amp; Passwords</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead>
              <tr class="border-b border-slate-200 text-xs text-slate-500">
                <th class="py-2">ID</th><th>Name</th><th>Email</th><th>Role</th><th>Reset Password</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${users
                .map(
                  (u) => `
                <tr class="border-b border-slate-100">
                  <td class="py-2.5 font-mono text-xs text-slate-500">#${u.id}</td>
                  <td class="font-medium text-slate-900">${escapeHtml(u.name)}</td>
                  <td class="text-slate-600">${escapeHtml(u.email)}</td>
                  <td><span class="px-2 py-0.5 rounded-full text-xs font-semibold ${u.role === 'admin' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'}">${u.role}</span></td>
                  <td class="py-2">
                    <div class="flex items-center gap-1.5">
                      <input type="password" placeholder="New password" class="pw-input px-2.5 py-1 rounded-lg border border-slate-300 text-xs w-32" data-uid="${u.id}" />
                      <button class="pw-save-btn px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold" data-uid="${u.id}">Update</button>
                    </div>
                  </td>
                  <td>
                    ${
                      u.id === 1
                        ? `<span class="text-[11px] font-semibold text-amber-700">Main Admin (Protected)</span>`
                        : `<button class="del-user-btn text-xs font-semibold text-rose-600 hover:underline" data-uid="${u.id}">Delete ID</button>`
                    }
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add Practice Question -->
      <div class="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 class="text-lg font-bold text-slate-900 mb-4">Add Practice Question</h2>
        <form id="admin-q-form" class="space-y-3">
          <select name="examId" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${examsData.exams.map((e) => `<option value="${e.id}">${escapeHtml(e.name)}</option>`).join('')}
          </select>
          <div class="grid grid-cols-2 gap-3">
            <input name="subject" placeholder="Subject (e.g. Physics)" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="topic" placeholder="Topic (e.g. Optics)" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <textarea name="question_text" rows="2" placeholder="Question text..." required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"></textarea>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input name="opt0" placeholder="Option A" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="opt1" placeholder="Option B" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="opt2" placeholder="Option C" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="opt3" placeholder="Option D" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select name="correct_index" class="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="0">Correct Answer: Option A</option>
              <option value="1">Correct Answer: Option B</option>
              <option value="2">Correct Answer: Option C</option>
              <option value="3">Correct Answer: Option D</option>
            </select>
            <input name="explanation" placeholder="Instant explanation..." required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Publish Question</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('admin-create-user-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    try {
      await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      showToast('User ID & password created');
      renderAdmin();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  document.getElementById('admin-settings-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        allow_registration: fd.get('allow_registration') === 'on',
        announcement_banner: fd.get('announcement_banner') || ''
      })
    });
    showToast('Application controls saved');
    renderAdmin();
  };

  document.getElementById('admin-del-exam-btn').onclick = async () => {
    const eid = document.getElementById('admin-del-exam-sel').value;
    await apiFetch(`/api/exams/${eid}`, { method: 'DELETE' });
    showToast('Exam deleted');
    renderAdmin();
  };

  document.querySelectorAll('.pw-save-btn').forEach((btn) => {
    btn.onclick = async () => {
      const uid = btn.getAttribute('data-uid');
      const inp = document.querySelector(`.pw-input[data-uid="${uid}"]`);
      try {
        await apiFetch(`/api/admin/users/${uid}/password`, { method: 'PATCH', body: JSON.stringify({ password: inp.value }) });
        showToast(`Password updated for ID #${uid}`);
        inp.value = '';
      } catch (err) {
        showToast(err.message, true);
      }
    };
  });

  document.querySelectorAll('.del-user-btn').forEach((btn) => {
    btn.onclick = async () => {
      const uid = btn.getAttribute('data-uid');
      try {
        await apiFetch(`/api/admin/users/${uid}`, { method: 'DELETE' });
        showToast(`Deleted ID #${uid}`);
        renderAdmin();
      } catch (err) {
        showToast(err.message, true);
      }
    };
  });

  document.getElementById('admin-q-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const v = Object.fromEntries(fd.entries());
    await apiFetch('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify({
        examId: Number(v.examId),
        subject: v.subject,
        topic: v.topic,
        question_text: v.question_text,
        options: [v.opt0, v.opt1, v.opt2, v.opt3],
        correct_index: Number(v.correct_index),
        explanation: v.explanation
      })
    });
    showToast('Practice question published');
    renderAdmin();
  };
}

async function router() {
  const hash = window.location.hash || '#/';
  const [pathPart, queryPart = ''] = hash.slice(1).split('?');

  if (pathPart === '/' || pathPart === '') return renderHome();
  if (pathPart === '/exams') return renderExams(queryPart);
  if (pathPart.startsWith('/exams/')) return renderExamDetail(pathPart.replace('/exams/', ''));
  if (pathPart === '/login') return renderAuth('login', queryPart);
  if (pathPart === '/register') return renderAuth('register', queryPart);
  if (pathPart === '/dashboard') return renderDashboard();
  if (pathPart === '/admin') return renderAdmin();
  return renderHome();
}

window.addEventListener('hashchange', router);

(async () => {
  await initAuth();
  renderNav();
  await router();
})();
