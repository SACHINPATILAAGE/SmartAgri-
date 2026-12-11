"""Real authentication, session management, OTP verification, and RBAC backed by SQLite."""
from __future__ import annotations

import base64
from email.message import EmailMessage
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import smtplib
import sqlite3
import time
from typing import Any, Callable, Iterable, Optional

from fastapi import Depends, Header, HTTPException, status
import httpx

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "data" / "krishisetu_platform.db"
SECRET_PATH = ROOT / "data" / ".auth_secret"
SESSION_TTL_SECONDS = 24 * 60 * 60  # 24 hours


def _get_auth_secret() -> bytes:
    env_secret = os.getenv("AUTH_SECRET_KEY", "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    SECRET_PATH.parent.mkdir(parents=True, exist_ok=True)
    if SECRET_PATH.exists():
        raw = SECRET_PATH.read_text(encoding="utf-8").strip()
        if len(raw) >= 32:
            return raw.encode("utf-8")
    generated = secrets.token_hex(32)
    SECRET_PATH.write_text(generated, encoding="utf-8")
    return generated.encode("utf-8")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + pad)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt_hex, hash_hex = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _sha256_hex(val: str) -> str:
    return hashlib.sha256(val.encode("utf-8")).hexdigest()


def sign_access_token(user_id: str, session_id: str, role: str, ttl: int = SESSION_TTL_SECONDS) -> tuple[str, int]:
    now = int(time.time())
    exp = now + ttl
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps({"sub": user_id, "sid": session_id, "role": role, "iat": now, "exp": exp}, separators=(",", ":")).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}", exp


