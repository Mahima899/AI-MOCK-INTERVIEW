// js/results.js
const API = 'http://localhost:5000/api';
const token = localStorage.getItem('token');

if (!token) window.location.href = 'index.html';

const params = new URLSearchParams(window.location.search);
const sessionId = params.get('session') || localStorage.getItem('last_session_id');

if (!sessionId) {
  alert('No session found.');
  window.location.href = 'dashboard.html';
}

async function loadResults() {
  try {
    const res = await fetch(`${API}/results/session/${sessionId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await res.json();

    if (!data.success) throw new Error(data.message);

    const { session, answers } = data;
    const score = Math.round(session.overall_score);

    // Hide loader, show content
    document.getElementById('loading').style.display = 'none';
    document.getElementById('results-content').classList.remove('hidden');

    // Fill hero
    document.getElementById('r-score').textContent = score + '%';
    document.getElementById('r-category').textContent = session.category_icon + ' ' + session.category_name;
    document.getElementById('r-questions').textContent = answers.length;
    document.getElementById('r-difficulty').textContent = session.difficulty?.charAt(0).toUpperCase() + session.difficulty?.slice(1);
    document.getElementById('r-date').textContent = new Date(session.started_at).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric'
    });

    // Grade
    let grade, gradeEmoji;
    if (score >= 85) { grade = '🏆 Excellent Performance'; }
    else if (score >= 70) { grade = '🌟 Good Performance'; }
    else if (score >= 55) { grade = '📚 Average Performance'; }
    else if (score >= 40) { grade = '💪 Needs Improvement'; }
    else { grade = '📖 Keep Practicing'; }
    document.getElementById('r-grade').textContent = grade;

    // Answers
    const list = document.getElementById('answers-list');
    list.innerHTML = answers.map((ans, i) => {
      const ansScore = Math.round(ans.score);
      const scoreClass = ansScore >= 70 ? 'score-high' : ansScore >= 40 ? 'score-mid' : 'score-low';
      const barClass = ansScore >= 70 ? 'good' : ansScore >= 40 ? 'ok' : 'bad';
      const userAns = ans.user_answer === '[Skipped]'
        ? '<em style="color:var(--text-muted);">Skipped</em>'
        : ans.user_answer;

      return `
        <div class="answer-review">
          <div class="answer-review-header" onclick="toggleReview(${i})">
            <div>
              <div class="q-num">Question ${i + 1} · ${ans.difficulty?.toUpperCase() || ''}</div>
              <div class="q-preview">${ans.question_text}</div>
            </div>
            <div style="display:flex;align-items:center;gap:1rem;">
              <div class="review-score ${scoreClass}">${ansScore}%</div>
              <div class="chevron" id="chevron-${i}">▼</div>
            </div>
          </div>

          <div class="answer-review-body" id="review-body-${i}">
            <div class="feedback-bar ${barClass}">
              <span style="font-size:1.2rem;">${ansScore >= 70 ? '✅' : ansScore >= 40 ? '⚠️' : '❌'}</span>
              <span style="font-size:0.9rem;">${ans.ai_feedback || 'No feedback available.'}</span>
            </div>

            <div class="review-section">
              <div class="review-section-title">Your Answer</div>
              <div class="review-section-content user-ans">${userAns}</div>
            </div>

            <div class="review-section">
              <div class="review-section-title">Model Answer</div>
              <div class="review-section-content model-ans">${ans.model_answer || 'Not available'}</div>
            </div>

            ${ans.time_taken_seconds ? `
              <div style="font-size:0.8rem;color:var(--text-muted);">
                ⏱️ Time taken: ${ans.time_taken_seconds}s
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    document.getElementById('loading').innerHTML = `
      <div style="color:var(--danger);text-align:center;padding:2rem;">
        ⚠️ Failed to load results. ${err.message}
      </div>
    `;
  }
}

function toggleReview(i) {
  const body = document.getElementById(`review-body-${i}`);
  const chevron = document.getElementById(`chevron-${i}`);
  body.classList.toggle('open');
  chevron.classList.toggle('open');
}

loadResults();
