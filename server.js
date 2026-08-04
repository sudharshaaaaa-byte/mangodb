require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- 1. Connect to MongoDB ----
// Uses an environment variable in production (Atlas), falls back to local Mongo for dev
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mySearchApp';

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB at', MONGO_URI))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ---- 2. A flexible schema that can hold ANY kind of data ----
const itemSchema = new mongoose.Schema({
  title: { type: String, required: true },   // short label, shown in search results
  data: { type: mongoose.Schema.Types.Mixed, required: true }, // any JSON you want
  createdAt: { type: Date, default: Date.now }
});

const Item = mongoose.model('Item', itemSchema);

// ---- 3. Save new data ----
app.post('/api/items', async (req, res) => {
  try {
    const { title, data } = req.body;
    if (!title || data === undefined) {
      return res.status(400).json({ error: 'title and data are required' });
    }
    const item = await Item.create({ title, data });
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---- 4. Search stored data ----
app.get('/api/items/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      const all = await Item.find().sort({ createdAt: -1 }).limit(50);
      return res.json(all);
    }
    // Search by title (case-insensitive) OR anywhere inside the stored JSON data
    const regex = new RegExp(q, 'i');
    const items = await Item.find({ title: regex }).sort({ createdAt: -1 }).limit(100);

    // Also check inside the "data" field (stringified), since it can be any shape
    const all = await Item.find().sort({ createdAt: -1 });
    const dataMatches = all.filter(it =>
      JSON.stringify(it.data).toLowerCase().includes(q.toLowerCase())
    );

    // Merge + dedupe by _id
    const merged = [...items, ...dataMatches].reduce((acc, it) => {
      acc[it._id] = it;
      return acc;
    }, {});

    res.json(Object.values(merged));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---- 5. Delete an item (optional but handy) ----
app.delete('/api/items/:id', async (req, res) => {
  try {
    await Item.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));