def decode_access_token(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token format")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    try:
        provided_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed token signature") from exc
    if not hmac.compare_digest(expected_sig, provided_sig):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token signature")
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed token payload") from exc
    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please login again.")
    return payload


def get_db() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_platform_db() -> None:
    conn = get_db()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('farmer', 'worker', 'owner', 'admin')),
                is_active INTEGER NOT NULL DEFAULT 1,
                name TEXT NOT NULL,
                first_name TEXT NOT NULL DEFAULT '',
                middle_name TEXT NOT NULL DEFAULT '',
                surname TEXT NOT NULL DEFAULT '',
                dob TEXT NOT NULL DEFAULT '',
                address TEXT NOT NULL DEFAULT '',
                state TEXT NOT NULL DEFAULT 'Maharashtra',
                district TEXT NOT NULL DEFAULT 'PUNE',
                taluka TEXT NOT NULL DEFAULT 'Baramati',
                village TEXT NOT NULL DEFAULT 'Baramati',
                land_area_ha REAL,
                soil_type TEXT DEFAULT 'Black Cotton (Regur)',
                irrigation_type TEXT DEFAULT 'Drip / Sprinkler',
                otp_verified INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                revoked INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS password_resets (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS otp_challenges (
                id TEXT PRIMARY KEY,
                phone TEXT NOT NULL,
                code_hash TEXT NOT NULL,
                provider TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                verified INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS worker_profiles (
                id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                village TEXT NOT NULL,
                district TEXT NOT NULL DEFAULT 'PUNE',
                skills_json TEXT NOT NULL DEFAULT '[]',
                experience_years INTEGER NOT NULL DEFAULT 1,
                expected_wage_per_day REAL NOT NULL DEFAULT 500,
                available INTEGER NOT NULL DEFAULT 1,
                latitude REAL NOT NULL DEFAULT 18.5204,
                longitude REAL NOT NULL DEFAULT 73.8567,
                phone TEXT NOT NULL DEFAULT '',
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                farmer_name TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                village TEXT NOT NULL,
                district TEXT NOT NULL DEFAULT 'PUNE',
                wage_per_day REAL NOT NULL,
                work_date TEXT NOT NULL,
                workers_needed INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'closed')),
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS applications (
                id TEXT PRIMARY KEY,
                job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
                worker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                worker_name TEXT NOT NULL,
                worker_village TEXT NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
                created_at REAL NOT NULL,
                UNIQUE (job_id, worker_id)
            );

            CREATE TABLE IF NOT EXISTS work_requests (
                id TEXT PRIMARY KEY,
                worker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                worker_name TEXT NOT NULL,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                farmer_name TEXT NOT NULL,
                village TEXT NOT NULL,
                work_date TEXT NOT NULL,
                offered_wage REAL NOT NULL,
                message TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS equipment (
                id TEXT PRIMARY KEY,
                owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                owner_name TEXT NOT NULL,
                name TEXT NOT NULL,
                type TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                condition TEXT NOT NULL DEFAULT 'Good',
                deposit_amount REAL NOT NULL DEFAULT 0,
                price_per_day REAL NOT NULL,
                village TEXT NOT NULL,
                latitude REAL NOT NULL DEFAULT 18.5204,
                longitude REAL NOT NULL DEFAULT 73.8567,
                image_url TEXT,
                available INTEGER NOT NULL DEFAULT 1,
                verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
                verification_remarks TEXT NOT NULL DEFAULT '',
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS bookings (
                id TEXT PRIMARY KEY,
                equipment_id TEXT NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
                farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                total_price REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                target_role TEXT NOT NULL DEFAULT 'all',
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'system',
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL
            );
            """
        )

        # Seed baseline accounts & relational marketplace data only if users table is empty
        cnt = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if cnt == 0:
            now = time.time()
            seed_users = [
                (
                    "user-farmer-1",
                    "farmer@krishisetu.in",
                    "9876543210",
                    hash_password("Farmer@123"),
                    "farmer",
                    1,
                    "Sachin Patil Aage",
                    "Sachin",
                    "Patil",
                    "Aage",
                    "1994-06-15",
                    "Plot 12, Malegaon Road, Baramati",
                    "Maharashtra",
                    "PUNE",
                    "Baramati",
                    "Baramati",
                    2.5,
                    "Black Cotton (Regur)",
                    "Drip / Sprinkler",
                    0,
                    now,
                    now,
                ),
                (
                    "user-worker-1",
                    "worker@krishisetu.in",
                    "9823456789",
                    hash_password("Worker@123"),
                    "worker",
                    1,
                    "Omraje Shendage",
                    "Omraje",
                    "",
                    "Shendage",
                    "1996-03-22",
                    "Near ST Stand, Junnar",
                    "Maharashtra",
                    "PUNE",
                    "Junnar",
                    "Junnar",
                    None,
                    None,
                    None,
                    0,
                    now,
                    now,
                ),
                (
                    "user-worker-2",
                    "savitri.worker@krishisetu.in",
                    "9811122233",
                    hash_password("Worker@123"),
                    "worker",
                    1,
                    "Savitri Jadhav",
                    "Savitri",
                    "",
                    "Jadhav",
                    "1992-11-04",
                    "Indapur Road, Shirur",
                    "Maharashtra",
                    "PUNE",
                    "Shirur",
                    "Shirur",
                    None,
                    None,
                    None,
                    0,
                    now,
                    now,
                ),
                (
                    "user-owner-1",
                    "owner@krishisetu.in",
                    "9765432109",
                    hash_password("Owner@123"),
                    "owner",
                    1,
                    "Tanisha Kawale",
                    "Tanisha",
                    "",
                    "Kawale",
                    "1989-08-12",
                    "MIDC Agri Yard, Shirur",
                    "Maharashtra",
                    "PUNE",
                    "Shirur",
                    "Shirur",
                    None,
                    None,
                    None,
                    0,
                    now,
                    now,
                ),
                (
                    "user-admin-1",
                    "admin@krishisetu.in",
                    "9000000001",
                    hash_password("Admin@123"),
                    "admin",
                    1,
                    "KrishiSetu Platform Admin",
                    "KrishiSetu",
                    "",
                    "Admin",
                    "1988-01-10",
                    "Shivajinagar, Pune",
                    "Maharashtra",
                    "PUNE",
                    "Pune City",
                    "Pune",
                    None,
                    None,
                    None,
                    1,
                    now,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO users (
                    id, email, phone, password_hash, role, is_active, name, first_name, middle_name, surname,
                    dob, address, state, district, taluka, village, land_area_ha, soil_type, irrigation_type,
                    otp_verified, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_users,
            )

            conn.executemany(
                """
                INSERT INTO worker_profiles (
                    id, name, village, district, skills_json, experience_years, expected_wage_per_day,
                    available, latitude, longitude, phone, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        "user-worker-1",
                        "Omraje Shendage",
                        "Junnar",
                        "PUNE",
                        json.dumps(["Harvesting", "Drip Irrigation", "Pesticide Spraying"]),
                        5,
                        600.0,
                        1,
                        19.2089,
                        73.8744,
                        "9823456789",
                        now,
                    ),
                    (
                        "user-worker-2",
                        "Savitri Jadhav",
                        "Shirur",
                        "PUNE",
                        json.dumps(["Soybean Sowing", "Weeding", "Onion Grading"]),
                        6,
                        550.0,
                        1,
                        18.8266,
                        74.3746,
                        "9811122233",
                        now,
                    ),
                ],
            )

            conn.executemany(
                """
                INSERT INTO equipment (
                    id, owner_id, owner_name, name, type, description, condition, deposit_amount,
                    price_per_day, village, latitude, longitude, image_url, available, verification_status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        "eq-1",
                        "user-owner-1",
                        "Tanisha Kawale",
                        "Mahindra 575 DI Tractor (45 HP)",
                        "Tractor",
                        "Heavy-duty 45 HP tractor suited for ploughing, rotavation, and haulage.",
                        "Excellent",
                        2000.0,
                        1800.0,
                        "Baramati",
                        18.1516,
                        74.5768,
                        "/images/banner-equipment.jpg",
                        1,
                        "verified",
                        now,
                    ),
                    (
                        "eq-2",
                        "user-owner-1",
                        "Tanisha Kawale",
                        "Shaktiman 6-Feet Rotavator",
                        "Rotavator",
                        "42-blade rotavator for fine seedbed preparation.",
                        "Good",
                        1000.0,
                        950.0,
                        "Shirur",
                        18.8266,
                        74.3746,
                        "/images/banner-equipment.jpg",
                        1,
                        "verified",
                        now,
                    ),
                    (
                        "eq-3",
                        "user-farmer-1",
                        "Sachin Patil Aage",
                        "Battery Knapsack Boom Sprayer (16L)",
                        "Sprayer",
                        "High-pressure battery sprayer for cotton, onion, and tomato spraying.",
                        "Good",
                        300.0,
                        350.0,
                        "Baramati",
                        18.158,
                        74.581,
                        "/images/banner-equipment.jpg",
                        1,
                        "pending",
                        now,
                    ),
                ],
            )

            conn.executemany(
                """
                INSERT INTO jobs (
                    id, farmer_id, farmer_name, title, description, village, district,
                    wage_per_day, work_date, workers_needed, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        "job-1",
                        "user-farmer-1",
                        "Sachin Patil Aage",
                        "Sugarcane Harvesting & Bundling Crew",
                        "Need 5 experienced workers for sugarcane harvesting and loading near Malegaon.",
                        "Baramati",
                        "PUNE",
                        650.0,
                        "2026-12-15",
                        5,
                        "open",
                        now,
                    ),
                    (
                        "job-2",
                        "user-farmer-1",
                        "Sachin Patil Aage",
                        "Onion Grading & Packing (Rabi)",
                        "Sorting and sack packing for stored red onions in covered shed.",
                        "Baramati",
                        "PUNE",
                        550.0,
                        "2026-12-16",
                        3,
                        "open",
                        now,
                    ),
                ],
            )

            conn.execute(
                """
                INSERT INTO work_requests (
                    id, worker_id, worker_name, farmer_id, farmer_name, village, work_date,
                    offered_wage, message, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "wreq-1",
                    "user-worker-1",
                    "Omraje Shendage",
                    "user-farmer-1",
                    "Sachin Patil Aage",
                    "Baramati",
                    "2026-12-14",
                    650.0,
                    "Drip line inspection and foliar micronutrient spraying for pomegranate orchard.",
                    "pending",
                    now,
                ),
            )

            conn.executemany(
                """
                INSERT INTO notifications (
                    id, user_id, target_role, title, message, category, is_read, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        "notif-seed-farmer",
                        None,
                        "farmer",
                        "Rabi Season Advisory Ready",
                        "Use Crop Advisor and Maharashtra DSS to compare expected yields and mandi modal prices.",
                        "ai",
                        0,
                        now,
                    ),
                    (
                        "notif-seed-worker",
                        "user-worker-1",
                        "worker",
                        "New Work Request from Baramati",
                        "Sachin Patil Aage requested you for Drip inspection & spraying at ₹650/day.",
                        "job",
                        0,
                        now,
                    ),
                    (
                        "notif-seed-admin",
                        None,
                        "admin",
                        "1 Equipment Listing Pending Verification",
                        "Review Battery Knapsack Boom Sprayer in the Equipment Verification Queue.",
                        "system",
                        0,
                        now,
                    ),
                ],
            )
            conn.commit()
    finally:
        conn.close()


