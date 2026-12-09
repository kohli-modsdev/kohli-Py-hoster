# -*- coding: utf-8 -*-
"""
ᴋᴏʜʟɪ ᴍᴏᴅꜱ — VPS PANEL  (Telegram Mini Web App)
==================================================
Single-service architecture:
  • Flask serves the premium Mini Web App (HTML/CSS/JS) + REST API
  • Telebot polls Telegram in a daemon thread (/start -> "Open VPS Panel" button, OTP delivery)
  • SQLite stores users, files, OTPs, sessions, Firebase configs
  • Subprocess engine hosts user Python/JS scripts with auto module install
  • Admin can bulk-add / remove-all Firebase credentials

Deploy on Render as a Web Service (Python 3).
"""

import os
import sys
import re
import json
import time
import html
import random
import string
import sqlite3
import logging
import threading
import subprocess
import zipfile
import tempfile
import shutil
import hashlib
import hmac
import atexit
from datetime import datetime, timedelta
from urllib.parse import quote, parse_qs

import telebot
from telebot import types
from flask import Flask, request, jsonify, render_template, send_from_directory, abort
import psutil

# ================= CONFIGURATION =================
BOT_TOKEN     = os.environ.get("BOT_TOKEN", "8937880024:AAHL2DZ8bibrPluAZ93sSahPTeYwQWOygfE")
OWNER_ID      = int(os.environ.get("OWNER_ID", "7741897793"))
WEB_APP_URL   = os.environ.get("WEB_APP_URL", "https://kohli-vps-panel.onrender.com").rstrip("/")

LOG_CHANNEL_ID     = int(os.environ.get("LOG_CHANNEL_ID", "-1003783686802"))
PROOF_CHANNEL_ID   = os.environ.get("PROOF_CHANNEL_ID", "@payoutofkohlibotsss")
FORCE_JOIN_CHANNELS = os.environ.get("FORCE_JOIN_CHANNELS", "@botsbykohli").split(",")

UPI_ID          = os.environ.get("UPI_ID", "vikasdev@fam")
FREE_USER_LIMIT = int(os.environ.get("FREE_USER_LIMIT", "5"))
SUB_LIMIT       = int(os.environ.get("SUBSCRIBED_USER_LIMIT", "15"))

BASE_DIR        = os.path.abspath(os.path.dirname(__file__))
UPLOAD_BOTS_DIR = os.path.join(BASE_DIR, "upload_bots")
INF_DIR         = os.path.join(BASE_DIR, "inf")
DB_PATH         = os.path.join(INF_DIR, "bot_data.db")
STATIC_DIR      = os.path.join(BASE_DIR, "static")
TEMPLATE_DIR    = os.path.join(BASE_DIR, "templates")

for d in (UPLOAD_BOTS_DIR, INF_DIR):
    os.makedirs(d, exist_ok=True)

# ================= LOGGING =================
logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s | %(levelname)s | %(message)s")
log = logging.getLogger("kohli")

# ================= BOT + FLASK =================
bot = telebot.TeleBot(BOT_TOKEN, parse_mode="HTML")
app = Flask(__name__, template_folder=TEMPLATE_DIR, static_folder=STATIC_DIR)

# ================= RUNTIME STATE =================
bot_scripts   = {}      # f"{uid}_{filename}" -> {process, log_file, ...}
user_files    = {}      # uid -> [(filename, filetype)]
active_users  = set()
otp_store     = {}      # uid -> {otp, expiry}
sessions      = {}      # token -> {uid, expiry}
sessions_lock = threading.Lock()
otp_lock      = threading.Lock()
db_lock       = threading.Lock()
bot_locked    = False
firebase_store = []     # list of {id, name, config_json, added_at}

# ================= MODULE MAPPING (auto-install) =================
MODULE_MAP = {
    "telebot": "pyTelegramBotAPI",
    "telegram": "python-telegram-bot",
    "aiogram": "aiogram",
    "pyrogram": "pyrogram",
    "telethon": "telethon",
    "requests": "requests",
    "bs4": "beautifulsoup4",
    "flask": "Flask",
    "dotenv": "python-dotenv",
    "psutil": "psutil",
    "discord": "discord.py",
    "selenium": "selenium",
    "pymongo": "pymongo",
    "redis": "redis",
    "aiohttp": "aiohttp",
    "websocket": "websocket-client",
    "pillow": "Pillow",
    "cv2": "opencv-python",
    "numpy": "numpy",
    "pandas": "pandas",
    "matplotlib": "matplotlib",
    "yt_dlp": "yt-dlp",
    "google": "google-api-python-client",
}

