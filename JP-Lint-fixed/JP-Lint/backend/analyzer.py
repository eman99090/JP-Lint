"""
JP-Lint code smell analyzer.

Implements the five recommended code smells from the JP-Lint rules document:

    1. Long Parameter List   (Java + Python)
    2. Long Method           (Java + Python)
    3. Large Class           (Java + Python)
    4. Complex Conditional   (Java + Python)
    5. Long Lambda Function  (Python only, optional heuristic)

Python detection uses the built-in `ast` module.
Java detection uses a comment/string-safe heuristic parser (regex + brace
matching) since no Java AST library is available in this environment.

Thresholds live in SMELL_RULES so they can be tuned without touching the
detection logic, as recommended by the rules document.
"""

import ast
import re
from pathlib import Path


# ---------------------------------------------------------------------------
# Configuration — thresholds and recommendations (section 4 of the document)
# ---------------------------------------------------------------------------

SMELL_RULES = {
    "Long Method": {
        "threshold": 20,
        "metric": "method_loc",
        "operator": ">",
        "severity": "Medium",
        "recommendation": "Extract Method",
    },
    "Long Parameter List": {
        "threshold": 5,
        "metric": "parameter_count",
        "operator": ">",
        "severity": "Low",
        "recommendation": "Introduce Parameter Object",
    },
    "Large Class": {
        "threshold": 10,
        "metric": "method_count",
        "operator": ">",
        "severity": "High",
        "recommendation": "Extract Class",
        "class_loc_evidence": 200,
    },
    "Complex Conditional": {
        "threshold": 3,
        "metric": "logical_operator_count",
        "operator": ">",
        "severity": "Medium",
        "recommendation": "Decompose Conditional",
    },
    "Long Lambda Function": {
        "threshold": 1,
        "metric": "lambda_logical_operator_count",
        "operator": ">",
        "severity": "Low",
        "recommendation": "Replace Lambda with Named Function",
    },
}


# Folders that should not be analyzed
EXCLUDED_DIRS = {
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    "node_modules",
    "build",
    "dist",
    "target",
}


# ---------------------------------------------------------------------------
# Finding builder
# ---------------------------------------------------------------------------

def create_smell(
    name,
    file_name,
    line_number,
    language,
    measured_value,
    description,
):
    """Build one finding using the configured rule for `name`."""
    rule = SMELL_RULES[name]

    return {
        "smellName": name,
        "fileName": file_name,
        "lineNumber": line_number,
        "language": language,
        "severity": rule["severity"],
        "refactoringType": "Suggestion-Only",
        "status": "Remaining",
        "metric": rule["metric"],
        "measuredValue": measured_value,
        "threshold": rule["threshold"],
        "evidence": f"{measured_value} {rule['metric']}; threshold {rule['threshold']}",
        "description": description,
        "recommendation": rule["recommendation"],
        "suggestion": rule["recommendation"],
    }


# ===========================================================================
# PYTHON ANALYSIS (ast based)
# ===========================================================================

def _py_count_bool_operators(expr):
    """Count and/or operators inside an expression subtree.

    `a and b and c` is one BoolOp with 3 values => 2 operators.
    """
    count = 0
    for node in ast.walk(expr):
        if isinstance(node, ast.BoolOp):
            count += len(node.values) - 1
    return count


def _py_method_loc(source_lines, start_line, end_line):
    """Non-empty, non-comment lines inside a body range (1-based, inclusive)."""
    loc = 0
    for i in range(start_line, end_line + 1):
        if i < 1 or i > len(source_lines):
            continue
        stripped = source_lines[i - 1].strip()
        if not stripped:
            continue
        if stripped.startswith("#"):
            continue
        loc += 1
    return loc


def _py_count_parameters(args):
    """Count declared parameters, ignoring self/cls on methods."""
    names = []
    names += [a.arg for a in getattr(args, "posonlyargs", [])]
    names += [a.arg for a in args.args]
    names += [a.arg for a in args.kwonlyargs]
    if args.vararg:
        names.append(args.vararg.arg)
    if args.kwarg:
        names.append(args.kwarg.arg)
    names = [n for n in names if n not in ("self", "cls")]
    return len(names)


