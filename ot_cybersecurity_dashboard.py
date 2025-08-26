#!/usr/bin/env python3
"""
OT Cybersecurity Governance and Compliance Dashboard
A comprehensive Python script for monitoring cybersecurity compliance across multiple frameworks.
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Callable, Any, Optional
from functools import wraps
import warnings
import os
import base64
import io
import json

# New imports for enhanced functionality
import cvss
import networkx as nx
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend for server environments
import matplotlib.pyplot as plt
import psycopg2
from psycopg2.extras import RealDictCursor

# Detection & Response imports
import requests
import schedule
import time
import threading
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

warnings.filterwarnings('ignore')

# RBAC Implementation
class User:
    """Simple user class for RBAC demonstration"""
    def __init__(self, username: str, role: str):
        self.username = username
        self.role = role

# Global current user (in production, this would come from session/JWT)
current_user = User("admin", "admin")

def require_admin_access(func: Callable) -> Callable:
    """
    Decorator for admin-only access control
    Usage: @require_admin_access above any function
    """
    @wraps(func)
    def wrapper(*args, **kwargs) -> Any:
        if current_user.role != "admin":
            raise PermissionError(f"Access denied. Admin role required. Current user: {current_user.username} (Role: {current_user.role})")
        print(f"✓ Admin access granted to {current_user.username}")
        return func(*args, **kwargs)
    return wrapper

def require_analyst_access(func: Callable) -> Callable:
    """
    Decorator for analyst+ access control
    Usage: @require_analyst_access above any function
    """
    @wraps(func)
    def wrapper(*args, **kwargs) -> Any:
        if current_user.role not in ["admin", "analyst"]:
            raise PermissionError(f"Access denied. Analyst role or higher required. Current user: {current_user.username} (Role: {current_user.role})")
        print(f"✓ Analyst+ access granted to {current_user.username}")
        return func(*args, **kwargs)
    return wrapper

class OTCyberSecurityDashboard:
    """
    Main dashboard class for OT cybersecurity compliance monitoring
    """
    
    def __init__(self):
        self.risk_thresholds = {
            'high_days': 90,
            'medium_days': 30,
            'critical_compliance': 60
        }
        self.compliance_data = self._initialize_compliance_data()
    
    def _initialize_compliance_data(self) -> pd.DataFrame:
        """Initialize the compliance DataFrame with sample data"""
        # Sample audit dates with realistic spread
        base_date = datetime.now()
        
        data = {
            'Framework': [
                'IEC 62443',
                'NIST CSF 2.0', 
                'ISO 27019',
                'Dubai DESC ISR'
            ],
            'Compliance_%': [58, 69, 61, 59],
            'Last_Audit_Date': [
                base_date - timedelta(days=32),  # IEC 62443
                base_date - timedelta(days=45),  # NIST CSF 2.0
                base_date - timedelta(days=28),  # ISO 27019
                base_date - timedelta(days=95)   # Dubai DESC ISR
            ],
            'Auditor': [
                'CyberOT Solutions',
                'NIST Certified Assessor',
                'ISO/IEC 27019 Specialist',
                'DESC Approved Auditor'
            ],
            'Next_Audit_Due': [
                base_date + timedelta(days=333),  # Annual cycle
                base_date + timedelta(days=320),  # Annual cycle
                base_date + timedelta(days=337),  # Annual cycle
                base_date + timedelta(days=270)   # Annual cycle
            ]
        }
        
        df = pd.DataFrame(data)
        
        # Calculate derived columns
        df['Days_Since_Audit'] = (datetime.now() - df['Last_Audit_Date']).dt.days
        df['Risk_Level'] = df['Days_Since_Audit'].apply(self._calculate_risk_level)
        df['Days_Until_Next_Audit'] = (df['Next_Audit_Due'] - datetime.now()).dt.days
        
        # Format dates for display
        df['Last_Audit_Date_Display'] = df['Last_Audit_Date'].dt.strftime('%Y-%m-%d')
        df['Next_Audit_Due_Display'] = df['Next_Audit_Due'].dt.strftime('%Y-%m-%d')
        
        return df
    
    def _calculate_risk_level(self, days_since_audit: int) -> str:
        """Calculate risk level based on days since last audit"""
        if days_since_audit > self.risk_thresholds['high_days']:
            return 'High'
        elif days_since_audit > self.risk_thresholds['medium_days']:
            return 'Medium'
        else:
            return 'Low'
    
    @require_analyst_access
    def display_compliance_summary(self) -> None:
        """Display a summary of compliance status"""
        print("\n" + "="*80)
        print("🛡️  OT CYBERSECURITY GOVERNANCE & COMPLIANCE DASHBOARD")
        print("="*80)
        
        # Overall statistics
        avg_compliance = self.compliance_data['Compliance_%'].mean()
        total_frameworks = len(self.compliance_data)
        high_risk_count = len(self.compliance_data[self.compliance_data['Risk_Level'] == 'High'])
        
        print(f"\n📊 EXECUTIVE SUMMARY")
        print(f"   • Total Frameworks Monitored: {total_frameworks}")
        print(f"   • Average Compliance Level: {avg_compliance:.1f}%")
        print(f"   • High Risk Frameworks: {high_risk_count}")
        print(f"   • Last Updated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
    @require_analyst_access
    def display_detailed_compliance(self) -> None:
        """Display detailed compliance information"""
        print(f"\n📋 DETAILED COMPLIANCE STATUS")
        print("-" * 80)
        
        # Create display DataFrame
        display_df = self.compliance_data[[
            'Framework', 'Compliance_%', 'Days_Since_Audit', 'Risk_Level',
            'Last_Audit_Date_Display', 'Days_Until_Next_Audit', 'Auditor'
        ]].copy()
        
        # Format for better display
        pd.set_option('display.max_columns', None)
        pd.set_option('display.width', None)
        pd.set_option('display.max_colwidth', 25)
        
        print(display_df.to_string(index=False))
        
    def check_compliance_alerts(self) -> List[Dict]:
        """Check for compliance alerts and return them"""
        alerts = []
        
        # Check for low compliance
        low_compliance = self.compliance_data[
            self.compliance_data['Compliance_%'] < self.risk_thresholds['critical_compliance']
        ]
        
        for _, row in low_compliance.iterrows():
            alerts.append({
                'type': 'Low Compliance',
                'framework': row['Framework'],
                'compliance': row['Compliance_%'],
                'risk_level': row['Risk_Level'],
                'message': f"⚠️  COMPLIANCE ALERT: {row['Framework']} at {row['Compliance_%']}% (Below 60% threshold)"
            })
        
        # Check for high risk audit timing
        high_risk_audit = self.compliance_data[self.compliance_data['Risk_Level'] == 'High']
        
        for _, row in high_risk_audit.iterrows():
            alerts.append({
                'type': 'Overdue Audit',
                'framework': row['Framework'],
                'days_since': row['Days_Since_Audit'],
                'risk_level': row['Risk_Level'],
                'message': f"🚨 AUDIT ALERT: {row['Framework']} last audited {row['Days_Since_Audit']} days ago (High Risk)"
            })
            
        return alerts
    
    @require_analyst_access
    def display_alerts(self) -> None:
        """Display all active alerts"""
        alerts = self.check_compliance_alerts()
        
        if not alerts:
            print(f"\n✅ NO ACTIVE ALERTS - All frameworks within acceptable parameters")
            return
            
        print(f"\n🚨 ACTIVE ALERTS ({len(alerts)})")
        print("-" * 80)
        
        for alert in alerts:
            print(alert['message'])
    
    @require_analyst_access    
    def get_compliance_dataframe(self) -> pd.DataFrame:
        """Return the compliance DataFrame for external use"""
        return self.compliance_data.copy()
    
    @require_admin_access
    def update_compliance_data(self, framework: str, compliance_pct: float, 
                             audit_date: datetime = None) -> None:
        """Update compliance data for a specific framework"""
        if audit_date is None:
            audit_date = datetime.now()
            
        # Find framework row
        mask = self.compliance_data['Framework'] == framework
        if not mask.any():
            print(f"❌ Framework '{framework}' not found")
            return
            
        # Update data
        self.compliance_data.loc[mask, 'Compliance_%'] = compliance_pct
        self.compliance_data.loc[mask, 'Last_Audit_Date'] = audit_date
        
        # Recalculate derived columns
        self.compliance_data.loc[mask, 'Days_Since_Audit'] = (
            datetime.now() - audit_date
        ).days
        self.compliance_data.loc[mask, 'Risk_Level'] = self._calculate_risk_level(
            self.compliance_data.loc[mask, 'Days_Since_Audit'].iloc[0]
        )
        self.compliance_data.loc[mask, 'Last_Audit_Date_Display'] = audit_date.strftime('%Y-%m-%d')
        
        print(f"✅ Updated {framework}: {compliance_pct}% compliance, audited {audit_date.strftime('%Y-%m-%d')}")
    
    @require_admin_access
    def export_to_csv(self, filename: str = None) -> str:
        """Export compliance data to CSV"""
        if filename is None:
            filename = f"ot_compliance_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        
        export_df = self.compliance_data[[
            'Framework', 'Compliance_%', 'Risk_Level', 'Days_Since_Audit',
            'Last_Audit_Date_Display', 'Days_Until_Next_Audit', 'Auditor'
        ]]
        
        export_df.to_csv(filename, index=False)
        print(f"📁 Data exported to: {filename}")
        return filename

# Database Connection Class
class DatabaseManager:
    """Handles PostgreSQL database operations for asset and vulnerability data"""
    
    def __init__(self):
        self.connection_params = {
            'host': os.getenv('PGHOST', 'localhost'),
            'database': os.getenv('PGDATABASE', 'postgres'),
            'user': os.getenv('PGUSER', 'postgres'),
            'password': os.getenv('PGPASSWORD', ''),
            'port': os.getenv('PGPORT', '5432')
        }
        self._init_tables()
    
    def get_connection(self):
        """Get database connection"""
        return psycopg2.connect(**self.connection_params)
    
    def _init_tables(self):
        """Initialize database tables if they don't exist"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    # Assets table
                    cur.execute("""
                        CREATE TABLE IF NOT EXISTS ot_assets (
                            id SERIAL PRIMARY KEY,
                            name VARCHAR(255) NOT NULL,
                            asset_type VARCHAR(100),
                            zone VARCHAR(100),
                            ip_address VARCHAR(45),
                            manufacturer VARCHAR(255),
                            model VARCHAR(255),
                            firmware_version VARCHAR(100),
                            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        )
                    """)
                    
                    # Vulnerabilities table
                    cur.execute("""
                        CREATE TABLE IF NOT EXISTS ot_vulnerabilities (
                            id SERIAL PRIMARY KEY,
                            cve_id VARCHAR(20),
                            title VARCHAR(500),
                            severity VARCHAR(20),
                            cvss_vector TEXT,
                            cvss_score FLOAT,
                            affected_assets TEXT[],
                            description TEXT,
                            published_date DATE,
                            flagged_for_review BOOLEAN DEFAULT FALSE,
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        )
                    """)
                    
                    # Incidents table for detection & response
                    cur.execute("""
                        CREATE TABLE IF NOT EXISTS ot_incidents (
                            id SERIAL PRIMARY KEY,
                            incident_type VARCHAR(100) NOT NULL,
                            source VARCHAR(100) NOT NULL,
                            severity VARCHAR(20) NOT NULL,
                            title VARCHAR(500) NOT NULL,
                            description TEXT,
                            affected_assets TEXT[],
                            status VARCHAR(50) DEFAULT 'Open',
                            breach_count INTEGER DEFAULT 0,
                            external_id VARCHAR(100),
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            resolved_at TIMESTAMP NULL
                        )
                    """)
                    
                    conn.commit()
                    
        except psycopg2.Error as e:
            print(f"Database initialization error: {e}")
    
    @require_admin_access
    def insert_asset(self, asset_data: Dict) -> int:
        """Insert new asset into database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        INSERT INTO ot_assets (name, asset_type, zone, ip_address, manufacturer, model, firmware_version)
                        VALUES (%(name)s, %(asset_type)s, %(zone)s, %(ip_address)s, %(manufacturer)s, %(model)s, %(firmware_version)s)
                        RETURNING id
                    """, asset_data)
                    asset_id = cur.fetchone()[0]
                    conn.commit()
                    return asset_id
        except psycopg2.Error as e:
            print(f"Error inserting asset: {e}")
            return None
    
    @require_admin_access
    def insert_vulnerability(self, vuln_data: Dict) -> int:
        """Insert new vulnerability into database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        INSERT INTO ot_vulnerabilities (cve_id, title, severity, cvss_vector, cvss_score, 
                                                       affected_assets, description, published_date, flagged_for_review)
                        VALUES (%(cve_id)s, %(title)s, %(severity)s, %(cvss_vector)s, %(cvss_score)s, 
                               %(affected_assets)s, %(description)s, %(published_date)s, %(flagged_for_review)s)
                        RETURNING id
                    """, vuln_data)
                    vuln_id = cur.fetchone()[0]
                    conn.commit()
                    return vuln_id
        except psycopg2.Error as e:
            print(f"Error inserting vulnerability: {e}")
            return None
    
    @require_analyst_access
    def get_assets(self) -> List[Dict]:
        """Retrieve all assets from database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute("SELECT * FROM ot_assets ORDER BY name")
                    return [dict(row) for row in cur.fetchall()]
        except psycopg2.Error as e:
            print(f"Error retrieving assets: {e}")
            return []
    
    @require_analyst_access
    def get_vulnerabilities(self) -> List[Dict]:
        """Retrieve all vulnerabilities from database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute("SELECT * FROM ot_vulnerabilities ORDER BY cvss_score DESC")
                    return [dict(row) for row in cur.fetchall()]
        except psycopg2.Error as e:
            print(f"Error retrieving vulnerabilities: {e}")
            return []
    
    # Incident Management Methods
    @require_admin_access
    def insert_incident(self, incident_data: Dict) -> int:
        """Insert new incident into database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("""
                        INSERT INTO ot_incidents (incident_type, source, severity, title, description, 
                                                affected_assets, status, breach_count, external_id)
                        VALUES (%(incident_type)s, %(source)s, %(severity)s, %(title)s, %(description)s, 
                               %(affected_assets)s, %(status)s, %(breach_count)s, %(external_id)s)
                        RETURNING id
                    """, incident_data)
                    incident_id = cur.fetchone()[0]
                    conn.commit()
                    return incident_id
        except psycopg2.Error as e:
            print(f"Error inserting incident: {e}")
            return None
    
    @require_analyst_access
    def get_incidents(self, status_filter: Optional[str] = None) -> List[Dict]:
        """Retrieve incidents from database with optional status filter"""
        try:
            with self.get_connection() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    if status_filter:
                        cur.execute("SELECT * FROM ot_incidents WHERE status = %s ORDER BY created_at DESC", 
                                   (status_filter,))
                    else:
                        cur.execute("SELECT * FROM ot_incidents ORDER BY created_at DESC")
                    return [dict(row) for row in cur.fetchall()]
        except psycopg2.Error as e:
            print(f"Error retrieving incidents: {e}")
            return []
    
    @require_admin_access
    def update_incident_status(self, incident_id: int, status: str) -> bool:
        """Update incident status"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    update_fields = ["status = %s", "updated_at = CURRENT_TIMESTAMP"]
                    params = [status]
                    
                    if status.lower() in ['resolved', 'closed']:
                        update_fields.append("resolved_at = CURRENT_TIMESTAMP")
                    
                    cur.execute(f"""
                        UPDATE ot_incidents 
                        SET {', '.join(update_fields)}
                        WHERE id = %s
                    """, params + [incident_id])
                    
                    conn.commit()
                    return cur.rowcount > 0
        except psycopg2.Error as e:
            print(f"Error updating incident: {e}")
            return False