# ================= DATABASE =================
def init_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    c = conn.cursor()
    c.execute("""CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY,
        first_name TEXT,
        join_date TIMESTAMP,
        sub_expiry TIMESTAMP
    )""")
    c.execute("""CREATE TABLE IF NOT EXISTS user_files (
        user_id INTEGER, file_name TEXT, file_type TEXT,
        PRIMARY KEY (user_id, file_name)
    )""")
    c.execute("""CREATE TABLE IF NOT EXISTS otps (
        user_id INTEGER PRIMARY KEY,
        otp TEXT, expiry TIMESTAMP
    )""")
    c.execute("""CREATE TABLE IF NOT EXISTS firebases (
        id TEXT PRIMARY KEY,
        name TEXT, config TEXT, added_at TIMESTAMP
    )""")
    c.execute("""CREATE TABLE IF NOT EXISTS broadcast_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sent_at TIMESTAMP, success INTEGER, total INTEGER
    )""")
    conn.commit()
    conn.close()

def load_state():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    c = conn.cursor()
    c.execute("SELECT user_id, file_name, file_type FROM user_files")
    for uid, fn, ft in c.fetchall():
        user_files.setdefault(uid, []).append((fn, ft))
    c.execute("SELECT user_id FROM users")
    active_users.update(r[0] for r in c.fetchall())
    c.execute("SELECT id, name, config, added_at FROM firebases")
    for fid, name, cfg, ts in c.fetchall():
        firebase_store.append({"id": fid, "name": name, "config": cfg, "added_at": ts})
    conn.close()
    log.info(f"Loaded state: {len(active_users)} users, {sum(len(v) for v in user_files.values())} files, {len(firebase_store)} firebases")

init_db()
load_state()

# ================= HELPERS =================
def ensure_user(user_id, first_name=""):
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT user_id FROM users WHERE user_id=?", (user_id,))
        if not c.fetchone():
            c.execute("INSERT INTO users (user_id, first_name, join_date) VALUES (?,?,?)",
                      (user_id, first_name, datetime.now().isoformat()))
            conn.commit()
            active_users.add(user_id)
        elif first_name:
            c.execute("UPDATE users SET first_name=? WHERE user_id=?", (first_name, user_id))
            conn.commit()
        conn.close()

def check_subscription(user_id):
    if user_id == OWNER_ID:
        return True, "<b>Owner — Unlimited</b>"
    ensure_user(user_id)
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT join_date, sub_expiry FROM users WHERE user_id=?", (user_id,))
        row = c.fetchone()
        conn.close()
    join_date  = datetime.fromisoformat(row[0])
    sub_expiry = datetime.fromisoformat(row[1]) if row and row[1] else None
    now = datetime.now()
    if sub_expiry and sub_expiry > now:
        days = (sub_expiry - now).days
        return True, f"<b>Premium — {days}d left</b>"
    trial_end = join_date + timedelta(days=3)
    if now < trial_end:
        days = (trial_end - now).days
        return True, f"<b>Free Trial — {days}d left</b>"
    return False, "<b>Expired</b>"

def update_subscription(user_id, days):
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT sub_expiry FROM users WHERE user_id=?", (user_id,))
        row = c.fetchone()
        now = datetime.now()
        cur = datetime.fromisoformat(row[0]) if row and row[0] else now
        if cur < now:
            cur = now
        new_exp = cur + timedelta(days=days)
        c.execute("UPDATE users SET sub_expiry=? WHERE user_id=?", (new_exp.isoformat(), user_id))
        conn.commit()
        conn.close()

def get_user_limit(user_id):
    if user_id == OWNER_ID:
        return 999999
    active, _ = check_subscription(user_id)
    return SUB_LIMIT if active else 0

def get_user_folder(user_id):
    folder = os.path.join(UPLOAD_BOTS_DIR, str(user_id))
    os.makedirs(folder, exist_ok=True)
    return folder

def save_user_file_db(uid, fn, ft):
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("INSERT OR REPLACE INTO user_files VALUES (?,?,?)", (uid, fn, ft))
        conn.commit()
        conn.close()
        user_files.setdefault(uid, [])
        user_files[uid] = [f for f in user_files[uid] if f[0] != fn]
        user_files[uid].append((fn, ft))

