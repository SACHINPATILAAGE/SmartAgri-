"""RBAC-protected authentication, profile, marketplace, worker, and admin API routes."""
from __future__ import annotations

from datetime import date
import json
import secrets
import time
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from auth_rbac import (
    SESSION_TTL_SECONDS,
    get_current_user,
    get_db,
    hash_password,
    is_sms_provider_configured,
    normalize_phone,
    require_roles,
    send_real_reset_email,
    send_real_sms_otp,
    serialize_user,
    sign_access_token,
    verify_password,
)

router = APIRouter()


def _sha256(val: str) -> str:
    import hashlib
    return hashlib.sha256(val.encode("utf-8")).hexdigest()


# ----------------------------- Request Schemas -----------------------------

class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="farmer")
    first_name: str = Field(..., min_length=1, max_length=80)
    middle_name: str = Field(default="", max_length=80)
    surname: str = Field(..., min_length=1, max_length=80)
    phone: str = Field(..., min_length=10, max_length=20)
    dob: str = Field(default="")
    address: str = Field(default="")
    state: str = Field(default="Maharashtra")
    district: str = Field(default="PUNE")
    taluka: str = Field(default="Baramati")
    village: str = Field(..., min_length=1, max_length=100)
    # Farmer-specific
    land_area_ha: Optional[float] = Field(default=None, gt=0)
    soil_type: Optional[str] = Field(default="Black Cotton (Regur)")
    irrigation_type: Optional[str] = Field(default="Drip / Sprinkler")
    # Worker-specific
    skills: list[str] = Field(default_factory=list)
    experience_years: int = Field(default=1, ge=0, le=60)
    expected_wage_per_day: float = Field(default=550.0, gt=0)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=1)


class OtpSendRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)
    code: str = Field(..., min_length=4, max_length=10)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3)


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3)
    reset_code: str = Field(..., min_length=4)
    new_password: str = Field(..., min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


class ProfileUpdateRequest(BaseModel):
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    surname: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    taluka: Optional[str] = None
    village: Optional[str] = None
    land_area_ha: Optional[float] = Field(default=None, gt=0)
    soil_type: Optional[str] = None
    irrigation_type: Optional[str] = None
    skills: Optional[list[str]] = None
    experience_years: Optional[int] = Field(default=None, ge=0, le=60)
    expected_wage_per_day: Optional[float] = Field(default=None, gt=0)
    available: Optional[bool] = None


class JobCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(default="", max_length=1000)
    village: str = Field(..., min_length=1, max_length=100)
    district: str = Field(default="PUNE", max_length=80)
    wage_per_day: float = Field(..., gt=0)
    work_date: str = Field(..., min_length=8)
    workers_needed: int = Field(default=1, ge=1, le=200)


class JobApplyRequest(BaseModel):
    note: str = Field(default="Available for full-day agricultural work.", max_length=500)


class StatusUpdateRequest(BaseModel):
    status: str


class WorkRequestCreate(BaseModel):
    worker_id: str
    work_date: Optional[str] = None
    offered_wage: Optional[float] = Field(default=None, gt=0)
    message: str = Field(default="Farm work requirement", max_length=500)


class EquipmentCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=160)
    type: str = Field(..., min_length=2, max_length=60)
    description: str = Field(default="", max_length=1000)
    condition: str = Field(default="Good")
    deposit_amount: float = Field(default=0.0, ge=0)
    price_per_day: float = Field(..., gt=0)
    village: str = Field(..., min_length=1, max_length=100)
    latitude: float = Field(default=18.5204)
    longitude: float = Field(default=73.8567)
    image_url: Optional[str] = None


class BookingCreateRequest(BaseModel):
    equipment_id: str
    start_date: str
    end_date: str


class AdminUserPatchRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = None
    otp_verified: Optional[bool] = None


class AdminVerifyEquipmentRequest(BaseModel):
    status: str = Field(..., pattern="^(pending|verified|rejected)$")
    remarks: str = Field(default="", max_length=400)


class AnnouncementRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    message: str = Field(..., min_length=4, max_length=600)
    target_role: str = Field(default="all", pattern="^(all|farmer|worker|owner)$")


# ----------------------------- Public Overview & Auth -----------------------------

@router.get("/public/overview")
def public_overview() -> dict[str, Any]:
    conn = get_db()
    try:
        eq_verified = conn.execute(
            "SELECT COUNT(*) FROM equipment WHERE verification_status = 'verified'"
        ).fetchone()[0]
        open_jobs = conn.execute("SELECT COUNT(*) FROM jobs WHERE status = 'open'").fetchone()[0]
        avail_workers = conn.execute(
            "SELECT COUNT(*) FROM worker_profiles WHERE available = 1"
        ).fetchone()[0]
        sms_ready, sms_provider = is_sms_provider_configured()
        return {
            "platform": "KrishiSetu Smart Agri",
            "verified_equipment_count": int(eq_verified),
            "open_jobs_count": int(open_jobs),
            "available_workers_count": int(avail_workers),
            "districts_supported": 35,
            "apmc_mandis_supported": 349,
            "languages": ["English", "Hindi", "Marathi"],
            "sms_otp_configured": sms_ready,
            "sms_provider": sms_provider,
        }
    finally:
        conn.close()


