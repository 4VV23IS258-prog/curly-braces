# Firebase Setup for Steganography Feature

## 🔥 Firebase Configuration Required

The steganography feature uses Firebase Realtime Database to securely store secret keys. Here's how to set it up:

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project" or "Add project"
3. Enter project name: `privacy-guard-extension`
4. Enable Google Analytics (optional)
5. Click "Create project"

## Step 2: Enable Realtime Database

1. In your Firebase project, go to **Build** → **Realtime Database**
2. Click "Create Database"
3. Choose location (e.g., United States)
4. Start in **test mode** for now (we'll secure it later)
5. Click "Done"

## Step 3: Get Configuration Keys

1. Go to **Project Settings** (gear icon)
2. Scroll down to "Your apps" section
3. Click "Web" icon (</>) to add a web app
4. Enter app nickname: `Privacy Guard Extension`
5. Click "Register app"
6. Copy the configuration object

## Step 4: Update Extension Configuration

Replace the Firebase config in `steganography.js`:

```javascript
const FIREBASE_CONFIG = {
  apiKey: "your-actual-api-key-here",
  authDomain: "your-project-id.firebaseapp.com",
  databaseURL: "https://your-project-id-default-rtdb.firebaseio.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:your-app-id"
};
```

## Step 5: Configure Database Security Rules

In Firebase Console → Realtime Database → Rules, update to:

```json
{
  "rules": {
    "secret_keys": {
      ".read": false,
      ".write": true,
      "$imageId": {
        ".validate": "newData.hasChildren(['key', 'algorithm', 'timestamp', 'version'])"
      }
    }
  }
}
```

## Step 6: Test the Integration

1. Load the extension with updated Firebase config
2. Upload an image with PII
3. Check Firebase Console → Realtime Database
4. You should see entries under `secret_keys/`

## 🔐 How It Works

### Data Storage Structure
```
secret_keys/
  ├── imageId_1/
  │   ├── key: "secret_key_string"
  │   ├── algorithm: "LSB_2bit"
  │   ├── timestamp: 1640995200000
  │   └── version: "v1.0"
  └── imageId_2/
      ├── key: "another_secret_key"
      └── ...
```

### Security Features
- **Unique Image IDs**: Each image gets a unique identifier
- **Secret Keys**: 32-character random keys for each image
- **Algorithm Tracking**: Records which steganography method was used
- **Timestamp**: When the data was embedded
- **Version Control**: Tracks steganography version for compatibility

## 🛡️ Security Considerations

### Production Security Rules
For production, use more restrictive rules:

```json
{
  "rules": {
    "secret_keys": {
      ".read": "auth != null",
      ".write": "auth != null",
      "$imageId": {
        ".validate": "newData.hasChildren(['key', 'algorithm', 'timestamp', 'version']) && newData.child('key').isString() && newData.child('algorithm').isString()"
      }
    }
  }
}
```

### Additional Security Measures
1. **Enable Firebase Authentication** for user-specific keys
2. **Use HTTPS only** for all communications
3. **Implement key rotation** for enhanced security
4. **Add rate limiting** to prevent abuse
5. **Monitor database usage** for suspicious activity

## 🧪 Testing

Use `test_steganography.html` to test the complete workflow:
1. Upload test image
2. Simulate PII detection
3. Apply steganography
4. Verify data is hidden and key is stored

## 📊 Current Implementation Status

✅ **Implemented:**
- LSB steganography with 2-bit embedding
- Firebase integration for key storage
- Unique image ID generation
- JSON data format for PII storage
- Error handling and fallbacks

⏳ **Next Phase (when you're ready):**
- PII extraction from steganographic images
- Key retrieval and data decoding
- User interface for data recovery

The steganography feature is now ready to hide PII data securely in images!