
from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import os
import shutil
import tempfile
import zipfile
import json
from datetime import datetime

from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from analyzer import analyze_project, summarize, SMELL_RULES, EXCLUDED_DIRS


app = Flask(__name__)
CORS(app)

DATABASE = "jplint.db"
ALLOWED_UPLOAD_EXTENSIONS = {".java", ".py", ".zip"}


# ---------------------------------------------------------------------------
# DATABASE CONNECTION
# ---------------------------------------------------------------------------

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


# ---------------------------------------------------------------------------
# CREATE DATABASE TABLES
# ---------------------------------------------------------------------------

def create_table():

    conn = get_db()

    # Users Table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    # Projects Table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS projects (
            project_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            project_name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(user_id, project_name)
        )
    """)

    # Analyses Table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS analyses (
            analysis_id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            language TEXT NOT NULL,
            files_scanned INTEGER DEFAULT 0,
            total_smells INTEGER DEFAULT 0,
            analysis_date TEXT NOT NULL,
            FOREIGN KEY (project_id) REFERENCES projects(project_id)
        )
    """)

    # Findings Table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS findings (
            finding_id INTEGER PRIMARY KEY AUTOINCREMENT,
            analysis_id INTEGER NOT NULL,
            smell_name TEXT,
            path TEXT,
            line_no INTEGER,
            language TEXT,
            severity TEXT,
            refactoring_type TEXT,
            status TEXT,
            details TEXT,
            FOREIGN KEY (analysis_id) REFERENCES analyses(analysis_id)
        )
    """)

    conn.commit()
    conn.close()


# ---------------------------------------------------------------------------
# HELPER FUNCTIONS
# ---------------------------------------------------------------------------

def get_value(item, *keys, default=None):

    for key in keys:
        value = item.get(key)

        if value is not None and value != "":
            return value

    return default


def detect_language(path, selected_language):

    extension = os.path.splitext(str(path))[1].lower()

    if extension == ".java":
        return "Java"

    if extension == ".py":
        return "Python"

    return selected_language


def get_user_id(value):

    try:
        user_id = int(value)
    except (ValueError, TypeError):
        return None

    conn = get_db()

    user = conn.execute(
        "SELECT id FROM users WHERE id = ?",
        (user_id,)
    ).fetchone()

    conn.close()

    return user_id if user else None


# ---------------------------------------------------------------------------
# SAVE PROJECT, ANALYSIS AND FINDINGS
# ---------------------------------------------------------------------------

def save_analysis_to_database(
    user_id,
    project_name,
    language,
    files_scanned,
    findings
):

    conn = get_db()

    try:

        now = datetime.now().isoformat(timespec="seconds")

        # Check existing project for this user
        project = conn.execute("""
            SELECT project_id
            FROM projects
            WHERE user_id = ? AND project_name = ?
        """, (user_id, project_name)).fetchone()

        if project:

            project_id = project["project_id"]

        else:

            cursor = conn.execute("""
                INSERT INTO projects
                (user_id, project_name, created_at)
                VALUES (?, ?, ?)
            """, (user_id, project_name, now))

            project_id = cursor.lastrowid

        # Save analysis
        cursor = conn.execute("""
            INSERT INTO analyses
            (
                project_id,
                language,
                files_scanned,
                total_smells,
                analysis_date
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            project_id,
            language,
            files_scanned,
            len(findings),
            now
        ))

        analysis_id = cursor.lastrowid

        # Save individual findings
        for finding in findings:

            if not isinstance(finding, dict):
                continue

            smell_name = get_value(
                finding,
                "smellName",
                "smell_name",
                "name",
                default="Unknown"
            )

            path = get_value(
                finding,
                "filePath",
                "path",
                "fileName",
                "filename",
                default=""
            )

            line_no = get_value(
                finding,
                "lineNumber",
                "line_no",
                "line",
                "line_number",
                default=None
            )

            finding_language = get_value(
                finding,
                "language",
                default=detect_language(path, language)
            )

            severity = get_value(
                finding,
                "severity",
                default="Not specified"
            )

            refactoring_type = get_value(
                finding,
                "refactoringType",
                "refactoring_type",
                default="Not specified"
            )

            status = get_value(
                finding,
                "status",
                default="Suggestion Only"
            )

            try:
                line_no = int(line_no) if line_no is not None else None
            except (ValueError, TypeError):
                line_no = None

            conn.execute("""
                INSERT INTO findings
                (
                    analysis_id,
                    smell_name,
                    path,
                    line_no,
                    language,
                    severity,
                    refactoring_type,
                    status,
                    details
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                analysis_id,
                str(smell_name),
                str(path),
                line_no,
                str(finding_language),
                str(severity),
                str(refactoring_type),
                str(status),
                json.dumps(finding)
            ))

        conn.commit()

        return {
            "projectId": project_id,
            "analysisId": analysis_id,
            "analysisDate": now
        }

    except Exception:

        conn.rollback()
        raise

    finally:

        conn.close()


# ---------------------------------------------------------------------------
# SIGNUP
# ---------------------------------------------------------------------------

@app.route("/signup", methods=["POST"])
def signup():

    data = request.get_json() or {}

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({
            "message": "All fields are required"
        }), 400

    if len(password) < 6:
        return jsonify({
            "message": "Password must be at least 6 characters"
        }), 400

    hashed_password = generate_password_hash(password)

    conn = get_db()

    try:

        conn.execute("""
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        """, (name, email, hashed_password))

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


# ---------------------------------------------------------------------------
# LOGIN
# ---------------------------------------------------------------------------

@app.route("/login", methods=["POST"])
def login():

    data = request.get_json() or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    conn = get_db()

    user = conn.execute("""
        SELECT * FROM users
        WHERE email = ?
    """, (email,)).fetchone()

    conn.close()

    if user and check_password_hash(user["password"], password):

        return jsonify({
            "message": "Login successful!",
            "name": user["name"],
            "userId": user["id"],
            "email": user["email"]
        }), 200

    return jsonify({
        "message": "Invalid email or password"
    }), 401


# ---------------------------------------------------------------------------
# ZIP FILE EXTRACTION
# ---------------------------------------------------------------------------

def _safe_extract_zip(zip_path, target_dir):

    target_root = os.path.realpath(target_dir)

    with zipfile.ZipFile(zip_path) as archive:

        for member in archive.namelist():

            member_path = os.path.realpath(
                os.path.join(target_dir, member)
            )

            if (
                member_path != target_root
                and not member_path.startswith(target_root + os.sep)
            ):
                continue

            archive.extract(member, target_dir)


# ---------------------------------------------------------------------------
# SAVE UPLOADED FILES
# ---------------------------------------------------------------------------

def _save_uploads(files, target_dir):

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


# ---------------------------------------------------------------------------
# COUNT SOURCE FILES
# ---------------------------------------------------------------------------

def _count_source_files(root, language):

    wanted = {".java", ".py"}

    if language == "Java":
        wanted = {".java"}

    elif language == "Python":
        wanted = {".py"}

    count = 0

    for dirpath, dirnames, filenames in os.walk(root):

        dirnames[:] = [
            directory
            for directory in dirnames
            if directory not in EXCLUDED_DIRS
        ]

        for name in filenames:

            if os.path.splitext(name)[1].lower() in wanted:
                count += 1

    return count


# ---------------------------------------------------------------------------
# ANALYZE PROJECT
# ---------------------------------------------------------------------------

@app.route("/analyze", methods=["POST"])
def analyze():

    language = request.form.get("language", "Both")

    project_name = request.form.get(
        "projectName",
        "Untitled Project"
    ).strip()

    user_id = get_user_id(request.form.get("userId"))

    if not user_id:

        return jsonify({
            "message": "User session is invalid. Please log in again."
        }), 401

    if not project_name:

        return jsonify({
            "message": "Project name is required."
        }), 400

    if language not in ("Java", "Python", "Both"):

        return jsonify({
            "message": "Unsupported programming language"
        }), 400

    files = request.files.getlist("files")

    if not files:
        files = request.files.getlist("code-files")

    if not files or all(not file.filename for file in files):

        return jsonify({
            "message": "No source files were uploaded"
        }), 400

    work_dir = tempfile.mkdtemp(prefix="jplint_")

    try:

        _save_uploads(files, work_dir)

        files_scanned = _count_source_files(work_dir, language)

        if files_scanned == 0:

            return jsonify({
                "message": "No Java or Python source files found to analyze"
            }), 400

        findings = analyze_project(work_dir, language)

        if not isinstance(findings, list):
            findings = []

        # Permanently save analysis in SQLite
        saved_data = save_analysis_to_database(
            user_id,
            project_name,
            language,
            files_scanned,
            findings
        )

        return jsonify({
            "message": "Analysis completed and saved successfully!",
            "projectName": project_name,
            "language": language,
            "filesScanned": files_scanned,
            "summary": summarize(findings),
            "findings": findings,
            **saved_data
        }), 200

    except Exception as error:

        app.logger.exception("Analysis failed")

        return jsonify({
            "message": "Analysis failed: " + str(error)
        }), 500

    finally:

        shutil.rmtree(work_dir, ignore_errors=True)


# ---------------------------------------------------------------------------
# DASHBOARD STATISTICS
# ---------------------------------------------------------------------------

@app.route("/dashboard/stats", methods=["GET"])
def dashboard_stats():

    user_id = get_user_id(request.args.get("userId"))

    if not user_id:

        return jsonify({
            "message": "Please log in again."
        }), 401

    conn = get_db()

    # Total projects
    total_projects = conn.execute("""
        SELECT COUNT(*) AS total
        FROM projects
        WHERE user_id = ?
    """, (user_id,)).fetchone()["total"]

    # Total code smells
    total_smells = conn.execute("""
        SELECT COUNT(*) AS total
        FROM findings f
        JOIN analyses a
            ON f.analysis_id = a.analysis_id
        JOIN projects p
            ON a.project_id = p.project_id
        WHERE p.user_id = ?
    """, (user_id,)).fetchone()["total"]

    # Automatically refactored findings
    automatically_refactored = conn.execute("""
        SELECT COUNT(*) AS total
        FROM findings f
        JOIN analyses a
            ON f.analysis_id = a.analysis_id
        JOIN projects p
            ON a.project_id = p.project_id
        WHERE p.user_id = ?
        AND LOWER(COALESCE(f.status, '')) IN (
            'refactored',
            'automatically refactored',
            'auto refactored'
        )
    """, (user_id,)).fetchone()["total"]

    # Recent projects with latest analysis language
    recent_projects = conn.execute("""
        SELECT
            p.project_id,
            p.project_name,
            MAX(a.analysis_date) AS last_analysis,
            COUNT(DISTINCT a.analysis_id) AS total_analyses,
            COALESCE(SUM(a.total_smells), 0) AS total_smells,

            (
                SELECT a2.language
                FROM analyses a2
                WHERE a2.project_id = p.project_id
                ORDER BY a2.analysis_date DESC, a2.analysis_id DESC
                LIMIT 1
            ) AS language

        FROM projects p

        LEFT JOIN analyses a
            ON p.project_id = a.project_id

        WHERE p.user_id = ?

        GROUP BY p.project_id, p.project_name

        ORDER BY last_analysis DESC

        LIMIT 5
    """, (user_id,)).fetchall()

    conn.close()

    return jsonify({

        "totalProjects": total_projects,

        "codeSmellsDetected": total_smells,

        "automaticallyRefactored": automatically_refactored,

        "recentProjects": [
            dict(row) for row in recent_projects
        ]

    }), 200


# ---------------------------------------------------------------------------
# ANALYSIS HISTORY
# ---------------------------------------------------------------------------

@app.route("/analysis-history", methods=["GET"])
def analysis_history():

    user_id = get_user_id(request.args.get("userId"))

    if not user_id:

        return jsonify({
            "message": "Please log in again."
        }), 401

    conn = get_db()

    rows = conn.execute("""
        SELECT
            a.analysis_id,
            p.project_id,
            p.project_name,
            a.language,
            a.files_scanned,
            a.total_smells,
            a.analysis_date

        FROM analyses a

        JOIN projects p
            ON a.project_id = p.project_id

        WHERE p.user_id = ?

        ORDER BY a.analysis_date DESC
    """, (user_id,)).fetchall()

    conn.close()

    return jsonify({
        "history": [dict(row) for row in rows]
    }), 200


# ---------------------------------------------------------------------------
# GET ONE SAVED ANALYSIS
# ---------------------------------------------------------------------------

@app.route("/analysis/<int:analysis_id>", methods=["GET"])
def get_analysis(analysis_id):

    user_id = get_user_id(request.args.get("userId"))

    if not user_id:

        return jsonify({
            "message": "Please log in again."
        }), 401

    conn = get_db()

    analysis = conn.execute("""
        SELECT
            a.analysis_id,
            a.language,
            a.files_scanned,
            a.total_smells,
            a.analysis_date,
            p.project_name

        FROM analyses a

        JOIN projects p
            ON a.project_id = p.project_id

        WHERE a.analysis_id = ?
        AND p.user_id = ?
    """, (analysis_id, user_id)).fetchone()

    if not analysis:

        conn.close()

        return jsonify({
            "message": "Analysis not found"
        }), 404

    findings_rows = conn.execute("""
        SELECT *
        FROM findings
        WHERE analysis_id = ?
    """, (analysis_id,)).fetchall()

    conn.close()

    findings = []

    for row in findings_rows:

        try:
            original = (
                json.loads(row["details"])
                if row["details"]
                else {}
            )
        except json.JSONDecodeError:
            original = {}

        findings.append(original)

    return jsonify({

        "analysisId": analysis["analysis_id"],

        "projectName": analysis["project_name"],

        "language": analysis["language"],

        "filesScanned": analysis["files_scanned"],

        "totalSmells": analysis["total_smells"],

        "analysisDate": analysis["analysis_date"],

        "findings": findings

    }), 200


# ---------------------------------------------------------------------------
# ANALYZER RULES
# ---------------------------------------------------------------------------

@app.route("/rules", methods=["GET"])
def rules():

    return jsonify(SMELL_RULES), 200


# ---------------------------------------------------------------------------
# START SERVER
# ---------------------------------------------------------------------------

create_table()


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5001,
        debug=True
    )