@router.post("/auth/otp/send")
async def send_mobile_otp(payload: OtpSendRequest) -> dict[str, Any]:
    phone = normalize_phone(payload.phone)
    if len(phone) < 12:
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit Indian mobile number.")
    code = f"{secrets.randbelow(900000) + 100000}"
    provider = await send_real_sms_otp(phone, code)
    now = time.time()
    conn = get_db()
    try:
        conn.execute(
            """
            INSERT INTO otp_challenges (id, phone, code_hash, provider, expires_at, attempts, verified, created_at)
            VALUES (?, ?, ?, ?, ?, 0, 0, ?)
            """,
            (f"otp-{secrets.token_hex(8)}", phone, _sha256(code), provider, int(now) + 300, now),
        )
        conn.commit()
    finally:
        conn.close()
    return {"sent": True, "provider": provider, "phone": phone, "expires_in_seconds": 300}


@router.post("/auth/otp/verify")
def verify_mobile_otp(
    payload: OtpVerifyRequest,
) -> dict[str, Any]:
    phone = normalize_phone(payload.phone)
    conn = get_db()
    try:
        row = conn.execute(
            """
            SELECT * FROM otp_challenges
            WHERE phone = ? AND verified = 0
            ORDER BY created_at DESC LIMIT 1
            """,
            (phone,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=400, detail="No pending OTP challenge found for this number.")
        if int(row["expires_at"]) < int(time.time()):
            raise HTTPException(status_code=400, detail="OTP has expired. Please request a new code.")
        if int(row["attempts"]) >= 5:
            raise HTTPException(status_code=429, detail="Too many failed OTP attempts. Request a new OTP.")

        conn.execute("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?", (row["id"],))
        if row["code_hash"] != _sha256(payload.code.strip()):
            conn.commit()
            raise HTTPException(status_code=400, detail="Invalid OTP code.")

        conn.execute("UPDATE otp_challenges SET verified = 1 WHERE id = ?", (row["id"],))
        conn.execute("UPDATE users SET otp_verified = 1 WHERE phone = ?", (phone,))
        conn.commit()
        return {"verified": True, "phone": phone}
    finally:
        conn.close()


@router.post("/auth/register")
def register_user(payload: RegisterRequest) -> dict[str, Any]:
    role = payload.role.strip().lower()
    if role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator accounts cannot be created via public registration.",
        )
    if role not in ("farmer", "worker", "owner"):
        raise HTTPException(status_code=400, detail="Role must be farmer, worker, or owner.")

    email_clean = payload.email.strip().lower()
    if "@" not in email_clean or "." not in email_clean.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    norm_phone = normalize_phone(payload.phone)
    full_name = " ".join(
        part.strip() for part in (payload.first_name, payload.middle_name, payload.surname) if part.strip()
    )
    now = time.time()
    user_id = f"user-{role}-{secrets.token_hex(6)}"

    conn = get_db()
    try:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_clean,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")

        # Server-verified OTP check only — never trust client boolean!
        otp_row = conn.execute(
            """
            SELECT id FROM otp_challenges
            WHERE phone = ? AND verified = 1 AND created_at > ?
            ORDER BY created_at DESC LIMIT 1
            """,
            (norm_phone, now - 1800),
        ).fetchone()
        otp_verified_flag = 1 if otp_row else 0

        conn.execute(
            """
            INSERT INTO users (
                id, email, phone, password_hash, role, is_active, name, first_name, middle_name, surname,
                dob, address, state, district, taluka, village, land_area_ha, soil_type, irrigation_type,
                otp_verified, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                email_clean,
                payload.phone.strip(),
                hash_password(payload.password),
                role,
                full_name,
                payload.first_name.strip(),
                payload.middle_name.strip(),
                payload.surname.strip(),
                payload.dob.strip(),
                payload.address.strip(),
                payload.state.strip() or "Maharashtra",
                payload.district.strip().upper() or "PUNE",
                payload.taluka.strip() or payload.village.strip(),
                payload.village.strip(),
                payload.land_area_ha if role == "farmer" else None,
                payload.soil_type if role == "farmer" else None,
                payload.irrigation_type if role == "farmer" else None,
                otp_verified_flag,
                now,
                now,
            ),
        )

        worker_row = None
        if role == "worker":
            skills_list = payload.skills or ["Harvesting", "Weeding"]
            conn.execute(
                """
                INSERT INTO worker_profiles (
                    id, name, village, district, skills_json, experience_years, expected_wage_per_day,
                    available, latitude, longitude, phone, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 18.5204, 73.8567, ?, ?)
                """,
                (
                    user_id,
                    full_name,
                    payload.village.strip(),
                    payload.district.strip().upper() or "PUNE",
                    json.dumps(skills_list),
                    payload.experience_years,
                    payload.expected_wage_per_day,
                    payload.phone.strip(),
                    now,
                ),
            )
            worker_row = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (user_id,)).fetchone()

        session_id = f"sess-{secrets.token_hex(12)}"
        token, exp = sign_access_token(user_id, session_id, role)
        conn.execute(
            "INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked, created_at) VALUES (?, ?, ?, ?, 0, ?)",
            (session_id, user_id, _sha256(token), exp, now),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, ?, ?, ?, 'system', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                user_id,
                role,
                "Welcome to KrishiSetu Smart Agri",
                f"Your {role} account for {payload.village}, {payload.district.upper()} is active.",
                now,
            ),
        )
        conn.commit()
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return {"access_token": token, "expires_at": exp, "user": serialize_user(user_row, worker_row)}
    finally:
        conn.close()


@router.post("/auth/login")
def login_user(payload: LoginRequest) -> dict[str, Any]:
    email_clean = payload.email.strip().lower()
    conn = get_db()
    try:
        user_row = conn.execute("SELECT * FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not user_row or not verify_password(payload.password, user_row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        if not user_row["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been suspended by an administrator.",
            )

        now = time.time()
        session_id = f"sess-{secrets.token_hex(12)}"
        token, exp = sign_access_token(user_row["id"], session_id, user_row["role"])
        conn.execute(
            "INSERT INTO sessions (id, user_id, token_hash, expires_at, revoked, created_at) VALUES (?, ?, ?, ?, 0, ?)",
            (session_id, user_row["id"], _sha256(token), exp, now),
        )
        conn.commit()

        worker_row = None
        if user_row["role"] == "worker":
            worker_row = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (user_row["id"],)).fetchone()
        return {"access_token": token, "expires_at": exp, "user": serialize_user(user_row, worker_row)}
    finally:
        conn.close()


@router.post("/auth/logout")
def logout_user(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    conn = get_db()
    try:
        conn.execute("UPDATE sessions SET revoked = 1 WHERE id = ?", (current_user["_session_id"],))
        conn.commit()
        return {"logged_out": True}
    finally:
        conn.close()


@router.get("/auth/me")
def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {k: v for k, v in current_user.items() if k != "_session_id"}


@router.put("/auth/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    conn = get_db()
    try:
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        first_name = (payload.first_name if payload.first_name is not None else user_row["first_name"]).strip()
        middle_name = (payload.middle_name if payload.middle_name is not None else user_row["middle_name"]).strip()
        surname = (payload.surname if payload.surname is not None else user_row["surname"]).strip()
        full_name = " ".join(x for x in (first_name, middle_name, surname) if x) or user_row["name"]
        phone = (payload.phone if payload.phone is not None else user_row["phone"]).strip()
        otp_verified = user_row["otp_verified"]
        if payload.phone is not None and phone != user_row["phone"]:
            otp_verified = 0

        district = (payload.district if payload.district is not None else user_row["district"]).strip().upper()
        taluka = (payload.taluka if payload.taluka is not None else user_row["taluka"]).strip()
        village = (payload.village if payload.village is not None else user_row["village"]).strip()
        now = time.time()

        conn.execute(
            """
            UPDATE users SET
                first_name = ?, middle_name = ?, surname = ?, name = ?, phone = ?, otp_verified = ?,
                dob = ?, address = ?, state = ?, district = ?, taluka = ?, village = ?,
                land_area_ha = ?, soil_type = ?, irrigation_type = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                first_name,
                middle_name,
                surname,
                full_name,
                phone,
                otp_verified,
                payload.dob if payload.dob is not None else user_row["dob"],
                payload.address if payload.address is not None else user_row["address"],
                payload.state if payload.state is not None else user_row["state"],
                district,
                taluka,
                village,
                payload.land_area_ha if payload.land_area_ha is not None else user_row["land_area_ha"],
                payload.soil_type if payload.soil_type is not None else user_row["soil_type"],
                payload.irrigation_type if payload.irrigation_type is not None else user_row["irrigation_type"],
                now,
                current_user["id"],
            ),
        )

        worker_row = None
        if user_row["role"] == "worker":
            wp = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (current_user["id"],)).fetchone()
            skills_json = (
                json.dumps(payload.skills)
                if payload.skills is not None
                else (wp["skills_json"] if wp else json.dumps(["Harvesting"]))
            )
            exp_years = (
                payload.experience_years
                if payload.experience_years is not None
                else (wp["experience_years"] if wp else 1)
            )
            wage = (
                payload.expected_wage_per_day
                if payload.expected_wage_per_day is not None
                else (wp["expected_wage_per_day"] if wp else 550.0)
            )
            avail = (
                (1 if payload.available else 0)
                if payload.available is not None
                else (wp["available"] if wp else 1)
            )
            conn.execute(
                """
                INSERT INTO worker_profiles (
                    id, name, village, district, skills_json, experience_years, expected_wage_per_day,
                    available, latitude, longitude, phone, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 18.5204, 73.8567, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name, village = excluded.village, district = excluded.district,
                    skills_json = excluded.skills_json, experience_years = excluded.experience_years,
                    expected_wage_per_day = excluded.expected_wage_per_day, available = excluded.available,
                    phone = excluded.phone, updated_at = excluded.updated_at
                """,
                (current_user["id"], full_name, village, district, skills_json, exp_years, wage, avail, phone, now),
            )
            worker_row = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (current_user["id"],)).fetchone()

        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        return {"user": serialize_user(updated, worker_row)}
    finally:
        conn.close()


