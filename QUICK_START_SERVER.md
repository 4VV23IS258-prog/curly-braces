# 🚀 Quick Start - Privacy Guard Server

## ⚡ 30-Second Setup

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Start Server
```bash
npm run dev
```

### 3. Open Browser
Visit: **http://localhost:3000**

---

## 📍 Server Location

All server files are in the **`server/`** folder:

```
server/
├── app.js                    # Main server
├── package.json             # Dependencies
├── views/                   # HTML pages
│   ├── index.html          # Landing page
│   ├── features.html       # Features
│   ├── why-us.html         # Why Choose Us
│   ├── api-docs.html       # API Docs
│   ├── extract.html        # Extraction Tool
│   └── 404.html            # Error page
└── public/                  # Static files
    ├── css/style.css       # Styles
    └── js/main.js          # JavaScript
```

---

## 🌐 Available Pages

| URL | Page | Purpose |
|-----|------|---------|
| `http://localhost:3000/` | Landing | Overview & download |
| `http://localhost:3000/features` | Features | Feature documentation |
| `http://localhost:3000/why-us` | Why Us | Comparisons & benefits |
| `http://localhost:3000/api-docs` | API Docs | API reference |
| `http://localhost:3000/extract` | Extract | PII extraction tool |

---

## 📦 What's Included

✅ **Landing Page** - Hero section with feature overview
✅ **Features Page** - Comprehensive feature documentation
✅ **Why Choose Us** - Competitor comparison & testimonials
✅ **API Documentation** - Complete API reference with examples
✅ **Extraction Tool** - Client-side PII extraction from images
✅ **Dark Theme** - Professional dark UI consistent with extension
✅ **Responsive Design** - Works on desktop, tablet, mobile
✅ **Error Handling** - 404 page and proper error responses

---

## 🔧 Commands

```bash
# Navigate to server
cd server

# Install dependencies
npm install

# Start development server (with auto-reload)
npm run dev

# Start production server
npm start

# Stop server
Ctrl + C
```

---

## 🎯 Key Features

### Landing Page
- Hero section with extension overview
- Feature badges
- How it works (5 steps)
- Download options
- Navigation to all pages

### Features Page
- PII detection capabilities
- Redaction options
- Steganography explanation
- AI privacy analysis
- Use cases by industry
- Technical details

### Why Choose Us
- Unique selling points
- Competitor comparison table
- Technology overview
- Transparency philosophy
- Getting started guide
- User testimonials

### API Documentation
- Endpoint reference
- Request/response examples
- Data structures
- Error handling
- Code examples (JS, cURL, Python)
- Security info

### Extraction Tool
- File upload (drag & drop)
- Image preview
- PII extraction
- Results with metadata
- Image key display

---

## 🎨 Design

- **Theme**: Dark mode (GitHub-inspired)
- **Primary Color**: `#1f6feb` (blue)
- **Secondary Color**: `#58a6ff` (light blue)
- **Responsive**: Mobile, tablet, desktop

---

## 🔌 API Endpoints

### Extract PII
```
POST /api/extract-pii
Content-Type: application/json

{
  "imageData": "data:image/png;base64,..."
}
```

### Download Extension
```
GET /download-extension
```

---

## 📝 Content Sources

- **Features**: From `WHY NOT.md` - Core Features section
- **Why Choose Us**: From `WHY NOT.md` - Why Choose Privacy Guard section
- **Extraction Tool**: From `pii_extraction_tool.html` - Client-side logic

---

## 🚀 Deployment

### Heroku
```bash
heroku create privacy-guard-server
git push heroku main
```

### Docker
```bash
docker build -t privacy-guard-server .
docker run -p 3000:3000 privacy-guard-server
```

### Traditional Server
```bash
npm install
npm start
```

---

## 📞 Troubleshooting

### Port Already in Use
```bash
PORT=8080 npm start
```

### Dependencies Not Installed
```bash
rm -rf node_modules package-lock.json
npm install
```

### Server Won't Start
```bash
# Check Node.js version
node --version

# Should be v14 or higher
```

---

## 📚 Documentation

For more details, see:
- `server/README.md` - Comprehensive server documentation
- `SERVER_FILES_LOCATION.md` - File structure and descriptions
- `SERVER_SETUP_COMPLETE.md` - Complete setup summary

---

## ✅ Verification

After starting the server, verify everything works:

1. ✅ Landing page loads: http://localhost:3000
2. ✅ Features page loads: http://localhost:3000/features
3. ✅ Why Us page loads: http://localhost:3000/why-us
4. ✅ API docs load: http://localhost:3000/api-docs
5. ✅ Extraction tool loads: http://localhost:3000/extract
6. ✅ 404 page works: http://localhost:3000/nonexistent

---

## 🎉 You're All Set!

The Privacy Guard server is ready to use. Start with:

```bash
cd server
npm install
npm run dev
```

Then visit: **http://localhost:3000**

---

**🛡️ Privacy Guard Server - Protecting Your Data**