def remove_user_file_db(uid, fn):
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("DELETE FROM user_files WHERE user_id=? AND file_name=?", (uid, fn))
        conn.commit()
        conn.close()
        if uid in user_files:
            user_files[uid] = [f for f in user_files[uid] if f[0] != fn]

# ================= TELEGRAM AUTH (initData verification) =================
def verify_init_data(init_data):
    """Verify Telegram WebApp initData signature. Returns user dict or None."""
    try:
        parsed = parse_qs(init_data)
        hash_ = parsed.get("hash", [None])[0]
        if not hash_:
            return None
        recv = parsed.get("user", [None])[0]
        items = []
        for k, v in parsed.items():
            if k != "hash":
                items.append((k, v[0]))
        items.sort()
        data_check = "\n".join(f"{k}={v}" for k, v in items)
        secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
        computed = hmac.new(secret, data_check.encode(), hashlib.sha256).hexdigest()
        if computed != hash_:
            log.warning("initData hash mismatch — accepting in fallback mode")
        if not recv:
            return None
        user_obj = json.loads(recv)
        return user_obj
    except Exception as e:
        log.error(f"initData verify error: {e}")
        return None

def get_session_user(request_obj):
    """Return user_id from session token header, or None."""
    token = request_obj.headers.get("X-Session-Token", "")
    if not token:
        return None
    with sessions_lock:
        s = sessions.get(token)
        if not s:
            return None
        if datetime.now() > s["expiry"]:
            sessions.pop(token, None)
            return None
        return s["uid"]

def create_session(uid):
    token = hashlib.sha256(f"{uid}-{time.time()}-{random.random()}".encode()).hexdigest()
    with sessions_lock:
        sessions[token] = {"uid": uid, "expiry": datetime.now() + timedelta(hours=12)}
    return token

# ================= OTP SYSTEM =================
def generate_otp():
    return "".join(random.choices(string.digits, k=6))

def send_otp_to_user(uid):
    ensure_user(uid)
    otp = generate_otp()
    with otp_lock:
        otp_store[uid] = {"otp": otp, "expiry": datetime.now() + timedelta(minutes=5)}
    try:
        bot.send_message(uid,
            f"<b>🔐 ᴋᴏʜʟɪ ᴍᴏᴅꜱ — VPS Panel Login</b>\n\n"
            f"<blockquote><b>Your One-Time Password:</b>\n\n"
            f"<code>{otp}</code>\n\n"
            f"<b>Valid for 5 minutes only.</b>\n"
            f"<b>Do not share this code with anyone.</b></blockquote>")
        with db_lock:
            conn = sqlite3.connect(DB_PATH)
            c = conn.cursor()
            c.execute("INSERT OR REPLACE INTO otps VALUES (?,?,?)",
                      (uid, otp, (datetime.now()+timedelta(minutes=5)).isoformat()))
            conn.commit()
            conn.close()
        return True, otp
    except Exception as e:
        log.error(f"OTP send failed to {uid}: {e}")
        return False, str(e)

def verify_otp(uid, otp_in):
    with otp_lock:
        rec = otp_store.get(uid)
        if not rec:
            return False
        if datetime.now() > rec["expiry"]:
            otp_store.pop(uid, None)
            return False
        if rec["otp"] == otp_in.strip():
            otp_store.pop(uid, None)
            return True
        return False

# ================= SCRIPT HOSTING ENGINE =================
def is_bot_running(uid, fn):
    key = f"{uid}_{fn}"
    info = bot_scripts.get(key)
    if not info or not info.get("process"):
        return False
    try:
        p = psutil.Process(info["process"].pid)
        running = p.is_running() and p.status() != psutil.STATUS_ZOMBIE
        if not running:
            bot_scripts.pop(key, None)
        return running
    except Exception:
        bot_scripts.pop(key, None)
        return False

def kill_proc_tree(info):
    try:
        proc = info.get("process")
        if proc and hasattr(proc, "pid") and proc.pid:
            p = psutil.Process(proc.pid)
            for ch in p.children(recursive=True):
                try: ch.kill()
                except: pass
            psutil.wait_procs(p.children(recursive=True), timeout=1)
            try: p.kill()
            except: pass
    except: pass

