"""Read-only checks for the public HTTPS site. Never submit images or start training."""
import os
import requests


def main():
    domain = os.getenv("METALQC_DOMAIN", "metalqc.online")
    base = "https://" + domain
    with requests.Session() as client:
        def check(path, expected):
            response = client.get(base + path, timeout=20, allow_redirects=False)
            if response.status_code != expected:
                raise RuntimeError(f"{path} expected {expected}, got {response.status_code}")
            print(path, expected)
            return response

        if "public-demo.js" not in check("/", 200).text:
            raise RuntimeError("Public workspace not enabled")
        check("/healthz", 200)
        targets = check("/api/products", 200).json()["inspection_targets"]
        for path in ("/api/history", "/api/review/queue", "/api/iterations", "/api/product-catalog"):
            check(path, 403)
        ready = {t["key"] for t in targets if t["ready"]}
        print("Ready:", sorted(ready))
        if not ready:
            raise RuntimeError("No inspection target is ready")


if __name__ == "__main__":
    main()
