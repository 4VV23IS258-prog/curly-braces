# Privacy Guard Extension - Python Backend Setup

## Current Status
✅ **Chrome Extension**: Fully functional with PII detection and privacy policy analysis  
✅ **Python Backend**: Ready for AI-powered privacy policy link discovery  
⚠️ **Native Messaging**: Needs setup for Python integration  

## What's Working Now
1. **PII Detection**: OCR-based detection of emails, phone numbers, PAN, Aadhaar
2. **File Upload Protection**: Automatic scanning and redaction of sensitive files
3. **Privacy Policy Overlay**: Shows privacy policy information when visiting websites
4. **AI Integration**: Uses Gemini API to find privacy policy links

## Python Backend Features
The Python backend (`privacy_analyzer.py`) provides:
- **Fast AI Processing**: Uses Gemini API to find privacy policy links
- **Exact Prompt**: Uses your specified prompt: "give me the link to privacy policy of the given domain,without any other explaination or responce,just the link and nothing else"
- **Domain-Only Input**: Extension passes only the domain name to Python
- **Structured Output**: Returns formatted bullets for the overlay

## Setup Instructions

### Step 1: Install Python Dependencies
```bash
pip install -r requirements.txt
```

### Step 2: Get Your Extension ID
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Load your extension (if not already loaded)
4. Copy the Extension ID (32-character string under the extension name)

### Step 3: Setup Native Messaging Host
```bash
python setup_native_host.py YOUR_EXTENSION_ID_HERE
```

### Step 4: Add Your Gemini API Key
1. Get a Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Open the extension popup in Chrome
3. Add your API key in the settings

### Step 5: Test the Setup
1. Visit any website (e.g., google.com, facebook.com)
2. The privacy policy overlay should appear in the bottom-right
3. It should show AI-generated privacy policy link

## Testing the Python Backend

### Test 1: Basic Functionality
```bash
python test_backend_basic.py
```

### Test 2: With Real API Key
```bash
python test_python_backend.py YOUR_GEMINI_API_KEY
```

### Test 3: Native Messaging (after setup)
1. Load the extension in Chrome
2. Visit a website
3. Check browser console for any errors
4. The overlay should show AI-generated results

## Troubleshooting

### Extension Context Errors
If you see "Extension context unavailable":
1. Reload the extension at `chrome://extensions/`
2. Make sure the extension ID in the native messaging setup is correct
3. Check that the Python backend is properly installed

### Python Backend Not Found
If you see "Python backend not available":
1. Run the setup script again with correct extension ID
2. Make sure Python is in your system PATH
3. Verify the native messaging manifest is in the correct location

### API Key Issues
If you see "API key not configured":
1. Add your Gemini API key in the extension popup
2. Make sure the key is valid and has proper permissions

## Current Implementation Details

### Extension → Python Communication
1. **Extension** detects URL change
2. **Extension** extracts domain name (e.g., "google.com")
3. **Extension** sends domain + API key to Python via native messaging
4. **Python** calls Gemini API with exact prompt
5. **Python** returns structured response with privacy policy link
6. **Extension** displays results in overlay

### Fallback Behavior
- If Python backend is not available, extension shows helpful error message
- If API key is missing, extension prompts user to add it
- If AI call fails, extension shows the error details

## Next Steps
1. Run the setup script with your extension ID
2. Add your Gemini API key
3. Test on various websites
4. The system should work much faster than the previous JavaScript-only version!