# Vulnerability Management Module
class VulnerabilityManager:
    """Handles vulnerability prioritization and CVSS scoring"""
    
    def __init__(self, db_manager: DatabaseManager):
        self.db_manager = db_manager
        self.high_risk_threshold = 7.5
        self.vulnerability_data = self._initialize_sample_vulnerabilities()
    
    def _initialize_sample_vulnerabilities(self) -> pd.DataFrame:
        """Initialize sample vulnerability data"""
        sample_data = [
            {
                'ID': 'CVE-2024-1001',
                'Title': 'Remote Code Execution in PLC Firmware',
                'Severity': 'High',
                'CVSS_Base': 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
                'Affected_Assets': ['Jade PLC', 'Serpentina Sensor'],
                'Description': 'Critical vulnerability allowing remote code execution on industrial control systems',
                'Published_Date': datetime.now() - timedelta(days=5)
            },
            {
                'ID': 'CVE-2024-1002', 
                'Title': 'Authentication Bypass in HMI Interface',
                'Severity': 'Medium',
                'CVSS_Base': 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N',
                'Affected_Assets': ['Jade HMI', 'Control Room Display'],
                'Description': 'Authentication bypass vulnerability in human-machine interface',
                'Published_Date': datetime.now() - timedelta(days=12)
            },
            {
                'ID': 'CVE-2024-1003',
                'Title': 'Buffer Overflow in SCADA Communications',
                'Severity': 'Critical',
                'CVSS_Base': 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H',
                'Affected_Assets': ['Serpentina SCADA', 'Jade Gateway'],
                'Description': 'Buffer overflow in SCADA communication protocol allows system compromise',
                'Published_Date': datetime.now() - timedelta(days=2)
            },
            {
                'ID': 'CVE-2024-1004',
                'Title': 'Weak Encryption in Sensor Data',
                'Severity': 'Medium',
                'CVSS_Base': 'CVSS:3.1/AV:A/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N',
                'Affected_Assets': ['Serpentina Sensor', 'Temperature Monitors'],
                'Description': 'Weak encryption implementation allows data interception',
                'Published_Date': datetime.now() - timedelta(days=20)
            },
            {
                'ID': 'CVE-2024-1005',
                'Title': 'SQL Injection in Asset Database',
                'Severity': 'High',
                'CVSS_Base': 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:L',
                'Affected_Assets': ['Asset Management Server', 'Jade Database'],
                'Description': 'SQL injection vulnerability in asset management interface',
                'Published_Date': datetime.now() - timedelta(days=8)
            }
        ]
        
        df = pd.DataFrame(sample_data)
        df['CVSS_Score'] = df['CVSS_Base'].apply(self._calculate_cvss_score)
        df['Flagged_For_Review'] = df['CVSS_Score'] > self.high_risk_threshold
        df['Published_Date_Display'] = df['Published_Date'].dt.strftime('%Y-%m-%d')
        
        return df
    
    def _calculate_cvss_score(self, cvss_vector: str) -> float:
        """Calculate numerical CVSS score from vector string"""
        try:
            cvss_obj = cvss.CVSS3(cvss_vector)
            return float(cvss_obj.scores()[0])  # Base score
        except Exception as e:
            print(f"Error calculating CVSS score for {cvss_vector}: {e}")
            # Fallback scoring based on severity
            if "C:H/I:H/A:H" in cvss_vector:
                return 9.0
            elif "C:H" in cvss_vector:
                return 7.5
            elif "C:L" in cvss_vector:
                return 4.5
            return 5.0
    
    @require_analyst_access
    def get_vulnerability_dataframe(self) -> pd.DataFrame:
        """Return vulnerability DataFrame sorted by CVSS score"""
        return self.vulnerability_data.sort_values('CVSS_Score', ascending=False)
    
    @require_analyst_access
    def get_high_risk_vulnerabilities(self) -> pd.DataFrame:
        """Return vulnerabilities flagged for review (CVSS > 7.5)"""
        high_risk = self.vulnerability_data[self.vulnerability_data['CVSS_Score'] > self.high_risk_threshold]
        return high_risk.sort_values('CVSS_Score', ascending=False)
    
    @require_analyst_access
    def display_vulnerability_summary(self) -> None:
        """Display vulnerability prioritization summary"""
        print(f"\n🔍 VULNERABILITY PRIORITIZATION DASHBOARD")
        print("-" * 80)
        
        total_vulns = len(self.vulnerability_data)
        high_risk_count = len(self.get_high_risk_vulnerabilities())
        avg_score = self.vulnerability_data['CVSS_Score'].mean()
        
        print(f"📊 VULNERABILITY METRICS")
        print(f"   • Total Vulnerabilities: {total_vulns}")
        print(f"   • High Risk (>7.5): {high_risk_count}")
        print(f"   • Average CVSS Score: {avg_score:.1f}")
        print(f"   • Flagged for Review: {high_risk_count}")
        
        print(f"\n🚨 TOP VULNERABILITIES (by CVSS Score)")
        display_df = self.get_vulnerability_dataframe().head(3)
        for _, vuln in display_df.iterrows():
            flag_symbol = "🚩" if vuln['Flagged_For_Review'] else ""
            print(f"   {flag_symbol} {vuln['ID']}: {vuln['CVSS_Score']:.1f} - {vuln['Title']}")
    
    @require_admin_access
    def sync_to_database(self) -> None:
        """Synchronize vulnerability data to PostgreSQL database"""
        print("🔄 Syncing vulnerabilities to database...")
        synced_count = 0
        
        for _, vuln in self.vulnerability_data.iterrows():
            vuln_data = {
                'cve_id': vuln['ID'],
                'title': vuln['Title'],
                'severity': vuln['Severity'],
                'cvss_vector': vuln['CVSS_Base'],
                'cvss_score': float(vuln['CVSS_Score']),
                'affected_assets': vuln['Affected_Assets'],
                'description': vuln['Description'],
                'published_date': vuln['Published_Date'].date(),
                'flagged_for_review': bool(vuln['Flagged_For_Review'])
            }
            
            result = self.db_manager.insert_vulnerability(vuln_data)
            if result:
                synced_count += 1
        
        print(f"✅ Synced {synced_count} vulnerabilities to database")

