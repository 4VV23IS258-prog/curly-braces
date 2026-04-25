# Steganography Troubleshooting Guide

## ❌ Error: "Invalid data length detected. This image may not contain PII data."

This error occurs when the extraction tool cannot find valid steganographic data in the image. Here are the most common causes and solutions:

## 🔍 Diagnosis Steps

### Step 1: Verify the Image Source
**Problem**: The image was not processed by the Privacy Guard extension
**Solution**: Ensure you're using an image that was actually processed by the extension

1. Upload an image with PII data to `simple_file_upload.html`
2. Wait for the extension to process it (PII detection modal should appear)
3. Confirm masking and download the processed file
4. Use that downloaded file in the extraction tool

### Step 2: Test with Known Working Data
**Problem**: Algorithm mismatch or implementation issue
**Solution**: Use the debug test tools

1. Open `test_minimal_steganography.html`
2. Click "Create Test Image with PII" 
3. Click "Extract PII Data"
4. If this works, the algorithms are correct

### Step 3: Check Extension Status
**Problem**: Extension not properly loaded or active
**Solution**: Verify extension status

1. Go to `chrome://extensions/`
2. Ensure "Privacy Guard" is enabled
3. Check for any error messages
4. Try reloading the extension if needed

## 🛠️ Testing Tools

### 1. Minimal Test (`test_minimal_steganography.html`)
- Tests embedding and extraction with identical algorithms
- Shows detailed debug logs
- Verifies the core steganography functionality

### 2. Debug Test (`test_steganography_debug.html`)
- Comprehensive debugging with step-by-step logs
- Tests both synthetic and real image data
- Shows exact bit-level operations

### 3. Complete Workflow (`test_complete_workflow.html`)
- End-to-end testing guide
- Links to all test tools
- Step-by-step verification process

## 🔧 Common Issues and Fixes

### Issue 1: Extension Not Processing Files
**Symptoms**: No PII detection modal appears
**Causes**: 
- Extension not loaded
- File type not supported
- No PII detected in image

**Solutions**:
```javascript
// Check if extension is loaded
console.log('Extension available:', typeof chrome !== 'undefined' && chrome.runtime);

// Check console for extension errors
// Look for messages starting with "PII extension" or "Privacy Guard"
```

### Issue 2: Steganography Module Not Loading
**Symptoms**: Console errors about steganography.js
**Causes**:
- File not in web_accessible_resources
- Network issues
- Extension context problems

**Solutions**:
1. Check `manifest.json` includes `steganography.js` in `web_accessible_resources`
2. Reload the extension
3. Check browser console for loading errors

### Issue 3: Data Corruption
**Symptoms**: Extraction fails with parse errors
**Causes**:
- Image compression
- File format conversion
- Incomplete embedding

**Solutions**:
1. Use PNG format (lossless compression)
2. Avoid re-saving/editing the image
3. Check image dimensions match original

## 📊 Debug Information

When extraction fails, check these values in the console:

```javascript
// Expected values for valid steganographic images:
// - Length binary: 32-bit value representing JSON string length
// - Data length: Reasonable value (50-5000 characters typically)
// - Magic header: "PG_PII_"
// - Image key: 8-character alphanumeric string
```

### Valid Debug Output Example:
```
[12:34:56] 🔍 Starting PII extraction from image...
[12:34:56] 🔑 Generated Image Key: a1b2c3d4
[12:34:56] 📏 Length binary: 00000000000000000000000110010110
[12:34:56] 📏 Expected JSON string length: 406 characters
[12:34:56] 📦 Total bits extracted: 3280
[12:34:56] 📦 Extracted JSON string: {"header":"PG_PII_",...}
[12:34:56] ✅ Extraction successful: 2 PII records found
```

### Invalid Debug Output Example:
```
[12:34:56] 🔍 Starting PII extraction from image...
[12:34:56] 🔑 Generated Image Key: x9y8z7w6
[12:34:56] 📏 Length binary: 11111111111111111111111111111111
[12:34:56] 📏 Expected JSON string length: 4294967295 characters
[12:34:56] ❌ Invalid data length detected: 4294967295
```

## 🎯 Quick Fix Checklist

1. ✅ **Use extension-processed image**: Upload through `simple_file_upload.html`
2. ✅ **Check file format**: Use PNG for best results
3. ✅ **Verify extension active**: Check chrome://extensions/
4. ✅ **Test with debug tool**: Use `test_minimal_steganography.html`
5. ✅ **Check console logs**: Look for detailed error messages
6. ✅ **Try different image**: Some images may not have enough capacity

## 🔄 Step-by-Step Recovery Process

### If Extraction Fails:

1. **Test the algorithms**:
   ```bash
   Open: test_minimal_steganography.html
   Click: "Create Test Image with PII"
   Click: "Extract PII Data"
   Result: Should work without errors
   ```

2. **Create a fresh test image**:
   ```bash
   Open: simple_file_upload.html
   Upload: Image with visible PII (email, phone, etc.)
   Wait: For extension processing modal
   Confirm: Enable masking for detected PII
   Download: The processed file
   ```

3. **Extract from fresh image**:
   ```bash
   Open: pii_extraction_tool.html
   Upload: The downloaded processed file
   Click: "Extract PII Data"
   Result: Should show original PII data
   ```

## 📞 Still Having Issues?

If the problem persists after following this guide:

1. **Check browser console** for detailed error messages
2. **Try the debug tools** to isolate the issue
3. **Verify extension permissions** are granted
4. **Test with a simple image** containing clear PII text
5. **Ensure image hasn't been compressed** or modified after processing

The steganography feature is designed to be robust, but it requires the exact image output from the Privacy Guard extension to work correctly.