def serialize_user(row: sqlite3.Row, worker_row: Optional[sqlite3.Row] = None) -> dict[str, Any]:
    data: dict[str, Any] = {
        "id": row["id"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "isActive": bool(row["is_active"]),
        "name": row["name"],
        "firstName": row["first_name"],
        "middleName": row["middle_name"],
        "surname": row["surname"],
        "dob": row["dob"],
        "address": row["address"],
        "state": row["state"],
        "district": row["district"],
        "taluka": row["taluka"],
        "village": row["village"],
        "landAreaHa": row["land_area_ha"],
        "soilType": row["soil_type"],
        "irrigationType": row["irrigation_type"],
        "otpVerified": bool(row["otp_verified"]),
    }
    if worker_row is not None:
        data["workerProfile"] = {
            "skills": json.loads(worker_row["skills_json"] or "[]"),
            "experienceYears": worker_row["experience_years"],
            "expectedWagePerDay": worker_row["expected_wage_per_day"],
            "available": bool(worker_row["available"]),
        }
    return data


def _extract_bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )
    return authorization.split(" ", 1)[1].strip()


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    token = _extract_bearer(authorization)
    payload = decode_access_token(token)
    user_id = str(payload.get("sub", ""))
    session_id = str(payload.get("sid", ""))
    if not user_id or not session_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token")

    conn = get_db()
    try:
        sess = conn.execute(
            "SELECT id, token_hash, expires_at, revoked FROM sessions WHERE id = ? AND user_id = ?",
            (session_id, user_id),
        ).fetchone()
        if not sess or sess["revoked"]:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has been logged out or revoked")
        if int(sess["expires_at"]) < int(time.time()):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please login again.")
        if not hmac.compare_digest(sess["token_hash"], _sha256_hex(token)):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session mismatch")

        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        if not user_row["is_active"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is suspended. Contact Admin.")

        worker_row = None
        if user_row["role"] == "worker":
            worker_row = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (user_id,)).fetchone()

        result = serialize_user(user_row, worker_row)
        result["_session_id"] = session_id
        return result
    finally:
        conn.close()


