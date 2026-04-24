# 🔧 Privacy Guard Extension Troubleshooting

## "Extension context unavailable" Error

This error means the content script can't communicate with the background script. Here's how to fix it:

### Quick Fixes

1. **Reload the Extension**
   ```
   1. Go to chrome://extensions/
   2. Find "Privacy Guard" extension
   3. Click the reload button (🔄)
   4. Refresh the webpage
   ```

2. **Check Extension is Enabled**
   ```
   1. Go to chrome://extensions/
   2. Make sure Privacy Guard toggle is ON
   3. Make sure "Developer mode" is enabled
   ```

3. **Verify Permissions**
   ```
   1. Click "Details" on the extension
   2. Check that these permissions are granted:
      - Read and change all your data on all websites
      - Store unlimited amount of client-side data
   ```

### Debug Steps

1. **Open Browser Console**
   ```
   1. Press F12 on any webpage
   2. Go to Console tab
   3. Look for red error messages
   ```

2. **Run Debug Script**
   ```javascript
   // Copy and paste this in the console:
   fetch('debug_extension.js').then(r=>r.text()).then(eval);
   ```

3. **Manual Test**
   ```javascript
   // Test if extension runtime is available:
   console.log('Runtime available:', Boolean(chrome?.runtime?.id));
   
   // Test message passing:
   chrome.runtime.sendMessage({type: 'FETCH_PRIVACY_POLICY', url: location.href})
     .then(console.log)
     .catch(console.error);
   ```

### Common Issues

| Error | Cause | Solution |
|-------|-------|----------|
| "Extension context unavailable" | Extension not loaded or crashed | Reload extension |
| "Cannot access chrome.runtime" | Content script not injected | Check permissions, reload page |
| "Gemini API key not configured" | Missing API key | Add key in extension popup |
| No privacy overlay appears | Extension disabled or error | Check console for errors |

### API Key Issues

1. **Get Gemini API Key**
   ```
   1. Go to https://makersuite.google.com/app/apikey
   2. Sign in with Google account
   3. Click "Create API Key"
   4. Copy the key
   ```

2. **Add API Key to Extension**
   ```
   1. Click extension icon in toolbar
   2. Paste API key in "Gemini API Key" field
   3. Enable "AI privacy analysis"
   4. Click "Save Settings"
   ```

3. **Test API Key**
   ```javascript
   // Test in console (replace YOUR_KEY):
   fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=YOUR_KEY', {
     method: 'POST',
     headers: {'Content-Type': 'application/json'},
     body: JSON.stringify({
       contents: [{parts: [{text: 'Hello'}]}]
     })
   }).then(r => r.json()).then(console.log);
   ```

### Extension Not Working At All

1. **Check Extension Load**
   ```
   1. Go to chrome://extensions/
   2. Look for any error messages in red
   3. Check that manifest.json is valid
   ```

2. **Reinstall Extension**
   ```
   1. Remove extension from chrome://extensions/
   2. Restart Chrome
   3. Load unpacked extension again
   ```

3. **Check Chrome Version**
   ```
   - Extension requires Chrome 88+ for Manifest V3
   - Go to chrome://settings/help to check version
   ```

### Still Not Working?

1. **Check Browser Console Logs**
   - Look for any JavaScript errors
   - Check Network tab for failed API calls

2. **Test on Different Sites**
   - Try google.com, facebook.com, etc.
   - Some sites may block extensions

3. **Verify Files**
   ```bash
   # Check all required files exist:
   ls -la manifest.json background.js content.js popup.html popup.js styles.css
   ```

### Debug Commands

Run these in the browser console for detailed debugging:

```javascript
// Check extension status
window.debugPrivacyGuard?.runAllChecks();

// Manually trigger privacy analysis
window.debugPrivacyGuard?.triggerPrivacyAnalysis();

// Test message passing
window.debugPrivacyGuard?.testMessagePassing();
```

### Contact & Support

If none of these solutions work:

1. Check the browser console for specific error messages
2. Note which website you're testing on
3. Include your Chrome version and OS
4. Try the test_extension.html file for isolated testing