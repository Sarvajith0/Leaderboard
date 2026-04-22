const express = require('express');
const mysql2 = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ─── DB CONFIG ────────────────────────────────────────────────────────────────
// Update these values to match your MySQL setup
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'sarva',
  database: process.env.DB_NAME || 'leaderboard_db1',
  waitForConnections: true,
  connectionLimit: 10,
};

let pool;

async function initDB() {
  // First connect without specifying DB to create it if needed
  const tempConn = await mysql2.createConnection({
    host: DB_CONFIG.host,
    user: DB_CONFIG.user,
    password: DB_CONFIG.password,
  });

  await tempConn.execute(
    `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\``
  );
  await tempConn.end();

  pool = mysql2.createPool(DB_CONFIG);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS leaderboards (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      metric_label VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS entries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      leaderboard_id INT NOT NULL,
      player_name VARCHAR(100) NOT NULL,
      score DECIMAL(15, 2) NOT NULL,
      submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (leaderboard_id) REFERENCES leaderboards(id) ON DELETE CASCADE
    )
  `);

  console.log('Database ready');
}

// ─── ROUTES: PAGES ────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/create', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'create.html'));
});

app.get('/enter', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'enter.html'));
});

app.get('/display', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'display.html'));
});

// ─── API: LEADERBOARDS 
// Create a new leaderboard
app.post('/api/leaderboards', async (req, res) => {
  try {
    const { name, metric_label } = req.body;
    if (!name || !metric_label) {
      return res.status(400).json({ error: 'Name and metric label are required.' });
    }
    const [result] = await pool.execute(
      'INSERT INTO leaderboards (name, metric_label) VALUES (?, ?)',
      [name.trim(), metric_label.trim()]
    );
    res.status(201).json({ id: result.insertId, name, metric_label });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A leaderboard with that name already exists.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// Get all leaderboards
app.get('/api/leaderboards', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT l.*, COUNT(e.id) as entry_count FROM leaderboards l LEFT JOIN entries e ON l.id = e.leaderboard_id GROUP BY l.id ORDER BY l.created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single leaderboard info
app.get('/api/leaderboards/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM leaderboards WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Leaderboard not found.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a leaderboard
app.delete('/api/leaderboards/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM leaderboards WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── API: ENTRIES 
// Submit entry
app.post('/api/leaderboards/:id/entries', async (req, res) => {
  try {
    const { player_name, score } = req.body;
    const leaderboard_id = req.params.id;
    if (!player_name || score === undefined || score === '') {
      return res.status(400).json({ error: 'Player name and score are required.' });
    }
    const parsedScore = parseFloat(score);
    if (isNaN(parsedScore)) {
      return res.status(400).json({ error: 'Score must be a valid number.' });
    }
    const [result] = await pool.execute(
      'INSERT INTO entries (leaderboard_id, player_name, score) VALUES (?, ?, ?)',
      [leaderboard_id, player_name.trim(), parsedScore]
    );
    res.status(201).json({ id: result.insertId, player_name, score: parsedScore });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get ranked entries for a leaderboard
app.get('/api/leaderboards/:id/entries', async (req, res) => {
  try {
    const order = req.query.order === 'asc' ? 'ASC' : 'DESC';
    const [rows] = await pool.execute(
  `SELECT e.*, 
    RANK() OVER (ORDER BY e.score ${order}) as position
   FROM entries e
   WHERE e.leaderboard_id = ?
   ORDER BY e.score ${order}, e.submitted_at ASC`,
  [req.params.id]
);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete an entry
app.delete('/api/entries/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM entries WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to connect to database:', err.message);
  console.error('   Make sure MySQL is running and credentials in server.js are correct.');
  process.exit(1);
});