# Network Segmentation Visualization
class NetworkVisualization:
    """Handles network topology visualization using NetworkX and Matplotlib"""
    
    def __init__(self):
        self.graph = self._create_network_topology()
    
    def _create_network_topology(self) -> nx.Graph:
        """Create the OT network topology graph"""
        G = nx.Graph()
        
        # Add nodes with zones
        nodes = [
            ('Jade OT Zone', {'type': 'ot_zone', 'color': '#FF6B6B', 'size': 1500}),
            ('Serpentina OT Zone', {'type': 'ot_zone', 'color': '#4ECDC4', 'size': 1500}),
            ('DMZ', {'type': 'dmz', 'color': '#45B7D1', 'size': 1200}),
            ('External (Satellite)', {'type': 'external', 'color': '#96CEB4', 'size': 800}),
            ('Darktrace Sensor', {'type': 'security', 'color': '#FECA57', 'size': 1000})
        ]
        
        G.add_nodes_from(nodes)
        
        # Add edges (network connections)
        edges = [
            ('Jade OT Zone', 'DMZ', {'connection_type': 'firewall', 'bandwidth': '1Gbps'}),
            ('Serpentina OT Zone', 'DMZ', {'connection_type': 'firewall', 'bandwidth': '1Gbps'}),
            ('DMZ', 'External (Satellite)', {'connection_type': 'vpn', 'bandwidth': '100Mbps'}),
            ('DMZ', 'Darktrace Sensor', {'connection_type': 'monitor', 'bandwidth': '10Gbps'}),
            ('Jade OT Zone', 'Darktrace Sensor', {'connection_type': 'tap', 'bandwidth': '1Gbps'}),
            ('Serpentina OT Zone', 'Darktrace Sensor', {'connection_type': 'tap', 'bandwidth': '1Gbps'})
        ]
        
        G.add_edges_from(edges)
        return G
    
    @require_analyst_access
    def generate_network_diagram(self, save_path: str = None) -> str:
        """Generate network topology visualization as base64 PNG"""
        
        plt.figure(figsize=(12, 8))
        plt.style.use('default')
        
        # Create layout
        pos = nx.spring_layout(self.graph, k=3, iterations=50, seed=42)
        
        # Draw nodes
        for node, data in self.graph.nodes(data=True):
            nx.draw_networkx_nodes(
                self.graph, pos, 
                nodelist=[node],
                node_color=data['color'],
                node_size=data['size'],
                alpha=0.8
            )
        
        # Draw edges with different styles
        edge_colors = {'firewall': 'red', 'vpn': 'blue', 'monitor': 'green', 'tap': 'orange'}
        for edge in self.graph.edges(data=True):
            connection_type = edge[2].get('connection_type', 'default')
            color = edge_colors.get(connection_type, 'gray')
            
            nx.draw_networkx_edges(
                self.graph, pos,
                edgelist=[(edge[0], edge[1])],
                edge_color=color,
                width=2,
                alpha=0.6,
                style='solid' if connection_type != 'vpn' else 'dashed'
            )
        
        # Add labels
        nx.draw_networkx_labels(self.graph, pos, font_size=10, font_weight='bold')
        
        # Add title and legend
        plt.title("OT Network Segmentation Topology", fontsize=16, fontweight='bold', pad=20)
        
        # Create legend
        legend_elements = [
            plt.Line2D([0], [0], marker='o', color='w', markerfacecolor='#FF6B6B', markersize=10, label='OT Zones'),
            plt.Line2D([0], [0], marker='o', color='w', markerfacecolor='#45B7D1', markersize=10, label='DMZ'),
            plt.Line2D([0], [0], marker='o', color='w', markerfacecolor='#96CEB4', markersize=10, label='External'),
            plt.Line2D([0], [0], marker='o', color='w', markerfacecolor='#FECA57', markersize=10, label='Security Tools'),
            plt.Line2D([0], [0], color='red', linewidth=2, label='Firewall'),
            plt.Line2D([0], [0], color='blue', linewidth=2, linestyle='--', label='VPN'),
            plt.Line2D([0], [0], color='green', linewidth=2, label='Monitor'),
            plt.Line2D([0], [0], color='orange', linewidth=2, label='Network Tap')
        ]
        
        plt.legend(handles=legend_elements, loc='upper right', bbox_to_anchor=(1.15, 1))
        plt.axis('off')
        plt.tight_layout()
        
        # Save as base64 PNG
        img_buffer = io.BytesIO()
        plt.savefig(img_buffer, format='png', dpi=300, bbox_inches='tight')
        img_buffer.seek(0)
        
        # Convert to base64
        img_base64 = base64.b64encode(img_buffer.read()).decode()
        plt.close()
        
        # Optionally save to file
        if save_path:
            with open(save_path, 'wb') as f:
                f.write(base64.b64decode(img_base64))
            print(f"📁 Network diagram saved to: {save_path}")
        
        return img_base64
    
    @require_analyst_access
    def get_network_stats(self) -> Dict:
        """Get network topology statistics"""
        return {
            'total_nodes': self.graph.number_of_nodes(),
            'total_connections': self.graph.number_of_edges(),
            'zones': [node for node, data in self.graph.nodes(data=True) if data['type'] == 'ot_zone'],
            'security_tools': [node for node, data in self.graph.nodes(data=True) if data['type'] == 'security'],
            'avg_connections_per_node': round(2 * self.graph.number_of_edges() / self.graph.number_of_nodes(), 1)
        }

