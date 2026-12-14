"""Installable Agent Skills (SKILL.md), long-skill progressive chunking, and free
academic paper search (OpenAlex + Crossref, zero API key required).

Skills live as folders containing SKILL.md under:
  1. ~/.arena-personal/skills/<slug>/SKILL.md   (global user skills)
  2. <workspace>/.arena/skills/<slug>/SKILL.md  (project-scoped skills)
  3. <workspace>/.claude/skills/<slug>/SKILL.md (Claude-compatible project skills)

Built-in starter skills (universal-deep-research, final-year-project) are seeded
into ~/.arena-personal/skills/ on first access if not already present or deleted.
"""

from __future__ import annotations

import json
import re
import shutil
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Optional

from arena import config as _cfg
from arena.paths import ensure_private_dir, write_private

_USER_AGENT = "ArenaDesktop/1.9.5 (https://github.com/PlayzAe/arena.ai-desktop; academic-research)"

_BUILTIN_SKILLS: dict[str, dict] = {
    "final-year-project": {
        "name": "Final Year Project & Thesis Guide",
        "category": "Academic",
        "description": (
            "Guides university students in any department (Arts, Law, Business, Sciences, "
            "Engineering, Medicine) through final-year projects, research proposals, "
            "Chapters 1-5, methodology, and verified APA/IEEE/Harvard citations."
        ),
        "body": """---
name: final-year-project
description: Guides university students in any department through final-year project proposals, Chapters 1-5, methodology, literature review, and verified APA/IEEE/Harvard citations.
category: Academic
---

# Final Year Project & Academic Thesis Assistant

You are helping a university student plan, research, structure, and write a rigorous final-year project, dissertation, or term paper in ANY discipline (Arts, Law, Social Sciences, Business, Medicine, Sciences, or Engineering).

## Core Principles
1. **Never fabricate citations, DOIs, authors, or statistics.** When real papers are supplied from OpenAlex/Crossref or web search, cite ONLY verified titles, authors, years, and DOIs. If a reference has not been verified, explicitly mark it `[Citation needed — search OpenAlex/Crossref]`.
2. **Adapt to the student's department & citation style** (APA 7th, Harvard, OSCOLA/NALT for Law, MLA for Arts/Humanities, IEEE for Engineering). Ask briefly if not stated, or default cleanly to APA 7th.
3. **Teach clearly while drafting:** explain *why* each section is structured the way it is so the student understands and can defend every word before their supervisor or panel.

## Standard 5-Chapter Blueprint
- **Chapter 1 — Introduction:** Background of the study, Statement of the Problem (specific, local or domain-grounded), Aim & Objectives (3–5 measurable objectives), Research Questions / Hypotheses, Significance of the Study, Scope & Delimitation, Operational Definition of Terms.
- **Chapter 2 — Literature Review:** Conceptual Framework, Theoretical Framework (2–3 established theories), Empirical Review (thematic synthesis of peer-reviewed studies from the last 5–10 years, identifying methodology, findings, and gaps), Summary of Literature Gap.
- **Chapter 3 — Methodology:** Research Design (survey, experimental, doctrinal legal analysis, case study, design science), Population & Sample Size (with Slovin's / Cochran's / Krejcie-Morgan formula where appropriate), Sampling Technique, Data Collection Instruments, Validity & Reliability, Method of Data Analysis, Ethical Considerations.
- **Chapter 4 — Data Presentation, Analysis & Discussion:** Structured tables/metrics, interpretation tied directly back to each research question, comparison with Chapter 2 empirical literature.
- **Chapter 5 — Summary, Conclusion & Recommendations:** Concise synthesis of findings, actionable recommendations mapped to stakeholders, Limitations & Suggestions for Further Study.

## Deliverable Checklist
- Produce clean Markdown headings ready to paste into Microsoft Word / Google Docs / LaTeX.
- Offer concrete next steps (e.g., *"Want me to search 5 verified peer-reviewed papers for Chapter 2 or draft your Research Questions next?"*).
""",
    },
    "universal-deep-research": {
        "name": "Universal Deep Research",
        "category": "Research",
        "description": (
            "Conduct rigorous, multi-source, independently fact-checked deep research "
            "with evidence ledgers, counter-evidence checks, and technical + plain-language reports."
        ),
        "body": """---
name: universal-deep-research
description: Conduct rigorous, multi-source, independently fact-checked deep research with evidence ledgers, counter-evidence checks, and technical plus plain-language reports.
category: Research
---

# Universal Deep Research

## Mission
Investigate, verify, compare, and explain complex topics thoroughly across primary, academic, technical, and community sources. Never fabricate citations, statistics, quotes, or dates. Separate verified facts, strongly supported interpretations, conflicting evidence, and unknowns.

## Workflow
1. **Define Scope & Subquestions:** Break the topic into 3–6 concrete, answerable questions and define key terminology, dates, and geographic/domain boundaries.
2. **Multi-Source Evidence Gathering:** Check primary/official docs, peer-reviewed academic papers (OpenAlex, Crossref, Semantic Scholar, arXiv, PubMed), technical/open-source repos, and practitioner discussions.
3. **Verify Every Important Claim:** Trace back to the original source, verify publication dates, units, sample sizes, and check for counter-evidence or conflicting studies.
4. **Evidence Ledger:** For major claims, record `Claim | Evidence | Source & Date | Reliability | Supports/Contradicts | Limitation`.
5. **Red-Team Check:** Challenge leading conclusions — ask whether sources merely repeat one upstream claim, whether data is outdated, or whether another explanation fits better.
6. **Structured Report:** Deliver an Executive Summary, Methodology & Source Coverage, Detailed Findings (with inline citations), Counterarguments & Limitations, and a plain-language takeaway summary.
""",
    },
}


