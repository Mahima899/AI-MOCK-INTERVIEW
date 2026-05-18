-- ================================================
-- AI Mock Interview Platform - MySQL Database Schema
-- ================================================

CREATE DATABASE IF NOT EXISTS ai_mock_interview;
USE ai_mock_interview;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Job Categories
CREATE TABLE IF NOT EXISTS job_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO job_categories (name, description, icon) VALUES
('Software Engineer', 'Frontend, Backend, Full Stack roles', '💻'),
('Data Science', 'ML, AI, Data Analysis roles', '📊'),
('Product Manager', 'Product & Project Management', '🎯'),
('System Design', 'Architecture & Design patterns', '🏗️'),
('HR & Behavioral', 'Soft skills & behavioral questions', '🤝'),
('DevOps', 'Cloud, CI/CD, Infrastructure', '⚙️');

-- Questions Bank
CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    question_text TEXT NOT NULL,
    difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
    expected_keywords TEXT,
    model_answer TEXT,
    time_limit_seconds INT DEFAULT 120,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES job_categories(id) ON DELETE CASCADE
);

INSERT INTO questions (category_id, question_text, difficulty, expected_keywords, model_answer, time_limit_seconds) VALUES
(1, 'Explain the difference between var, let, and const in JavaScript.', 'easy', 'scope,hoisting,block,function,reassign', 'var is function-scoped and hoisted. let is block-scoped and not hoisted. const is block-scoped and cannot be reassigned.', 90),
(1, 'What is the event loop in JavaScript and how does it work?', 'medium', 'call stack,web APIs,callback queue,microtask,promise,async', 'The event loop handles async operations by monitoring the call stack and callback queue, pushing callbacks when the stack is empty.', 150),
(1, 'Design a RESTful API for a todo application.', 'medium', 'GET,POST,PUT,DELETE,endpoint,resource,status code,JSON', 'Use HTTP methods: GET /todos, POST /todos, PUT /todos/:id, DELETE /todos/:id with proper status codes.', 180),
(1, 'What is the difference between SQL and NoSQL databases?', 'easy', 'relational,schema,ACID,scalability,document,horizontal', 'SQL is relational with fixed schema. NoSQL is schema-less, horizontally scalable for unstructured data.', 90),
(2, 'What is overfitting in machine learning and how do you prevent it?', 'medium', 'training,test,validation,regularization,dropout,cross-validation', 'Overfitting is when a model learns noise. Prevent with regularization, dropout, early stopping, more data.', 150),
(2, 'Explain the difference between supervised and unsupervised learning.', 'easy', 'labeled,unlabeled,classification,clustering,regression', 'Supervised learning uses labeled data for training. Unsupervised learning finds patterns in unlabeled data.', 120),
(3, 'How do you prioritize features in a product roadmap?', 'medium', 'impact,effort,user,stakeholder,RICE,MoSCoW,OKR', 'Use frameworks like RICE or MoSCoW, consider user impact, business value, technical effort and align with OKRs.', 180),
(4, 'Design a URL shortener like bit.ly.', 'hard', 'hash,database,cache,redirect,scalability,load balancer,base62', 'Use base62 encoding for short URLs, store mappings in DB with Redis cache, load balancers for scale.', 240),
(4, 'How would you design a chat application like WhatsApp?', 'hard', 'websocket,message queue,database,scalability,encryption,CDN', 'Use WebSockets for real-time communication, message queues for reliability, distributed DB for scale.', 240),
(5, 'Tell me about a time you handled a conflict with a team member.', 'easy', 'situation,task,action,result,STAR,communication,resolution', 'Use STAR method: describe the situation, your task, the actions you took, and the positive result.', 120),
(5, 'Where do you see yourself in 5 years?', 'easy', 'growth,skill,leadership,goal,company,contribute', 'Express desire for growth, skill development, and meaningful contribution aligned with company goals.', 90),
(6, 'What is the difference between Docker and a Virtual Machine?', 'medium', 'container,OS,isolation,lightweight,hypervisor,image,kernel', 'Docker containers share the host OS kernel, are lightweight and start fast. VMs have full OS isolation via hypervisor.', 150);

-- Interview Sessions
CREATE TABLE IF NOT EXISTS interview_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
    total_questions INT DEFAULT 5,
    status ENUM('in_progress', 'completed', 'abandoned') DEFAULT 'in_progress',
    overall_score DECIMAL(5,2) DEFAULT 0,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES job_categories(id) ON DELETE CASCADE
);

-- Interview Answers
CREATE TABLE IF NOT EXISTS interview_answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    question_id INT NOT NULL,
    user_answer TEXT NOT NULL,
    ai_feedback TEXT,
    score DECIMAL(5,2) DEFAULT 0,
    time_taken_seconds INT DEFAULT 0,
    keywords_matched TEXT,
    answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

-- User Performance Stats
CREATE TABLE IF NOT EXISTS user_stats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    total_interviews INT DEFAULT 0,
    total_questions_answered INT DEFAULT 0,
    average_score DECIMAL(5,2) DEFAULT 0,
    best_score DECIMAL(5,2) DEFAULT 0,
    streak_days INT DEFAULT 0,
    last_interview_date DATE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_sessions_user ON interview_sessions(user_id);
CREATE INDEX idx_answers_session ON interview_answers(session_id);
CREATE INDEX idx_questions_category ON questions(category_id);