@router.post("/auth/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    conn = get_db()
    try:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if not row or not verify_password(payload.current_password, row["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(payload.new_password), time.time(), current_user["id"]),
        )
        conn.execute(
            "UPDATE sessions SET revoked = 1 WHERE user_id = ? AND id != ?",
            (current_user["id"], current_user["_session_id"]),
        )
        conn.commit()
        return {"updated": True}
    finally:
        conn.close()


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest) -> dict[str, Any]:
    email_clean = payload.email.strip().lower()
    conn = get_db()
    try:
        user = conn.execute("SELECT id, email FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not user:
            return {
                "accepted": True,
                "email_sent": False,
                "message": "If this email is registered, a password reset instruction applies. Ensure SMTP is configured or contact Admin.",
            }
        reset_code = secrets.token_urlsafe(6)
        now = time.time()
        conn.execute(
            "INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)",
            (f"rst-{secrets.token_hex(6)}", user["id"], _sha256(reset_code), int(now) + 900, now),
        )
        conn.commit()
        email_sent = False
        try:
            email_sent = send_real_reset_email(user["email"], reset_code)
        except Exception:
            email_sent = False

        return {
            "accepted": True,
            "email_sent": email_sent,
            "message": (
                "A password reset code has been emailed to your address (valid for 15 minutes)."
                if email_sent
                else "SMTP email service is not configured on this server. For security, reset codes are never exposed publicly — please request a temporary reset code from the Platform Admin in User Management."
            ),
        }
    finally:
        conn.close()


@router.post("/auth/reset-password")
def reset_password(payload: ResetPasswordRequest) -> dict[str, Any]:
    email_clean = payload.email.strip().lower()
    conn = get_db()
    try:
        user = conn.execute("SELECT id FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not user:
            raise HTTPException(status_code=400, detail="Invalid email or reset code.")
        row = conn.execute(
            """
            SELECT * FROM password_resets
            WHERE user_id = ? AND used = 0
            ORDER BY created_at DESC LIMIT 1
            """,
            (user["id"],),
        ).fetchone()
        if not row or int(row["expires_at"]) < int(time.time()):
            raise HTTPException(status_code=400, detail="Reset code missing or expired.")
        if row["token_hash"] != _sha256(payload.reset_code.strip()):
            raise HTTPException(status_code=400, detail="Invalid reset code.")

        conn.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (row["id"],))
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(payload.new_password), time.time(), user["id"]),
        )
        conn.execute("UPDATE sessions SET revoked = 1 WHERE user_id = ?", (user["id"],))
        conn.commit()
        return {"reset": True}
    finally:
        conn.close()


