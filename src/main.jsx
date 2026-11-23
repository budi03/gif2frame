import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectFile = selected => {
    if (!selected) return;
    // Browser kadang memberi MIME kosong untuk file PNG; ekstensi juga diterima.
    const isPng = selected.type === 'image/png' || selected.name.toLowerCase().endsWith('.png');
    if (!isPng) return setError('Gunakan file dengan format PNG.');
    setFile(selected); setResult(null); setError('');
  };

  const chooseFile = event => selectFile(event.target.files?.[0]);
  const dropFile = event => {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  };
  const clearFile = () => {
    setFile(null); setResult(null); setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const convert = async () => {
    if (!file) return setError('Pilih sticker PNG terlebih dahulu.');
    setLoading(true); setError(''); setResult(null);
    const data = new FormData();
    data.append('sticker', file);
    try {
      const response = await fetch(`${API_URL}/api/convert`, { method: 'POST', body: data });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setResult({ ...body, url: `${API_URL}${body.url}` });
    } catch (err) { setError(err.message || 'Terjadi kesalahan.'); }
    finally { setLoading(false); }
  };

  return <main>
    <section className="card">
      <header><span className="mark">✦</span><div><p className="eyebrow">GIF MAKER</p><h1>Sticker PNG ke GIF</h1></div></header>
      <p className="intro">Unggah sticker PNG transparan, lalu kami ubah menjadi GIF bergerak dengan putaran halus.</p>
      <div
        className={`dropzone ${file ? 'has-file' : ''} ${dragging ? 'is-dragging' : ''}`}
        role="button" tabIndex="0"
        onClick={() => inputRef.current?.click()}
        onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && inputRef.current?.click()}
        onDragEnter={event => { event.preventDefault(); setDragging(true); }}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={event => { event.preventDefault(); setDragging(false); }}
        onDrop={dropFile}
      >
        <input ref={inputRef} type="file" accept=".png,image/png" onChange={chooseFile} />
        {preview ? <img src={preview} alt="Preview sticker" /> : <><strong>Tarik & lepas file PNG di sini</strong><span>atau klik untuk memilih file</span></>}
      </div>
      {file && <div className="file-row"><span>{file.name}</span><button className="text-button" onClick={clearFile}>Ganti</button></div>}
      {error && <p className="message error">{error}</p>}
      <button className="primary" disabled={loading || !file} onClick={convert}>{loading ? 'Sedang membuat GIF…' : 'Buat GIF'}</button>
      {result && <section className="result"><p className="success">GIF Anda sudah siap.</p><img src={result.url} alt="GIF hasil konversi" /><a href={`${API_URL}/api/download/${encodeURIComponent(result.filename)}`}>Unduh GIF</a></section>}
      <p className="note">PNG saja · Maksimal 10 MB · Transparansi akan dipertahankan</p>
    </section>
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
