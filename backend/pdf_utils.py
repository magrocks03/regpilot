import pdfplumber


def extract_pdf_text(path, max_chars=60000):
    parts = []
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            parts.append(f"\n[Page {i}]\n{text}")
    full = "".join(parts)
    return full[:max_chars]