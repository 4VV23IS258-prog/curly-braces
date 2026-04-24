#!/usr/bin/env python3
"""
Step 2: Diagnostic script to check the current state
"""

import json
import os
import sys
from pathlib import Path

def check_current_directory():
    """Check what files we have in current directory"""
    print("📁 Current Directory Check:")
    print(f"   Working directory: {os.getcwd()}")
    
    required_files = [
        "privacy_analyzer.py",
        "com.privacyguard.analyzer.json", 
        "manifest.json",
        "background.js"
    ]
    
    for file_name in required_files:
        if Path(file_name).exists():
            print(f"   ✅ {file_name}")
        else:
            print(f"   ❌ {file_name} (missing)")

def check_native_messaging_manifest():
    """Check the current native messaging manifest"""
    print("\n🔍 Native Messaging Manifest Check:")
    
    manifest_path = Path("com.privacyguard.analyzer.json")
    if not manifest_path.exists():
        print("   ❌ com.privacyguard.analyzer.json not found")
        return
    
    try:
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        print(f"   ✅ Manifest file exists")
        print(f"   📋 Name: {manifest.get('name', 'NOT SET')}")
        print(f"   📋 Path: {manifest.get('path', 'NOT SET')}")
        print(f"   📋 Type: {manifest.get('type', 'NOT SET')}")
        
        origins = manifest.get('allowed_origins', [])
        print(f"   📋 Allowed Origins: {origins}")
        
        if "EXTENSION_ID_PLACEHOLDER" in str(origins):
            print("   ⚠️  Extension ID is still placeholder - needs to be set")
        else:
            print("   ✅ Extension ID appears to be configured")
            
    except Exception as e:
        print(f"   ❌ Error reading manifest: {e}")

def check_chrome_native_messaging_dir():
    """Check Chrome's native messaging directory"""
    print("\n🔍 Chrome Native Messaging Directory Check:")
    
    if sys.platform == "win32":
        native_dir = Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    elif sys.platform == "darwin":
        native_dir = Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"
    else:
        native_dir = Path.home() / ".config/google-chrome/NativeMessagingHosts"
    
    print(f"   📂 Expected directory: {native_dir}")
    
    if native_dir.exists():
        print("   ✅ Chrome native messaging directory exists")
        
        target_manifest = native_dir / "com.privacyguard.analyzer.json"
        if target_manifest.exists():
            print("   ✅ Our manifest file is installed in Chrome directory")
            
            try:
                with open(target_manifest, 'r') as f:
                    manifest = json.load(f)
                print(f"   📋 Installed manifest origins: {manifest.get('allowed_origins', [])}")
            except Exception as e:
                print(f"   ❌ Error reading installed manifest: {e}")
        else:
            print("   ❌ Our manifest file is NOT installed in Chrome directory")
    else:
        print("   ❌ Chrome native messaging directory does not exist")

def check_python_environment():
    """Check Python environment"""
    print("\n🐍 Python Environment Check:")
    print(f"   📋 Python version: {sys.version}")
    print(f"   📋 Python executable: {sys.executable}")
    print(f"   📋 Platform: {sys.platform}")
    
    try:
        import google.generativeai
        print("   ✅ google.generativeai library available")
    except ImportError:
        print("   ❌ google.generativeai library not found")

def main():
    """Run all diagnostic checks"""
    print("🔧 Privacy Guard Extension - Step 2 Diagnostics")
    print("=" * 60)
    
    check_current_directory()
    check_native_messaging_manifest()
    check_chrome_native_messaging_dir()
    check_python_environment()
    
    print("\n" + "=" * 60)
    print("📋 DIAGNOSIS SUMMARY:")
    print("1. If extension ID shows 'EXTENSION_ID_PLACEHOLDER', we need your real extension ID")
    print("2. If manifest is not in Chrome directory, we need to run setup")
    print("3. If Python libraries are missing, we need to install them")
    print("\nNext: Get your extension ID from chrome://extensions/ and tell me what it is")

if __name__ == "__main__":
    main()