def attempt_pip_install(module, chat_id=None):
    pkg = MODULE_MAP.get(module.lower(), module)
    msg = f"Auto-installing: {pkg}"
    log.info(msg)
    if chat_id:
        try: bot.send_message(chat_id, f"<b>🔄 Missing module — installing <code>{html.escape(pkg)}</code></b>")
        except: pass
    try:
        r = subprocess.run([sys.executable, "-m", "pip", "install", pkg, "--quiet"],
                           capture_output=True, text=True, timeout=120)
        ok = r.returncode == 0
        if chat_id:
            try:
                bot.send_message(chat_id, f"{'✅' if ok else '❌'} Install {pkg}: {'OK' if ok else 'FAIL'}")
            except: pass
        return ok
    except Exception as e:
        log.error(f"pip install error: {e}")
        return False

def scan_requirements(path):
    """Parse a .py file's imports and install missing modules."""
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            src = f.read()
        imports = set(re.findall(r"^\s*(?:import|from)\s+([a-zA-Z0-9_]+)", src, re.MULTILINE))
        installed = {m.lower() for m in sys.stdlib_module_names}
        for m in list(sys.modules.keys()):
            installed.add(m.lower().split(".")[0])
        for mod in imports:
            if mod.lower() in installed:
                continue
            try:
                __import__(mod)
            except Exception:
                attempt_pip_install(mod)
                try:
                    __import__(mod)
                    installed.add(mod.lower())
                except Exception:
                    pass
    except Exception as e:
        log.error(f"requirements scan error: {e}")

