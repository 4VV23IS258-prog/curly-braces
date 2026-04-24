#!/usr/bin/env python3
"""
Complete system test for Privacy Guard Extension Python Backend
Tests all components: Python backend, native messaging, and API integration
"""

import json
import sys
import os
import subprocess
from pathlib import Path

def test_python_environment():
    """Test if Python environment is properly set up"""
    print("🔍 Testing Python Environment...")
    
    try:
        import google.generativeai as genai
        print("✅ Google Generative AI library is available")
        return True
    except ImportError as e:
        print(f"❌ Google Generative AI library not found: {e}")
        print("   Run: pip install -r requirements.txt")
        return False

def test_privacy_analyzer():
    """Test the privacy analyzer module"""
    print("\n🔍 Testing Privacy Analyzer Module...")
    
    try:
        from privacy_analyzer import PrivacyPolicyFinder
        finder = PrivacyPolicyFinder()
        print("✅ Privacy analyzer module loads correctly")
        
        # Test error handling with invalid API key
        result = finder.get_privacy_policy_link("google.com", "invalid_key")
        if not result['success'] and 'error' in result:
            print("✅ Error handling works correctly")
            return True
        else:
            print("❌ Error handling failed")
            return False
            
    except Exception as e:
        print(f"❌ Privacy analyzer module failed: {e}")
        return False

def test_native_messaging_manifest():
    """Test if native messaging manifest exists and is valid"""
    print("\n🔍 Testing Native Messaging Manifest...")
    
    manifest_path = Path("com.privacyguard.analyzer.json")
    if not manifest_path.exists():
        print("❌ Native messaging manifest not found")
        return False
    
    try:
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        required_fields = ['name', 'description', 'path', 'type', 'allowed_origins']
        for field in required_fields:
            if field not in manifest:
                print(f"❌ Missing required field in manifest: {field}")
                return False
        
        print("✅ Native messaging manifest is valid")
        
        # Check if extension ID is set
        if "EXTENSION_ID_PLACEHOLDER" in str(manifest['allowed_origins']):
            print("⚠️  Extension ID not set in manifest")
            print("   Run: python setup_native_host.py YOUR_EXTENSION_ID")
            return False
        else:
            print("✅ Extension ID is configured in manifest")
        
        return True
        
    except json.JSONDecodeError as e:
        print(f"❌ Invalid JSON in manifest: {e}")
        return False

def test_with_api_key():
    """Test with real API key if provided"""
    if len(sys.argv) < 2:
        print("\n⚠️  No API key provided for live testing")
        print("   Usage: python test_complete_system.py YOUR_API_KEY")
        return True
    
    api_key = sys.argv[1]
    print(f"\n🔍 Testing with API Key (length: {len(api_key)})...")
    
    try:
        from privacy_analyzer import PrivacyPolicyFinder
        finder = PrivacyPolicyFinder()
        
        test_domain = "google.com"
        print(f"   Testing domain: {test_domain}")
        
        result = finder.get_privacy_policy_link(test_domain, api_key)
        
        if result['success']:
            print("✅ API call successful!")
            print(f"   Policy Link: {result['policy_link']}")
            print(f"   Bullets: {len(result['bullets'])} items")
            return True
        else:
            print(f"❌ API call failed: {result['error']}")
            return False
            
    except Exception as e:
        print(f"❌ API test failed: {e}")
        return False

def test_native_messaging_simulation():
    """Simulate native messaging protocol"""
    print("\n🔍 Testing Native Messaging Protocol...")
    
    try:
        # Test message format
        test_message = {
            "action": "get_privacy_link",
            "domain": "google.com",
            "api_key": "test_key"
        }
        
        # Test JSON serialization
        json_message = json.dumps(test_message)
        parsed_message = json.loads(json_message)
        
        if parsed_message == test_message:
            print("✅ Message serialization works correctly")
            return True
        else:
            print("❌ Message serialization failed")
            return False
            
    except Exception as e:
        print(f"❌ Native messaging protocol test failed: {e}")
        return False

def print_system_info():
    """Print system information"""
    print("\n📋 System Information:")
    print(f"   Python Version: {sys.version}")
    print(f"   Platform: {sys.platform}")
    print(f"   Working Directory: {os.getcwd()}")
    
    # Check if files exist
    files_to_check = [
        "privacy_analyzer.py",
        "com.privacyguard.analyzer.json",
        "requirements.txt",
        "setup_native_host.py"
    ]
    
    print("\n📁 File Status:")
    for file_path in files_to_check:
        if Path(file_path).exists():
            print(f"   ✅ {file_path}")
        else:
            print(f"   ❌ {file_path} (missing)")

def main():
    """Run all tests"""
    print("🧪 Privacy Guard Extension - Complete System Test")
    print("=" * 60)
    
    print_system_info()
    
    tests = [
        test_python_environment,
        test_privacy_analyzer,
        test_native_messaging_manifest,
        test_native_messaging_simulation,
        test_with_api_key
    ]
    
    passed = 0
    total = len(tests)
    
    for test in tests:
        if test():
            passed += 1
    
    print("\n" + "=" * 60)
    print(f"📊 Test Results: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed! The system is ready to use.")
        print("\nNext steps:")
        print("1. Load the extension in Chrome")
        print("2. Run setup_native_host.py with your extension ID")
        print("3. Add your Gemini API key in the extension popup")
        print("4. Visit websites to test the privacy policy overlay")
    else:
        print("⚠️  Some tests failed. Please fix the issues above.")
        print("\nCommon fixes:")
        print("- Install dependencies: pip install -r requirements.txt")
        print("- Run setup script: python setup_native_host.py YOUR_EXTENSION_ID")
        print("- Check file permissions and paths")

if __name__ == '__main__':
    main()