# Incident Management and Detection & Response Module
class IncidentManager:
    """Handles incident management with database integration and offline caching"""
    
    def __init__(self, db_manager: DatabaseManager):
        self.db_manager = db_manager
        self.cache_file = 'ot_incidents_cache.json'
        self.offline_mode = False
    
    @require_admin_access 
    def create_incident(self, incident_data: Dict) -> Optional[int]:
        """Create new incident with automatic database and cache storage"""
        try:
            # Try database first
            incident_id = self.db_manager.insert_incident(incident_data)
            
            if incident_id:
                # Update cache on successful database insert
                self._update_cache(incident_data, incident_id)
                return incident_id
            else:
                # Fallback to cache only
                return self._cache_incident(incident_data)
                
        except Exception as e:
            print(f"⚠️ Error creating incident, using cache: {e}")
            self.offline_mode = True
            return self._cache_incident(incident_data)
    
    def _cache_incident(self, incident_data: Dict) -> int:
        """Store incident in JSON cache file"""
        try:
            # Load existing cache
            cache = self._load_cache()
            
            # Generate new ID
            new_id = max([inc.get('id', 0) for inc in cache], default=0) + 1
            
            # Add timestamp and ID
            incident_data['id'] = new_id
            incident_data['created_at'] = datetime.now().isoformat()
            incident_data['cached'] = True
            
            cache.append(incident_data)
            
            # Save cache
            with open(self.cache_file, 'w') as f:
                json.dump(cache, f, indent=2, default=str)
                
            print(f"📁 Incident cached locally (ID: {new_id})")
            return new_id
            
        except Exception as e:
            print(f"❌ Cache operation failed: {e}")
            return None
    
    def _load_cache(self) -> List[Dict]:
        """Load incidents from cache file"""
        try:
            if os.path.exists(self.cache_file):
                with open(self.cache_file, 'r') as f:
                    return json.load(f)
            return []
        except Exception as e:
            print(f"⚠️ Cache load error: {e}")
            return []
    
    def _update_cache(self, incident_data: Dict, incident_id: int):
        """Update cache after successful database operation"""
        try:
            cache = self._load_cache()
            incident_data['id'] = incident_id
            incident_data['created_at'] = datetime.now().isoformat()
            incident_data['cached'] = False
            cache.append(incident_data)
            
            with open(self.cache_file, 'w') as f:
                json.dump(cache, f, indent=2, default=str)
                
        except Exception as e:
            print(f"⚠️ Cache update error: {e}")
    
    @require_analyst_access
    def get_incidents(self, include_cached: bool = True) -> List[Dict]:
        """Get incidents from database and optionally from cache"""
        incidents = []
        
        try:
            # Try database first
            db_incidents = self.db_manager.get_incidents()
            incidents.extend(db_incidents)
        except Exception as e:
            print(f"⚠️ Database unavailable, using cache: {e}")
            self.offline_mode = True
        
        # Add cached incidents if requested and in offline mode
        if include_cached or self.offline_mode:
            cached_incidents = self._load_cache()
            
            # Filter out duplicates (same external_id)
            existing_ids = {inc.get('external_id') for inc in incidents if inc.get('external_id')}
            
            for cached_inc in cached_incidents:
                if cached_inc.get('external_id') not in existing_ids:
                    incidents.append(cached_inc)
        
        # Sort by creation time (most recent first)
        incidents.sort(key=lambda x: x.get('created_at', ''), reverse=True)
        return incidents

