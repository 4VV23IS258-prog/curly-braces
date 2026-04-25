# 📍 Server Files Location

## Complete Server Structure

All server files are located in the **`server/`** folder at the root of your project.

### 📂 File Listing

```
server/
├── app.js                          # Main Express server
├── package.json                    # Node.js dependencies
├── README.md                       # Server documentation
│
├── views/                          # HTML Pages
│   ├── index.html                 # Landing page (/)
│   ├── features.html              # Features page (/features)
│   ├── why-us.html                # Why Choose Us page (/why-us)
│   ├── api-docs.html              # API Documentation (/api-docs)
│   ├── extract.html               # PII Extraction Tool (/extract)
│   └── 404.html                   # 404 Error Page
│
└── public/                         # Static Files
    ├── css/
    │   └── style.css              # Global styles (dark theme)
    └── js/
        └── main.js                # Client-side utilities
```

## 🚀 How to Run

### Step 1: Navigate to Server Directory
```bash
cd server
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Start the Server
```bash
# Development mode (with auto-reload)
npm run dev

# OR Production mode
npm start
```

### Step 4: Access the Server
Open your browser and visit:
- **http://localhost:3000** - Landing page
- **http://localhost:3000/features** - Features
- **http://localhost:3000/why-us** - Why Choose Us
- **http://localhost:3000/api-docs** - API Documentation
- **http://localhost:3000/extract** - Extraction Tool

## 📄 File Descriptions

### Core Files

| File | Purpose |
|------|---------|
| `app.js` | Express server configuration and routing |
| `package.json` | Node.js dependencies and scripts |
| `README.md` | Detailed server documentation |

### HTML Pages (in `views/`)

| File | Route | Purpose |
|------|-------|---------|
| `index.html` | `/` | Landing page with hero section |
| `features.html` | `/features` | Comprehensive features documentation |
| `why-us.html` | `/why-us` | Why Choose Us with comparisons |
| `api-docs.html` | `/api-docs` | API documentation and examples |
| `extract.html` | `/extract` | PII extraction tool |
| `404.html` | (error) | 404 error page |

### Static Files (in `public/`)

| File | Purpose |
|------|---------|
| `css/style.css` | Global dark theme styles |
| `js/main.js` | Client-side utilities and helpers |

## 🎯 Key Features

### Landing Page (`index.html`)
- Hero section with extension overview
- Feature badges
- How it works section
- Download options
- Navigation to all pages

### Features Page (`features.html`)
- PII detection capabilities
- Redaction options
- Steganography explanation
- AI privacy analysis
- Use cases and industries
- Technical excellence

### Why Choose Us Page (`why-us.html`)
- Unique selling points
- Competitor comparison table
- Technology overview
- Transparency philosophy
- Getting started guide
- User testimonials

### API Documentation (`api-docs.html`)
- Endpoint documentation
- Request/response examples
- Data structures
- Error handling
- Usage examples (JavaScript, cURL, Python)
- Security considerations

### Extraction Tool (`extract.html`)
- File upload with drag-and-drop
- Image preview
- Client-side PII extraction
- Results with metadata
- Image key and timestamp

## 🔌 API Endpoints

### POST `/api/extract-pii`
Extract hidden PII from steganographic images

### GET `/download-extension`
Get extension download information

## 🎨 Styling

All pages use a consistent dark theme:
- **Primary Color**: `#1f6feb` (blue)
- **Secondary Color**: `#58a6ff` (light blue)
- **Background**: `#0d1117` (dark)
- **Text**: `#c9d1d9` (light gray)

Responsive design works on:
- Desktop (1200px+)
- Tablet (768px - 1199px)
- Mobile (< 768px)

## 📦 Dependencies

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "body-parser": "^1.20.2"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

## 🔐 Security

- Client-side image processing (no data sent to server)
- Input validation on all endpoints
- Proper error handling
- HTTPS recommended for production

## 📝 Configuration

### Environment Variables (optional)
Create a `.env` file in the `server/` directory:
```
PORT=3000
NODE_ENV=development
```

### Port Configuration
Default port: **3000**

To use a different port:
```bash
PORT=8080 npm start
```

## 🚀 Deployment Options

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
1. Install Node.js
2. Clone repository
3. Run `npm install`
4. Run `npm start`
5. Use PM2 for process management

## 📞 Support

For detailed information:
- Read `server/README.md` for comprehensive documentation
- Visit `/api-docs` for API reference
- Visit `/extract` to test the extraction tool
- Visit `/features` for feature documentation

## ✅ Checklist

- ✅ All 6 pages created (landing, features, why-us, api-docs, extract, 404)
- ✅ Express server configured with proper routing
- ✅ CSS styling with dark theme
- ✅ Client-side JavaScript utilities
- ✅ API endpoints for extraction
- ✅ Responsive design for all devices
- ✅ Documentation and README
- ✅ Package.json with dependencies

---

**🛡️ Server is ready to use!**

Start with: `cd server && npm install && npm run dev`

Then visit: **http://localhost:3000**
