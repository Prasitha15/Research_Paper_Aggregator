const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- MongoDB Connection ---
mongoose.connect('mongodb://127.0.0.1:27017/researchDB', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// --- Multer setup for file upload ---
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// --- Paper Schema ---
const PaperSchema = new mongoose.Schema({
  title: { type: String, required: true },
  authors: { type: String, required: true },
  year: { type: Number, required: true },
  topic: { type: String, required: true },
  filePath: { type: String, required: true },
  isFavorite: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});
const Paper = mongoose.model('Paper', PaperSchema);

// --- Routes ---

// Get all papers
app.get('/api/papers', async (req, res) => {
  try {
    const papers = await Paper.find().sort({ createdAt: -1 });
    res.json(papers);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching papers' });
  }
});

// Add new paper with file upload
app.post('/api/papers', upload.single('file'), async (req, res) => {
  try {
    const { title, authors, year, topic } = req.body;
    if (!req.file) return res.status(400).json({ error: 'Paper file is required' });

    const paper = new Paper({
      title,
      authors,
      year,
      topic,
      filePath: `/uploads/${req.file.filename}`
    });

    await paper.save();
    res.status(201).json(paper);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update paper
app.put('/api/papers/:id', upload.single('file'), async (req, res) => {
  try {
    const { title, authors, year, topic } = req.body;
    const updateData = { title, authors, year, topic };

    if (req.file) updateData.filePath = `/uploads/${req.file.filename}`;

    const paper = await Paper.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!paper) return res.status(404).json({ error: 'Paper not found' });

    res.json(paper);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete paper
app.delete('/api/papers/:id', async (req, res) => {
  try {
    const paper = await Paper.findByIdAndDelete(req.params.id);
    if (!paper) return res.status(404).json({ error: 'Paper not found' });

    const filePath = path.join(__dirname, paper.filePath);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({ message: '🗑️ Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error deleting paper' });
  }
});
// --- ✅ Download all papers as CSV ---

app.get('/api/download-csv', async (req, res) => {
  try {
    const papers = await Paper.find().lean();

    if (!papers.length) {
      return res.status(404).json({ message: 'No papers found to export' });
    }

    const csvHeaders = ['Title', 'Authors', 'Year', 'Topic', 'File Path'];
    const csvRows = papers.map(paper => [
      `"${paper.title}"`,
      `"${paper.authors}"`,
      paper.year,
      `"${paper.topic}"`,
      `"${paper.filePath || ''}"`
    ]);

    const csvContent = [
      csvHeaders.join(','),
      ...csvRows.map(row => row.join(','))
    ].join('\n');

    res.setHeader('Content-Disposition', 'attachment; filename=papers_export.csv');
    res.setHeader('Content-Type', 'text/csv');
    res.send(csvContent);
  } catch (err) {
    console.error('❌ CSV export error:', err);
    res.status(500).json({ error: 'Server error exporting CSV' });
  }
});


// Serve index.html
app.get('/', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

const PORT = 3000;
app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