# Detection & Response Monitor with Scheduled Jobs
class DetectionMonitor:
    """Handles scheduled detection jobs with retry logic and offline resilience"""
    
    def __init__(self, incident_manager: IncidentManager):
        self.incident_manager = incident_manager
        self.darktrace_api_url = "https://jsonplaceholder.typicode.com/posts"  # Mock API
        self.monitoring_active = False
        self.last_check_time = None
        self.monitor_thread = None
    
    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=10),
        retry=retry_if_exception_type((requests.RequestException, ConnectionError))
    )
    def _fetch_darktrace_data(self) -> Dict:
        """Fetch breach data from Darktrace API with retry logic"""
        headers = {
            'User-Agent': 'OT-Cybersecurity-Dashboard/1.0',
            'Accept': 'application/json'
        }
        
        try:
            response = requests.get(self.darktrace_api_url, headers=headers, timeout=10)
            response.raise_for_status()
            
            data = response.json()
            
            # Mock breach detection logic using post count as breach indicator
            breach_count = len(data) if isinstance(data, list) else 1
            
            return {
                'breach_count': breach_count,
                'timestamp': datetime.now().isoformat(),
                'source': 'Darktrace',
                'raw_data': data[:3] if isinstance(data, list) else data  # Limit data size
            }
            
        except requests.RequestException as e:
            print(f"🔄 API Request failed: {e}")
            raise
    
    def _process_breaches(self, breach_data: Dict):
        """Process breach data and create incidents if needed"""
        breach_count = breach_data.get('breach_count', 0)
        
        if breach_count > 0:
            print(f"🚨 Darktrace detected {breach_count} potential breaches")
            
            # Create incident for breaches
            incident_data = {
                'incident_type': 'Security Breach',
                'source': 'Darktrace', 
                'severity': 'High' if breach_count > 5 else 'Medium',
                'title': f'Darktrace Security Alert - {breach_count} Potential Breaches',
                'description': f'Automated detection identified {breach_count} potential security breaches requiring investigation',
                'affected_assets': ['Network Perimeter', 'OT Environment'],
                'status': 'Open',
                'breach_count': breach_count,
                'external_id': f"DARK-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
            }
            
            incident_id = self.incident_manager.create_incident(incident_data)
            
            if incident_id:
                print(f"✅ Created incident ID: {incident_id} for {breach_count} breaches")
            else:
                print(f"⚠️ Failed to create incident, data cached locally")
        else:
            print(f"✅ Darktrace check complete - No breaches detected")
    
    def check_darktrace_breaches(self):
        """Main breach checking function called by scheduler"""
        print(f"🔍 [{datetime.now().strftime('%H:%M:%S')}] Checking Darktrace for new breaches...")
        
        try:
            breach_data = self._fetch_darktrace_data()
            self._process_breaches(breach_data)
            self.last_check_time = datetime.now()
            
        except Exception as e:
            print(f"❌ Darktrace check failed: {e}")
            
            # In offline mode, create a connectivity incident
            if not self.incident_manager.offline_mode:
                connectivity_incident = {
                    'incident_type': 'System Alert',
                    'source': 'Detection Monitor',
                    'severity': 'Medium', 
                    'title': 'Darktrace API Connectivity Issue',
                    'description': f'Failed to connect to Darktrace API: {str(e)}',
                    'affected_assets': ['Monitoring System'],
                    'status': 'Open',
                    'breach_count': 0,
                    'external_id': f"CONN-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
                }
                
                self.incident_manager.create_incident(connectivity_incident)
    
    def start_monitoring(self):
        """Start scheduled monitoring in background thread"""
        if self.monitoring_active:
            print("⚠️ Monitoring already active")
            return
        
        print("🚀 Starting Darktrace monitoring (every 5 minutes)...")
        
        # Schedule the job
        schedule.every(5).minutes.do(self.check_darktrace_breaches)
        
        # Run once immediately
        self.check_darktrace_breaches()
        
        # Start background thread
        self.monitoring_active = True
        self.monitor_thread = threading.Thread(target=self._monitor_loop, daemon=True)
        self.monitor_thread.start()
        
        print("✅ Detection monitoring started successfully")
    
    def stop_monitoring(self):
        """Stop scheduled monitoring"""
        if not self.monitoring_active:
            print("⚠️ Monitoring not active")
            return
            
        self.monitoring_active = False
        schedule.clear()
        print("🛑 Detection monitoring stopped")
    
    def _monitor_loop(self):
        """Background monitoring loop"""
        while self.monitoring_active:
            schedule.run_pending()
            time.sleep(30)  # Check every 30 seconds for scheduled jobs
    
    def get_monitoring_status(self) -> Dict:
        """Get current monitoring status"""
        return {
            'active': self.monitoring_active,
            'last_check': self.last_check_time.isoformat() if self.last_check_time else None,
            'offline_mode': self.incident_manager.offline_mode,
            'scheduled_jobs': len(schedule.jobs),
            'next_run': str(schedule.next_run()) if schedule.jobs else None
        }

