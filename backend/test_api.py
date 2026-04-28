import requests
import pandas as pd
import io

BASE_URL = "http://localhost:8000"

def test_health():
    try:
        response = requests.get(f"{BASE_URL}/docs")
        if response.status_code == 200:
            print("[SUCCESS] Backend is UP and running!")
        else:
            print(f"[FAILURE] Backend returned status code: {response.status_code}")
    except Exception as e:
        print(f"[ERROR] Backend is DOWN: {e}")

def test_scan():
    df = pd.DataFrame({
        "age": [25, 30, 45, 22, 35],
        "gender": ["M", "F", "F", "M", "M"],
        "income": [50000, 60000, 120000, 45000, 80000]
    })
    
    csv_buffer = io.StringIO()
    df.to_csv(csv_buffer, index=False)
    csv_buffer.seek(0)
    
    files = {"file": ("test.csv", csv_buffer.getvalue(), "text/csv")}
    data = {"sensitive_cols": "gender"}
    
    try:
        response = requests.post(f"{BASE_URL}/scan", files=files, data=data)
        if response.status_code == 200:
            print("[SUCCESS] /scan endpoint works!")
            print(response.json())
        else:
            print(f"[FAILURE] /scan failed with status {response.status_code}: {response.text}")
    except Exception as e:
        print(f"[ERROR] Error testing /scan: {e}")

if __name__ == "__main__":
    test_health()
    test_scan()
