#!/usr/bin/env python3
"""
Privacy Policy Analyzer - Native Messaging Host for Chrome Extension
Handles privacy policy discovery and analysis much faster than browser-based approach.
"""

import json
import sys
import struct
import asyncio
import aiohttp
import re
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup
import google.generativeai as genai
from typing import List, Optional, Dict, Any
import logging

# Configure logging
logging.basicConfig(level=logging.ERROR, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class PrivacyAnalyzer:
    def __init__(self):
        self.session = None
        self.gemini_api_key = None
        
        # Privacy policy hints
        self.privacy_path_hints = [
            "privacy-policy", "privacy_policy", "privacypolicy",
            "privacy", "dataprivacy", "data-privacy",
            "legal/privacy", "legal-privacy",
            "terms-privacy", "gdpr"
        ]
        
        self.privacy_text_hints = [
            "privacy policy", "privacy notice", "data privacy",
            "privacy statement", "cookie policy", "gdpr"
        ]

    async def init_session(self):
        """Initialize aiohttp session with optimized settings"""
        timeout = aiohttp.ClientTimeout(total=3, connect=1)
        connector = aiohttp.TCPConnector(limit=10, limit_per_host=5)
        self.session = aiohttp.ClientSession(
            timeout=timeout,
            connector=connector,
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )

    async def close_session(self):
        """Clean up session"""
        if self.session:
            await self.session.close()

    async def discover_privacy_policy(self, page_url: str) -> Optional[str]:
        """Fast privacy policy discovery with parallel requests"""
        try:
            parsed = urlparse(page_url)
            origin = f"{parsed.scheme}://{parsed.netloc}"
            
            # Well-known paths to check in parallel
            well_known_paths = [
                f"{origin}/privacy-policy",
                f"{origin}/privacy",
                f"{origin}/legal/privacy",
                f"{origin}/privacy.html"
            ]
            
            # Check all well-known paths simultaneously
            tasks = [self._check_url_exists(url) for url in well_known_paths]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Return first successful URL
            for url, result in zip(well_known_paths, results):
                if result is True:
                    return url
            
            # If no well-known paths work, scan the page HTML
            return await self._scan_page_for_privacy_links(page_url)
            
        except Exception as e:
            logger.error(f"Error discovering privacy policy: {e}")
            return None

    async def _check_url_exists(self, url: str) -> bool:
        """Quick HEAD request to check if URL exists"""
        try:
            async with self.session.head(url) as response:
                return response.status == 200
        except:
            return False

    async def _scan_page_for_privacy_links(self, page_url: str) -> Optional[str]:
        """Scan page HTML for privacy policy links"""
        try:
            async with self.session.get(page_url) as response:
                if response.status != 200:
                    return None
                
                html = await response.text()
                soup = BeautifulSoup(html, 'html.parser')
                
                # Find all anchor tags
                for link in soup.find_all('a', href=True):
                    href = link['href'].lower()
                    text = link.get_text().lower().strip()
                    
                    # Check if href or text contains privacy hints
                    href_match = any(hint in href for hint in self.privacy_path_hints)
                    text_match = any(hint in text for hint in self.privacy_text_hints)
                    
                    if href_match or text_match:
                        # Resolve relative URLs
                        full_url = urljoin(page_url, link['href'])
                        return full_url
                
                return None
                
        except Exception as e:
            logger.error(f"Error scanning page: {e}")
            return None

    async def fetch_policy_text(self, policy_url: str) -> str:
        """Fetch and clean privacy policy text"""
        try:
            async with self.session.get(policy_url) as response:
                if response.status != 200:
                    raise Exception(f"HTTP {response.status}")
                
                html = await response.text()
                soup = BeautifulSoup(html, 'html.parser')
                
                # Remove script and style elements
                for script in soup(["script", "style"]):
                    script.decompose()
                
                # Get text and clean it
                text = soup.get_text()
                lines = (line.strip() for line in text.splitlines())
                chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
                text = ' '.join(chunk for chunk in chunks if chunk)
                
                return text
                
        except Exception as e:
            raise Exception(f"Failed to fetch policy: {e}")

    def analyze_policy_heuristics(self, text: str) -> List[str]:
        """Fast heuristic analysis of privacy policy text"""
        bullets = []
        lower_text = text.lower()
        
        # Data collection patterns
        if re.search(r'collect[s]?\s+(personal|user|your)\s+(data|information)', text, re.I):
            bullets.append("Collects personal data (name, email, address, etc.)")
        
        if re.search(r'usage\s+data|browsing\s+(behavior|history|data)|interaction\s+data', text, re.I):
            bullets.append("Tracks usage and browsing behavior")
        
        if re.search(r'location\s+data|geolocation|gps', text, re.I):
            bullets.append("May collect location / geolocation data")
        
        if re.search(r'device\s+(id|identifier|information|data)|ip\s+address|hardware\s+id', text, re.I):
            bullets.append("Collects device identifiers and IP addresses")
        
        # Cookies & tracking
        if re.search(r'\bcookies?\b', text, re.I):
            bullets.append("Uses cookies to track sessions and preferences")
        
        if re.search(r'tracking\s+(pixel|beacon|tag)|web\s+beacon|pixel\s+tag|analytics\s+(cookie|script)', text, re.I):
            bullets.append("Uses tracking pixels or analytics beacons")
        
        # Third-party sharing
        if re.search(r'shar(e|es|ing)\s+(your\s+)?(data|information)\s+(with\s+)?(third.part|partner|vendor|advertis)', text, re.I):
            bullets.append("Shares data with third-party partners or advertisers")
        
        if re.search(r'sell[s]?\s+(your\s+)?(personal\s+)?(data|information)', text, re.I):
            bullets.append("⚠️ May sell your personal data to third parties")
        
        # User rights
        if re.search(r'right\s+to\s+(delete|erasure|be\s+forgotten)|delete\s+your\s+(account|data)', text, re.I):
            bullets.append("You can request deletion of your data")
        
        if re.search(r'right\s+to\s+access|access\s+your\s+(personal\s+)?(data|information)', text, re.I):
            bullets.append("You can request access to your stored data")
        
        # Compliance
        if re.search(r'\bgdpr\b|general\s+data\s+protection\s+regulation', text, re.I):
            bullets.append("References GDPR compliance")
        
        if re.search(r'\bccpa\b|california\s+consumer\s+privacy', text, re.I):
            bullets.append("References CCPA (California) compliance")
        
        return bullets

    async def get_gemini_insights(self, domain: str, api_key: str) -> List[str]:
        """Get domain insights from Gemini API"""
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-1.5-flash')
            
            prompt = f"""Provide exactly 5 key privacy insights about "{domain}" based on your knowledge. Focus on:
1. What personal data they typically collect
2. How they use and share user data  
3. Notable privacy practices or concerns
4. User control and rights
5. Any known privacy incidents

Format as exactly 5 bullet points. Use ⚠️ for concerning practices.

Domain: {domain}"""
            
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=0.2,
                    max_output_tokens=400,
                )
            )
            
            text = response.text
            
            # Parse bullet points
            bullets = []
            for line in text.split('\n'):
                line = line.strip()
                if line.startswith(('•', '-', '*')) or re.match(r'^\d+\.', line):
                    clean_line = re.sub(r'^[•\-*]\s*', '', line)
                    clean_line = re.sub(r'^\d+\.\s*', '', clean_line)
                    if len(clean_line) > 10:
                        bullets.append(clean_line.strip())
            
            return bullets[:5]  # Exactly 5 points
            
        except Exception as e:
            raise Exception(f"Gemini API failed: {e}")

    async def analyze_privacy(self, page_url: str, api_key: Optional[str] = None) -> Dict[str, Any]:
        """Main analysis function - runs policy discovery and Gemini in parallel"""
        try:
            domain = urlparse(page_url).netloc
            
            # Start both operations in parallel
            policy_task = self.discover_privacy_policy(page_url)
            gemini_task = None
            
            if api_key:
                gemini_task = self.get_gemini_insights(domain, api_key)
            
            # Wait for policy discovery
            policy_url = await policy_task
            
            if policy_url:
                # Found policy - analyze it
                try:
                    policy_text = await self.fetch_policy_text(policy_url)
                    if len(policy_text) > 100:
                        bullets = self.analyze_policy_heuristics(policy_text)
                        
                        # If heuristics found few results and we have Gemini, use AI fallback
                        if len(bullets) < 3 and gemini_task:
                            try:
                                ai_bullets = await gemini_task
                                bullets = ["🤖 AI-enhanced analysis:"] + ai_bullets
                            except:
                                pass  # Use heuristic results
                        
                        return {
                            "success": True,
                            "policy_url": policy_url,
                            "bullets": bullets,
                            "source": "policy"
                        }
                except Exception:
                    pass  # Fall through to domain insights
            
            # No policy found or policy failed - use domain insights
            if gemini_task:
                try:
                    bullets = await gemini_task
                    return {
                        "success": True,
                        "policy_url": "",
                        "bullets": ["🤖 AI-generated insights (no policy found):"] + bullets,
                        "source": "domain_insights"
                    }
                except Exception as e:
                    return {
                        "success": False,
                        "error": f"No policy found and AI failed: {str(e)}"
                    }
            
            return {
                "success": False,
                "error": "No privacy policy found and AI not configured"
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

# Native messaging protocol functions
def send_message(message):
    """Send message to Chrome extension"""
    encoded_message = json.dumps(message).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('I', len(encoded_message)))
    sys.stdout.buffer.write(encoded_message)
    sys.stdout.buffer.flush()

def read_message():
    """Read message from Chrome extension"""
    raw_length = sys.stdin.buffer.read(4)
    if not raw_length:
        return None
    message_length = struct.unpack('I', raw_length)[0]
    message = sys.stdin.buffer.read(message_length).decode('utf-8')
    return json.loads(message)

async def main():
    """Main event loop for native messaging"""
    analyzer = PrivacyAnalyzer()
    await analyzer.init_session()
    
    try:
        while True:
            message = read_message()
            if not message:
                break
            
            if message.get('action') == 'analyze_privacy':
                result = await analyzer.analyze_privacy(
                    message.get('url', ''),
                    message.get('api_key')
                )
                send_message(result)
            else:
                send_message({"success": False, "error": "Unknown action"})
                
    except KeyboardInterrupt:
        pass
    finally:
        await analyzer.close_session()

if __name__ == '__main__':
    asyncio.run(main())