def analyze_python(source_code, file_name):
    smells = []

    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return smells

    source_lines = source_code.splitlines()

    for node in ast.walk(tree):

        # --- Long Method + Long Parameter List -----------------------------
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):

            if node.body:
                body_start = node.body[0].lineno
                body_end = getattr(node, "end_lineno", body_start)
                method_loc = _py_method_loc(source_lines, body_start, body_end)

                if method_loc > SMELL_RULES["Long Method"]["threshold"]:
                    smells.append(create_smell(
                        "Long Method",
                        file_name,
                        node.lineno,
                        "Python",
                        method_loc,
                        f"Function '{node.name}' has {method_loc} executable lines "
                        f"(threshold {SMELL_RULES['Long Method']['threshold']}).",
                    ))

            parameter_count = _py_count_parameters(node.args)
            if parameter_count > SMELL_RULES["Long Parameter List"]["threshold"]:
                smells.append(create_smell(
                    "Long Parameter List",
                    file_name,
                    node.lineno,
                    "Python",
                    parameter_count,
                    f"Function '{node.name}' takes {parameter_count} parameters "
                    f"(threshold {SMELL_RULES['Long Parameter List']['threshold']}).",
                ))

        # --- Large Class ---------------------------------------------------
        if isinstance(node, ast.ClassDef):
            method_count = sum(
                1 for child in node.body
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef))
            )

            if method_count > SMELL_RULES["Large Class"]["threshold"]:
                start = node.body[0].lineno if node.body else node.lineno
                end = getattr(node, "end_lineno", start)
                class_loc = _py_method_loc(source_lines, start, end)

                evidence_note = ""
                if class_loc > SMELL_RULES["Large Class"]["class_loc_evidence"]:
                    evidence_note = f" Supporting evidence: {class_loc} class LOC."

                smells.append(create_smell(
                    "Large Class",
                    file_name,
                    node.lineno,
                    "Python",
                    method_count,
                    f"Class '{node.name}' defines {method_count} methods "
                    f"(threshold {SMELL_RULES['Large Class']['threshold']})."
                    + evidence_note,
                ))

        # --- Complex Conditional ------------------------------------------
        if isinstance(node, (ast.If, ast.While)):
            operator_count = _py_count_bool_operators(node.test)
            if operator_count > SMELL_RULES["Complex Conditional"]["threshold"]:
                smells.append(create_smell(
                    "Complex Conditional",
                    file_name,
                    node.lineno,
                    "Python",
                    operator_count,
                    f"Conditional combines {operator_count} logical operators "
                    f"(threshold {SMELL_RULES['Complex Conditional']['threshold']}).",
                ))

        # --- Long Lambda Function (Python only) ---------------------------
        if isinstance(node, ast.Lambda):
            operator_count = _py_count_bool_operators(node.body)
            has_conditional = any(
                isinstance(n, ast.IfExp) for n in ast.walk(node.body)
            )

            if (operator_count > SMELL_RULES["Long Lambda Function"]["threshold"]
                    or has_conditional):
                reason = []
                if operator_count > SMELL_RULES["Long Lambda Function"]["threshold"]:
                    reason.append(f"{operator_count} logical operators")
                if has_conditional:
                    reason.append("a conditional expression")

                smells.append(create_smell(
                    "Long Lambda Function",
                    file_name,
                    node.lineno,
                    "Python",
                    operator_count,
                    "Lambda body contains " + " and ".join(reason) + ".",
                ))

    return smells


# ===========================================================================
# JAVA ANALYSIS (comment/string-safe heuristic parser)
# ===========================================================================

