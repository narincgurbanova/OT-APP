import pandas as pd
from datetime import datetime, timedelta
import networkx as nx
import matplotlib.pyplot as plt
import io
import base64
from cvss import CVSS3  # Assume installed or mock if not
import schedule
import time
import requests
from tenacity import retry, stop_after_attempt, wait_exponential
import json
import threading
import hashlib  # For firmware integrity
import psycopg2  # For DB
import streamlit as st  # For UI
import torch
import torch.nn as nn
from scapy.all import sniff, IP, TCP  # For OT monitoring; install if needed

# DB connection - replace with your Replit DB details
conn = psycopg2.connect(
    dbname="ot_cyber_db",  # Create in Replit
    user="user",
    password="password",  # Use secrets
    host="host",
    port="5432"
)
cursor = conn.cursor()

# Create tables
cursor.execute("""
    CREATE TABLE IF NOT EXISTS compliance (
        framework TEXT, compliance_percent FLOAT, days_since_audit INTEGER, risk_level TEXT
    );
    CREATE TABLE IF NOT EXISTS vulnerabilities (
        id TEXT, severity TEXT, cvss_base TEXT, score FLOAT, affected_assets TEXT[]
    );
    CREATE TABLE IF NOT EXISTS incidents (
        description TEXT, timestamp TIMESTAMP, status TEXT
    );
    CREATE TABLE IF NOT EXISTS patch_campaigns (
        id TEXT, facility TEXT, progress_percent FLOAT, due_date DATE, alert TEXT
    );
    CREATE TABLE IF NOT EXISTS sensors (
        sensor TEXT, health_percent FLOAT, last_check TIMESTAMP
    );
""")
conn.commit()

# RBAC mock
def require_role(role):
    def decorator(f):
        def wrapped(*args, **kwargs):
            user_role = 'admin'  # Mock
            if user_role != role:
                st.error(f"Access denied: Requires {role} role.")
                return
            return f(*args, **kwargs)
        return wrapped
    return decorator

# Governance & Compliance
def init_compliance():
    frameworks = [
        {'Framework': 'IEC 62443', 'Compliance %': 58, 'Last Audit Date': datetime.now() - timedelta(days=32)},
        {'Framework': 'NIST CSF 2.0', 'Compliance %': 69, 'Last Audit Date': datetime.now() - timedelta(days=45)},
        {'Framework': 'ISO 27019', 'Compliance %': 61, 'Last Audit Date': datetime.now() - timedelta(days=28)},
        {'Framework': 'Dubai DESC ISR', 'Compliance %': 59, 'Last Audit Date': datetime.now() - timedelta(days=95)},
    ]
    df = pd.DataFrame(frameworks)
    df['Days Since Audit'] = (datetime.now() - df['Last Audit Date']).dt.days
    df['Risk Level'] = df['Days Since Audit'].apply(lambda x: 'High' if x > 90 else 'Medium' if x > 30 else 'Low')
    low_compliance = df[df['Compliance %'] < 60]
    if not low_compliance.empty:
        st.warning(f"Alert: {len(low_compliance)} frameworks below 60% compliance!")

    cursor.execute("DELETE FROM compliance")
    for _, row in df.iterrows():
        cursor.execute(
            "INSERT INTO compliance (framework, compliance_percent, days_since_audit, risk_level) VALUES (%s, %s, %s, %s)",
            (row['Framework'], row['Compliance %'], row['Days Since Audit'], row['Risk Level'])
        )
    conn.commit()
    return pd.read_sql("SELECT * FROM compliance", conn)

# Risk & Assets
def init_risk_assets():
    vulns = [
        {'ID': 'KEV-001', 'Severity': 'High', 'CVSS Base': 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N', 'Affected Assets': ['Jade PLC', 'Serpentina Sensor']},
        {'ID': 'KEV-002', 'Severity': 'High', 'CVSS Base': 'CVSS:3.1/AV:A/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N', 'Affected Assets': ['Jade SCADA']},
    ]
    df_vulns = pd.DataFrame(vulns)
    df_vulns['Score'] = df_vulns['CVSS Base'].apply(lambda x: CVSS3(x).scores()[0] if x else 0)
    df_vulns = df_vulns.sort_values(by='Score', ascending=False)

    cursor.execute("DELETE FROM vulnerabilities")
    for _, row in df_vulns.iterrows():
        cursor.execute(
            "INSERT INTO vulnerabilities (id, severity, cvss_base, score, affected_assets) VALUES (%s, %s, %s, %s, %s)",
            (row['ID'], row['Severity'], row['CVSS Base'], row['Score'], row['Affected Assets'])
        )
    conn.commit()

    # Network graph
    G = nx.Graph()
    G.add_nodes_from(['Jade OT Zone', 'Serpentina OT Zone', 'DMZ', 'External (Satellite)', 'Darktrace Sensor'])
    G.add_edges_from([('Jade OT Zone', 'DMZ'), ('Serpentina OT Zone', 'DMZ'), ('DMZ', 'External (Satellite)'), ('Darktrace Sensor', 'Jade OT Zone')])
    plt.figure(figsize=(8, 6))
    nx.draw(G, with_labels=True, node_color='lightblue', font_weight='bold')
    buf = io.BytesIO()
    plt.savefig(buf, format='png')
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    return df_vulns, img_base64

# Detection & Response
CACHE_FILE = 'darktrace_cache.json'

@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=4, max=10))
def fetch_darktrace_breaches():
    try:
        response = requests.get('https://jsonplaceholder.typicode.com/posts')  # Replace with real Darktrace API
        response.raise_for_status()
        data = response.json()
        breaches = len(data)
        with open(CACHE_FILE, 'w') as f:
            json.dump({'last_fetch': datetime.now().isoformat(), 'breaches': breaches}, f)
        return breaches
    except Exception as e:
        st.warning(f"API error: {e}. Using offline cache.")
        try:
            with open(CACHE_FILE, 'r') as f:
                cached = json.load(f)
            return cached['breaches']
        except FileNotFoundError:
            return 0