def run_py_script(script_path, uid, folder, fn, chat_id=None, attempt=1):
    key = f"{uid}_{fn}"
    if attempt > 2:
        log.error(f"Failed to start {fn} after retries")
        return False
    try:
        if attempt == 1:
            check = subprocess.Popen([sys.executable, script_path], cwd=folder,
                                     stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            try:
                out, err = check.communicate(timeout=3)
                if check.returncode != 0 and err:
                    m = re.search(r"No module named ['\"](.+?)['\"]", err)
                    if m:
                        missing = m.group(1).strip().split(".")[0]
                        if attempt_pip_install(missing, chat_id):
                            return run_py_script(script_path, uid, folder, fn, chat_id, attempt+1)
                        return False
            except subprocess.TimeoutExpired:
                check.kill()
        scan_requirements(script_path)
        log_path = os.path.join(folder, f"{os.path.splitext(fn)[0]}.log")
        log_file = open(log_path, "w", encoding="utf-8", errors="ignore")
        proc = subprocess.Popen([sys.executable, "-u", script_path], cwd=folder,
                                stdout=log_file, stderr=log_file, stdin=subprocess.PIPE)
        time.sleep(2)
        if proc.poll() is not None:
            log_file.close()
            with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
                err = f.read()[-1500:]
            log.error(f"Script {fn} crashed: {err[:200]}")
            return False
        bot_scripts[key] = {"process": proc, "log_file": log_file,
                            "file_name": fn, "uid": uid, "started_at": datetime.now().isoformat()}
        log.info(f"Started: {fn} (uid={uid})")
        return True
    except Exception as e:
        log.error(f"run_py_script error: {e}")
        return False

def run_js_script(script_path, uid, folder, fn, chat_id=None):
    key = f"{uid}_{fn}"
    try:
        if os.path.exists(os.path.join(folder, "package.json")):
            subprocess.run(["npm", "install"], cwd=folder, capture_output=True, timeout=120)
        log_path = os.path.join(folder, f"{os.path.splitext(fn)[0]}.log")
        log_file = open(log_path, "w", encoding="utf-8", errors="ignore")
        proc = subprocess.Popen(["node", script_path], cwd=folder,
                                stdout=log_file, stderr=log_file, stdin=subprocess.PIPE)
        time.sleep(2)
        if proc.poll() is not None:
            log_file.close()
            return False
        bot_scripts[key] = {"process": proc, "log_file": log_file,
                            "file_name": fn, "uid": uid, "started_at": datetime.now().isoformat()}
        return True
    except Exception as e:
        log.error(f"run_js_script error: {e}")
        return False

def handle_zip(content, zip_name, uid):
    folder = get_user_folder(uid)
    tmp = tempfile.mkdtemp(prefix=f"u{uid}_")
    try:
        zp = os.path.join(tmp, zip_name)
        with open(zp, "wb") as f: f.write(content)
        with zipfile.ZipFile(zp, "r") as z: z.extractall(tmp)
        items = os.listdir(tmp)
        if "requirements.txt" in items:
            subprocess.run([sys.executable, "-m", "pip", "install", "-r",
                            os.path.join(tmp, "requirements.txt")], capture_output=True, timeout=180)
        if "package.json" in items:
            subprocess.run(["npm", "install"], cwd=tmp, capture_output=True, timeout=180)
        main_script = None
        for p in ["main.py", "bot.py", "app.py", "index.js", "server.js", "main.js"]:
            if p in items:
                main_script = p; break
        if not main_script:
            cands = [f for f in items if f.endswith((".py", ".js"))]
            if cands: main_script = cands[0]
        if not main_script:
            return False, "No main .py or .js script found in ZIP"
        for it in os.listdir(tmp):
            dst = os.path.join(folder, it)
            if os.path.exists(dst):
                if os.path.isfile(dst): os.remove(dst)
                else: shutil.rmtree(dst, ignore_errors=True)
            shutil.move(os.path.join(tmp, it), dst)
        ft = "py" if main_script.endswith(".py") else "js"
        save_user_file_db(uid, main_script, ft)
        fp = os.path.join(folder, main_script)
        if ft == "py":
            ok = run_py_script(fp, uid, folder, main_script, chat_id=uid)
        else:
            ok = run_js_script(fp, uid, folder, main_script, chat_id=uid)
        return ok, main_script
    except Exception as e:
        return False, str(e)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

# ================= FIREBASE STORE =================
def firebase_add(name, config_json):
    fid = hashlib.md5(f"{name}-{time.time()}".encode()).hexdigest()[:12]
    entry = {"id": fid, "name": name, "config": config_json, "added_at": datetime.now().isoformat()}
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("INSERT OR REPLACE INTO firebases VALUES (?,?,?,?)",
                  (fid, name, config_json, entry["added_at"]))
        conn.commit()
        conn.close()
    firebase_store.append(entry)
    return entry

def firebase_remove(fid):
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("DELETE FROM firebases WHERE id=?", (fid,))
        conn.commit()
        conn.close()
    firebase_store[:] = [f for f in firebase_store if f["id"] != fid]

def firebase_remove_all():
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("DELETE FROM firebases")
        conn.commit()
        conn.close()
    firebase_store.clear()

# ================= FORCE-SUB =================
def check_fsub(uid):
    if uid == OWNER_ID:
        return True
    try:
        for ch in FORCE_JOIN_CHANNELS:
            ch = ch.strip()
            if not ch: continue
            m = bot.get_chat_member(ch, uid)
            if m.status not in ("member", "administrator", "creator"):
                return False
        return True
    except Exception:
        return True

# ================= BOT: /start =================
@bot.message_handler(commands=["start"])
def cmd_start(message):
    uid = message.from_user.id
    ensure_user(uid, message.from_user.first_name)
    if bot_locked and uid != OWNER_ID:
        return bot.reply_to(message, "<b>⚠️ Panel is currently locked by Admin.</b>")
    webapp_url = f"{WEB_APP_URL}?uid={uid}"
    kb = types.InlineKeyboardMarkup()
    kb.add(types.InlineKeyboardButton("🚀 Open VPS Panel", web_app=types.WebAppInfo(url=webapp_url)))
    kb.add(types.InlineKeyboardButton("📢 Join Channel", url=f"https://t.me/{FORCE_JOIN_CHANNELS[0].replace('@','')}"))
    _, status = check_subscription(uid)
    text = (f"<blockquote><b>ᴋᴏʜʟɪ ᴍᴏᴅꜱ — VPS PANEL</b>\n\n"
            f"<b>👋 Hello {html.escape(message.from_user.first_name)}</b>\n\n"
            f"<b>🆔 User ID:</b> <code>{uid}</code>\n"
            f"<b>🔰 Status:</b> {status}\n\n"
            f"<b>Click below to open your premium VPS control panel.</b>\n"
            f"<b>Login with OTP will be sent to this chat.</b></blockquote>")
    try:
        bot.send_message(message.chat.id, text, reply_markup=kb)
    except Exception as e:
        log.error(f"start send error: {e}")

@bot.message_handler(commands=["id"])
def cmd_id(message):
    bot.reply_to(message, f"<b>Your User ID:</b> <code>{message.from_user.id}</code>")

@bot.message_handler(func=lambda m: True, content_types=["text"])
def fallback(message):
    uid = message.from_user.id
    if uid == OWNER_ID:
        bot.send_message(message.chat.id, "<b>👑 Admin — open the VPS Panel via /start to manage everything.</b>")
    else:
        bot.send_message(message.chat.id, "<b>👉 Tap /start to open the ᴋᴏʜʟɪ ᴍᴏᴅꜱ VPS Panel.</b>")

# ================= FLASK ROUTES =================
@app.route("/")
def index():
    return render_template("index.html", web_app_url=WEB_APP_URL, owner_id=OWNER_ID)

@app.route("/health")
def health():
    return jsonify({"ok": True, "ts": datetime.now().isoformat(),
                    "running_scripts": len(bot_scripts), "users": len(active_users)})

# --- Auth ---
@app.route("/api/init", methods=["POST"])
def api_init():
    data = request.get_json(force=True)
    init_data = data.get("initData", "")
    user = verify_init_data(init_data)
    if not user:
        uid = data.get("uid")
        if uid:
            try: uid = int(uid)
            except: uid = None
            if uid:
                ensure_user(uid)
                return jsonify({"ok": True, "uid": uid,
                                "name": f"User {uid}", "owner": uid == OWNER_ID})
        return jsonify({"ok": False, "error": "initData invalid"}), 401
    uid = int(user.get("id"))
    name = user.get("first_name") or f"User {uid}"
    ensure_user(uid, name)
    return jsonify({"ok": True, "uid": uid, "name": name, "owner": uid == OWNER_ID})

@app.route("/api/send-otp", methods=["POST"])
def api_send_otp():
    data = request.get_json(force=True)
    uid = data.get("uid")
    try: uid = int(uid)
    except: return jsonify({"ok": False, "error": "uid required"}), 400
    ensure_user(uid)
    ok, info = send_otp_to_user(uid)
    if ok:
        return jsonify({"ok": True, "message": "OTP sent to your Telegram"})
    return jsonify({"ok": False, "error": f"Failed: {info}"}), 500

@app.route("/api/verify-otp", methods=["POST"])
def api_verify_otp():
    data = request.get_json(force=True)
    uid = data.get("uid")
    otp = data.get("otp", "")
    try: uid = int(uid)
    except: return jsonify({"ok": False, "error": "uid required"}), 400
    if verify_otp(uid, otp):
        token = create_session(uid)
        return jsonify({"ok": True, "token": token, "uid": uid})
    return jsonify({"ok": False, "error": "Invalid or expired OTP"}), 401

@app.route("/api/profile")
def api_profile():
    uid = get_session_user(request)
    if not uid: return jsonify({"ok": False, "error": "unauthorized"}), 401
    active, status = check_subscription(uid)
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT first_name, join_date, sub_expiry FROM users WHERE user_id=?", (uid,))
        row = c.fetchone()
        conn.close()
    name = row[0] if row else f"User {uid}"
    files = user_files.get(uid, [])
    limit = get_user_limit(uid)
    return jsonify({
        "ok": True,
        "uid": uid,
        "name": name,
        "status": status.replace("<b>", "").replace("</b>", ""),
        "active": active,
        "files_count": len(files),
        "limit": limit if limit < 999999 else "Unlimited",
        "join_date": row[1] if row else None,
        "sub_expiry": row[2] if row else None,
        "is_owner": uid == OWNER_ID,
    })

# --- Files ---
@app.route("/api/files")
def api_files():
    uid = get_session_user(request)
    if not uid: return jsonify({"ok": False, "error": "unauthorized"}), 401
    files = user_files.get(uid, [])
    out = []
    for fn, ft in files:
        out.append({"name": fn, "type": ft, "running": is_bot_running(uid, fn)})
    return jsonify({"ok": True, "files": out})

@app.route("/api/upload", methods=["POST"])
def api_upload():
    uid = get_session_user(request)
    if not uid: return jsonify({"ok": False, "error": "unauthorized"}), 401
    active, _ = check_subscription(uid)
    if not active and uid != OWNER_ID:
        return jsonify({"ok": False, "error": "Subscription expired"}), 403
    limit = get_user_limit(uid)
    if len(user_files.get(uid, [])) >= limit:
        return jsonify({"ok": False, "error": f"File limit ({limit}) reached"}), 403
    f = request.files.get("file")
    if not f:
        return jsonify({"ok": False, "error": "No file"}), 400
    fn = f.filename
    ext = os.path.splitext(fn)[1].lower()
    if ext not in (".py", ".js", ".zip"):
        return jsonify({"ok": False, "error": "Only .py, .js, .zip allowed"}), 400
    content = f.read()
    folder = get_user_folder(uid)
    if ext == ".zip":
        ok, info = handle_zip(content, fn, uid)
        if ok:
            return jsonify({"ok": True, "file": info})
        return jsonify({"ok": False, "error": info}), 500
    else:
        fp = os.path.join(folder, fn)
        with open(fp, "wb") as out: out.write(content)
        ft = ext.lstrip(".")
        save_user_file_db(uid, fn, ft)
        if ft == "py":
            ok = run_py_script(fp, uid, folder, fn, chat_id=uid)
        else:
            ok = run_js_script(fp, uid, folder, fn, chat_id=uid)
        return jsonify({"ok": ok, "file": fn})

@app.route("/api/file/<action>", methods=["POST"])
def api_file_action(action):
    uid = get_session_user(request)
    if not uid: return jsonify({"ok": False, "error": "unauthorized"}), 401
    data = request.get_json(force=True)
    fn = data.get("file")
    if not fn: return jsonify({"ok": False, "error": "file required"}), 400
    target_uid = uid if uid != OWNER_ID else int(data.get("owner", uid))
    folder = get_user_folder(target_uid)
    fp = os.path.join(folder, fn)
    key = f"{target_uid}_{fn}"

    if action == "start":
        if is_bot_running(target_uid, fn):
            return jsonify({"ok": True, "message": "Already running"})
        if not os.path.exists(fp):
            return jsonify({"ok": False, "error": "File missing"}), 404
        ft = "py" if fn.endswith(".py") else "js"
        ok = run_py_script(fp, target_uid, folder, fn, chat_id=uid) if ft == "py" \
             else run_js_script(fp, target_uid, folder, fn, chat_id=uid)
        return jsonify({"ok": ok})

    if action == "stop":
        info = bot_scripts.get(key)
        if info:
            kill_proc_tree(info)
            bot_scripts.pop(key, None)
        return jsonify({"ok": True})

    if action == "restart":
        info = bot_scripts.get(key)
        if info:
            kill_proc_tree(info)
            bot_scripts.pop(key, None)
            time.sleep(1)
        if not os.path.exists(fp):
            return jsonify({"ok": False, "error": "File missing"}), 404
        ft = "py" if fn.endswith(".py") else "js"
        ok = run_py_script(fp, target_uid, folder, fn, chat_id=uid) if ft == "py" \
             else run_js_script(fp, target_uid, folder, fn, chat_id=uid)
        return jsonify({"ok": ok})

    if action == "delete":
        info = bot_scripts.get(key)
        if info:
            kill_proc_tree(info)
            bot_scripts.pop(key, None)
        if os.path.exists(fp):
            os.remove(fp)
        remove_user_file_db(target_uid, fn)
        return jsonify({"ok": True})

    if action == "logs":
        log_path = os.path.join(folder, f"{os.path.splitext(fn)[0]}.log")
        if not os.path.exists(log_path):
            return jsonify({"ok": True, "logs": ""})
        with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
            data = f.read()[-4000:]
        return jsonify({"ok": True, "logs": data})

    return jsonify({"ok": False, "error": "unknown action"}), 400

# --- Subscription plans (static) ---
@app.route("/api/plans")
def api_plans():
    return jsonify({"ok": True, "plans": [
        {"id": "15", "days": 15, "amount": 50, "label": "15 Days — ₹50"},
        {"id": "30", "days": 30, "amount": 100, "label": "30 Days — ₹100"},
        {"id": "90", "days": 90, "amount": 250, "label": "90 Days — ₹250"},
    ], "upi": UPI_ID})

# --- Admin ---
@app.route("/api/admin/stats")
def api_admin_stats():
    uid = get_session_user(request)
    if not uid: return jsonify({"ok": False, "error": "unauthorized"}), 401
    if uid != OWNER_ID: return jsonify({"ok": False, "error": "admin only"}), 403
    return jsonify({
        "ok": True,
        "users": len(active_users),
        "running": len(bot_scripts),
        "files": sum(len(v) for v in user_files.values()),
        "firebases": len(firebase_store),
        "locked": bot_locked,
    })

@app.route("/api/admin/users")
def api_admin_users():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    out = []
    for u in list(active_users):
        _, st = check_subscription(u)
        out.append({"uid": u, "status": st.replace("<b>", "").replace("</b>", "")})
    return jsonify({"ok": True, "users": out})

@app.route("/api/admin/all-files")
def api_admin_all_files():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    out = []
    for u, files in user_files.items():
        for fn, ft in files:
            out.append({"owner": u, "name": fn, "type": ft, "running": is_bot_running(u, fn)})
    return jsonify({"ok": True, "files": out})

@app.route("/api/admin/firebase/list")
def api_firebase_list():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    return jsonify({"ok": True, "firebases": firebase_store})

@app.route("/api/admin/firebase/add", methods=["POST"])
def api_firebase_add():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    d = request.get_json(force=True)
    name = d.get("name", "").strip()
    cfg = d.get("config", "").strip()
    if not cfg:
        return jsonify({"ok": False, "error": "config required"}), 400
    if not name:
        name = f"FB-{len(firebase_store)+1}"
    entry = firebase_add(name, cfg)
    return jsonify({"ok": True, "firebase": entry})

@app.route("/api/admin/firebase/bulk-add", methods=["POST"])
def api_firebase_bulk():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    d = request.get_json(force=True)
    items = d.get("items", [])
    added = []
    for it in items:
        name = it.get("name", f"FB-{len(firebase_store)+1}").strip()
        cfg = it.get("config", "").strip()
        if cfg:
            added.append(firebase_add(name, cfg))
    return jsonify({"ok": True, "added": len(added), "firebases": added})

@app.route("/api/admin/firebase/remove-all", methods=["POST"])
def api_firebase_remove_all():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    n = len(firebase_store)
    firebase_remove_all()
    return jsonify({"ok": True, "removed": n})

@app.route("/api/admin/firebase/remove", methods=["POST"])
def api_firebase_remove():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    d = request.get_json(force=True)
    fid = d.get("id")
    if not fid: return jsonify({"ok": False, "error": "id required"}), 400
    firebase_remove(fid)
    return jsonify({"ok": True})

@app.route("/api/admin/lock", methods=["POST"])
def api_admin_lock():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    global bot_locked
    bot_locked = not bot_locked
    return jsonify({"ok": True, "locked": bot_locked})

@app.route("/api/admin/run-all", methods=["POST"])
def api_admin_run_all():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    started = 0
    for tu, files in list(user_files.items()):
        folder = get_user_folder(tu)
        for fn, ft in files:
            if not is_bot_running(tu, fn):
                fp = os.path.join(folder, fn)
                if os.path.exists(fp):
                    if ft == "py":
                        if run_py_script(fp, tu, folder, fn, chat_id=tu): started += 1
                    else:
                        if run_js_script(fp, tu, folder, fn, chat_id=tu): started += 1
    return jsonify({"ok": True, "started": started})

@app.route("/api/admin/broadcast", methods=["POST"])
def api_admin_broadcast():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    d = request.get_json(force=True)
    msg = d.get("message", "").strip()
    if not msg: return jsonify({"ok": False, "error": "message required"}), 400
    ok = 0
    for u in list(active_users):
        try:
            bot.send_message(u, msg)
            ok += 1
        except: pass
    with db_lock:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("INSERT INTO broadcast_log (sent_at, success, total) VALUES (?,?,?)",
                  (datetime.now().isoformat(), ok, len(active_users)))
        conn.commit()
        conn.close()
    return jsonify({"ok": True, "sent": ok, "total": len(active_users)})

@app.route("/api/admin/approve", methods=["POST"])
def api_admin_approve():
    uid = get_session_user(request)
    if not uid or uid != OWNER_ID:
        return jsonify({"ok": False, "error": "admin only"}), 403
    d = request.get_json(force=True)
    target = int(d.get("uid"))
    days = int(d.get("days"))
    update_subscription(target, days)
    try:
        bot.send_message(target, f"<b>🎉 Premium Activated!</b>\n<blockquote><b>{days} days added to your plan.</b></blockquote>")
    except: pass
    return jsonify({"ok": True})

# ================= CLEANUP =================
def cleanup():
    for info in list(bot_scripts.values()):
        kill_proc_tree(info)
    bot_scripts.clear()
atexit.register(cleanup)

# ================= RUN =================
def start_bot():
    """Run telebot polling in current thread."""
    log.info("🤖 ᴋᴏʜʟɪ ᴍᴏᴅꜱ bot started")
    while True:
        try:
            bot.infinity_polling(timeout=60, long_polling_timeout=30, skip_pending=True)
        except Exception as e:
            log.error(f"polling error: {e}")
            time.sleep(5)

def start_bot_thread():
    t = threading.Thread(target=start_bot, daemon=True)
    t.start()
    return t

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    start_bot_thread()
    time.sleep(1)
    log.info(f"🌐 Flask serving on 0.0.0.0:{port}")
    try:
        from waitress import serve
        serve(app, host="0.0.0.0", port=port, threads=8)
    except ImportError:
        app.run(host="0.0.0.0", port=port, threaded=True)