def _java_strip_noise(code):
    """Replace comment and string/char literal contents with spaces.

    Newlines are preserved so line numbers and character offsets stay valid.
    This lets brace matching and operator counting ignore text that only
    looks like code.
    """
    out = []
    i = 0
    n = len(code)
    state = "code"  # code | line_comment | block_comment | string | char

    while i < n:
        c = code[i]
        nxt = code[i + 1] if i + 1 < n else ""

        if state == "code":
            if c == "/" and nxt == "/":
                state = "line_comment"
                out.append("  ")
                i += 2
                continue
            if c == "/" and nxt == "*":
                state = "block_comment"
                out.append("  ")
                i += 2
                continue
            if c == '"':
                state = "string"
                out.append('"')
                i += 1
                continue
            if c == "'":
                state = "char"
                out.append("'")
                i += 1
                continue
            out.append(c)
            i += 1
            continue

        if state == "line_comment":
            if c == "\n":
                state = "code"
                out.append("\n")
            else:
                out.append(" ")
            i += 1
            continue

        if state == "block_comment":
            if c == "*" and nxt == "/":
                state = "code"
                out.append("  ")
                i += 2
            else:
                out.append("\n" if c == "\n" else " ")
                i += 1
            continue

        if state in ("string", "char"):
            quote = '"' if state == "string" else "'"
            if c == "\\":  # escaped char inside literal
                out.append("  ")
                i += 2
                continue
            if c == quote:
                state = "code"
                out.append(quote)
                i += 1
                continue
            out.append("\n" if c == "\n" else " ")
            i += 1
            continue

    return "".join(out)


def _line_of(code, index):
    return code.count("\n", 0, index) + 1


def _match_brace(code, open_index):
    """Return index of the `}` matching the `{` at open_index, or -1."""
    depth = 0
    for i in range(open_index, len(code)):
        if code[i] == "{":
            depth += 1
        elif code[i] == "}":
            depth -= 1
            if depth == 0:
                return i
    return -1


def _match_paren(code, open_index):
    """Return index of the `)` matching the `(` at open_index, or -1."""
    depth = 0
    for i in range(open_index, len(code)):
        if code[i] == "(":
            depth += 1
        elif code[i] == ")":
            depth -= 1
            if depth == 0:
                return i
    return -1


def _strip_generics(text):
    """Remove angle-bracket generic groups so their commas are not counted."""
    previous = None
    while previous != text:
        previous = text
        text = re.sub(r"<[^<>]*>", "", text)
    return text


def _count_non_empty_lines(text):
    return sum(1 for line in text.splitlines() if line.strip())


# Tokens that look like method headers but are control structures / calls.
_JAVA_NON_METHODS = {
    "if", "for", "while", "switch", "catch", "synchronized",
    "return", "new", "else", "do", "try", "finally",
}

# <name>( ... ) [throws ...] {
_JAVA_HEADER = re.compile(r"(\w+)\s*\(([^;{}()]*)\)\s*(?:throws[^;{}]*?)?\{")


def _java_iter_methods(code, region_start=0, region_end=None):
    """Yield (name, params, header_index, open_brace_index) for method headers."""
    if region_end is None:
        region_end = len(code)

    for match in _JAVA_HEADER.finditer(code, region_start, region_end):
        name = match.group(1)
        if name in _JAVA_NON_METHODS:
            continue

        # Skip anonymous class instantiations: `new Runnable() {`
        preceding = code[max(0, match.start() - 4):match.start()]
        if re.search(r"\bnew\s*$", preceding):
            continue

        open_brace = code.index("{", match.start())
        yield name, match.group(2), match.start(), open_brace


