#!/usr/bin/env python3
"""
Test script for the Python privacy policy finder
"""

import json
import sys
from privacy_analyzer import PrivacyPolicyFinder

def test_privacy_finder():
    """Test the privacy policy finder with a sample domain"""
    
    # Get API key from command line
    if len(sys.argv) != 2:
        print("Usage: python test_python_backend.py YOUR_API_KEY")
        sys.exit(1)
    
    api_key = sys.argv[1]
    
    # Test domains
    test_domains = [
        'google.com',
        'facebook.com', 
        'amazon.com'
    ]
    
    finder = PrivacyPolicyFinder()
    
    print("🧪 Testing Python Privacy Policy Finder\n")
    
    for domain in test_domains:
        print(f"Testing domain: {domain}")
        print("-" * 40)
        
        try:
            result = finder.get_privacy_policy_link(domain, api_key)
            
            if result['success']:
                print("✅ Success!")
                print(f"Policy Link: {result['policy_link']}")
                print("Bullets:")
                for bullet in result['bullets']:
                    print(f"  • {bullet}")
            else:
                print(f"❌ Failed: {result['error']}")
                
        except Exception as e:
            print(f"❌ Exception: {e}")
        
        print("\n" + "=" * 50 + "\n")

if __name__ == '__main__':
    test_privacy_finder()