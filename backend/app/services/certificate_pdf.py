"""Minimal pure-Python vector PDF generator for AivonTech Institute certificates."""

from __future__ import annotations

import unicodedata


def _ascii_pdf_text(text: str, max_len: int = 120) -> str:
    """Normalize text to printable ASCII and escape PDF string delimiters."""
    normalized = unicodedata.normalize("NFKD", text or "")
    ascii_only = normalized.encode("ascii", "ignore").decode("ascii").strip()
    cleaned = " ".join(ascii_only.split())[:max_len]
    return cleaned.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _draw_centered(y: int, font_ref: str, size: int, text: str, page_width: int = 842) -> str:
    safe = _ascii_pdf_text(text)
    approx_width = len(safe) * size * 0.50
    x = max(56, int((page_width - approx_width) / 2))
    return f"BT /{font_ref} {size} Tf {x} {y} Td ({safe}) Tj ET"


def _draw_left(x: int, y: int, font_ref: str, size: int, text: str) -> str:
    safe = _ascii_pdf_text(text)
    return f"BT /{font_ref} {size} Tf {x} {y} Td ({safe}) Tj ET"


def generate_certificate_pdf_bytes(
    *,
    student_name: str,
    enrollment_code: str,
    course_title: str,
    course_category: str,
    course_duration: str,
    course_level: str,
    certificate_number: str,
    verification_code: str,
    issued_date: str,
    grade: str | None = None,
    verify_url: str = "",
) -> bytes:
    """Build a valid A4 landscape PDF 1.4 certificate document without native binaries."""
    # A4 Landscape: 842 x 595 points
    cmds: list[str] = [
        # Outer navy frame (#1A365D -> 0.102 0.212 0.365)
        "0.102 0.212 0.365 RG 4 w 28 28 786 539 re S",
        # Inner cyan accent frame (#00B4D8 -> 0.000 0.706 0.847)
        "0.000 0.706 0.847 RG 1.5 w 38 38 766 519 re S",
        # Header banner fill
        "0.102 0.212 0.365 rg 38 485 766 72 re f",
        # White header title
        "1 1 1 rg",
        _draw_centered(522, "F2", 20, "AIVONTECH INSTITUTE"),
        _draw_centered(500, "F1", 10, "OFFICIAL RECORD OF ACADEMIC COMPLETION"),
        # Reset ink to dark navy & slate
        "0.102 0.212 0.365 rg",
        _draw_centered(435, "F2", 26, "Certificate of Completion"),
        "0.35 0.42 0.50 rg",
        _draw_centered(396, "F1", 12, "THIS DOCUMENT PROUDLY CERTIFIES THAT"),
        "0.000 0.550 0.720 rg",
        _draw_centered(348, "F2", 28, student_name),
        "0.35 0.42 0.50 rg",
        _draw_centered(322, "F1", 11, f"Student ID: {enrollment_code}"),
        # Divider line
        "0.82 0.86 0.90 RG 1 w 190 302 m 652 302 l S",
        "0.25 0.32 0.40 rg",
        _draw_centered(276, "F1", 12, "has successfully completed all coursework and assessments for"),
        "0.102 0.212 0.365 rg",
        _draw_centered(242, "F2", 20, course_title),
        "0.35 0.42 0.50 rg",
        _draw_centered(
            212,
            "F1",
            11,
            f"Track: {course_category}   |   Level: {course_level.title()}   |   Duration: {course_duration}",
        ),
        "0.000 0.550 0.720 rg",
        _draw_centered(182, "F2", 12, f"Standing / Grade: {grade or 'Completed in Good Standing'}"),
        # Footer divider
        "0.82 0.86 0.90 RG 1 w 72 136 m 770 136 l S",
        # Left metadata block
        "0.102 0.212 0.365 rg",
        _draw_left(76, 110, "F2", 10, f"Issued Date: {issued_date}"),
        _draw_left(76, 92, "F1", 10, f"Certificate No: {certificate_number}"),
        _draw_left(76, 74, "F1", 9, "Authorized by: Office of Academic Affairs, AivonTech Institute"),
        # Right verification block
        _draw_left(470, 110, "F2", 10, f"Verification Code: {verification_code}"),
        _draw_left(
            470,
            92,
            "F1",
            9,
            verify_url or f"Verify online at /institute/verify/{verification_code}",
        ),
        "0.35 0.42 0.50 rg",
        _draw_left(470, 74, "F1", 9, "Authenticity can be confirmed publicly using the verification code."),
    ]
    stream_bytes = ("\n".join(cmds) + "\n").encode("latin-1")

    objects: list[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n"
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\n"
            b"endobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        (
            f"6 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"endstream\nendobj\n"
        ),
    ]

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(buf))
        buf.extend(obj)

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(buf)