def analyze_java(source_code, file_name):
    smells = []
    code = _java_strip_noise(source_code)
    rules = SMELL_RULES

    # --- Long Parameter List + Long Method ---------------------------------
    for name, params, header_index, open_brace in _java_iter_methods(code):

        clean_params = _strip_generics(params).strip()
        parameter_count = 0 if not clean_params else len(clean_params.split(","))

        if parameter_count > rules["Long Parameter List"]["threshold"]:
            smells.append(create_smell(
                "Long Parameter List",
                file_name,
                _line_of(code, header_index),
                "Java",
                parameter_count,
                f"Method '{name}' takes {parameter_count} parameters "
                f"(threshold {rules['Long Parameter List']['threshold']}).",
            ))

        close_brace = _match_brace(code, open_brace)
        if close_brace != -1:
            body = code[open_brace + 1:close_brace]
            method_loc = _count_non_empty_lines(body)

            if method_loc > rules["Long Method"]["threshold"]:
                smells.append(create_smell(
                    "Long Method",
                    file_name,
                    _line_of(code, header_index),
                    "Java",
                    method_loc,
                    f"Method '{name}' has {method_loc} executable lines "
                    f"(threshold {rules['Long Method']['threshold']}).",
                ))

    # --- Large Class -------------------------------------------------------
    for match in re.finditer(r"\b(?:class|interface)\s+(\w+)", code):
        class_name = match.group(1)
        brace = code.find("{", match.end())
        if brace == -1:
            continue
        close = _match_brace(code, brace)
        if close == -1:
            continue

        method_count = sum(
            1 for _ in _java_iter_methods(code, brace + 1, close)
        )

        if method_count > rules["Large Class"]["threshold"]:
            class_loc = _count_non_empty_lines(code[brace + 1:close])
            evidence_note = ""
            if class_loc > rules["Large Class"]["class_loc_evidence"]:
                evidence_note = f" Supporting evidence: {class_loc} class LOC."

            smells.append(create_smell(
                "Large Class",
                file_name,
                _line_of(code, match.start()),
                "Java",
                method_count,
                f"Class '{class_name}' defines {method_count} methods "
                f"(threshold {rules['Large Class']['threshold']})."
                + evidence_note,
            ))

    # --- Complex Conditional ----------------------------------------------
    for match in re.finditer(r"\b(if|while)\s*\(", code):
        open_paren = code.index("(", match.start())
        close_paren = _match_paren(code, open_paren)
        if close_paren == -1:
            continue

        condition = code[open_paren + 1:close_paren]
        operator_count = condition.count("&&") + condition.count("||")

        if operator_count > rules["Complex Conditional"]["threshold"]:
            smells.append(create_smell(
                "Complex Conditional",
                file_name,
                _line_of(code, match.start()),
                "Java",
                operator_count,
                f"Conditional combines {operator_count} logical operators "
                f"(threshold {rules['Complex Conditional']['threshold']}).",
            ))

    return smells


# ===========================================================================
# FILE / PROJECT DRIVERS
# ===========================================================================

def analyze_source(source_code, file_name, language):
    """Dispatch to the right analyzer based on file extension / language."""
    extension = Path(file_name).suffix.lower()

    if extension == ".java" and language in ("Java", "Both"):
        return analyze_java(source_code, file_name)

    if extension == ".py" and language in ("Python", "Both"):
        return analyze_python(source_code, file_name)

    return []


def analyze_file(file_path, project_path, language):
    file_path = Path(file_path)
    project_path = Path(project_path)

    try:
        source_code = file_path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        return []

    relative_name = file_path.relative_to(project_path).as_posix()
    return analyze_source(source_code, relative_name, language)


def analyze_project(project_path, language="Both"):
    project_path = Path(project_path).resolve()

    if language not in ("Java", "Python", "Both"):
        raise ValueError("Unsupported programming language")

    if not project_path.is_dir():
        raise ValueError("Project directory does not exist")

    results = []

    for file_path in project_path.rglob("*"):
        if not file_path.is_file():
            continue

        relative_parts = file_path.relative_to(project_path).parts
        if any(part in EXCLUDED_DIRS for part in relative_parts):
            continue

        if file_path.suffix.lower() not in (".java", ".py"):
            continue

        results.extend(analyze_file(file_path, project_path, language))

    return results


def summarize(findings):
    """Build a small summary block for the results / report screens."""
    by_smell = {}
    for f in findings:
        by_smell[f["smellName"]] = by_smell.get(f["smellName"], 0) + 1

    return {
        "totalSmells": len(findings),
        "automatic": sum(
            1 for f in findings if f["refactoringType"] == "Automatic"
        ),
        "suggestionOnly": sum(
            1 for f in findings if f["refactoringType"] == "Suggestion-Only"
        ),
        "bySmell": by_smell,
    }