def require_roles(*allowed_roles: str) -> Callable[..., dict[str, Any]]:
    allowed = set(allowed_roles)

    def _dependency(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if current_user["role"] not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access forbidden for role '{current_user['role']}'. Allowed: {', '.join(sorted(allowed))}",
            )
        return current_user

    return _dependency


def normalize_phone(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) == 10:
        return f"+91{digits}"
    if phone.strip().startswith("+") and len(digits) >= 10:
        return f"+{digits}"
    return digits


def is_sms_provider_configured() -> tuple[bool, str]:
    if os.getenv("TWILIO_ACCOUNT_SID") and os.getenv("TWILIO_AUTH_TOKEN") and os.getenv("TWILIO_FROM_NUMBER"):
        return True, "twilio"
    if os.getenv("FAST2SMS_API_KEY"):
        return True, "fast2sms"
    return False, "none"


async def send_real_sms_otp(phone: str, code: str) -> str:
    configured, provider = is_sms_provider_configured()
    if not configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Real SMS OTP provider is not configured (set TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER "
                "or FAST2SMS_API_KEY in backend/.env). Dummy OTP codes are disabled."
            ),
        )
    async with httpx.AsyncClient(timeout=12.0) as client:
        if provider == "twilio":
            sid = os.environ["TWILIO_ACCOUNT_SID"]
            token = os.environ["TWILIO_AUTH_TOKEN"]
            from_num = os.environ["TWILIO_FROM_NUMBER"]
            resp = await client.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                auth=(sid, token),
                data={
                    "To": phone,
                    "From": from_num,
                    "Body": f"Your KrishiSetu Smart Agri verification OTP is {code}. Valid for 5 minutes.",
                },
            )
            if resp.status_code >= 400:
                raise HTTPException(status_code=502, detail=f"Twilio SMS failed: {resp.text[:200]}")
            return "twilio"

        # Fast2SMS India
        resp = await client.post(
            "https://www.fast2sms.com/dev/bulkV2",
            headers={"authorization": os.environ["FAST2SMS_API_KEY"]},
            json={
                "route": "otp",
                "variables_values": code,
                "numbers": phone.replace("+91", "")[-10:],
            },
        )
        if resp.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"Fast2SMS failed: {resp.text[:200]}")
        return "fast2sms"


def send_real_reset_email(to_email: str, reset_code: str) -> bool:
    host = os.getenv("SMTP_HOST", "").strip()
    user = os.getenv("SMTP_USER", "").strip()
    password = os.getenv("SMTP_PASS", "").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    from_addr = os.getenv("SMTP_FROM", user).strip()
    if not (host and user and password):
        return False

    msg = EmailMessage()
    msg["Subject"] = "KrishiSetu Password Reset Code"
    msg["From"] = from_addr
    msg["To"] = to_email
    msg.set_content(
        f"Your KrishiSetu password reset code is: {reset_code}\n"
        "This code expires in 15 minutes. Do not share it with anyone."
    )
    with smtplib.SMTP(host, port, timeout=10) as smtp:
        smtp.starttls()
        smtp.login(user, password)
        smtp.send_message(msg)
    return True

