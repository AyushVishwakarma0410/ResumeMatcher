"""Resume and job description matcher.
Install: pip install pypdf scikit-learn
Run:     python resume_matcher.py
"""
import sqlite3
import tkinter as tk
from datetime import date
from tkinter import filedialog, messagebox, ttk

from pypdf import PdfReader
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def read_pdf(path):
    return " ".join(page.extract_text() or "" for page in PdfReader(path).pages)


def match(resume, job):
    """Return (score out of 100, top job keywords missing from the resume)."""
    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform([resume, job])
    score = cosine_similarity(matrix[0], matrix[1])[0][0] * 100
    words = vectorizer.get_feature_names_out()
    resume_w, job_w = matrix.toarray()
    missing = sorted((i for i in range(len(words)) if job_w[i] and not resume_w[i]),
                     key=lambda i: -job_w[i])
    return round(score, 1), [words[i] for i in missing[:15]]


class App:
    def __init__(self, root):
        self.path = ""
        self.db = sqlite3.connect("history.db")
        self.db.execute("CREATE TABLE IF NOT EXISTS checks (day TEXT, company TEXT, score REAL)")
        root.title("Resume Matcher")

        tk.Button(root, text="Choose resume (PDF)", command=self.choose).pack(pady=5)
        self.file_label = tk.Label(root, text="No file selected")
        self.file_label.pack()
        tk.Label(root, text="Company").pack()
        self.company = tk.Entry(root, width=40)
        self.company.pack()
        tk.Label(root, text="Job description").pack()
        self.job = tk.Text(root, width=80, height=12, wrap="word")
        self.job.pack(padx=10)
        tk.Button(root, text="Check match", command=self.check).pack(pady=5)
        self.result = tk.Label(root, wraplength=600, justify="left")
        self.result.pack()

        self.table = ttk.Treeview(root, columns=("day", "company", "score"), show="headings", height=6)
        for col in ("day", "company", "score"):
            self.table.heading(col, text=col.title())
        self.table.pack(padx=10, pady=10)
        self.refresh()

    def choose(self):
        self.path = filedialog.askopenfilename(filetypes=[("PDF files", "*.pdf")])
        self.file_label.config(text=self.path or "No file selected")

    def check(self):
        job = self.job.get("1.0", "end").strip()
        if not self.path or not job:
            messagebox.showwarning("Missing input", "Choose a resume and paste a job description.")
            return
        try:
            score, missing = match(read_pdf(self.path), job)
        except Exception as error:
            messagebox.showerror("Could not compare", str(error))
            return
        self.result.config(text=f"Word overlap score: {score}%\nMissing keywords: {', '.join(missing) or 'none'}")
        with self.db:
            self.db.execute("INSERT INTO checks VALUES (?, ?, ?)",
                            (date.today().isoformat(), self.company.get(), score))
        self.refresh()

    def refresh(self):
        self.table.delete(*self.table.get_children())
        for row in self.db.execute("SELECT * FROM checks ORDER BY rowid DESC"):
            self.table.insert("", "end", values=row)


if __name__ == "__main__":
    window = tk.Tk()
    App(window)
    window.mainloop()
