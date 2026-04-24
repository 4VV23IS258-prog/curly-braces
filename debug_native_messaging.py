#!/usr/bin/env python3
"""
Debug native messaging connection issues
"""

import json
import os
import sys
import struct
from pathlib import Path

def test_native_messaging_protocol():
    """Test if we can handle native messaging protocol"""
    print("🧪 Testing Native Messaging Protocol...")
    
    try:
        # Test message creation
        test_message = {
            "success": True,
            "policy_link": "https://example.com/privacy",
            "bullets": ["Test message from Python backend"]
        }
        
        # Test JSON serialization
        json_str = json.dumps(test_message)
        message_bytes = json_str.encode('utf-8')
        length_bytes = struct.pack('I', len(message_bytes))
        
        print(f"   ✅ Can create native messaging format")
        print(f"   📋 Message length: {len(message_bytes)} bytes")
        print(f"   📋 Length header: {length_bytes.hex()}")
        
        return True
        
    except Exception as e:
        print(f"   ❌ Native messaging protocol test failed: {e}")
        return False

def test_privacy_analyzer_import():
    """Test if privacy_analyzer can be imported and run"""
    print("\n🧪 Testing Privacy Analyzer Import...")
    
    try:
        from privacy_analyzer import PrivacyPolicyFinder
        finder = PrivacyPolicyFinder()
        print("   ✅ Privacy analyzer imports successfully")
        
        # Test with dummy data
        result = finder.get_privacy_policy_link("test.com", "dummy_key")
        if isinstance(result, dict) and 'success' in result:
            print("   ✅ Privacy analyzer returns proper format")
            return True
        else:
            print("   ❌ Privacy analyzer returns unexpected format")
            return False
            
    except Exception as e:
        print(f"   ❌ Privacy analyzer import failed: {e}")
        return False

def check_manifest_configuration():
    """Check if manifest is properly configured"""
    print("\n🧪 Testing Manifest Configuration...")
    
    manifest_path = Path("com.privacyguard.analyzer.json")
    if not manifest_path.exists():
        print("   ❌ Manifest file not found")
        return False
    
    try:
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        print(f"   ✅ Manifest loads successfully")
        print(f"   📋 Name: {manifest.get('name')}")
        print(f"   📋 Path: {manifest.get('path')}")
        print(f"   📋 Type: {manifest.get('type')}")
        
        origins = manifest.get('allowed_origins', [])
        if "EXTENSION_ID_PLACEHOLDER" in str(origins):
            print("   ⚠️  Extension ID is placeholder - this is the problem!")
            return False
        else:
            print(f"   ✅ Extension ID configured: {origins}")
            return True
            
    except Exception as e:
        print(f"   ❌ Manifest configuration test failed: {e}")
        return False

def check_chrome_installation():
    """Check if manifest is installed in Chrome directory"""
    print("\n🧪 Testing Chrome Installation...")
    
    if sys.platform == "win32":
        chrome_dir = Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    elif sys.platform == "darwin":
        chrome_dir = Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"
    else:
        chrome_dir = Path.home() / ".config/google-chrome/NativeMessagingHosts"
    
    print(f"   📂 Chrome directory: {chrome_dir}")
    
    if not chrome_dir.exists():
        print("   ❌ Chrome native messaging directory doesn't exist")
        return False
    
    manifest_file = chrome_dir / "com.privacyguard.analyzer.json"
    if not manifest_file.exists():
        print("   ❌ Manifest not installed in Chrome directory")
        return False
    
    try:
        with open(manifest_file, 'r') as f:
            manifest = json.load(f)
        
        print("   ✅ Manifest found in Chrome directory")
        
        origins = manifest.get('allowed_origins', [])
        if "EXTENSION_ID_PLACEHOLDER" in str(origins):
            print("   ❌ Installed manifest still has placeholder extension ID")
            return False
        else:
            print(f"   ✅ Installed manifest has extension ID configured")
            return True
            
    except Exception as e:
        print(f"   ❌ Error reading installed manifest: {e}")
        return False

def main():
    """Run all debugging tests"""
    print("🔧 Native Messaging Debug - Step by Step")
    print("=" * 50)
    
    tests = [
        test_native_messaging_protocol,
        test_privacy_analyzer_import,
        check_manifest_configuration,
        check_chrome_installation
    ]
    
    results = []
    for test in tests:
        results.append(test())
    
    print("\n" + "=" * 50)
    print("📊 Debug Results:")
    
    if not results[0]:
        print("❌ Native messaging protocol issue")
    elif not results[1]:
        print("❌ Python backend issue")
    elif not results[2]:
        print("❌ Local manifest configuration issue - Extension ID not set")
    elif not results[3]:
        print("❌ Chrome installation issue - Manifest not installed or wrong extension ID")
    else:
        print("✅ All tests passed - native messaging should work")
    
    print("\nNext steps based on results:")
    if not results[2] or not results[3]:
        print("1. We need to set up the extension ID and install to Chrome")
        print("2. Get your extension ID from chrome://extensions/")
        print("3. Run setup with your extension ID")

if __name__ == "__main__":
    main()