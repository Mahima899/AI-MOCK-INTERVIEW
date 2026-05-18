// controllers/resultsController.js
const db = require('../models/db');

// Get results for a specific session
const getSessionResults = async (req, res) => {
  try {
    const { session_id } = req.params;

    // Get session info
    const [sessions] = await db.query(
      `SELECT s.*, c.name as category_name, c.icon as category_icon
       FROM interview_sessions s
       JOIN job_categories c ON s.category_id = c.id
       WHERE s.id = ? AND s.user_id = ?`,
      [session_id, req.user.id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }

    // Get all answers with questions
    const [answers] = await db.query(
      `SELECT a.*, q.question_text, q.model_answer, q.difficulty, q.time_limit_seconds
       FROM interview_answers a
       JOIN questions q ON a.question_id = q.id
       WHERE a.session_id = ?
       ORDER BY a.answered_at`,
      [session_id]
    );

    res.json({
      success: true,
      session: sessions[0],
      answers
    });

  } catch (error) {
    console.error('Get results error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// Get user's interview history
const getHistory = async (req, res) => {
  try {
    const [sessions] = await db.query(
      `SELECT s.id, s.difficulty, s.total_questions, s.status, 
              s.overall_score, s.started_at, s.completed_at,
              c.name as category_name, c.icon as category_icon
       FROM interview_sessions s
       JOIN job_categories c ON s.category_id = c.id
       WHERE s.user_id = ?
       ORDER BY s.started_at DESC
       LIMIT 20`,
      [req.user.id]
    );

    res.json({ success: true, sessions });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// Get user dashboard stats
const getDashboardStats = async (req, res) => {
  try {
    const [stats] = await db.query(
      'SELECT * FROM user_stats WHERE user_id = ?',
      [req.user.id]
    );

    // Get recent sessions
    const [recentSessions] = await db.query(
      `SELECT s.id, s.overall_score, s.started_at, s.status,
              c.name as category_name, c.icon as category_icon
       FROM interview_sessions s
       JOIN job_categories c ON s.category_id = c.id
       WHERE s.user_id = ?
       ORDER BY s.started_at DESC
       LIMIT 5`,
      [req.user.id]
    );

    // Get score by category
    const [categoryScores] = await db.query(
      `SELECT c.name, c.icon, AVG(s.overall_score) as avg_score, COUNT(*) as count
       FROM interview_sessions s
       JOIN job_categories c ON s.category_id = c.id
       WHERE s.user_id = ? AND s.status = 'completed'
       GROUP BY c.id, c.name, c.icon`,
      [req.user.id]
    );

    res.json({
      success: true,
      stats: stats[0] || {},
      recent_sessions: recentSessions,
      category_scores: categoryScores
    });

  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getSessionResults, getHistory, getDashboardStats };
