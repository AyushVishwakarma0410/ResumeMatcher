
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def match(resume, job):
    """
    Compare resume and job description using TF-IDF
    and cosine similarity.

    Returns:
        score: Match percentage (0-100)
        missing: Top 15 job keywords missing from resume
    """

    vectorizer = TfidfVectorizer(stop_words="english")

    matrix = vectorizer.fit_transform([resume, job])

    score = cosine_similarity(
        matrix[0],
        matrix[1]
    )[0][0] * 100

    words = vectorizer.get_feature_names_out()

    resume_w, job_w = matrix.toarray()

    missing = sorted(
        (
            i for i in range(len(words))
            if job_w[i] and not resume_w[i]
        ),
        key=lambda i: -job_w[i]
    )

    return round(score, 1), [
        words[i] for i in missing[:15]
    ]
