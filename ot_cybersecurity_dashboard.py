#!/usr/bin/env python3
"""
OT Cybersecurity Governance and Compliance Dashboard
A comprehensive Python script for monitoring cybersecurity compliance across multiple frameworks.
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Callable, Any
from functools import wraps
import warnings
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

def create_flask_app():
    """
    Flask integration example
    Run with: python -c "from ot_cybersecurity_dashboard import create_flask_app; create_flask_app().run(debug=True)"
    """
    try:
        from flask import Flask, jsonify, render_template_string
    except ImportError:
        print("❌ Flask not installed. Install with: pip install flask")
        return None
        
    app = Flask(__name__)
    dashboard = OTCyberSecurityDashboard()
    
    # Simple HTML template
    HTML_TEMPLATE = """
    <!DOCTYPE html>
    <html>
    <head>
        <title>OT Cybersecurity Dashboard</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
            .header { background: #2c3e50; color: white; padding: 20px; border-radius: 8px; }
            .alert { background: #e74c3c; color: white; padding: 10px; margin: 10px 0; border-radius: 4px; }
            .success { background: #27ae60; color: white; padding: 10px; margin: 10px 0; border-radius: 4px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; background: white; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
            th { background-color: #3498db; color: white; }
            .high { color: #e74c3c; font-weight: bold; }
            .medium { color: #f39c12; font-weight: bold; }
            .low { color: #27ae60; font-weight: bold; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>🛡️ OT Cybersecurity Compliance Dashboard</h1>
            <p>Real-time monitoring of cybersecurity governance frameworks</p>
        </div>
        
        {% for alert in alerts %}
        <div class="alert">{{ alert.message }}</div>
        {% endfor %}
        
        {% if not alerts %}
        <div class="success">✅ No active alerts - All frameworks within parameters</div>
        {% endif %}
        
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
        
        <p><em>Last updated: {{ current_time }}</em></p>
    </body>
    </html>
    """
    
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
    """Main function to run the dashboard"""
    print("🚀 Initializing OT Cybersecurity Dashboard...")
    
    # Create dashboard instance
    dashboard = OTCyberSecurityDashboard()
    
    # Display dashboard
    dashboard.display_compliance_summary()
    dashboard.display_detailed_compliance()
    dashboard.display_alerts()
    
    # Demonstrate admin functions
    print(f"\n🔧 ADMINISTRATIVE FUNCTIONS")
    print("-" * 80)
    
    # Example of updating compliance data
    dashboard.update_compliance_data("IEC 62443", 62.5, datetime.now() - timedelta(days=15))
    
    # Export data
    filename = dashboard.export_to_csv()
    
    print(f"\n📚 INTEGRATION OPTIONS")
    print("-" * 80)
    print("🌐 Flask Web App: python -c \"from ot_cybersecurity_dashboard import create_flask_app; create_flask_app().run(debug=True)\"")
    print("📊 Streamlit App: streamlit run ot_cybersecurity_dashboard.py")
    print("📖 Python Module: from ot_cybersecurity_dashboard import OTCyberSecurityDashboard")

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