
from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import os
import shutil
import tempfile
import zipfile
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from analyzer import analyze_project, summarize, SMELL_RULES, EXCLUDED_DIRS

app = Flask(__name__)
CORS(app)

DATABASE = "jplint.db"

ALLOWED_UPLOAD_EXTENSIONS = {".java", ".py", ".zip"}


def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


def create_table():
    conn = get_db()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    conn.commit()
    conn.close()


@app.route("/signup", methods=["POST"])
def signup():
    data = request.get_json()

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({"message": "All fields are required"}), 400

    if len(password) < 6:
        return jsonify({"message": "Password must be at least 6 characters"}), 400

    hashed_password = generate_password_hash(password)

    conn = get_db()

    try:
        conn.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            (name, email, hashed_password)
        )

        conn.commit()

        return jsonify({
            "message": "Account created successfully!"
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "message": "This email is already registered"
        }), 409

    finally:
        conn.close()


@app.route("/login", methods=["POST"])
def login():
    data = request.get_json()

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    conn = get_db()

    user = conn.execute(
        "SELECT * FROM users WHERE email = ?", (email,)
    ).fetchone()

    conn.close()

    if user and check_password_hash(user["password"], password):
        return jsonify({
            "message": "Login successful!",
            "name": user["name"]
        }), 200

    return jsonify({
        "message": "Invalid email or password"
    }), 401


# ---------------------------------------------------------------------------
# Code smell analysis
# ---------------------------------------------------------------------------

def _safe_extract_zip(zip_path, target_dir):
    """Extract a zip, skipping any entry that would escape target_dir."""
    target_root = os.path.realpath(target_dir)

    with zipfile.ZipFile(zip_path) as archive:
        for member in archive.namelist():
            member_path = os.path.realpath(os.path.join(target_dir, member))
            if member_path != target_root and not member_path.startswith(
                target_root + os.sep
            ):
                continue  # zip-slip guard
            archive.extract(member, target_dir)


def _save_uploads(files, target_dir):
    """Save uploaded files into target_dir, extracting .zip archives."""
    for storage in files:
        if not storage or not storage.filename:
            continue

        filename = secure_filename(storage.filename)
        if not filename:
            continue

        extension = os.path.splitext(filename)[1].lower()
        if extension not in ALLOWED_UPLOAD_EXTENSIONS:
            continue

        saved_path = os.path.join(target_dir, filename)
        storage.save(saved_path)

        if extension == ".zip":
            _safe_extract_zip(saved_path, target_dir)
            os.remove(saved_path)


def _count_source_files(root, language):
    wanted = {".java", ".py"}
    if language == "Java":
        wanted = {".java"}
    elif language == "Python":
        wanted = {".py"}

    count = 0
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in EXCLUDED_DIRS]
        for name in filenames:
            if os.path.splitext(name)[1].lower() in wanted:
                count += 1
    return count


@app.route("/analyze", methods=["POST"])
def analyze():
    language = request.form.get("language", "Both")
    project_name = request.form.get("projectName", "Untitled Project")

    if language not in ("Java", "Python", "Both"):
        return jsonify({"message": "Unsupported programming language"}), 400

    files = request.files.getlist("files")
    if not files:
        files = request.files.getlist("code-files")

    if not files or all(not f.filename for f in files):
        return jsonify({"message": "No source files were uploaded"}), 400

    work_dir = tempfile.mkdtemp(prefix="jplint_")

    try:
        _save_uploads(files, work_dir)
        files_scanned = _count_source_files(work_dir, language)

        if files_scanned == 0:
            return jsonify({
                "message": "No Java or Python source files found to analyze"
            }), 400

        findings = analyze_project(work_dir, language)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)

    return jsonify({
        "projectName": project_name,
        "language": language,
        "filesScanned": files_scanned,
        "summary": summarize(findings),
        "findings": findings,
    }), 200


@app.route("/rules", methods=["GET"])
def rules():
    """Expose the configured smell thresholds (useful for the UI / report)."""
    return jsonify(SMELL_RULES), 200


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
