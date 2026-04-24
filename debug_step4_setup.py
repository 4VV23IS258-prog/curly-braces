#!/usr/bin/env python3
"""
Step 4: Setup script that will work for Windows
"""

import json
import os
import sys
import shutil
from pathlib import Path

def setup_for_extension_id(extension_id):
    """Set up native messaging for the given extension ID"""
    print(f"🔧 Setting up for Extension ID: {extension_id}")
    
    current_dir = Path(__file__).parent.absolute()
    
    # Step 1: Update local manifest
    print("\n📝 Step 1: Updating local manifest...")
    manifest_path = current_dir / "com.privacyguard.analyzer.json"
    
    try:
        with open(manifest_path, 'r') as f:
            manifest = json.load(f)
        
        # For Windows, we need to use python.exe and pass the script as argument
        python_exe = sys.executable
        script_path = str(current_dir / "privacy_analyzer.py")
        
        manifest["path"] = python_exe
        manifest["arguments"] = [script_path]
        manifest["allowed_origins"] = [f"chrome-extension://{extension_id}/"]
        
        with open(manifest_path, 'w') as f:
            json.dump(manifest, f, indent=2)
        
        print(f"   ✅ Updated manifest with:")
        print(f"      - Python path: {python_exe}")
        print(f"      - Script path: {script_path}")
        print(f"      - Extension ID: {extension_id}")
        
    except Exception as e:
        print(f"   ❌ Failed to update manifest: {e}")
        return False
    
    # Step 2: Create Chrome native messaging directory
    print("\n📂 Step 2: Creating Chrome native messaging directory...")
    native_dir = Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    
    try:
        native_dir.mkdir(parents=True, exist_ok=True)
        print(f"   ✅ Created directory: {native_dir}")
    except Exception as e:
        print(f"   ❌ Failed to create directory: {e}")
        return False
    
    # Step 3: Copy manifest to Chrome directory
    print("\n📋 Step 3: Installing manifest to Chrome...")
    target_manifest = native_dir / "com.privacyguard.analyzer.json"
    
    try:
        shutil.copy2(manifest_path, target_manifest)
        print(f"   ✅ Installed manifest to: {target_manifest}")
    except Exception as e:
        print(f"   ❌ Failed to install manifest: {e}")
        return False
    
    # Step 4: Verify installation
    print("\n🧪 Step 4: Verifying installation...")
    
    if target_manifest.exists():
        try:
            with open(target_manifest, 'r') as f:
                installed_manifest = json.load(f)
            
            if extension_id in str(installed_manifest.get('allowed_origins', [])):
                print("   ✅ Installation verified successfully!")
                return True
            else:
                print("   ❌ Extension ID not found in installed manifest")
                return False
        except Exception as e:
            print(f"   ❌ Failed to verify installation: {e}")
            return False
    else:
        print("   ❌ Manifest file not found after installation")
        return False

def main():
    """Main setup function"""
    print("🚀 Privacy Guard Extension - Step 4 Setup")
    print("=" * 50)
    
    if len(sys.argv) != 2:
        print("❌ Please provide your Extension ID as an argument")
        print("Usage: python debug_step4_setup.py YOUR_EXTENSION_ID")
        print("\nExample: python debug_step4_setup.py abcdefghijklmnopqrstuvwxyz123456")
        return
    
    extension_id = sys.argv[1].strip()
    
    # Validate extension ID
    if len(extension_id) != 32:
        print(f"❌ Extension ID should be 32 characters, got {len(extension_id)}")
        return
    
    if not extension_id.isalnum():
        print("❌ Extension ID should contain only letters and numbers")
        return
    
    print(f"✅ Extension ID looks valid: {extension_id}")
    
    # Run setup
    if setup_for_extension_id(extension_id):
        print("\n🎉 Setup completed successfully!")
        print("\nNext steps:")
        print("1. Reload your Chrome extension (go to chrome://extensions/ and click reload)")
        print("2. Add your Gemini API key in the extension popup")
        print("3. Visit any website to test the privacy policy overlay")
        print("4. Check the browser console for any error messages")
    else:
        print("\n❌ Setup failed. Please check the error messages above.")

if __name__ == "__main__":
    main()