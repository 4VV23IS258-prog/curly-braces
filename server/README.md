# Privacy Guard Server

A dummy server for the Privacy Guard Chrome Extension that provides landing pages, API documentation, and an extraction tool for steganographic images.

## 📁 Project Structure

```
server/
├── app.js                 # Express server configuration
├── package.json          # Node.js dependencies
├── README.md            # This file
├── views/               # HTML pages
│   ├── index.html       # Landing page
│   ├── features.html    # Features page
│   ├── why-us.html      # Why Choose Us page
│   ├── api-docs.html    # API documentation
│   ├── extract.html     # PII extraction tool
│   └── 404.html         # 404 error page
└── public/              # Static files
    ├── css/
    │   └── style.css    # Global styles
    └── js/
        └── main.js      # Client-side JavaScript
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. Navigate to the server directory:
```bash
cd server
```

2. Install dependencies:
```bash
npm install
```

### Running the Server

**Development mode** (with auto-reload):
```bash
npm run dev
```

**Production mode**:
```bash
npm start
```

The server will start on `http://localhost:3000`

## 📄 Pages

### 1. **Landing Page** (`/`)
- Hero section with extension overview
- Key features showcase
- How it works section
- Download options
- Call-to-action buttons

### 2. **Features Page** (`/features`)
- Comprehensive feature list
- PII detection capabilities
- Redaction options
- Steganography explanation
- AI privacy analysis
- Use cases and industries
- Technical excellence details

### 3. **Why Choose Us Page** (`/why-us`)
- Comparison with competitors
- Unique selling points
- Technology overview
- Transparency and open source philosophy
- Getting started guide
- User testimonials

### 4. **API Documentation** (`/api-docs`)
- API overview
- Authentication details
- Endpoint documentation
- Request/response examples
- Data structures
- Error handling
- Usage examples (JavaScript, cURL, Python)
- Security considerations

### 5. **Extraction Tool** (`/extract`)
- File upload interface
- Image preview
- PII extraction functionality
- Results display with metadata
- Client-side processing for security

### 6. **404 Page** (error handling)
- User-friendly error message
- Navigation back to home

## 🔌 API Endpoints

### POST `/api/extract-pii`
Extract hidden PII data from steganographic images.

**Request:**
```json
{
  "imageData": "data:image/png;base64,iVBORw0KGgo...",
  "imageKey": "00aqteo0"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "header": "PG_PII_",
    "version": "v1.0",
    "timestamp": 1704067314548,
    "pii": [...]
  },
  "imageKey": "00aqteo0",
  "bitsExtracted": 1512,
  "message": "Successfully extracted 2 PII records"
}
```

### GET `/download-extension`
Get information about downloading the Privacy Guard extension.

## 🎨 Styling

The server uses a dark theme consistent with the Privacy Guard extension:
- Primary color: `#1f6feb` (blue)
- Secondary color: `#58a6ff` (light blue)
- Background: `#0d1117` (dark)
- Text: `#c9d1d9` (light gray)

All styles are defined in `public/css/style.css` and are responsive for mobile devices.

## 🔐 Security Features

- Content Security Policy headers
- No sensitive data stored on server
- Client-side image processing for extraction tool
- HTTPS recommended for production
- Input validation on all endpoints

## 📦 Dependencies

- **express**: Web framework
- **body-parser**: Request body parsing

## 🛠️ Development

### Adding New Pages

1. Create a new HTML file in `views/`
2. Add a route in `app.js`:
```javascript
app.get('/new-page', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'new-page.html'));
});
```
3. Add navigation link in the navbar

### Customizing Styles

Edit `public/css/style.css` to modify:
- Colors (CSS variables at the top)
- Layout and spacing
- Responsive breakpoints
- Component styles

### Adding API Endpoints

Add new routes in `app.js`:
```javascript
app.post('/api/new-endpoint', (req, res) => {
  // Handle request
  res.json({ success: true, data: {} });
});
```

## 📝 Environment Variables

Create a `.env` file in the server directory:
```
PORT=3000
NODE_ENV=development
```

## 🚀 Deployment

### Heroku
```bash
heroku create privacy-guard-server
git push heroku main
```

### Docker
```dockerfile
FROM node:16
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### Traditional Server
1. Install Node.js on your server
2. Clone the repository
3. Install dependencies: `npm install`
4. Start the server: `npm start`
5. Use a process manager like PM2 to keep it running

## 📞 Support

For issues or questions:
- Check the API documentation at `/api-docs`
- Review the extraction tool at `/extract`
- Visit the features page at `/features`

## 📄 License

Privacy Guard Server is part of the Privacy Guard Chrome Extension project.

## 🔗 Related Resources

- [Privacy Guard Chrome Extension](../)
- [PII Extraction Tool](./views/extract.html)
- [API Documentation](./views/api-docs.html)
- [Features](./views/features.html)
