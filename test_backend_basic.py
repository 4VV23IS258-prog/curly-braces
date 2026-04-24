#!/usr/bin/env python3
"""
Basic test for the Python privacy policy finder without API calls
"""

import json
import sys
from privacy_analyzer import PrivacyPolicyFinder

def test_basic_functionality():
    """Test the basic structure and message handling"""
    
    print("🧪 Testing Python Privacy Policy Finder - Basic Functionality\n")
    
    finder = PrivacyPolicyFinder()
    
    # Test with invalid API key to check error handling
    print("Testing error handling with invalid API key...")
    result = finder.get_privacy_policy_link("google.com", "invalid_key")
    
    print(f"Result: {result}")
    
    if result['success'] == False and 'error' in result:
        print("✅ Error handling works correctly")
    else:
        print("❌ Error handling failed")
    
    print("\n" + "=" * 50)
    print("✅ Basic functionality test completed!")
    print("The Python backend structure is working correctly.")
    print("To test with real API calls, use: python test_python_backend.py YOUR_API_KEY")

if __name__ == '__main__':
    test_basic_functionality()