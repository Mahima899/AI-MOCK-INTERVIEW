// js/dashboard.js
const API = 'http://localhost:5000/api';
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');

if (!token) window.location.href = 'index.html';

let selectedCategoryId = null;
let selectedDifficulty = 'medium';

// Init
document.getElementById('welcome-name').textContent = user.full_name ? user.full_name.split(' ')[0] : 'there';
document.getElementById('user-name').textContent = user.full_name || '';

loadCategories();
loadDashboardStats();

async function apiGet(url) {
  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  return res.json();
}

async function loadCategories() {
  try {
    const data = await apiGet(`${API}/interview/categories`);
    const grid = document.getElementById('category-grid');

    if (!data.success) throw new Error(data.message);

    grid.innerHTML = data.categories.map(cat => `
      <div class="category-card" onclick="openSetup(${cat.id}, '${cat.name}', '${cat.description}')">
        <span class="cat-icon">${cat.icon}</span>
        <div class="cat-name">${cat.name}</div>
        <div class="cat-desc">${cat.description}</div>
        <div class="cat-meta">
          <span class="badge badge-primary">Practice</span>
          <span style="color:var(--primary-light);font-size:0.85rem;font-weight:600;">Start →</span>
        </div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('category-grid').innerHTML =
      `<div style="color:var(--danger);">Failed to load categories. Check if server is running.</div>`;
  }
}

async function loadDashboardStats() {
  try {
    const data = await apiGet(`${API}/results/dashboard`);

    if (data.success) {
      const s = data.stats;
      document.getElementById('stat-interviews').textContent = s.total_interviews || 0;
      document.getElementById('stat-questions').textContent = s.total_questions_answered || 0;
      document.getElementById('stat-avg').textContent = Math.round(s.average_score || 0) + '%';
      document.getElementById('stat-best').textContent = Math.round(s.best_score || 0) + '%';

      if (data.recent_sessions && data.recent_sessions.length > 0) {
        const list = document.getElementById('history-list');
        list.innerHTML = data.recent_sessions.map(session => {
          const score = Math.round(session.overall_score);
          const scoreClass = score >= 70 ? 'score-high' : score >= 40 ? 'score-mid' : 'score-low';
          const date = new Date(session.started_at).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
          });
          return `
            <div class="history-item" onclick="window.location.href='results.html?session=${session.id}'">
              <div class="history-info">
                <span class="history-cat">${session.category_icon}</span>
                <div>
                  <div class="history-name">${session.category_name}</div>
                  <div class="history-date">${date} · ${session.status}</div>
                </div>
              </div>
              <div class="history-score ${scoreClass}">${score}%</div>
            </div>
          `;
        }).join('');
      }
    }
  } catch (err) {
    console.error('Stats load error:', err);
  }
}

function openSetup(catId, name, desc) {
  selectedCategoryId = catId;
  document.getElementById('modal-cat-name').textContent = name;
  document.getElementById('modal-cat-desc').textContent = desc;
  document.getElementById('setup-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('setup-modal').classList.add('hidden');
  document.getElementById('modal-alert').classList.add('hidden');
}

function selectDiff(diff) {
  selectedDifficulty = diff;
  document.querySelectorAll('.diff-opt').forEach(el => {
    el.classList.remove('selected');
    if (el.classList.contains(diff)) el.classList.add('selected');
  });
}

async function startInterview() {
  if (!selectedCategoryId) return;

  const numQuestions = parseInt(document.getElementById('num-questions').value);
  const btn = document.getElementById('start-btn');
  btn.disabled = true;
  btn.textContent = 'Starting...';

  try {
    const res = await fetch(`${API}/interview/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        category_id: selectedCategoryId,
        difficulty: selectedDifficulty,
        total_questions: numQuestions
      })
    });

    const data = await res.json();

    if (data.success) {
      // Save session data to localStorage for interview page
      localStorage.setItem('current_session', JSON.stringify({
        session_id: data.session_id,
        questions: data.questions
      }));
      window.location.href = 'interview.html';
    } else {
      const alert = document.getElementById('modal-alert');
      alert.className = 'alert alert-error';
      alert.textContent = data.message || 'Failed to start interview.';
      alert.classList.remove('hidden');
    }
  } catch (err) {
    const alert = document.getElementById('modal-alert');
    alert.className = 'alert alert-error';
    alert.textContent = 'Server error. Please try again.';
    alert.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = '🎯 Begin Interview';
  }
}

function logout() {
  localStorage.clear();
  window.location.href = 'index.html';
}

// Close modal on overlay click
document.getElementById('setup-modal').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});
