const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const port = process.env.PORT || 3001;
const uploadDir = path.join(__dirname, 'uploads');
const outputDir = path.join(__dirname, 'gif');
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(outputDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 10 * 1024 * 1024 }
});

function isPng(filePath) {
  const signature = Buffer.alloc(8);
  const file = fs.openSync(filePath, 'r');
  fs.readSync(file, signature, 0, 8, 0);
  fs.closeSync(file);
  return signature.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
}

app.use(cors());
app.use('/downloads', express.static(outputDir));

// Gunakan endpoint ini untuk memaksa browser mengunduh file (bukan membukanya di tab).
app.get('/api/download/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  if (!filename.endsWith('.gif')) return res.status(400).json({ error: 'File tidak valid.' });

  const filePath = path.join(outputDir, filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File GIF tidak ditemukan.' });

  // Kirim file lebih dahulu, lalu hapus hasil konversi setelah transfer selesai.
  res.download(filePath, filename, error => {
    if (error) {
      if (!res.headersSent) res.status(500).json({ error: 'Gagal mengunduh GIF.' });
      return;
    }
    fs.rm(filePath, { force: true }, removeError => {
      if (removeError) console.error(`Gagal menghapus GIF ${filename}:`, removeError);
    });
  });
});

app.post('/api/convert', upload.single('sticker'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Silakan pilih file PNG.' });
  // Beberapa browser/Windows mengirim MIME kosong atau keliru untuk PNG.
  // Validasi berdasarkan signature file agar PNG yang valid tetap diterima.
  if (!isPng(req.file.path)) {
    fs.rmSync(req.file.path, { force: true });
    return res.status(400).json({ error: 'File yang diunggah bukan PNG yang valid.' });
  }

  const safeBase = `sticker-${crypto.randomUUID()}`;
  const pngPath = path.join(__dirname, `${safeBase}.png`);
  const gifPath = path.join(outputDir, `${safeBase}.gif`);
  fs.renameSync(req.file.path, pngPath);

  const python = process.env.PYTHON || 'python';
  const childProcess = spawn(python, ['make_gif.py'], { cwd: __dirname });
  let error = '';
  childProcess.stderr.on('data', chunk => { error += chunk.toString(); });

  childProcess.on('error', () => {
    fs.rmSync(pngPath, { force: true });
    res.status(500).json({ error: 'Python tidak dapat dijalankan. Pastikan Python sudah terpasang.' });
  });

  childProcess.on('close', code => {
    fs.rmSync(pngPath, { force: true });
    if (code !== 0 || !fs.existsSync(gifPath)) {
      return res.status(500).json({ error: error || 'Gagal membuat GIF.' });
    }
    res.json({ filename: `${safeBase}.gif`, url: `/downloads/${safeBase}.gif` });
  });
});

app.use((err, req, res, next) => {
  console.error('Upload error:', err);
  if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Ukuran file maksimal 10 MB.' });
  res.status(500).json({ error: err.message || 'Gagal memproses file yang diunggah.' });
});

app.listen(port, () => console.log(`API berjalan di http://localhost:${port}`));
