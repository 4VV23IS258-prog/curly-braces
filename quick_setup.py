#!/usr/bin/env python3
"""
Quick setup script for Privacy Guard Extension Python Backend
This script helps you get your extension ID and set up native messaging
"""

import json
import os
import sys
import shutil
from pathlib import Path

def get_chrome_native_messaging_dir():
    """Get the Chrome native messaging directory for the current OS"""
    if sys.platform == "win32":
        return Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    elif sys.platform == "darwin":
        return Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"
    else:  # Linux
        return Path.home() / ".config/google-chrome/NativeMessagingHosts"

def show_extension_id_instructions():
    """Show instructions for getting extension ID"""
    print("🔍 HOW TO GET YOUR EXTENSION ID:")
    print("=" * 50)
    print("1. Open Chrome browser")
    print("2. Go to: chrome://extensions/")
    print("3. Make sure 'Developer mode' is ON (toggle in top-right)")
    print("4. Find your 'Privacy Guard' extension")
    print("5. Copy the Extension ID (32-character string)")
    print("   Example: abcdefghijklmnopqrstuvwxyz123456")
    print()
    print("📋 The Extension ID should be exactly 32 characters")
    print("   and contain only lowercase letters and numbers")
    print()

def validate_extension_id(ext_id):
    """Validate extension ID format"""
    if not ext_id:
        return False, "Extension ID cannot be empty"
    
    if len(ext_id) != 32:
        return False, f"Extension ID must be 32 characters, got {len(ext_id)}"
    
    if not ext_id.isalnum():
        return False, "Extension ID must contain only letters and numbers"
    
    if not ext_id.islower():
        return False, "Extension ID must be lowercase"
    
    return True, "Valid extension ID"

def setup_native_messaging(extension_id):
    """Set up native messaging with the given extension ID"""
    try:
        current_dir = Path(__file__).parent.absolute()
        
        # Update the manifest with correct paths and extension ID
        manifest_path = current_dir / "com.privacyguard.analyzer.json"
        
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        # Update paths
        if sys.platform == "win32":
            # On Windows, use python.exe with full path to the script
            python_exe = sys.executable
            script_path = str(current_dir / "privacy_analyzer.py")
            manifest["path"] = python_exe
            manifest["arguments"] = [script_path]
        else:
            manifest["path"] = str(current_dir / "privacy_analyzer.py")
            # Make script executable on Unix systems
            os.chmod(current_dir / "privacy_analyzer.py", 0o755)
        
        # Update extension ID
        manifest["allowed_origins"] = [f"chrome-extension://{extension_id}/"]
        
        # Write updated manifest to local directory first
        with open(manifest_path, 'w') as f:
            json.dump(manifest, f, indent=2)
        
        print(f"✅ Updated local manifest with extension ID: {extension_id}")
        
        # Get Chrome native messaging directory
        native_dir = get_chrome_native_messaging_dir()
        native_dir.mkdir(parents=True, exist_ok=True)
        
        # Copy manifest to Chrome directory
        target_manifest = native_dir / "com.privacyguard.analyzer.json"
        shutil.copy2(manifest_path, target_manifest)
        
        print(f"✅ Installed native messaging host to: {target_manifest}")
        print(f"✅ Chrome will now be able to communicate with Python backend")
        
        return True
        
    except Exception as e:
        print(f"❌ Setup failed: {e}")
        return False

def test_setup():
    """Test if setup was successful"""
    print("\n🧪 Testing setup...")
    
    try:
        # Check if manifest exists in Chrome directory
        native_dir = get_chrome_native_messaging_dir()
        target_manifest = native_dir / "com.privacyguard.analyzer.json"
        
        if target_manifest.exists():
            print("✅ Native messaging manifest found in Chrome directory")
            
            # Check if manifest is valid
            with open(target_manifest, 'r') as f:
                manifest = json.load(f)
            
            if "EXTENSION_ID_PLACEHOLDER" not in str(manifest.get('allowed_origins', [])):
                print("✅ Extension ID is properly configured")
                return True
            else:
                print("❌ Extension ID still shows placeholder")
                return False
        else:
            print("❌ Native messaging manifest not found in Chrome directory")
            return False
            
    except Exception as e:
        print(f"❌ Test failed: {e}")
        return False

def main():
    """Main setup function"""
    print("🚀 Privacy Guard Extension - Quick Setup")
    print("=" * 50)
    
    # Check if extension ID was provided as argument
    if len(sys.argv) > 1:
        extension_id = sys.argv[1].strip()
    else:
        # Show instructions and ask for extension ID
        show_extension_id_instructions()
        
        extension_id = input("📝 Enter your Extension ID: ").strip()
    
    # Validate extension ID
    is_valid, message = validate_extension_id(extension_id)
    if not is_valid:
        print(f"❌ {message}")
        print("\nPlease check your extension ID and try again.")
        return
    
    print(f"✅ {message}")
    
    # Set up native messaging
    print(f"\n🔧 Setting up native messaging for extension: {extension_id}")
    
    if setup_native_messaging(extension_id):
        if test_setup():
            print("\n🎉 Setup completed successfully!")
            print("\nNext steps:")
            print("1. Reload your Chrome extension (chrome://extensions/)")
            print("2. Add your Gemini API key in the extension popup")
            print("3. Visit any website to test the privacy policy overlay")
            print("4. The overlay should now show AI-generated results!")
        else:
            print("\n⚠️  Setup completed but tests failed")
            print("Try reloading the Chrome extension and test again")
    else:
        print("\n❌ Setup failed. Please check the error messages above.")

if __name__ == "__main__":
    main()