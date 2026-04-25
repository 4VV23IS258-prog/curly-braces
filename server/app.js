const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/features', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'features.html'));
});

app.get('/why-us', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'why-us.html'));
});

app.get('/api-docs', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'api-docs.html'));
});

app.get('/extract', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'extract.html'));
});

// API endpoint for extracting PII from steganographic images
app.post('/api/extract-pii', (req, res) => {
  try {
    const { imageData } = req.body;
    
    if (!imageData) {
      return res.status(400).json({
        success: false,
        error: 'No image data provided'
      });
    }

    // The extraction logic will be handled by the client-side JavaScript
    // This endpoint is here for future server-side processing if needed
    res.json({
      success: true,
      message: 'Image received. Processing on client-side for security.'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Download extension
app.get('/download-extension', (req, res) => {
  // In a real scenario, this would serve the extension zip file
  res.json({
    success: true,
    message: 'Extension download would be served here',
    downloadUrl: 'https://chrome.google.com/webstore/detail/privacy-guard'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'views', '404.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Privacy Guard Server running on http://localhost:${PORT}`);
  console.log(`📄 Landing page: http://localhost:${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`🔍 Extract Tool: http://localhost:${PORT}/extract`);
  console.log(`⭐ Features: http://localhost:${PORT}/features`);
  console.log(`💡 Why Us: http://localhost:${PORT}/why-us`);
});
