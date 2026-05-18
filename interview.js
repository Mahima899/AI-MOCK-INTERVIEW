// js/interview.js
const API = 'http://localhost:5000/api';
const token = localStorage.getItem('token');

if (!token) window.location.href = 'index.html';

const sessionData = JSON.parse(localStorage.getItem('current_session') || 'null');
if (!sessionData || !sessionData.questions || sessionData.questions.length === 0) {
  alert('No interview session found. Please start from dashboard.');
  window.location.href = 'dashboard.html';
}

const { session_id, questions } = sessionData;
let currentIndex = 0;
let timerInterval = null;
let timeLeft = 0;
let timeTaken = 0;
let answerSubmitted = false;

// Word count updater
document.getElementById('answer-input').addEventListener('input', function () {
  const words = this.value.trim().split(/\s+/).filter(w => w.length > 0);
  document.getElementById('word-count').textContent = `${words.length} words`;
});

function loadQuestion(index) {
  if (index >= questions.length) {
    finishInterview();
    return;
  }

  answerSubmitted = false;
  const q = questions[index];

  document.getElementById('question-text').textContent = q.question_text;
  document.getElementById('q-current').textContent = index + 1;
  document.getElementById('q-total').textContent = questions.length;
  document.getElementById('progress-bar').style.width = `${(index / questions.length) * 100}%`;

  const diffBadge = document.getElementById('q-difficulty-badge');
  diffBadge.textContent = `Question ${index + 1} · ${q.difficulty?.toUpperCase() || 'MEDIUM'}`;

  // Reset UI
  document.getElementById('answer-input').value = '';
  document.getElementById('word-count').textContent = '0 words';
  document.getElementById('feedback-panel').classList.remove('show');
  document.getElementById('submit-btn').classList.remove('hidden');
  document.getElementById('skip-btn').classList.remove('hidden');
  document.getElementById('next-btn').classList.add('hidden');
  document.getElementById('answer-input').disabled = false;

  // Start timer
  timeLeft = q.time_limit_seconds || 120;
  timeTaken = 0;
  startTimer();
}

function startTimer() {
  clearInterval(timerInterval);
  updateTimerDisplay();

  timerInterval = setInterval(() => {
    timeLeft--;
    timeTaken++;
    updateTimerDisplay();

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      showToast('⏰ Time is up! Submitting your answer...', 'info');
      submitAnswer(true);
    }
  }, 1000);
}

function updateTimerDisplay() {
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const display = `⏱️ ${mins}:${secs.toString().padStart(2, '0')}`;
  const timerEl = document.getElementById('timer');
  timerEl.textContent = display;

  timerEl.className = 'timer-display';
  if (timeLeft <= 30) timerEl.classList.add('danger');
  else if (timeLeft <= 60) timerEl.classList.add('warning');
}

async function submitAnswer(isAutoSubmit = false) {
  if (answerSubmitted) return;

  const answer = document.getElementById('answer-input').value.trim();

  if (!answer && !isAutoSubmit) {
    showToast('Please write an answer before submitting.', 'error');
    return;
  }

  clearInterval(timerInterval);
  answerSubmitted = true;

  const submitBtn = document.getElementById('submit-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Evaluating...';

  try {
    const res = await fetch(`${API}/interview/answer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        session_id,
        question_id: questions[currentIndex].id,
        user_answer: answer || 'No answer provided.',
        time_taken: timeTaken
      })
    });

    const data = await res.json();

    if (data.success) {
      showFeedback(data);
    } else {
      showToast('Error submitting answer.', 'error');
    }
  } catch (err) {
    showToast('Server error. Please check connection.', 'error');
  } finally {
    submitBtn.classList.add('hidden');
    document.getElementById('skip-btn').classList.add('hidden');
    document.getElementById('next-btn').classList.remove('hidden');
    document.getElementById('answer-input').disabled = true;
  }
}

function showFeedback(data) {
  const panel = document.getElementById('feedback-panel');
  const score = Math.round(data.score);

  // Score display
  const scoreEl = document.getElementById('fb-score');
  scoreEl.textContent = score + '%';
  scoreEl.className = 'feedback-score';
  if (score >= 70) scoreEl.classList.add('high');
  else if (score >= 40) scoreEl.classList.add('mid');
  else scoreEl.classList.add('low');

  // Grade and emoji
  let grade, emoji;
  if (score >= 85) { grade = 'Excellent'; emoji = '🌟'; }
  else if (score >= 70) { grade = 'Good'; emoji = '👍'; }
  else if (score >= 55) { grade = 'Average'; emoji = '🤔'; }
  else if (score >= 40) { grade = 'Needs Work'; emoji = '📚'; }
  else { grade = 'Poor'; emoji = '😬'; }

  document.getElementById('fb-grade').textContent = grade;
  document.getElementById('fb-emoji').textContent = emoji;
  document.getElementById('fb-text').textContent = data.feedback;

  // Keywords
  const q = questions[currentIndex];
  const allKeywords = q.expected_keywords ? q.expected_keywords.split(',') : [];
  const matched = data.keywords_matched || [];

  const tagsContainer = document.getElementById('keyword-tags');
  tagsContainer.innerHTML = allKeywords.map(kw => {
    const kwTrim = kw.trim().toLowerCase();
    const isMatched = matched.some(m => m.toLowerCase().includes(kwTrim) || kwTrim.includes(m.toLowerCase()));
    return `<span class="keyword-tag ${isMatched ? 'matched' : 'missed'}">${isMatched ? '✓' : '✗'} ${kw.trim()}</span>`;
  }).join('');

  document.getElementById('model-answer-text').textContent = data.model_answer || 'Not available';

  panel.classList.add('show');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function skipQuestion() {
  if (answerSubmitted) return;
  clearInterval(timerInterval);
  answerSubmitted = true;
  document.getElementById('answer-input').value = '';

  // Submit empty to record skip
  fetch(`${API}/interview/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({
      session_id,
      question_id: questions[currentIndex].id,
      user_answer: '[Skipped]',
      time_taken: timeTaken
    })
  }).catch(() => {});

  currentIndex++;
  if (currentIndex >= questions.length) finishInterview();
  else loadQuestion(currentIndex);
}

function nextQuestion() {
  currentIndex++;
  if (currentIndex >= questions.length) finishInterview();
  else loadQuestion(currentIndex);
}

async function finishInterview() {
  clearInterval(timerInterval);

  document.getElementById('session-main').classList.add('hidden');

  try {
    const res = await fetch(`${API}/interview/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ session_id })
    });

    const data = await res.json();
    const score = data.overall_score || 0;

    document.getElementById('final-score').textContent = score + '%';
    document.getElementById('progress-bar').style.width = '100%';

    let msg, icon;
    if (score >= 80) { msg = 'Outstanding! You are well prepared.'; icon = '🏆'; }
    else if (score >= 60) { msg = 'Good job! Keep practicing to improve.'; icon = '🎉'; }
    else if (score >= 40) { msg = 'Fair attempt. Review the topics and try again.'; icon = '📚'; }
    else { msg = 'Keep studying! Practice makes perfect.'; icon = '💪'; }

    document.getElementById('completion-msg').textContent = msg;
    document.getElementById('completion-icon').textContent = icon;
    document.getElementById('completion-screen').classList.add('show');

    // Save session ID for results page
    localStorage.setItem('last_session_id', session_id);

  } catch (err) {
    showToast('Error completing session.', 'error');
  }
}

function viewResults() {
  window.location.href = `results.html?session=${session_id}`;
}

function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// Start first question
loadQuestion(0);
