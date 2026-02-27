import os
import json
import time
from printify_client import PrintifyClient
from dotenv import load_dotenv
import paths

load_dotenv()

def upload_batch():
    client = PrintifyClient()
    design_dir = paths.get_output_dir() / "designs"
    
    if not design_dir.exists():
        print(f"Error: {design_dir} does not exist.")
        return

    # Get blueprint and provider from .env or defaults
    blueprint_id = int(os.getenv("PRINTIFY_BLUEPRINT_ID", 6))
    provider_id = int(os.getenv("PRINTIFY_PRINT_PROVIDER_ID", 26))
    
    # We need to get variants and print_areas for this blueprint/provider
    print(f"Fetching details for blueprint {blueprint_id} and provider {provider_id}...")
    
    # In a real scenario, we'd fetch variants from Printify. 
    # For now, we'll try to find a common variant (e.g. Size L, Color White/Black).
    # Typically, we need a variant ID.
    
    url = f"https://api.printify.com/v1/catalog/blueprints/{blueprint_id}/print_providers/{provider_id}/variants.json"
    import requests
    response = requests.get(url, headers=client.headers).json()
    
    if "variants" not in response:
        print(f"Error fetching variants: {response}")
        return

    # Simplified filtering: Look for common sizes
    target_sizes = ["S", "M", "L", "XL", "2XL"]
    selected_variants = []
    
    for v in response["variants"]:
        title = v.get("title", "").upper()
        # Look for variant that ends with size or has " / SIZE"
        if any(title.endswith(s) or f" / {s}" in title for s in target_sizes):
            selected_variants.append(v["id"])
            if len(selected_variants) >= 10:
                break
    
    # Fallback if no specific sizes found
    if not selected_variants:
        selected_variants = [v["id"] for v in response["variants"][:5]]

    if not selected_variants:
        print("No variants found.")
        return

    results = []
    designs = [f for f in os.listdir(design_dir) if f.endswith(".png")]
    
    print(f"Found {len(designs)} designs to upload.")

    for i, design_file in enumerate(designs):
        file_path = os.path.join(design_dir, design_file)
        print(f"[{i+1}/{len(designs)}] Uploading {design_file}...")
        
        # 1. Upload Image
        upload_resp = client.upload_image(file_path)
        if "id" not in upload_resp:
            print(f"Failed to upload {design_file}: {upload_resp}")
            continue
        
        image_id = upload_resp["id"]
        
        # 2. Create Product
        # Human-readable title from filename
        title = design_file.replace(".png", "").replace("_", " ").title()
        description = f"Experience the elegance of Nova Logic Studio with our {title}. Part of our 'Elegant Digital Creations' collection."
        
        # Define print areas
        print_areas = [
            {
                "variant_ids": selected_variants,
                "placeholders": [
                    {
                        "position": "front",
                        "images": [
                            {
                                "id": image_id,
                                "x": 0.5,
                                "y": 0.5,
                                "scale": 1,
                                "angle": 0
                            }
                        ]
                    }
                ]
            }
        ]
        
        product_resp = client.create_product(
            blueprint_id=blueprint_id,
            print_provider_id=provider_id,
            title=f"Nova Logic Studio: {title}",
            description=description,
            variants=[{"id": vid, "price": 2500, "is_enabled": True} for vid in selected_variants],
            print_areas=print_areas
        )
        
        if "id" in product_resp:
            print(f"Successfully created product: {product_resp['id']}")
            results.append({
                "design_file": design_file,
                "printify_product_id": product_resp["id"],
                "printify_image_id": image_id
            })
        else:
            print(f"Failed to create product for {design_file}: {product_resp}")
            
        # Avoid rate limits
        time.sleep(1)

    # Save results
    output_path = paths.get_output_dir() / "products.json"
    with open(output_path, "w") as f:
        json.dump(results, f, indent=2)
    
    print(f"\nBatch upload complete. {len(results)} products created.")
    print(f"Results saved to {output_path}")

if __name__ == "__main__":
    upload_batch()