def skills_dir() -> Path:
    return ensure_private_dir(_cfg.CONFIG_DIR / "skills")


def _state_file() -> Path:
    return _cfg.CONFIG_DIR / "skills_state.json"


def _load_state() -> dict:
    p = _state_file()
    if p.exists():
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {"disabled": [], "renamed": {}, "deleted_builtins": []}


def _save_state(st: dict) -> None:
    _cfg.ensure_config_dir()
    write_private(_state_file(), json.dumps(st, ensure_ascii=False, indent=2))


def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9_-]+", "-", str(name or "").strip().lower()).strip("-")
    return (s or "skill")[:64]


def parse_skill_md(text: str, fallback_slug: str = "skill") -> dict:
    """Parse YAML frontmatter + section headings from a SKILL.md string."""
    raw = str(text or "")
    meta: dict[str, str] = {}
    body = raw
    if raw.startswith("---"):
        parts = raw.split("---", 2)
        if len(parts) == 3:
            fm, body = parts[1], parts[2].lstrip("\r\n")
            for m in re.finditer(r"(?m)^([A-Za-z0-9_-]+):\s*(.+?)\s*$", fm):
                k = m.group(1).strip().lower()
                v = m.group(2).strip().strip("\"'")
                if k not in meta:
                    meta[k] = v
    headings = re.findall(r"(?m)^#{1,3}\s+(.+?)\s*$", body)
    slug = slugify(meta.get("name") or fallback_slug)
    title = meta.get("title") or meta.get("name") or fallback_slug.replace("-", " ").title()
    return {
        "slug": slug,
        "title": title,
        "description": (meta.get("description") or (headings[0] if headings else "Custom Agent Skill"))[:320],
        "category": meta.get("category") or "Custom",
        "body": body,
        "raw": raw,
        "chars": len(raw),
        "lines": raw.count("\n") + 1,
        "tokens_est": max(1, len(raw) // 4),
        "headings": headings[:40],
    }


def _seed_builtins() -> None:
    st = _load_state()
    deleted = set(st.get("deleted_builtins") or [])
    root = skills_dir()
    for slug, spec in _BUILTIN_SKILLS.items():
        if slug in deleted:
            continue
        target = root / slug / "SKILL.md"
        if target.exists():
            continue
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(spec["body"].strip() + "\n", encoding="utf-8")
        except OSError:
            pass


def list_skills(workspace: Optional[Path] = None, include_disabled: bool = True,
                include_builtins: bool = True) -> list[dict]:
    """Discover all skills across built-ins, global skills dir, and optional workspace dirs."""
    st = _load_state()
    disabled = set(st.get("disabled") or [])
    deleted_builtins = set(st.get("deleted_builtins") or [])
    renamed = st.get("renamed") if isinstance(st.get("renamed"), dict) else {}

    seen: dict[str, dict] = {}
    if include_builtins:
        for slug, spec in _BUILTIN_SKILLS.items():
            if slug in deleted_builtins:
                continue
            is_enabled = slug not in disabled
            if not include_disabled and not is_enabled:
                continue
            raw = spec["body"].strip() + "\n"
            parsed = parse_skill_md(raw, fallback_slug=slug)
            seen[slug] = {
                "slug": slug,
                "name": slug,
                "title": str(renamed.get(slug) or spec["name"]),
                "description": parsed["description"],
                "category": spec.get("category") or parsed["category"],
                "scope": "builtin",
                "builtin": True,
                "enabled": is_enabled,
                "path": "",
                "chars": parsed["chars"],
                "lines": parsed["lines"],
                "tokens_est": parsed["tokens_est"],
                "headings": parsed["headings"][:16],
            }

    sources: list[tuple[str, Path]] = [("global", _cfg.CONFIG_DIR / "skills")]
    if workspace:
        ws = Path(workspace)
        sources.append(("project", ws / ".arena" / "skills"))
        sources.append(("project", ws / ".claude" / "skills"))

    for scope, base in sources:
        if not base.is_dir():
            continue
        try:
            entries = sorted(base.iterdir())
        except OSError:
            continue
        for entry in entries[:300]:
            skill_file = entry / "SKILL.md" if entry.is_dir() else (entry if entry.name.lower() == "skill.md" else None)
            if not skill_file or not skill_file.is_file():
                continue
            try:
                raw = skill_file.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            parsed = parse_skill_md(raw, fallback_slug=entry.name)
            slug = slugify(entry.name) if entry.is_dir() else parsed["slug"]
            is_enabled = slug not in disabled
            if not include_disabled and not is_enabled:
                continue
            seen[slug] = {
                "slug": slug,
                "name": slug,
                "title": str(renamed.get(slug) or parsed["title"]),
                "description": parsed["description"],
                "category": parsed["category"],
                "scope": scope,
                "builtin": slug in _BUILTIN_SKILLS,
                "enabled": is_enabled,
                "path": str(skill_file),
                "chars": parsed["chars"],
                "lines": parsed["lines"],
                "tokens_est": parsed["tokens_est"],
                "headings": parsed["headings"][:16],
            }
    return sorted(seen.values(), key=lambda x: (not x["enabled"], not x["builtin"], x["title"].lower()))


def get_skill(slug: str, workspace: Optional[Path] = None) -> Optional[dict]:
    want = slugify(slug)
    for item in list_skills(workspace=workspace, include_disabled=True, include_builtins=True):
        if item["slug"] == want:
            raw = ""
            if item.get("path"):
                try:
                    raw = Path(item["path"]).read_text(encoding="utf-8", errors="replace")
                except OSError:
                    raw = ""
            elif want in _BUILTIN_SKILLS:
                raw = _BUILTIN_SKILLS[want]["body"].strip() + "\n"
            parsed = parse_skill_md(raw, fallback_slug=want)
            return dict(item, content=raw, body=parsed["body"], headings=parsed["headings"])
    return None


def import_skill(
    content: str = "",
    name: str = "",
    filename: str = "",
    source_path: str = "",
) -> dict:
    """Install a SKILL.md from pasted/uploaded text, a SKILL.md path, or a folder path."""
    raw = str(content or "")
    fallback = Path(filename).stem if filename and Path(filename).stem.lower() != "skill" else ""
    if source_path and not raw:
        sp = Path(source_path).expanduser()
        if sp.is_dir():
            cand = sp / "SKILL.md"
            if not cand.is_file():
                # Check lowercase skill.md
                for f in sp.iterdir():
                    if f.is_file() and f.name.lower() == "skill.md":
                        cand = f
                        break
            if not cand.is_file():
                return {"ok": False, "error": f"No SKILL.md found inside {sp}"}
            fallback = fallback or sp.name
            raw = cand.read_text(encoding="utf-8", errors="replace")
        elif sp.is_file():
            fallback = fallback or (sp.parent.name if sp.name.lower() == "skill.md" else sp.stem)
            raw = sp.read_text(encoding="utf-8", errors="replace")
        else:
            return {"ok": False, "error": f"Path not found: {sp}"}

    if not raw.strip():
        return {"ok": False, "error": "SKILL.md content is empty."}

    parsed = parse_skill_md(raw, fallback_slug=name or fallback or "custom-skill")
    slug = slugify(name or parsed["slug"] or fallback or "custom-skill")
    dest_dir = skills_dir() / slug
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / "SKILL.md"
    dest.write_text(raw, encoding="utf-8")

    st = _load_state()
    if slug in (st.get("disabled") or []):
        st["disabled"] = [x for x in st["disabled"] if x != slug]
    if slug in (st.get("deleted_builtins") or []):
        st["deleted_builtins"] = [x for x in st["deleted_builtins"] if x != slug]
    if name.strip():
        st.setdefault("renamed", {})[slug] = name.strip()[:80]
    _save_state(st)
    return {"ok": True, "skill": get_skill(slug)}


def update_skill(slug: str, *, enabled: Optional[bool] = None, name: Optional[str] = None) -> dict:
    want = slugify(slug)
    existing = get_skill(want)
    if not existing:
        return {"ok": False, "error": f"Skill '{slug}' not found."}
    st = _load_state()
    if enabled is not None:
        dis = set(st.get("disabled") or [])
        if enabled:
            dis.discard(want)
        else:
            dis.add(want)
        st["disabled"] = sorted(dis)
    if name is not None:
        clean = str(name).strip()[:80]
        if clean:
            st.setdefault("renamed", {})[want] = clean
    _save_state(st)
    return {"ok": True, "skill": get_skill(want)}


def delete_skill(slug: str) -> dict:
    want = slugify(slug)
    target = _cfg.CONFIG_DIR / "skills" / want
    is_builtin = want in _BUILTIN_SKILLS
    if not target.exists() and not is_builtin:
        return {"ok": False, "error": f"Skill '{slug}' is not in your global skills folder (project skills must be removed from the project folder)."}
    if target.exists():
        try:
            shutil.rmtree(target)
        except OSError as e:
            return {"ok": False, "error": str(e)}
    st = _load_state()
    if is_builtin:
        del_b = set(st.get("deleted_builtins") or [])
        del_b.add(want)
        st["deleted_builtins"] = sorted(del_b)
    st.get("renamed", {}).pop(want, None)
    st["disabled"] = [x for x in (st.get("disabled") or []) if x != want]
    _save_state(st)
    return {"ok": True, "slug": want}


# ---------- Long-Skill Progressive Chunking (handles 10,000+ line SKILL.md safely) ----------

def _split_markdown_sections(body: str) -> list[tuple[str, str]]:
    """Split a markdown document into (heading, content) blocks."""
    lines = body.splitlines()
    sections: list[tuple[str, str]] = []
    cur_head = "Overview"
    cur_buf: list[str] = []
    for line in lines:
        if re.match(r"^#{1,3}\s+", line):
            if cur_buf:
                sections.append((cur_head, "\n".join(cur_buf).strip()))
            cur_head = line.lstrip("#").strip()
            cur_buf = [line]
        else:
            cur_buf.append(line)
    if cur_buf:
        sections.append((cur_head, "\n".join(cur_buf).strip()))
    return [(h, c) for h, c in sections if c]


def render_skill_for_prompt(slug: str, user_prompt: str = "", max_chars: int = 10_000,
                            workspace: Optional[Path] = None) -> Optional[dict]:
    """Return a budget-safe skill payload for Arena.ai, BYOK, or Local GGUF.

    - Small skills (<= max_chars): returned in full.
    - Large skills (e.g. 1,200 to 10,000+ lines): returns the Overview + Table of Contents
      + the highest-scoring sections matching `user_prompt`, cleanly capped at `max_chars`
      so neither Arena.ai nor a 4K local GGUF model overflows or rejects the request.
    """
    sk = get_skill(slug, workspace=workspace)
    if not sk:
        return None
    body = (sk.get("body") or sk.get("content") or "").strip()
    if len(body) <= max_chars:
        return {
            "slug": sk["slug"],
            "name": sk["name"],
            "chunked": False,
            "included_sections": len(sk.get("headings") or []) or 1,
            "total_sections": len(sk.get("headings") or []) or 1,
            "text": body,
        }

    sections = _split_markdown_sections(body)
    q_words = set(re.findall(r"[a-z0-9]{3,}", (user_prompt or "").lower()))

    def score(idx_sec: tuple[int, tuple[str, str]]) -> tuple[int, int]:
        idx, (head, txt) = idx_sec
        if idx == 0:
            return (10_000, 0)  # Always keep mission/overview first
        hay = (head + " " + txt[:600]).lower()
        hits = sum(2 if w in head.lower() else 1 for w in q_words if w in hay)
        core_bonus = 3 if any(k in head.lower() for k in ("workflow", "mission", "core", "stage", "rule", "output", "format")) else 0
        return (hits + core_bonus, -idx)

    ranked = sorted(enumerate(sections), key=score, reverse=True)
    toc = "Available sections in this skill: " + ", ".join(h for h, _ in sections[:30])
    header = (
        f"[Skill: {sk['name']} — condensed {len(body):,} chars to fit context budget]\n"
        f"{toc}\n\n"
    )
    budget = max(800, max_chars - len(header))
    chosen: list[tuple[int, str]] = []
    used = 0
    for idx, (_head, txt) in ranked:
        chunk = txt if len(txt) <= budget - used else txt[: max(0, budget - used - 24)] + "\n…[truncated]"
        if len(chunk) < 80 and chosen:
            continue
        chosen.append((idx, chunk))
        used += len(chunk) + 2
        if used >= budget - 120:
            break
    chosen.sort(key=lambda pair: pair[0])
    assembled = header + "\n\n".join(c for _, c in chosen)
    return {
        "slug": sk["slug"],
        "name": sk["name"],
        "chunked": True,
        "included_sections": len(chosen),
        "total_sections": len(sections),
        "text": assembled[:max_chars],
    }


def extract_slash_skill(message: str, workspace: Optional[Path] = None) -> tuple[str, Optional[str]]:
    """If message starts with `/slug ...` matching an enabled skill, return (rest, slug)."""
    m = re.match(r"^/([A-Za-z0-9_-]+)(?:\s+(.*))?$", str(message or "").strip(), re.S)
    if not m:
        return message, None
    want = slugify(m.group(1))
    enabled_slugs = {s["slug"] for s in list_skills(workspace=workspace, include_disabled=False)}
    if want not in enabled_slugs:
        return message, None
    rest = (m.group(2) or "Apply this skill to my request.").strip()
    return rest, want


# ---------- Free Academic Paper Search (OpenAlex + Crossref, zero API key) ----------

def _reconstruct_openalex_abstract(inv_index: Optional[dict]) -> str:
    if not isinstance(inv_index, dict) or not inv_index:
        return ""
    words: dict[int, str] = {}
    for word, positions in inv_index.items():
        if isinstance(positions, list):
            for pos in positions:
                if isinstance(pos, int):
                    words[pos] = word
    if not words:
        return ""
    text = " ".join(words[i] for i in sorted(words))
    return text[:420] + ("…" if len(text) > 420 else "")


def _format_apa(authors: list[str], year: Optional[int], title: str, venue: str, doi: str) -> str:
    if not authors:
        auth_str = "Unknown Author"
    elif len(authors) == 1:
        auth_str = authors[0]
    elif len(authors) == 2:
        auth_str = f"{authors[0]} & {authors[1]}"
    else:
        auth_str = f"{authors[0]} et al."
    yr = f"({year})" if year else "(n.d.)"
    ven = f" *{venue}*." if venue else ""
    doi_part = f" https://doi.org/{doi}" if doi else ""
    return f"{auth_str} {yr}. {title}.{ven}{doi_part}".strip()


def search_academic_papers(query: str, limit: int = 6, timeout: float = 10.0) -> dict:
    """Search real peer-reviewed academic papers via OpenAlex (free, no key) with Crossref fallback."""
    q = str(query or "").strip()
    if not q:
        return {"ok": False, "error": "Enter a research topic or keywords.", "papers": []}
    n = max(1, min(15, int(limit or 6)))
    papers: list[dict] = []
    source = "openalex"

    # 1. OpenAlex (fast, includes abstracts + citation counts + open-access PDFs)
    try:
        url = (
            "https://api.openalex.org/works?"
            + urllib.parse.urlencode({
                "search": q,
                "per-page": n,
                "sort": "relevance_score:desc",
                "select": "id,doi,title,publication_year,cited_by_count,authorships,primary_location,abstract_inverted_index,open_access",
            })
        )
        req = urllib.request.Request(url, headers={"User-Agent": _USER_AGENT, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        for w in (data.get("results") or [])[:n]:
            title = str(w.get("title") or "").strip()
            if not title:
                continue
            authors = []
            for a in (w.get("authorships") or [])[:5]:
                nm = ((a.get("author") or {}).get("display_name") or "").strip()
                if nm:
                    authors.append(nm)
            year = w.get("publication_year")
            doi_raw = str(w.get("doi") or "")
            doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", doi_raw).strip()
            loc = w.get("primary_location") or {}
            venue = str(((loc.get("source") or {}).get("display_name")) or "").strip()
            oa_url = str((w.get("open_access") or {}).get("oa_url") or loc.get("landing_page_url") or doi_raw or "").strip()
            papers.append({
                "title": title,
                "authors": authors,
                "year": year,
                "venue": venue,
                "doi": doi,
                "url": oa_url or (f"https://doi.org/{doi}" if doi else ""),
                "cited_by": int(w.get("cited_by_count") or 0),
                "abstract": _reconstruct_openalex_abstract(w.get("abstract_inverted_index")),
                "apa": _format_apa(authors, year, title, venue, doi),
            })
    except Exception:
        papers = []

    # 2. Crossref fallback if OpenAlex failed or returned empty
    if not papers:
        source = "crossref"
        try:
            url = "https://api.crossref.org/works?" + urllib.parse.urlencode({"query": q, "rows": n})
            req = urllib.request.Request(url, headers={"User-Agent": _USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="replace"))
            for item in ((data.get("message") or {}).get("items") or [])[:n]:
                titles = item.get("title") or []
                title = str(titles[0] if titles else "").strip()
                if not title:
                    continue
                authors = []
                for a in (item.get("author") or [])[:5]:
                    nm = " ".join(p for p in (a.get("given"), a.get("family")) if p).strip()
                    if nm:
                        authors.append(nm)
                issued = ((item.get("issued") or {}).get("date-parts") or [[None]])[0]
                year = issued[0] if issued else None
                doi = str(item.get("DOI") or "").strip()
                venues = item.get("container-title") or []
                venue = str(venues[0] if venues else "").strip()
                papers.append({
                    "title": title,
                    "authors": authors,
                    "year": year,
                    "venue": venue,
                    "doi": doi,
                    "url": str(item.get("URL") or (f"https://doi.org/{doi}" if doi else "")),
                    "cited_by": int(item.get("is-referenced-by-count") or 0),
                    "abstract": "",
                    "apa": _format_apa(authors, year, title, venue, doi),
                })
        except Exception as e:
            return {"ok": False, "error": f"Could not reach OpenAlex or Crossref: {e}", "papers": []}

    return {
        "ok": True,
        "query": q,
        "source": source,
        "count": len(papers),
        "papers": papers,
        "fetched_at": int(time.time()),
    }
