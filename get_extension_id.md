# How to Get Your Chrome Extension ID

## Method 1: From Chrome Extensions Page
1. Open Chrome browser
2. Go to `chrome://extensions/`
3. Make sure "Developer mode" is enabled (toggle in top-right corner)
4. Find your "Privacy Guard" extension
5. Copy the **Extension ID** (32-character string like `abcdefghijklmnopqrstuvwxyz123456`)

## Method 2: From Extension Popup
1. Right-click on the Privacy Guard extension icon in Chrome toolbar
2. Select "Inspect popup" 
3. In the developer tools, look at the URL bar
4. The extension ID is the part after `chrome-extension://` and before the next `/`

## Method 3: From Extension Files
If you loaded the extension from a folder:
1. The extension ID changes each time you reload the extension
2. Always get the current ID from `chrome://extensions/` after loading

## Example Extension ID Format
```
abcdefghijklmnopqrstuvwxyz123456
```
- Exactly 32 characters
- Only lowercase letters a-z and numbers 0-9

## Next Step
Once you have your extension ID, run:
```bash
python setup_native_host.py YOUR_EXTENSION_ID_HERE
```

Replace `YOUR_EXTENSION_ID_HERE` with the actual 32-character ID you copied.