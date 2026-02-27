import os
import requests
import json
from dotenv import load_dotenv

load_dotenv()

class PrintifyClient:
    def __init__(self):
        self.token = os.getenv("PRINTIFY_API_TOKEN")
        self.base_url = "https://api.printify.com/v1"
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        self.shop_id = os.getenv("PRINTIFY_SHOP_ID")

    def list_shops(self):
        """Returns a list of shops associated with the account."""
        url = f"{self.base_url}/shops.json"
        response = requests.get(url, headers=self.headers)
        return response.json()

    def set_shop_id(self, shop_id):
        """Sets the shop ID for subsequent requests."""
        self.shop_id = shop_id
        # Potentially update .env if needed, but for now we keep it in memory
        print(f"Shop ID set to: {self.shop_id}")

    def upload_image(self, file_path, file_name=None):
        """Uploads an image to the Printify media library."""
        if not file_name:
            file_name = os.path.basename(file_path)
        
        import base64
        with open(file_path, "rb") as image_file:
            encoded_string = base64.b64encode(image_file.read()).decode('utf-8')

        url = f"{self.base_url}/uploads/images.json"
        payload = {
            "file_name": file_name,
            "contents": encoded_string
        }
        
        response = requests.post(url, headers=self.headers, json=payload)
        return response.json()

    def create_product(self, blueprint_id, print_provider_id, title, description, variants, print_areas):
        """Creates a new product in the shop."""
        if not self.shop_id:
            raise ValueError("Shop ID must be set before creating a product.")

        url = f"{self.base_url}/shops/{self.shop_id}/products.json"
        payload = {
            "title": title,
            "description": description,
            "blueprint_id": blueprint_id,
            "print_provider_id": print_provider_id,
            "variants": variants,
            "print_areas": print_areas
        }
        
        response = requests.post(url, headers=self.headers, json=payload)
        return response.json()

    def get_blueprints(self):
        """Returns a list of available blueprints (product types)."""
        url = f"{self.base_url}/catalog/blueprints.json"
        response = requests.get(url, headers=self.headers)
        return response.json()

    def get_print_providers(self, blueprint_id):
        """Returns print providers for a given blueprint."""
        url = f"{self.base_url}/catalog/blueprints/{blueprint_id}/print_providers.json"
        response = requests.get(url, headers=self.headers)
        return response.json()

if __name__ == "__main__":
    # Quick test
    client = PrintifyClient()
    shops = client.list_shops()
    print("Your Shops:")
    print(json.dumps(shops, indent=2))
    
    if shops and not client.shop_id:
        print(f"\nPro-tip: Add PRINTIFY_SHOP_ID={shops[0]['id']} to your .env file!")
