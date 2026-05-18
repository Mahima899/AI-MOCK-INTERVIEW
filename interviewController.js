// controllers/interviewController.js
const db = require('../models/db');

// Get all categories
const getCategories = async (req, res) => {
  try {
    const [categories] = await db.query('SELECT * FROM job_categories ORDER BY name');
    res.json({ success: true, categories });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// Start a new interview session
const startSession = async (req, res) => {
  try {
    const { category_id, difficulty, total_questions } = req.body;
    const user_id = req.user.id;

    if (!category_id) {
      return res.status(400).json({ success: false, message: 'Category is required.' });
    }

    const numQuestions = total_questions || 5;

    // Create session
    const [result] = await db.query(
      'INSERT INTO interview_sessions (user_id, category_id, difficulty, total_questions) VALUES (?, ?, ?, ?)',
      [user_id, category_id, difficulty || 'medium', numQuestions]
    );

    // Fetch random questions for this session
    const [questions] = await db.query(
      `SELECT id, question_text, difficulty, time_limit_seconds 
       FROM questions 
       WHERE category_id = ? AND difficulty = ?
       ORDER BY RAND()
       LIMIT ?`,
      [category_id, difficulty || 'medium', numQuestions]
    );

    // If not enough questions for the difficulty, fetch any from category
    let finalQuestions = questions;
    if (questions.length < numQuestions) {
      const [allQuestions] = await db.query(
        `SELECT id, question_text, difficulty, time_limit_seconds 
         FROM questions 
         WHERE category_id = ?
         ORDER BY RAND()
         LIMIT ?`,
        [category_id, numQuestions]
      );
      finalQuestions = allQuestions;
    }

    res.status(201).json({
      success: true,
      session_id: result.insertId,
      questions: finalQuestions
    });

  } catch (error) {
    console.error('Start session error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// AI Scoring function - keyword matching + length analysis
const scoreAnswer = (userAnswer, expectedKeywords, modelAnswer) => {
  if (!userAnswer || userAnswer.trim().length < 10) {
    return { score: 0, feedback: 'Answer is too short. Please provide a more detailed response.', matched: [] };
  }

  const answerLower = userAnswer.toLowerCase();
  const keywords = expectedKeywords ? expectedKeywords.split(',').map(k => k.trim().toLowerCase()) : [];
  
  // Keyword matching
  const matched = keywords.filter(keyword => answerLower.includes(keyword));
  const keywordScore = keywords.length > 0 ? (matched.length / keywords.length) * 60 : 30;

  // Length score (ideal: 50-300 words)
  const wordCount = userAnswer.trim().split(/\s+/).length;
  let lengthScore = 0;
  if (wordCount >= 30 && wordCount <= 400) lengthScore = 25;
  else if (wordCount >= 15) lengthScore = 15;
  else lengthScore = 5;

  // Structure bonus (mentions examples, has multiple points)
  const hasExample = /for example|for instance|such as|like|e\.g\.|i\.e\./i.test(userAnswer);
  const hasStructure = userAnswer.includes('.') && userAnswer.split('.').length > 2;
  const structureScore = (hasExample ? 8 : 0) + (hasStructure ? 7 : 0);

  const totalScore = Math.min(100, Math.round(keywordScore + lengthScore + structureScore));

  // Generate feedback
  let feedback = '';
  if (totalScore >= 80) {
    feedback = `Excellent answer! You covered ${matched.length} key concepts (${matched.slice(0, 3).join(', ')}). Well structured and comprehensive.`;
  } else if (totalScore >= 60) {
    feedback = `Good answer! You mentioned ${matched.length} key concepts. `;
    const missing = keywords.filter(k => !matched.includes(k)).slice(0, 3);
    if (missing.length > 0) feedback += `Consider also mentioning: ${missing.join(', ')}.`;
  } else if (totalScore >= 40) {
    feedback = `Average answer. You covered some basics but missed important concepts. `;
    const missing = keywords.filter(k => !matched.includes(k)).slice(0, 4);
    if (missing.length > 0) feedback += `Key topics to include: ${missing.join(', ')}.`;
    feedback += ` Aim for more detail and examples.`;
  } else {
    feedback = `Needs improvement. Try to be more specific and detailed. `;
    if (keywords.length > 0) feedback += `Important concepts to cover: ${keywords.slice(0, 4).join(', ')}.`;
    feedback += ` Study the model answer for reference.`;
  }

  return {
    score: totalScore,
    feedback,
    matched,
    wordCount
  };
};

// Submit an answer
const submitAnswer = async (req, res) => {
  try {
    const { session_id, question_id, user_answer, time_taken } = req.body;

    if (!session_id || !question_id || !user_answer) {
      return res.status(400).json({ success: false, message: 'Missing required fields.' });
    }

    // Verify session belongs to user
    const [sessions] = await db.query(
      'SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?',
      [session_id, req.user.id]
    );
    if (sessions.length === 0) {
      return res.status(403).json({ success: false, message: 'Session not found.' });
    }

    // Get question details for scoring
    const [questions] = await db.query(
      'SELECT * FROM questions WHERE id = ?',
      [question_id]
    );
    if (questions.length === 0) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }

    const question = questions[0];

    // Score the answer
    const { score, feedback, matched } = scoreAnswer(
      user_answer,
      question.expected_keywords,
      question.model_answer
    );

    // Save answer to DB
    await db.query(
      `INSERT INTO interview_answers 
       (session_id, question_id, user_answer, ai_feedback, score, time_taken_seconds, keywords_matched)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [session_id, question_id, user_answer, feedback, score, time_taken || 0, JSON.stringify(matched)]
    );

    res.json({
      success: true,
      score,
      feedback,
      model_answer: question.model_answer,
      keywords_matched: matched
    });

  } catch (error) {
    console.error('Submit answer error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// Complete a session
const completeSession = async (req, res) => {
  try {
    const { session_id } = req.body;

    // Calculate overall score
    const [answers] = await db.query(
      'SELECT AVG(score) as avg_score, COUNT(*) as total FROM interview_answers WHERE session_id = ?',
      [session_id]
    );

    const overallScore = answers[0].avg_score || 0;

    // Update session
    await db.query(
      `UPDATE interview_sessions 
       SET status = 'completed', overall_score = ?, completed_at = NOW() 
       WHERE id = ? AND user_id = ?`,
      [overallScore, session_id, req.user.id]
    );

    // Update user stats
    const [session] = await db.query('SELECT * FROM interview_sessions WHERE id = ?', [session_id]);
    if (session.length > 0) {
      await db.query(
        `UPDATE user_stats 
         SET total_interviews = total_interviews + 1,
             total_questions_answered = total_questions_answered + ?,
             average_score = (average_score * total_interviews + ?) / (total_interviews + 1),
             best_score = GREATEST(best_score, ?),
             last_interview_date = CURDATE()
         WHERE user_id = ?`,
        [answers[0].total, overallScore, overallScore, req.user.id]
      );
    }

    res.json({
      success: true,
      message: 'Interview completed!',
      overall_score: Math.round(overallScore),
      session_id
    });

  } catch (error) {
    console.error('Complete session error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getCategories, startSession, submitAnswer, completeSession };
