
from flask import Flask, render_template, jsonify, request
import sqlite3
import io
from datetime import date
from pypdf import PdfReader
from matcher import match

app = Flask(__name__)

DATABASE = "history.db"


# -------------------------------
# DATABASE CONNECTION
# -------------------------------

def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


def initialize_database():
    conn = get_db_connection()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS checks (
            day TEXT,
            company TEXT,
            score REAL
        )
    """)

    conn.commit()
    conn.close()


# -------------------------------
# HOME PAGE
# -------------------------------

@app.route("/")
def home():
    return render_template("index.html")


# -------------------------------
# RESUME ANALYSIS API
# -------------------------------

@app.route("/api/analyze", methods=["POST"])
def analyze():

    if "resume" not in request.files:
        return jsonify({"error": "Please upload a resume."}), 400

    resume_file = request.files["resume"]

    company = request.form.get("company", "").strip()
    job_description = request.form.get("job_description", "").strip()

    if resume_file.filename == "":
        return jsonify({"error": "No resume selected."}), 400

    if not resume_file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Please upload a PDF file."}), 400

    if not job_description:
        return jsonify({"error": "Job description is required."}), 400

    try:
        # Extract text from uploaded PDF
        pdf_data = io.BytesIO(resume_file.read())
        pdf = PdfReader(pdf_data)

        resume_text = " ".join(
            page.extract_text() or "" for page in pdf.pages
        )

        if not resume_text.strip():
            return jsonify({
                "error": "Could not extract text from this PDF."
            }), 400

        # Run matching algorithm
        score, missing = match(resume_text, job_description)

        # Save result to database
        conn = get_db_connection()

        conn.execute(
            """
            INSERT INTO checks (day, company, score)
            VALUES (?, ?, ?)
            """,
            (date.today().isoformat(), company or "Unknown", score)
        )

        conn.commit()
        conn.close()

        return jsonify({
            "score": score,
            "missing": missing
        })

    except Exception:
        app.logger.exception("Resume analysis failed")

        return jsonify({
            "error": "Something went wrong while analyzing the resume."
        }), 500


# -------------------------------
# ANALYSIS HISTORY API
# -------------------------------

@app.route("/api/history", methods=["GET"])
def get_history():

    try:
        conn = get_db_connection()

        records = conn.execute(
            """
            SELECT day, company, score
            FROM checks
            ORDER BY day DESC
            """
        ).fetchall()

        conn.close()

        return jsonify([dict(record) for record in records])

    except sqlite3.Error:
        app.logger.exception("Could not load history")

        return jsonify({
            "error": "Could not load analysis history."
        }), 500


# -------------------------------
# DASHBOARD STATISTICS API
# -------------------------------

@app.route("/api/stats", methods=["GET"])
def get_stats():

    try:
        conn = get_db_connection()

        stats = conn.execute(
            """
            SELECT
                COUNT(*) AS total,
                COALESCE(AVG(score), 0) AS average,
                COALESCE(
                    (
                        SELECT score
                        FROM checks
                        ORDER BY day DESC
                        LIMIT 1
                    ),
                    0
                ) AS latest
            FROM checks
            """
        ).fetchone()

        conn.close()

        return jsonify({
            "total": stats["total"],
            "average": round(stats["average"], 1),
            "latest": stats["latest"]
        })

    except sqlite3.Error:
        app.logger.exception("Could not load dashboard statistics")

        return jsonify({
            "error": "Could not load dashboard statistics."
        }), 500


# -------------------------------
# RUN APPLICATION
# -------------------------------

initialize_database()

if __name__ == "__main__":
    app.run(debug=True)