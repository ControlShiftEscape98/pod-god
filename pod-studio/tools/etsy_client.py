import os
import requests
import json
from dotenv import load_dotenv

load_dotenv()

class EtsyClient:
    def __init__(self):
        self.api_key = os.getenv("ETSY_API_KEY")
        self.api_secret = os.getenv("ETSY_API_SECRET")
        self.base_url = "https://openapi.etsy.com/v3"
        self.access_token = os.getenv("ETSY_ACCESS_TOKEN")
        self.refresh_token = os.getenv("ETSY_REFRESH_TOKEN")

    def get_auth_url(self, redirect_uri, scope="listings_w shops_r"):
        """Generates the OAuth2 authorization URL."""
        # Note: Etsy v3 requires code_challenge for PKCE usually, or state
        import secrets
        import hashlib
        import base64

        state = secrets.token_urlsafe(16)
        code_verifier = secrets.token_urlsafe(32)
        code_challenge = base64.urlsafe_b64encode(hashlib.sha256(code_verifier.encode()).digest()).decode().replace('=', '')
        
        url = (
            f"https://www.etsy.com/oauth/connect"
            f"?response_type=code"
            f"&redirect_uri={redirect_uri}"
            f"&scope={scope}"
            f"&client_id={self.api_key}"
            f"&state={state}"
            f"&code_challenge={code_challenge}"
            f"&code_challenge_method=S256"
        )
        return url, code_verifier

    def exchange_code(self, code, code_verifier, redirect_uri):
        """Exchanges the authorization code for an access token."""
        url = "https://api.etsy.com/v3/public/oauth/token"
        payload = {
            "grant_type": "authorization_code",
            "client_id": self.api_key,
            "redirect_uri": redirect_uri,
            "code": code,
            "code_verifier": code_verifier
        }
        response = requests.post(url, data=payload)
        return response.json()

    def get_shops(self):
        """Returns details of the user's shop."""
        url = f"{self.base_url}/application/shops"
        headers = {
            "x-api-key": self.api_key,
            "Authorization": f"Bearer {self.access_token}"
        }
        response = requests.get(url, headers=headers)
        return response.json()

if __name__ == "__main__":
    client = EtsyClient()
    print("Etsy Client initialized. Use --auth to start the OAuth2 flow.")