# ----------------------------- Role Notifications & Activity -----------------------------

@router.get("/notifications")
def list_notifications(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT * FROM notifications
            WHERE user_id = ? OR (user_id IS NULL AND (target_role = ? OR target_role = 'all'))
            ORDER BY created_at DESC LIMIT 25
            """,
            (current_user["id"], current_user["role"]),
        ).fetchall()
        items = [
            {
                "id": r["id"],
                "title": r["title"],
                "message": r["message"],
                "category": r["category"],
                "read": bool(r["is_read"]),
                "timestamp": time.strftime("%H:%M", time.localtime(r["created_at"])),
            }
            for r in rows
        ]
        return {"notifications": items}
    finally:
        conn.close()


@router.post("/notifications/read-all")
def mark_notifications_read(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    conn = get_db()
    try:
        conn.execute(
            """
            UPDATE notifications SET is_read = 1
            WHERE user_id = ? OR (user_id IS NULL AND (target_role = ? OR target_role = 'all'))
            """,
            (current_user["id"], current_user["role"]),
        )
        conn.commit()
        return {"updated": True}
    finally:
        conn.close()


@router.get("/activity/mine")
def my_activity(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    conn = get_db()
    try:
        role = current_user["role"]
        uid = current_user["id"]
        if role == "worker":
            apps = conn.execute(
                """
                SELECT a.id, a.status, a.created_at, j.title, j.village, j.work_date, j.wage_per_day
                FROM applications a JOIN jobs j ON j.id = a.job_id
                WHERE a.worker_id = ? ORDER BY a.created_at DESC LIMIT 10
                """,
                (uid,),
            ).fetchall()
            reqs = conn.execute(
                "SELECT * FROM work_requests WHERE worker_id = ? ORDER BY created_at DESC LIMIT 10",
                (uid,),
            ).fetchall()
            return {
                "role": "worker",
                "applications": [dict(r) for r in apps],
                "work_requests": [dict(r) for r in reqs],
            }
        bookings = conn.execute(
            """
            SELECT b.*, e.name AS equipment_name, e.village
            FROM bookings b JOIN equipment e ON e.id = b.equipment_id
            WHERE b.farmer_id = ? OR e.owner_id = ?
            ORDER BY b.created_at DESC LIMIT 10
            """,
            (uid, uid),
        ).fetchall()
        jobs = conn.execute(
            "SELECT * FROM jobs WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 10",
            (uid,),
        ).fetchall()
        reqs = conn.execute(
            "SELECT * FROM work_requests WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 10",
            (uid,),
        ).fetchall()
        return {
            "role": role,
            "bookings": [dict(r) for r in bookings],
            "posted_jobs": [dict(r) for r in jobs],
            "work_requests": [dict(r) for r in reqs],
        }
    finally:
        conn.close()


# ----------------------------- Equipment & Bookings (Farmer / Owner / Admin) -----------------------------

@router.get("/equipment")
def list_equipment(
    _: dict[str, Any] = Depends(require_roles("farmer", "owner", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM equipment ORDER BY created_at DESC").fetchall()
        return {"items": [{**dict(r), "available": bool(r["available"])} for r in rows]}
    finally:
        conn.close()


@router.get("/equipment/{eq_id}")
def get_equipment_detail(
    eq_id: str,
    _: dict[str, Any] = Depends(require_roles("farmer", "owner", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM equipment WHERE id = ?", (eq_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Equipment listing not found")
        return {**dict(row), "available": bool(row["available"])}
    finally:
        conn.close()


@router.post("/equipment")
def create_equipment(
    payload: EquipmentCreateRequest,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "owner", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        eq_id = f"eq-{secrets.token_hex(6)}"
        now = time.time()
        conn.execute(
            """
            INSERT INTO equipment (
                id, owner_id, owner_name, name, type, description, condition, deposit_amount,
                price_per_day, village, latitude, longitude, image_url, available, verification_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending', ?)
            """,
            (
                eq_id,
                current_user["id"],
                current_user["name"],
                payload.name.strip(),
                payload.type.strip(),
                payload.description.strip(),
                payload.condition.strip(),
                payload.deposit_amount,
                payload.price_per_day,
                payload.village.strip(),
                payload.latitude,
                payload.longitude,
                payload.image_url or "/images/banner-equipment.jpg",
                now,
            ),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, NULL, 'admin', ?, ?, 'booking', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                "New Equipment Pending Verification",
                f"{payload.name.strip()} listed by {current_user['name']} ({payload.village}).",
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM equipment WHERE id = ?", (eq_id,)).fetchone()
        return {"item": {**dict(row), "available": bool(row["available"])}}
    finally:
        conn.close()


@router.get("/bookings")
def list_bookings(
    equipment_id: Optional[str] = None,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "owner", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        if current_user["role"] == "admin":
            query = "SELECT b.*, e.name AS equipment_name, e.owner_id, u.name AS farmer_name FROM bookings b JOIN equipment e ON e.id = b.equipment_id JOIN users u ON u.id = b.farmer_id"
            params: tuple[Any, ...] = ()
            if equipment_id:
                query += " WHERE b.equipment_id = ?"
                params = (equipment_id,)
        else:
            query = """
                SELECT b.*, e.name AS equipment_name, e.owner_id, u.name AS farmer_name
                FROM bookings b
                JOIN equipment e ON e.id = b.equipment_id
                JOIN users u ON u.id = b.farmer_id
                WHERE (b.farmer_id = ? OR e.owner_id = ?)
            """
            params = (current_user["id"], current_user["id"])
            if equipment_id:
                query += " AND b.equipment_id = ?"
                params = (current_user["id"], current_user["id"], equipment_id)
        query += " ORDER BY b.created_at DESC"
        rows = conn.execute(query, params).fetchall()
        return {"bookings": [dict(r) for r in rows]}
    finally:
        conn.close()


@router.post("/bookings")
def create_booking(
    payload: BookingCreateRequest,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    try:
        d1 = date.fromisoformat(payload.start_date)
        d2 = date.fromisoformat(payload.end_date)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Dates must be YYYY-MM-DD.") from exc
    if d2 < d1:
        raise HTTPException(status_code=400, detail="End date must be on or after start date.")
    days = (d2 - d1).days + 1

    conn = get_db()
    try:
        eq = conn.execute("SELECT * FROM equipment WHERE id = ?", (payload.equipment_id,)).fetchone()
        if not eq:
            raise HTTPException(status_code=404, detail="Equipment not found")
        if not eq["available"]:
            raise HTTPException(status_code=400, detail="Equipment is currently unavailable for booking.")

        total_price = round(float(eq["price_per_day"]) * days, 2)
        booking_id = f"book-{secrets.token_hex(6)}"
        now = time.time()
        conn.execute(
            """
            INSERT INTO bookings (id, equipment_id, farmer_id, start_date, end_date, total_price, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)
            """,
            (booking_id, eq["id"], current_user["id"], payload.start_date, payload.end_date, total_price, now),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, 'owner', ?, ?, 'booking', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                eq["owner_id"],
                "New Equipment Booking",
                f"{current_user['name']} booked {eq['name']} ({days} days · ₹{total_price}).",
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        return {"booking": dict(row)}
    finally:
        conn.close()


# ----------------------------- Jobs & Applications -----------------------------

@router.get("/jobs")
def list_jobs(current_user: dict[str, Any] = Depends(require_roles("farmer", "worker", "admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        jobs = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC").fetchall()
        app_map: dict[str, str] = {}
        if current_user["role"] == "worker":
            apps = conn.execute(
                "SELECT job_id, status FROM applications WHERE worker_id = ?",
                (current_user["id"],),
            ).fetchall()
            app_map = {a["job_id"]: a["status"] for a in apps}
        return {
            "jobs": [
                {**dict(j), "my_application_status": app_map.get(j["id"])}
                for j in jobs
            ]
        }
    finally:
        conn.close()


@router.post("/jobs")
def create_job(
    payload: JobCreateRequest,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        job_id = f"job-{secrets.token_hex(6)}"
        now = time.time()
        conn.execute(
            """
            INSERT INTO jobs (id, farmer_id, farmer_name, title, description, village, district, wage_per_day, work_date, workers_needed, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
            """,
            (
                job_id,
                current_user["id"],
                current_user["name"],
                payload.title.strip(),
                payload.description.strip(),
                payload.village.strip(),
                payload.district.strip().upper(),
                payload.wage_per_day,
                payload.work_date,
                payload.workers_needed,
                now,
            ),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, NULL, 'worker', ?, ?, 'job', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                f"New Farm Job in {payload.village.strip()}",
                f"{payload.title.strip()} · ₹{payload.wage_per_day}/day ({payload.workers_needed} workers)",
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        return {"job": dict(row)}
    finally:
        conn.close()


@router.get("/jobs/mine")
def list_my_posted_jobs(
    current_user: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        if current_user["role"] == "admin":
            my_jobs = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC").fetchall()
        else:
            my_jobs = conn.execute(
                "SELECT * FROM jobs WHERE farmer_id = ? ORDER BY created_at DESC",
                (current_user["id"],),
            ).fetchall()
        result = []
        for j in my_jobs:
            apps = conn.execute(
                "SELECT * FROM applications WHERE job_id = ? ORDER BY created_at DESC",
                (j["id"],),
            ).fetchall()
            result.append({**dict(j), "applications": [dict(a) for a in apps]})
        return {"jobs": result}
    finally:
        conn.close()


@router.post("/jobs/{job_id}/apply")
def apply_for_job(
    job_id: str,
    payload: JobApplyRequest,
    current_user: dict[str, Any] = Depends(require_roles("worker")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        job = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        if job["status"] != "open":
            raise HTTPException(status_code=400, detail="This job is no longer accepting applications.")

        dup = conn.execute(
            "SELECT id FROM applications WHERE job_id = ? AND worker_id = ?",
            (job_id, current_user["id"]),
        ).fetchone()
        if dup:
            raise HTTPException(status_code=409, detail="You have already applied to this job.")

        app_id = f"app-{secrets.token_hex(6)}"
        now = time.time()
        conn.execute(
            """
            INSERT INTO applications (id, job_id, worker_id, worker_name, worker_village, note, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                app_id,
                job_id,
                current_user["id"],
                current_user["name"],
                current_user["village"],
                payload.note.strip(),
                now,
            ),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, 'farmer', ?, ?, 'job', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                job["farmer_id"],
                "New Worker Application",
                f"{current_user['name']} ({current_user['village']}) applied for '{job['title']}'.",
                now,
            ),
        )
        conn.commit()
        return {"application": {"id": app_id, "job_id": job_id, "status": "pending"}}
    finally:
        conn.close()


@router.get("/applications/mine")
def list_my_applications(
    current_user: dict[str, Any] = Depends(require_roles("worker", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT a.*, j.title AS job_title, j.village AS job_village, j.wage_per_day,
                   j.work_date, j.farmer_name, j.status AS job_status
            FROM applications a
            JOIN jobs j ON j.id = a.job_id
            WHERE a.worker_id = ?
            ORDER BY a.created_at DESC
            """,
            (current_user["id"],),
        ).fetchall()
        return {"applications": [dict(r) for r in rows]}
    finally:
        conn.close()


@router.patch("/applications/{app_id}/status")
def update_application_status(
    app_id: str,
    payload: StatusUpdateRequest,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    if payload.status not in ("accepted", "rejected"):
        raise HTTPException(status_code=400, detail="Status must be 'accepted' or 'rejected'.")
    conn = get_db()
    try:
        row = conn.execute(
            """
            SELECT a.*, j.farmer_id, j.title
            FROM applications a JOIN jobs j ON j.id = a.job_id
            WHERE a.id = ?
            """,
            (app_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Application not found")
        if current_user["role"] != "admin" and row["farmer_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="Only the farmer who posted this job can review applications.")

        conn.execute("UPDATE applications SET status = ? WHERE id = ?", (payload.status, app_id))
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, 'worker', ?, ?, 'job', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                row["worker_id"],
                f"Job Application {payload.status.title()}",
                f"Your application for '{row['title']}' was {payload.status} by {current_user['name']}.",
                time.time(),
            ),
        )
        conn.commit()
        return {"updated": True, "status": payload.status}
    finally:
        conn.close()


# ----------------------------- Workers & Work Requests -----------------------------

@router.get("/workers")
def list_workers(
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT wp.* FROM worker_profiles wp
            JOIN users u ON u.id = wp.id
            WHERE u.is_active = 1
            ORDER BY wp.updated_at DESC
            """
        ).fetchall()
        return {
            "workers": [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "village": r["village"],
                    "district": r["district"],
                    "skills": json.loads(r["skills_json"] or "[]"),
                    "experience_years": r["experience_years"],
                    "expected_wage_per_day": r["expected_wage_per_day"],
                    "available": bool(r["available"]),
                    "latitude": r["latitude"],
                    "longitude": r["longitude"],
                    "phone": r["phone"],
                }
                for r in rows
            ]
        }
    finally:
        conn.close()


@router.get("/work-requests")
def list_work_requests(
    current_user: dict[str, Any] = Depends(require_roles("farmer", "worker", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        if current_user["role"] == "admin":
            rows = conn.execute("SELECT * FROM work_requests ORDER BY created_at DESC").fetchall()
        elif current_user["role"] == "worker":
            rows = conn.execute(
                "SELECT * FROM work_requests WHERE worker_id = ? ORDER BY created_at DESC",
                (current_user["id"],),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM work_requests WHERE farmer_id = ? ORDER BY created_at DESC",
                (current_user["id"],),
            ).fetchall()
        return {"requests": [dict(r) for r in rows]}
    finally:
        conn.close()


@router.post("/work-requests")
def create_work_request(
    payload: WorkRequestCreate,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        wp = conn.execute("SELECT * FROM worker_profiles WHERE id = ?", (payload.worker_id,)).fetchone()
        if not wp:
            raise HTTPException(status_code=404, detail="Worker profile not found")
        req_id = f"wreq-{secrets.token_hex(6)}"
        now = time.time()
        wage = payload.offered_wage or float(wp["expected_wage_per_day"])
        wdate = payload.work_date or date.today().isoformat()
        conn.execute(
            """
            INSERT INTO work_requests (id, worker_id, worker_name, farmer_id, farmer_name, village, work_date, offered_wage, message, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                req_id,
                wp["id"],
                wp["name"],
                current_user["id"],
                current_user["name"],
                current_user["village"],
                wdate,
                wage,
                payload.message.strip(),
                now,
            ),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, 'worker', ?, ?, 'job', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                wp["id"],
                "New Direct Work Request",
                f"{current_user['name']} ({current_user['village']}) offered ₹{wage}/day for {wdate}.",
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM work_requests WHERE id = ?", (req_id,)).fetchone()
        return {"request": dict(row)}
    finally:
        conn.close()


@router.patch("/work-requests/{req_id}/status")
def update_work_request_status(
    req_id: str,
    payload: StatusUpdateRequest,
    current_user: dict[str, Any] = Depends(require_roles("farmer", "worker", "admin")),
) -> dict[str, Any]:
    if payload.status not in ("accepted", "rejected", "completed"):
        raise HTTPException(status_code=400, detail="Invalid work request status.")
    conn = get_db()
    try:
        req = conn.execute("SELECT * FROM work_requests WHERE id = ?", (req_id,)).fetchone()
        if not req:
            raise HTTPException(status_code=404, detail="Work request not found")

        if current_user["role"] == "worker":
            if req["worker_id"] != current_user["id"] or payload.status not in ("accepted", "rejected"):
                raise HTTPException(status_code=403, detail="Workers may only accept or reject their own requests.")
        elif current_user["role"] == "farmer":
            if req["farmer_id"] != current_user["id"] or payload.status != "completed":
                raise HTTPException(status_code=403, detail="Farmers may only mark their own requests completed.")

        conn.execute("UPDATE work_requests SET status = ? WHERE id = ?", (payload.status, req_id))
        target_uid = req["farmer_id"] if current_user["role"] == "worker" else req["worker_id"]
        target_role = "farmer" if current_user["role"] == "worker" else "worker"
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, ?, ?, ?, 'job', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                target_uid,
                target_role,
                f"Work Request {payload.status.title()}",
                f"{current_user['name']} marked work request ({req['village']}) as {payload.status}.",
                time.time(),
            ),
        )
        conn.commit()
        return {"updated": True, "status": payload.status}
    finally:
        conn.close()


# ----------------------------- Protected Admin Endpoints -----------------------------

@router.get("/admin/overview")
def admin_overview(_: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        roles = {
            r["role"]: r["c"]
            for r in conn.execute("SELECT role, COUNT(*) AS c FROM users GROUP BY role").fetchall()
        }
        eq_counts = {
            r["verification_status"]: r["c"]
            for r in conn.execute(
                "SELECT verification_status, COUNT(*) AS c FROM equipment GROUP BY verification_status"
            ).fetchall()
        }
        jobs_open = conn.execute("SELECT COUNT(*) FROM jobs WHERE status = 'open'").fetchone()[0]
        jobs_total = conn.execute("SELECT COUNT(*) FROM jobs").fetchone()[0]
        apps_total = conn.execute("SELECT COUNT(*) FROM applications").fetchone()[0]
        bookings_total = conn.execute("SELECT COUNT(*) FROM bookings").fetchone()[0]
        wreqs_total = conn.execute("SELECT COUNT(*) FROM work_requests").fetchone()[0]
        sms_ok, sms_prov = is_sms_provider_configured()
        return {
            "users_by_role": roles,
            "equipment_by_status": eq_counts,
            "jobs_open": jobs_open,
            "jobs_total": jobs_total,
            "applications_total": apps_total,
            "bookings_total": bookings_total,
            "work_requests_total": wreqs_total,
            "sms_otp_configured": sms_ok,
            "sms_provider": sms_prov,
        }
    finally:
        conn.close()


@router.get("/admin/users")
def admin_list_users(_: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM users ORDER BY created_at DESC").fetchall()
        wp_map = {
            r["id"]: r
            for r in conn.execute("SELECT * FROM worker_profiles").fetchall()
        }
        return {
            "users": [serialize_user(r, wp_map.get(r["id"])) for r in rows]
        }
    finally:
        conn.close()


@router.patch("/admin/users/{user_id}")
def admin_patch_user(
    user_id: str,
    payload: AdminUserPatchRequest,
    current_user: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="User not found")
        if user_id == current_user["id"] and payload.is_active is False:
            raise HTTPException(status_code=400, detail="Admin cannot suspend their own account.")

        next_active = target["is_active"] if payload.is_active is None else (1 if payload.is_active else 0)
        next_role = target["role"]
        if payload.role is not None:
            if payload.role not in ("farmer", "worker", "owner", "admin"):
                raise HTTPException(status_code=400, detail="Invalid role.")
            next_role = payload.role
        next_otp = target["otp_verified"] if payload.otp_verified is None else (1 if payload.otp_verified else 0)

        conn.execute(
            "UPDATE users SET is_active = ?, role = ?, otp_verified = ?, updated_at = ? WHERE id = ?",
            (next_active, next_role, next_otp, time.time(), user_id),
        )
        if next_active == 0:
            conn.execute("UPDATE sessions SET revoked = 1 WHERE user_id = ?", (user_id,))
        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return {"user": serialize_user(updated)}
    finally:
        conn.close()


@router.post("/admin/users/{user_id}/reset-token")
def admin_issue_reset_token(
    user_id: str,
    _: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        target = conn.execute("SELECT id, email FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="User not found")
        code = secrets.token_urlsafe(6)
        now = time.time()
        conn.execute(
            "INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)",
            (f"rst-{secrets.token_hex(6)}", user_id, _sha256(code), int(now) + 900, now),
        )
        conn.commit()
        return {"email": target["email"], "reset_code": code, "expires_in_seconds": 900}
    finally:
        conn.close()


@router.get("/admin/jobs")
def admin_list_jobs(_: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC").fetchall()
        return {"jobs": [dict(r) for r in rows]}
    finally:
        conn.close()


@router.patch("/admin/jobs/{job_id}/status")
def admin_update_job_status(
    job_id: str,
    payload: StatusUpdateRequest,
    _: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    if payload.status not in ("open", "filled", "closed"):
        raise HTTPException(status_code=400, detail="Status must be open, filled, or closed.")
    conn = get_db()
    try:
        res = conn.execute("UPDATE jobs SET status = ? WHERE id = ?", (payload.status, job_id))
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Job not found")
        conn.commit()
        return {"updated": True, "status": payload.status}
    finally:
        conn.close()


@router.delete("/admin/jobs/{job_id}")
def admin_delete_job(job_id: str, _: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        res = conn.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Job not found")
        conn.commit()
        return {"deleted": True}
    finally:
        conn.close()


@router.get("/admin/equipment")
def admin_list_equipment(_: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM equipment ORDER BY created_at DESC").fetchall()
        return {"items": [{**dict(r), "available": bool(r["available"])} for r in rows]}
    finally:
        conn.close()


@router.patch("/admin/equipment/{eq_id}/verify")
def admin_verify_equipment(
    eq_id: str,
    payload: AdminVerifyEquipmentRequest,
    _: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        eq = conn.execute("SELECT * FROM equipment WHERE id = ?", (eq_id,)).fetchone()
        if not eq:
            raise HTTPException(status_code=404, detail="Equipment not found")
        conn.execute(
            "UPDATE equipment SET verification_status = ?, verification_remarks = ? WHERE id = ?",
            (payload.status, payload.remarks.strip(), eq_id),
        )
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, ?, 'farmer', ?, ?, 'system', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                eq["owner_id"],
                f"Equipment Verification: {payload.status.title()}",
                f"Listing '{eq['name']}' was marked {payload.status} by Admin.",
                time.time(),
            ),
        )
        conn.commit()
        return {"updated": True, "status": payload.status}
    finally:
        conn.close()


@router.post("/admin/announcements")
def admin_broadcast_announcement(
    payload: AnnouncementRequest,
    _: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO notifications (id, user_id, target_role, title, message, category, is_read, created_at) VALUES (?, NULL, ?, ?, ?, 'system', 0, ?)",
            (
                f"notif-{secrets.token_hex(6)}",
                payload.target_role,
                payload.title.strip(),
                payload.message.strip(),
                time.time(),
            ),
        )
        conn.commit()
        return {"sent": True, "target_role": payload.target_role}
    finally:
        conn.close()

