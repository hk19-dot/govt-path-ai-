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
  practiceResults: {}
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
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

  document.querySelectorAll('.cat-card').forEach((btn) => {
    btn.onclick = () => {
      state.filters.category = btn.getAttribute('data-cat');
      state.filters.q = '';
      navigate('#/exams');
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
      <div class="flex gap-2 border-b border-slate-200 mb-6">
        <button data-tab="my-exams" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'my-exams' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">My Exams</button>
        <button data-tab="roadmap" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'roadmap' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Study Roadmap</button>
        <button data-tab="practice" class="dash-tab px-4 py-2.5 text-sm font-semibold border-b-2 ${state.dashboardTab === 'practice' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}">Daily Practice</button>
      </div>

      <div id="dash-content"></div>
    </div>
  `;

  document.querySelectorAll('.dash-tab').forEach((b) => {
    b.onclick = () => {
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
  }
}

async function renderAdmin() {
  if (!state.user || state.user.role !== 'admin') {
    navigate('#/login?tab=admin');
    return;
  }
  const [{ stats, users }, examsData] = await Promise.all([apiFetch('/api/admin/stats'), apiFetch('/api/exams')]);
  const root = document.getElementById('app-root');

  root.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="mb-6">
        <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Administrator Console</span>
        <h1 class="text-2xl font-bold text-slate-900 mt-2">Platform Management &amp; Analytics</h1>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Users</div><div class="text-2xl font-extrabold mt-1">${stats.users}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Total Exams</div><div class="text-2xl font-extrabold text-indigo-600 mt-1">${stats.exams}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Custom Exams</div><div class="text-2xl font-extrabold mt-1">${stats.customExams}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Questions</div><div class="text-2xl font-extrabold mt-1">${stats.questions}</div></div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4"><div class="text-xs text-slate-500">Attempts</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${stats.attempts}</div></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
            <div class="grid grid-cols-2 gap-2">
              <input name="opt0" placeholder="Option A" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="opt1" placeholder="Option B" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="opt2" placeholder="Option C" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="opt3" placeholder="Option D" required class="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <select name="correct_index" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="0">Correct Answer: Option A</option>
              <option value="1">Correct Answer: Option B</option>
              <option value="2">Correct Answer: Option C</option>
              <option value="3">Correct Answer: Option D</option>
            </select>
            <textarea name="explanation" rows="2" placeholder="Instant explanation..." required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"></textarea>
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">Publish Question</button>
          </form>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 class="text-lg font-bold text-slate-900 mb-4">Registered Users</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead><tr class="border-b border-slate-200 text-xs text-slate-500"><th class="py-2">Name</th><th>Email</th><th>Role</th></tr></thead>
              <tbody>
                ${users
                  .map(
                    (u) => `<tr class="border-b border-slate-100"><td class="py-2 font-medium">${escapeHtml(u.name)}</td><td class="text-slate-600">${escapeHtml(u.email)}</td><td><span class="px-2 py-0.5 rounded-full text-xs ${u.role === 'admin' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'}">${u.role}</span></td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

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
