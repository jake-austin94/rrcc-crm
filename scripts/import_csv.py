#!/usr/bin/env python3
"""
Import historical R&R CRM data into Supabase.

Usage:
    pip install supabase python-dotenv
    python scripts/import_csv.py

Set these env vars first (or create a .env file in the project root):
    NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
    SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
"""

import csv
import os
import re
import sys
from datetime import datetime
from pathlib import Path

try:
    from supabase import create_client
except ImportError:
    print("Install supabase: pip install supabase")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).parent.parent / ".env.local")
except ImportError:
    pass  # dotenv optional

# ── Config ────────────────────────────────────────────────────
SUPABASE_URL = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

CSV_PATH = Path(__file__).parent.parent.parent.parent / \
    "Roof & Render e13cb94a5d9444e7a3f03bef667bfa5b.csv"

# ── Progress stage normalisation ──────────────────────────────
PROGRESS_MAP = {
    "contact form":       "New Enquiry",
    "new enquiry":        "New Enquiry",
    "requested photos":   "Requested Photos",
    "site visit booked":  "Site Visit Booked",
    "assessment booked":  "Assessment Booked",
    "quoted":             "Quoted",
    "chased":             "Chased",
    "booked":             "Booked",
    "to be booked":       "Booked",
    "invoiced":           "Invoiced",
    "paid":               "Paid",
    "maybe future":       "Maybe Future",
    "declined":           "Declined",
    "not available":      "Not Available",
    "holiday":            "Maybe Future",
}

VALID_STAGES = set(PROGRESS_MAP.values())

def norm_progress(raw: str) -> str:
    key = raw.strip().lower()
    return PROGRESS_MAP.get(key, "New Enquiry")

# ── Contact method normalisation ──────────────────────────────
def norm_contact(raw: str) -> str:
    r = raw.strip().lower()
    if "wix" in r:        return "Wix Form"
    if "form" in r:       return "Wix Form"
    if "whatsapp" in r:   return "WhatsApp"
    if "facebook" in r:   return "Facebook"
    if "email" in r:      return "Email"
    if "phone" in r:      return "Phone"
    return raw.strip() or None

# ── Price parsing ─────────────────────────────────────────────
def parse_price(s: str):
    s = re.sub(r"[£,\s]", "", s)
    try:
        return float(s)
    except ValueError:
        return None

# ── Date parsing ──────────────────────────────────────────────
DATE_FMTS = [
    "%B %d, %Y %I:%M %p",
    "%B %d, %Y",
    "%d/%m/%Y",
    "%Y-%m-%d",
]

def parse_date(s: str):
    s = s.strip()
    if not s:
        return None
    # Strip timezone suffixes like "(GMT+1)"
    s = re.sub(r"\s*\(.*?\)$", "", s).strip()
    for fmt in DATE_FMTS:
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None

# ── Main ──────────────────────────────────────────────────────
def main():
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("ERROR: Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY")
        sys.exit(1)

    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

    if not CSV_PATH.exists():
        print(f"ERROR: CSV not found at {CSV_PATH}")
        print("Update CSV_PATH in this script to point to your CSV file.")
        sys.exit(1)

    print(f"Reading {CSV_PATH} …")

    with open(CSV_PATH, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    print(f"Found {len(rows)} rows. Importing…\n")

    leads_ok = leads_err = invoices_ok = invoices_err = 0

    for i, row in enumerate(rows, 1):
        name = row.get("Name", "").strip()
        if not name:
            print(f"  Row {i}: skipped (no name)")
            continue

        # ── Build lead payload ────────────────────────────────
        progress = norm_progress(row.get("Progress", ""))
        job_booked = parse_date(row.get("Job Booked", ""))

        lead_payload = {
            "name":           name,
            "address":        row.get("Address", "").strip() or None,
            "town":           row.get("Town", "").strip() or None,
            "email":          row.get("Email", "").strip() or None,
            "phone":          row.get("Phone", "").strip() or None,
            "progress":       progress,
            "job_type":       row.get("Job Type", "").strip() or None,
            "contact_method": norm_contact(row.get("Contact Method", "")),
            "notes":          row.get("Notes", "").strip() or None,
            "source":         "import",
            "job_booked_at":  job_booked,
        }

        # Parse created_at
        created_raw = row.get("Created time", "").strip()
        created = parse_date(created_raw)
        if created:
            lead_payload["created_at"] = created

        # ── Insert lead ───────────────────────────────────────
        res = supabase.table("leads").insert(lead_payload).execute()
        if not res.data:
            print(f"  Row {i} ({name}): LEAD ERROR")
            leads_err += 1
            continue

        lead_id = res.data[0]["id"]
        leads_ok += 1

        # ── Invoice (if paid) ─────────────────────────────────
        inv_num = row.get("Invoice #", "").strip()
        price   = parse_price(row.get("Price", ""))
        paid    = row.get("Paid", "").strip().lower() == "yes"

        if inv_num and price is not None:
            tip_raw    = row.get("Tip?", "").strip()
            tip        = parse_price(tip_raw) if tip_raw and tip_raw.lower() not in ("", "no") else 0.0
            total_paid = parse_price(row.get("Total Paid", ""))
            date_paid  = parse_date(row.get("Date Paid", ""))
            pay_method = row.get("Payment Method", "").strip()
            if pay_method not in ("Bank Transfer", "Cash", "Cheque"):
                pay_method = None

            inv_payload = {
                "lead_id":        lead_id,
                "invoice_number": inv_num,
                "status":         "paid" if paid else "unpaid",
                "price":          price,
                "tip":            tip or 0,
                "total_paid":     total_paid if paid else None,
                "payment_method": pay_method if paid else None,
                "date_paid":      date_paid if paid else None,
            }

            inv_res = supabase.table("invoices").upsert(inv_payload, on_conflict="invoice_number").execute()
            if inv_res.data:
                invoices_ok += 1
            else:
                invoices_err += 1

        if i % 25 == 0:
            print(f"  … processed {i}/{len(rows)} rows")

    print(f"\n✅ Done!")
    print(f"   Leads:    {leads_ok} imported, {leads_err} errors")
    print(f"   Invoices: {invoices_ok} imported, {invoices_err} errors")

if __name__ == "__main__":
    main()
