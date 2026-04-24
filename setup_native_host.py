#!/usr/bin/env python3
"""
Setup script for Privacy Guard Native Messaging Host
"""

import os
import sys
import json
import shutil
import subprocess
from pathlib import Path

def get_chrome_native_messaging_dir():
    """Get the Chrome native messaging directory for the current OS"""
    if sys.platform == "win32":
        return Path.home() / "AppData/Local/Google/Chrome/User Data/NativeMessagingHosts"
    elif sys.platform == "darwin":
        return Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"
    else:  # Linux
        return Path.home() / ".config/google-chrome/NativeMessagingHosts"

def install_dependencies():
    """Install Python dependencies"""
    print("Installing Python dependencies...")
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
        print("✅ Dependencies installed successfully")
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install dependencies: {e}")
        return False
    return True

def setup_native_host(extension_id):
    """Setup the native messaging host"""
    current_dir = Path(__file__).parent.absolute()
    
    # Get Chrome native messaging directory
    native_dir = get_chrome_native_messaging_dir()
    native_dir.mkdir(parents=True, exist_ok=True)
    
    # Update the manifest with correct paths and extension ID
    manifest_path = current_dir / "com.privacyguard.analyzer.json"
    with open(manifest_path, 'r') as f:
        manifest = json.load(f)
    
    # Update paths
    if sys.platform == "win32":
        # On Windows, use python.exe with the script as an argument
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
    
    # Write manifest to Chrome directory
    target_manifest = native_dir / "com.privacyguard.analyzer.json"
    with open(target_manifest, 'w') as f:
        json.dump(manifest, f, indent=2)
    
    print(f"✅ Native messaging host installed to: {target_manifest}")
    return True

def main():
    print("Privacy Guard Native Messaging Host Setup")
    print("=" * 50)
    
    if len(sys.argv) != 2:
        print("Usage: python setup_native_host.py <EXTENSION_ID>")
        print("\nTo get your extension ID:")
        print("1. Load the extension in Chrome (chrome://extensions/)")
        print("2. Enable Developer mode")
        print("3. Copy the extension ID from the extension card")
        sys.exit(1)
    
    extension_id = sys.argv[1]
    
    # Validate extension ID format
    if len(extension_id) != 32 or not extension_id.isalnum():
        print("❌ Invalid extension ID format. Should be 32 alphanumeric characters.")
        sys.exit(1)
    
    print(f"Extension ID: {extension_id}")
    
    # Install dependencies
    if not install_dependencies():
        sys.exit(1)
    
    # Setup native host
    if not setup_native_host(extension_id):
        sys.exit(1)
    
    print("\n✅ Setup complete!")
    print("\nNext steps:")
    print("1. Reload your Chrome extension")
    print("2. The extension will now use the fast Python backend")
    print("3. Privacy policy analysis should be much faster!")

if __name__ == "__main__":
    main()