def check_and_create_incidents():
    breaches = fetch_darktrace_breaches()
    if breaches > 0:
        cursor.execute(
            "INSERT INTO incidents (description, timestamp, status) VALUES (%s, %s, %s)",
            (f"Detected {breaches} breaches", datetime.now(), "Open")
        )
        conn.commit()
        st.info(f"Auto-created incident for {breaches} breaches.")

schedule.every(5).minutes.do(check_and_create_incidents)

def run_scheduler():
    while True:
        schedule.run_pending()
        time.sleep(1)

# Operations & Assurance
def track_patch_campaigns():
    campaigns = [
        {'ID': 'PC-001', 'Facility': 'Jade', 'Progress %': 44, 'Due Date': datetime.now() + timedelta(days=10)},
        {'ID': 'PC-002', 'Facility': 'Serpentina', 'Progress %': 60, 'Due Date': datetime.now() - timedelta(days=5)},
    ]
    df = pd.DataFrame(campaigns)
    df['Days to Due'] = (df['Due Date'] - datetime.now()).dt.days
    df['Alert'] = df['Days to Due'].apply(lambda x: 'Overdue' if x < 0 else 'OK')
    cursor.execute("DELETE FROM patch_campaigns")
    for _, row in df.iterrows():
        cursor.execute(
            "INSERT INTO patch_campaigns (id, facility, progress_percent, due_date, alert) VALUES (%s, %s, %s, %s, %s)",
            (row['ID'], row['Facility'], row['Progress %'], row['Due Date'], row['Alert'])
        )
    conn.commit()
    return pd.read_sql("SELECT * FROM patch_campaigns", conn)

def check_sensor_health():
    sensors = [
        {'Sensor': 'Jade Sensor1', 'Health %': 95, 'Last Check': datetime.now()},
        {'Sensor': 'Serpentina Sensor2', 'Health %': 86, 'Last Check': datetime.now() - timedelta(days=1)},
    ]
    df = pd.DataFrame(sensors)
    low_health = df[df['Health %'] < 90]
    if not low_health.empty:
        st.warning(f"Alert: {len(low_health)} sensors below 90% health!")
    cursor.execute("DELETE FROM sensors")
    for _, row in df.iterrows():
        cursor.execute(
            "INSERT INTO sensors (sensor, health_percent, last_check) VALUES (%s, %s, %s)",
            (row['Sensor'], row['Health %'], row['Last Check'])
        )
    conn.commit()
    return pd.read_sql("SELECT * FROM sensors", conn)

def check_firmware_integrity(file_content='sample_firmware_data'):
    hash_obj = hashlib.sha256(file_content.encode())
    integrity_hash = hash_obj.hexdigest()
    expected_hash = 'expected_hash_value'  # Replace with known good
    if integrity_hash == expected_hash:
        st.success("Firmware integrity verified.")
    else:
        st.error("Firmware integrity check failed!")

# AI Anomaly Detection
class AnomalyDetector(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc = nn.Linear(1, 1)

    def forward(self, x):
        return self.fc(x)

def detect_anomalies(sensor_df):
    model = AnomalyDetector()  # Mock trained
    inputs = torch.tensor(sensor_df['health_percent'].values).float().unsqueeze(1)
    preds = model(inputs)
    anomalies = sensor_df[abs(sensor_df['health_percent'] - preds.detach().numpy().flatten()) > 10]
    if not anomalies.empty:
        st.warning(f"AI detected {len(anomalies)} sensor anomalies.")

# OT Traffic Monitoring
def monitor_ot_traffic():
    try:
        packets = sniff(count=10, filter="tcp port 502")  # Modbus; run on network
        anomalies = len(packets)  # Mock check
        if anomalies > 0:
            st.info(f"Detected {anomalies} Modbus anomalies.")
    except Exception as e:
        st.error(f"Traffic monitoring error: {e}")

# Main Dashboard with Streamlit UI
@require_role('admin')
def main_dashboard():
    st.title("GEPZAFIRO OT Cybersecurity Dashboard")
    st.header("Governance & Compliance")
    df_compliance = init_compliance()
    st.dataframe(df_compliance)

    st.header("Risk & Assets")
    df_vulns, graph_img = init_risk_assets()
    st.dataframe(df_vulns)
    st.image(graph_img, caption="Network Segmentation")

    st.header("Detection & Response")
    check_and_create_incidents()  # Initial
    df_incidents = pd.read_sql("SELECT * FROM incidents", conn)
    st.dataframe(df_incidents)

    st.header("Operations & Assurance")
    df_patches = track_patch_campaigns()
    st.dataframe(df_patches)
    df_sensors = check_sensor_health()
    st.dataframe(df_sensors)
    detect_anomalies(df_sensors)
    check_firmware_integrity()
    monitor_ot_traffic()

import os
port = int(os.environ.get("PORT", 3000))  # Set port from env or default 3000

if __name__ == '__main__':
    threading.Thread(target=run_scheduler, daemon=True).start()
    main_dashboard()
    st.markdown("Running on port: " + str(port))  # For debug