def create_flask_app():
    """
    Enhanced Flask integration with vulnerability and network visualization APIs
    Run with: python -c "from ot_cybersecurity_dashboard import create_flask_app; create_flask_app().run(debug=True)"
    """
    try:
        from flask import Flask, jsonify, render_template_string, request
    except ImportError:
        print("❌ Flask not installed. Install with: pip install flask")
        return None
        
    app = Flask(__name__)
    
    # Initialize components
    dashboard = OTCyberSecurityDashboard()
    db_manager = DatabaseManager()
    vuln_manager = VulnerabilityManager(db_manager)
    network_viz = NetworkVisualization()
    incident_manager = IncidentManager(db_manager)
    detection_monitor = DetectionMonitor(incident_manager)
    
    # Enhanced HTML template with vulnerability and network sections
    HTML_TEMPLATE = """
    <!DOCTYPE html>
    <html>
    <head>
        <title>Enhanced OT Cybersecurity Dashboard</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
            .header { background: #2c3e50; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
            .section { background: white; margin: 20px 0; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
            .alert { background: #e74c3c; color: white; padding: 10px; margin: 10px 0; border-radius: 4px; }
            .success { background: #27ae60; color: white; padding: 10px; margin: 10px 0; border-radius: 4px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
            th { background-color: #3498db; color: white; }
            .high { color: #e74c3c; font-weight: bold; }
            .medium { color: #f39c12; font-weight: bold; }
            .low { color: #27ae60; font-weight: bold; }
            .critical { color: #8B0000; font-weight: bold; }
            .network-diagram { text-align: center; margin: 20px 0; }
            .tabs { display: flex; margin-bottom: 20px; }
            .tab { padding: 10px 20px; background: #ecf0f1; margin-right: 5px; cursor: pointer; border-radius: 5px 5px 0 0; }
            .tab.active { background: #3498db; color: white; }
            .tab-content { display: none; }
            .tab-content.active { display: block; }
        </style>
        <script>
            function showTab(tabName) {
                // Hide all tab contents
                var contents = document.getElementsByClassName('tab-content');
                for (var i = 0; i < contents.length; i++) {
                    contents[i].classList.remove('active');
                }
                
                // Remove active class from all tabs
                var tabs = document.getElementsByClassName('tab');
                for (var i = 0; i < tabs.length; i++) {
                    tabs[i].classList.remove('active');
                }
                
                // Show selected tab content and mark tab as active
                document.getElementById(tabName).classList.add('active');
                event.target.classList.add('active');
            }
        </script>
    </head>
    <body>
        <div class="header">
            <h1>🛡️ Enhanced OT Cybersecurity Dashboard</h1>
            <p>Comprehensive risk management, compliance monitoring, and network visualization</p>
        </div>
        
        <div class="tabs">
            <div class="tab active" onclick="showTab('compliance')">📋 Compliance</div>
            <div class="tab" onclick="showTab('vulnerabilities')">🔍 Vulnerabilities</div>
            <div class="tab" onclick="showTab('network')">🌐 Network Topology</div>
            <div class="tab" onclick="showTab('incidents')">🚨 Incidents</div>
        </div>
        
        <!-- Compliance Tab -->
        <div id="compliance" class="tab-content active">
            {% for alert in alerts %}
            <div class="alert">{{ alert.message }}</div>
            {% endfor %}
            
            {% if not alerts %}
            <div class="success">✅ No active alerts - All frameworks within parameters</div>
            {% endif %}
            
            <div class="section">
                <h2>Compliance Status</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Framework</th>
                            <th>Compliance %</th>
                            <th>Risk Level</th>
                            <th>Days Since Audit</th>
                            <th>Last Audit</th>
                            <th>Auditor</th>
                        </tr>
                    </thead>
                    <tbody>
                        {% for row in compliance_data %}
                        <tr>
                            <td>{{ row.Framework }}</td>
                            <td>{{ row['Compliance_%'] }}%</td>
                            <td class="{{ row.Risk_Level.lower() }}">{{ row.Risk_Level }}</td>
                            <td>{{ row.Days_Since_Audit }}</td>
                            <td>{{ row.Last_Audit_Date_Display }}</td>
                            <td>{{ row.Auditor }}</td>
                        </tr>
                        {% endfor %}
                    </tbody>
                </table>
            </div>
        </div>
        
        <!-- Vulnerabilities Tab -->
        <div id="vulnerabilities" class="tab-content">
            <div class="section">
                <h2>🚨 High Risk Vulnerabilities (CVSS > 7.5)</h2>
                <p><em>Data loaded via API - check <a href="/api/vulns">/api/vulns</a> for JSON data</em></p>
            </div>
        </div>
        
        <!-- Network Tab -->
        <div id="network" class="tab-content">
            <div class="section">
                <h2>🌐 OT Network Segmentation</h2>
                <div class="network-diagram">
                    <p><em>Network diagram available via <a href="/api/network-diagram">/api/network-diagram</a></em></p>
                </div>
            </div>
        </div>
        
        <!-- Incidents Tab -->
        <div id="incidents" class="tab-content">
            <div class="section">
                <h2>🚨 Security Incidents & Detection Response</h2>
                <p><em>Real-time incident tracking with automated Darktrace breach monitoring</em></p>
                <h3>📊 Monitoring Status</h3>
                <p><em>Check status via <a href="/api/monitoring/status">/api/monitoring/status</a></em></p>
                <h3>📋 Recent Incidents</h3>
                <p><em>View incidents via <a href="/api/incidents">/api/incidents</a></em></p>
                <h3>🔧 Management Controls</h3>
                <ul>
                    <li><strong>Start Monitoring:</strong> POST <a href="/api/monitoring/start">/api/monitoring/start</a></li>
                    <li><strong>Stop Monitoring:</strong> POST <a href="/api/monitoring/stop">/api/monitoring/stop</a></li>
                    <li><strong>Manual Check:</strong> POST <a href="/api/monitoring/check">/api/monitoring/check</a></li>
                </ul>
            </div>
        </div>
        
        <div class="section">
            <p><em>Last updated: {{ current_time }}</em></p>
            <p><strong>API Endpoints:</strong></p>
            <ul>
                <li><a href="/api/compliance">/api/compliance</a> - Compliance data</li>
                <li><a href="/api/alerts">/api/alerts</a> - Active alerts</li>
                <li><a href="/api/vulns">/api/vulns</a> - Vulnerability data</li>
                <li><a href="/api/assets">/api/assets</a> - Asset inventory</li>
                <li><a href="/api/network-diagram">/api/network-diagram</a> - Network topology diagram</li>
                <li><a href="/api/network-stats">/api/network-stats</a> - Network statistics</li>
                <li><a href="/api/incidents">/api/incidents</a> - Security incidents (GET/POST)</li>
                <li><a href="/api/monitoring/status">/api/monitoring/status</a> - Detection monitoring status</li>
                <li><a href="/api/monitoring/start">/api/monitoring/start</a> - Start monitoring (POST)</li>
                <li><a href="/api/monitoring/stop">/api/monitoring/stop</a> - Stop monitoring (POST)</li>
                <li><a href="/api/monitoring/check">/api/monitoring/check</a> - Manual breach check (POST)</li>
            </ul>
        </div>
    </body>
    </html>
    """
    
    # Original routes
    @app.route('/')
    def index():
        alerts = dashboard.check_compliance_alerts()
        compliance_data = dashboard.get_compliance_dataframe().to_dict('records')
        current_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        return render_template_string(HTML_TEMPLATE, 
                                    alerts=alerts,
                                    compliance_data=compliance_data,
                                    current_time=current_time)
    
    @app.route('/api/compliance')
    def api_compliance():
        return jsonify(dashboard.get_compliance_dataframe().to_dict('records'))
        
    @app.route('/api/alerts')
    def api_alerts():
        return jsonify(dashboard.check_compliance_alerts())
    
    # New vulnerability management routes
    @app.route('/api/vulns')
    def api_vulnerabilities():
        """Get vulnerability data with CVSS scoring and prioritization"""
        vuln_df = vuln_manager.get_vulnerability_dataframe()
        vulns_data = vuln_df.to_dict('records')
        
        # Add metadata
        response_data = {
            'vulnerabilities': vulns_data,
            'total_count': len(vulns_data),
            'high_risk_count': len(vuln_manager.get_high_risk_vulnerabilities()),
            'avg_cvss_score': round(vuln_df['CVSS_Score'].mean(), 1),
            'last_updated': datetime.now().isoformat()
        }
        
        return jsonify(response_data)
    
    @app.route('/api/vulns/high-risk')
    def api_high_risk_vulnerabilities():
        """Get only high-risk vulnerabilities (CVSS > 7.5)"""
        high_risk_df = vuln_manager.get_high_risk_vulnerabilities()
        return jsonify(high_risk_df.to_dict('records'))
    
    @app.route('/api/assets')
    def api_assets():
        """Get asset inventory from database"""
        try:
            assets = db_manager.get_assets()
            return jsonify({
                'assets': assets,
                'total_count': len(assets),
                'last_updated': datetime.now().isoformat()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # Network visualization routes
    @app.route('/api/network-diagram')
    def api_network_diagram():
        """Get network topology diagram as base64 PNG"""
        try:
            diagram_base64 = network_viz.generate_network_diagram()
            return jsonify({
                'diagram_base64': diagram_base64,
                'format': 'png',
                'encoding': 'base64',
                'generated_at': datetime.now().isoformat()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/network-stats')
    def api_network_stats():
        """Get network topology statistics"""
        try:
            stats = network_viz.get_network_stats()
            return jsonify(stats)
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # Database management routes
    @app.route('/api/sync-vulns', methods=['POST'])
    def api_sync_vulnerabilities():
        """Sync vulnerability data to database"""
        try:
            vuln_manager.sync_to_database()
            return jsonify({'message': 'Vulnerabilities synced successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # Incident Management API Endpoints
    @app.route('/api/incidents')
    def api_get_incidents():
        """Get all incidents from database and cache"""
        try:
            incidents = incident_manager.get_incidents()
            return jsonify({
                'incidents': incidents,
                'total_count': len(incidents),
                'offline_mode': incident_manager.offline_mode,
                'last_updated': datetime.now().isoformat()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/incidents', methods=['POST'])
    def api_create_incident():
        """Create new incident"""
        try:
            incident_data = request.json
            if not incident_data:
                return jsonify({'error': 'No incident data provided'}), 400
            
            incident_id = incident_manager.create_incident(incident_data)
            if incident_id:
                return jsonify({
                    'message': 'Incident created successfully',
                    'incident_id': incident_id,
                    'cached': incident_manager.offline_mode
                }), 201
            else:
                return jsonify({'error': 'Failed to create incident'}), 500
                
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/incidents/<int:incident_id>/status', methods=['PATCH'])
    def api_update_incident_status(incident_id):
        """Update incident status"""
        try:
            data = request.json
            if not data or 'status' not in data:
                return jsonify({'error': 'Status field required'}), 400
            
            success = db_manager.update_incident_status(incident_id, data['status'])
            if success:
                return jsonify({'message': 'Incident status updated successfully'})
            else:
                return jsonify({'error': 'Failed to update incident or incident not found'}), 404
                
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # Detection & Response Monitoring API Endpoints
    @app.route('/api/monitoring/status')
    def api_monitoring_status():
        """Get detection monitoring status"""
        try:
            status = detection_monitor.get_monitoring_status()
            return jsonify(status)
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/monitoring/start', methods=['POST'])
    def api_start_monitoring():
        """Start detection monitoring"""
        try:
            detection_monitor.start_monitoring()
            return jsonify({
                'message': 'Detection monitoring started',
                'status': detection_monitor.get_monitoring_status()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/monitoring/stop', methods=['POST'])
    def api_stop_monitoring():
        """Stop detection monitoring"""
        try:
            detection_monitor.stop_monitoring()
            return jsonify({
                'message': 'Detection monitoring stopped',
                'status': detection_monitor.get_monitoring_status()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route('/api/monitoring/check', methods=['POST'])
    def api_manual_check():
        """Manually trigger Darktrace breach check"""
        try:
            detection_monitor.check_darktrace_breaches()
            return jsonify({
                'message': 'Manual breach check completed',
                'timestamp': datetime.now().isoformat()
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    return app

def create_streamlit_app():
    """
    Streamlit integration example
    Run with: streamlit run ot_cybersecurity_dashboard.py
    """
    try:
        import streamlit as st
        import plotly.express as px
        import plotly.graph_objects as go
    except ImportError:
        print("❌ Streamlit/Plotly not installed. Install with: pip install streamlit plotly")
        return
    
    st.set_page_config(
        page_title="OT Cybersecurity Dashboard",
        page_icon="🛡️",
        layout="wide"
    )
    
    dashboard = OTCyberSecurityDashboard()
    
    # Header
    st.title("🛡️ OT Cybersecurity Governance & Compliance Dashboard")
    st.markdown("Real-time monitoring of cybersecurity compliance across multiple frameworks")
    
    # Metrics row
    col1, col2, col3, col4 = st.columns(4)
    
    df = dashboard.get_compliance_dataframe()
    alerts = dashboard.check_compliance_alerts()
    
    with col1:
        st.metric("Total Frameworks", len(df))
    with col2:
        st.metric("Average Compliance", f"{df['Compliance_%'].mean():.1f}%")
    with col3:
        st.metric("Active Alerts", len(alerts))
    with col4:
        high_risk = len(df[df['Risk_Level'] == 'High'])
        st.metric("High Risk Items", high_risk)
    
    # Alerts section
    if alerts:
        st.subheader("🚨 Active Alerts")
        for alert in alerts:
            st.error(alert['message'])
    else:
        st.success("✅ No active alerts - All frameworks within acceptable parameters")
    
    # Charts
    col1, col2 = st.columns(2)
    
    with col1:
        st.subheader("Compliance Levels by Framework")
        fig = px.bar(df, x='Framework', y='Compliance_%', 
                    color='Risk_Level', 
                    color_discrete_map={'Low': 'green', 'Medium': 'orange', 'High': 'red'})
        fig.add_hline(y=60, line_dash="dash", line_color="red", 
                     annotation_text="Critical Threshold (60%)")
        st.plotly_chart(fig, use_container_width=True)
    
    with col2:
        st.subheader("Days Since Last Audit")
        fig = px.scatter(df, x='Framework', y='Days_Since_Audit', 
                        color='Risk_Level', size='Compliance_%',
                        color_discrete_map={'Low': 'green', 'Medium': 'orange', 'High': 'red'})
        fig.add_hline(y=90, line_dash="dash", line_color="red", 
                     annotation_text="High Risk (90+ days)")
        fig.add_hline(y=30, line_dash="dash", line_color="orange", 
                     annotation_text="Medium Risk (30+ days)")
        st.plotly_chart(fig, use_container_width=True)
    
    # Data table
    st.subheader("📋 Detailed Compliance Status")
    display_columns = ['Framework', 'Compliance_%', 'Risk_Level', 'Days_Since_Audit', 
                      'Last_Audit_Date_Display', 'Auditor']
    st.dataframe(df[display_columns], use_container_width=True)
    
    # Data export
    if st.button("📁 Export to CSV"):
        filename = dashboard.export_to_csv()
        st.success(f"Data exported to {filename}")

# Main execution
def main():
    """Enhanced main function demonstrating all dashboard capabilities"""
    print("🚀 Initializing Enhanced OT Cybersecurity Dashboard...")
    
    # Create dashboard instances
    dashboard = OTCyberSecurityDashboard()
    print("✅ Compliance dashboard initialized")
    
    try:
        db_manager = DatabaseManager()
        print("✅ Database connection established")
        
        vuln_manager = VulnerabilityManager(db_manager)
        print("✅ Vulnerability management module loaded")
        
        network_viz = NetworkVisualization()
        print("✅ Network visualization module loaded")
    except Exception as e:
        print(f"⚠️ Database/Enhancement modules failed to initialize: {e}")
        print("Proceeding with basic compliance dashboard only...")
        db_manager = None
        vuln_manager = None
        network_viz = None
    
    # Display compliance dashboard
    dashboard.display_compliance_summary()
    dashboard.display_detailed_compliance()
    dashboard.display_alerts()
    
    # Display vulnerability analysis if available
    if vuln_manager:
        vuln_manager.display_vulnerability_summary()
        
        # Sync vulnerabilities to database
        try:
            vuln_manager.sync_to_database()
        except Exception as e:
            print(f"⚠️ Database sync failed: {e}")
    
    # Display network statistics if available
    if network_viz:
        print(f"\n🌐 NETWORK SEGMENTATION ANALYSIS")
        print("-" * 80)
        
        try:
            stats = network_viz.get_network_stats()
            print(f"📊 NETWORK TOPOLOGY METRICS")
            print(f"   • Total Network Nodes: {stats['total_nodes']}")
            print(f"   • Total Connections: {stats['total_connections']}")
            print(f"   • OT Zones: {', '.join(stats['zones'])}")
            print(f"   • Security Tools: {', '.join(stats['security_tools'])}")
            print(f"   • Avg Connections per Node: {stats['avg_connections_per_node']}")
            
            # Generate network diagram
            diagram_b64 = network_viz.generate_network_diagram("network_topology.png")
            print(f"📁 Network diagram generated (base64 length: {len(diagram_b64)} chars)")
            
        except Exception as e:
            print(f"⚠️ Network visualization failed: {e}")
    
    # Detection & Response demonstration
    if db_manager:
        print(f"\n🚨 DETECTION & RESPONSE SYSTEM")
        print("-" * 80)
        
        try:
            # Initialize incident management and detection monitor
            incident_manager = IncidentManager(db_manager)
            detection_monitor = DetectionMonitor(incident_manager)
            
            print("✅ Incident management system initialized")
            print("✅ Detection monitoring system initialized")
            
            # Demonstrate manual breach check
            print(f"\n🔍 TESTING DARKTRACE INTEGRATION")
            print("   • Performing manual breach check...")
            detection_monitor.check_darktrace_breaches()
            
            # Check for any incidents created
            incidents = incident_manager.get_incidents()
            if incidents:
                print(f"   • Found {len(incidents)} incidents in system")
                for inc in incidents[:3]:  # Show first 3
                    status_icon = "🚨" if inc.get('severity') == 'High' else "⚠️"
                    print(f"     {status_icon} {inc.get('title', 'Unknown')} (Status: {inc.get('status', 'Unknown')})")
            else:
                print("   • No incidents found - system clean")
            
            # Show monitoring status
            status = detection_monitor.get_monitoring_status()
            print(f"\n📊 MONITORING STATUS")
            print(f"   • Active: {status['active']}")
            print(f"   • Last Check: {status['last_check'] or 'Never'}")
            print(f"   • Offline Mode: {status['offline_mode']}")
            print(f"   • Scheduled Jobs: {status['scheduled_jobs']}")
            
            # Demonstrate starting monitoring (comment out for demo to avoid background thread)
            print(f"\n🚀 MONITORING CAPABILITIES")
            print("   • Automated monitoring every 5 minutes")
            print("   • Retry logic with exponential backoff") 
            print("   • Offline caching when database unavailable")
            print("   • Automatic incident creation for breaches")
            print("   • API endpoints for start/stop/status control")
            print("   • Note: Use /api/monitoring/start to activate in production")
            
        except Exception as e:
            print(f"⚠️ Detection system demo failed: {e}")
    
    # Demonstrate admin functions
    print(f"\n🔧 ADMINISTRATIVE FUNCTIONS")
    print("-" * 80)
    
    # Example of updating compliance data
    dashboard.update_compliance_data("IEC 62443", 62.5, datetime.now() - timedelta(days=15))
    
    # Export data
    filename = dashboard.export_to_csv()
    
    # Database operations demo
    if db_manager:
        print(f"\n💾 DATABASE OPERATIONS")
        print("-" * 80)
        
        # Sample asset data
        sample_assets = [
            {
                'name': 'Jade Main PLC',
                'asset_type': 'PLC',
                'zone': 'Jade OT Zone',
                'ip_address': '192.168.10.100',
                'manufacturer': 'Schneider Electric',
                'model': 'M340',
                'firmware_version': '2.80'
            },
            {
                'name': 'Serpentina SCADA Server',
                'asset_type': 'SCADA',
                'zone': 'Serpentina OT Zone', 
                'ip_address': '192.168.20.50',
                'manufacturer': 'Wonderware',
                'model': 'InTouch',
                'firmware_version': '2020R2'
            }
        ]
        
        try:
            for asset in sample_assets:
                asset_id = db_manager.insert_asset(asset)
                if asset_id:
                    print(f"   ✅ Inserted asset: {asset['name']} (ID: {asset_id})")
        except Exception as e:
            print(f"   ⚠️ Asset insertion failed: {e}")
    
    print(f"\n📚 ENHANCED INTEGRATION OPTIONS")
    print("-" * 80)
    print("🌐 Enhanced Flask Web App:")
    print("   python -c \"from ot_cybersecurity_dashboard import create_flask_app; create_flask_app().run(host='0.0.0.0', port=5001, debug=True)\"")
    print("\n📊 Streamlit App:")
    print("   streamlit run ot_cybersecurity_dashboard.py")
    print("\n🔗 Enhanced API Endpoints:")
    print("   📊 Risk & Compliance:")
    print("     • /api/vulns - Vulnerability data with CVSS scoring")
    print("     • /api/vulns/high-risk - High-risk vulnerabilities only")
    print("     • /api/assets - Asset inventory from database")
    print("     • /api/compliance - Compliance framework data")
    print("     • /api/alerts - Active compliance alerts")
    print("   🌐 Network Visualization:")
    print("     • /api/network-diagram - Network topology as base64 PNG")
    print("     • /api/network-stats - Network topology statistics")
    print("   🚨 Detection & Response:")
    print("     • /api/incidents - Security incidents (GET/POST)")
    print("     • /api/incidents/<id>/status (PATCH) - Update incident status")
    print("     • /api/monitoring/status - Detection monitoring status")
    print("     • /api/monitoring/start (POST) - Start automated monitoring")
    print("     • /api/monitoring/stop (POST) - Stop automated monitoring") 
    print("     • /api/monitoring/check (POST) - Manual breach check")
    print("   🔧 Management:")
    print("     • /api/sync-vulns (POST) - Sync vulnerabilities to database")
    print("\n📖 Python Module Usage:")
    print("   from ot_cybersecurity_dashboard import OTCyberSecurityDashboard, VulnerabilityManager, DatabaseManager, IncidentManager, DetectionMonitor")

if __name__ == "__main__":
    # Check if running in Streamlit
    try:
        import streamlit as st
        # If streamlit is available and this is being run by streamlit, run the streamlit app
        if hasattr(st, '_is_running_with_streamlit'):
            create_streamlit_app()
        else:
            main()
    except ImportError:
        # If streamlit is not available, run the main function
        main()