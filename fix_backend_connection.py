#!/usr/bin/env python3
"""
One-command fix for backend connection
Usage: python fix_backend_connection.py YOUR_EXTENSION_ID
"""

import json
import os
import sys
import shutil
from pathlib import Path

def fix_native_messaging(extension_id):
    """Fix native messaging with the given extension ID"""
    print(f"🔧 Fixing backend connection for Extension ID: {extension_id}")
    
    current_dir = Path(__file__).parent.absolute()
    
    # Step 1: Update local manifest with correct extension ID and paths
    print("\n📝 Updating manifest configuration...")
    manifest_path = current_dir / "com.privacyguard.analyzer.json"
    
    try:
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        # For Windows, use python.exe with script as argument
        python_exe = sys.executable
        script_path = str(current_dir / "privacy_analyzer.py")
        
        manifest["path"] = python_exe
        manifest["arguments"] = [script_path]
        manifest["allowed_origins"] = [f"chrome-extension://{extension_id}/"]
        
        with open(manifest_path, 'w') as f:
            json.dump(manifest, f, indent=2)
        
        print(f"   ✅ Updated manifest:")
        print(f"      Python: {python_exe}")
        print(f"      Script: {script_path}")
        print(f"      Extension: {extension_id}")
        
    except Exception as e:
        print(f"   ❌ Failed to update manifest: {e}")
        return False
    
    # Step 2: Create Chrome directory and install manifest
    print("\n📂 Installing to Chrome...")
    chrome_dir = Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    
    try:
        # Create directory
        chrome_dir.mkdir(parents=True, exist_ok=True)
        print(f"   ✅ Chrome directory ready: {chrome_dir}")
        
        # Install manifest
        target_manifest = chrome_dir / "com.privacyguard.analyzer.json"
        shutil.copy2(manifest_path, target_manifest)
        print(f"   ✅ Manifest installed: {target_manifest}")
        
        # Verify installation
        with open(target_manifest, 'r') as f:
            installed = json.load(f)
        
        if extension_id in str(installed.get('allowed_origins', [])):
            print("   ✅ Installation verified!")
            return True
        else:
            print("   ❌ Verification failed")
            return False
            
    except Exception as e:
        print(f"   ❌ Installation failed: {e}")
        return False

def main():
    """Main function"""
    print("🚀 Backend Connection Fix")
    print("=" * 30)
    
    if len(sys.argv) != 2:
        print("❌ Please provide your Extension ID")
        print("\nUsage: python fix_backend_connection.py YOUR_EXTENSION_ID")
        print("\nTo get your Extension ID:")
        print("1. Go to chrome://extensions/")
        print("2. Find 'Privacy Guard' extension")
        print("3. Copy the ID (32-character string)")
        return
    
    extension_id = sys.argv[1].strip()
    
    # Basic validation
    if len(extension_id) != 32 or not extension_id.isalnum():
        print(f"❌ Invalid Extension ID format")
        print(f"   Expected: 32 alphanumeric characters")
        print(f"   Got: {len(extension_id)} characters")
        return
    
    print(f"✅ Extension ID: {extension_id}")
    
    # Fix the connection
    if fix_native_messaging(extension_id):
        print("\n🎉 Backend connection fixed!")
        print("\nNext steps:")
        print("1. Reload your Chrome extension (chrome://extensions/)")
        print("2. Visit any website")
        print("3. The privacy policy overlay should now work with Python backend!")
        print("4. If you still see errors, check the browser console")
    else:
        print("\n❌ Fix failed. Check error messages above.")

if __name__ == "__main__":
    main()